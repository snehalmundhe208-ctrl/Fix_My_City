import asyncio
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import inspect, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

import models
from database import Base, SessionLocal, engine


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def format_utc_iso(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    return ensure_utc(dt).strftime("%Y-%m-%dT%H:%M:%SZ")


def ensure_escalation_schema_migrations():
    """Safely add escalation & resolution columns to complaints and create escalation tables without losing data."""
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    is_pg = engine.dialect.name == "postgresql"
    dt_tz_type = "TIMESTAMP WITH TIME ZONE" if is_pg else "DATETIME"
    with engine.begin() as conn:
        cols = {col["name"] for col in inspector.get_columns("complaints")}
        migrations = [
            ("current_level", "INTEGER DEFAULT 1 NOT NULL"),
            ("level_deadline", dt_tz_type),
            ("escalation_status", "TEXT DEFAULT 'Active' NOT NULL"),
            ("paused_at", dt_tz_type),
            ("reminder_sent_level", "INTEGER DEFAULT 0 NOT NULL"),
            ("after_image_url", "TEXT"),
            ("officer_resolve_note", "TEXT"),
            ("resolved_at", dt_tz_type),
        ]
        for col_name, col_def in migrations:
            if col_name not in cols:
                conn.execute(text(f"ALTER TABLE complaints ADD COLUMN {col_name} {col_def}"))

        user_cols = {col["name"] for col in inspector.get_columns("users")}
        if "level_no" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN level_no INTEGER"))
        if "department" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN department TEXT"))
        conn.execute(text("UPDATE users SET role = 'SuperAdmin' WHERE role = 'Admin'"))


def seed_escalation_defaults(db: Optional[Session] = None):
    """Seed reference escalation levels, SLA deadlines, and config if empty (all editable via Admin API)."""
    own_session = db is None
    if own_session:
        db = SessionLocal()
    try:
        if db.query(models.EscalationLevel).count() == 0:
            db.add_all([
                models.EscalationLevel(level_no=1, designation="Ward Officer", department=None, is_final=False),
                models.EscalationLevel(level_no=2, designation="Department Head", department=None, is_final=False),
                models.EscalationLevel(level_no=3, designation="Assistant Commissioner", department=None, is_final=False),
                models.EscalationLevel(level_no=4, designation="Commissioner", department=None, is_final=True),
            ])

        if db.query(models.EscalationSLA).count() == 0:
            default_slas = [
                ("Water Supply", 1, 12.0),
                ("Water Supply", 2, 12.0),
                ("Water Supply", 3, 24.0),
                ("Water Supply", 4, 24.0),
                ("Drainage", 1, 24.0),
                ("Drainage", 2, 24.0),
                ("Drainage", 3, 24.0),
                ("Drainage", 4, 48.0),
                ("Garbage", 1, 24.0),
                ("Garbage", 2, 24.0),
                ("Garbage", 3, 24.0),
                ("Garbage", 4, 48.0),
                ("Streetlights", 1, 24.0),
                ("Streetlights", 2, 24.0),
                ("Streetlights", 3, 24.0),
                ("Streetlights", 4, 48.0),
                ("Roads", 1, 48.0),
                ("Roads", 2, 48.0),
                ("Roads", 3, 48.0),
                ("Roads", 4, 72.0),
                ("Default", 1, 48.0),
                ("Default", 2, 48.0),
                ("Default", 3, 48.0),
                ("Default", 4, 72.0),
            ]
            for cat, lvl, hrs in default_slas:
                db.add(models.EscalationSLA(category=cat, level_no=lvl, deadline_hours=hrs))

        default_configs = [
            ("external_appeal_url", "https://cpgrams.gov.in", "External public grievance appeal portal URL when escalated outside"),
            ("citizen_confirm_days", "7", "Number of days citizen has to confirm or reopen after resolution"),
            ("demo_deadline_minutes", "", "Optional override in minutes for demo/testing (blank uses escalation_sla deadline_hours)"),
            ("check_interval_seconds", "60", "Background escalation check interval in seconds"),
            ("city_official_handle", "@FixMyCityDesk", "Official municipal handle displayed in citizen share cards"),
            ("upvote_threshold", "5", "Minimum upvotes required on a complaint to shorten its active level SLA deadline"),
            ("upvote_reduction_percent", "25", "Percentage reduction applied to level SLA deadline once upvote_threshold is reached"),
        ]
        for key, val, desc in default_configs:
            if not db.query(models.EscalationConfig).filter(models.EscalationConfig.key == key).first():
                db.add(models.EscalationConfig(key=key, value=val, description=desc, updated_at=utc_now()))

        db.commit()
    finally:
        if own_session:
            db.close()


def notify(db: Session, user_or_level: str, event: str, complaint_id: str) -> models.EscalationEvent:
    """Notification hook: writes escalation/reminder events to escalation_events table."""
    ev = models.EscalationEvent(
        recipient=user_or_level,
        event=event,
        complaint_id=complaint_id,
        created_at=utc_now(),
    )
    db.add(ev)
    return ev


def get_config_value(db: Session, key: str, default: str = "") -> str:
    row = db.query(models.EscalationConfig).filter(models.EscalationConfig.key == key).first()
    return row.value if row else default


def _get_upvote_sla_settings(db: Session) -> tuple[int, float]:
    try:
        threshold = int(float((get_config_value(db, "upvote_threshold", "5") or "5").strip()))
    except ValueError:
        threshold = 5
    try:
        reduction_pct = float((get_config_value(db, "upvote_reduction_percent", "25") or "25").strip())
    except ValueError:
        reduction_pct = 25.0
    return threshold, reduction_pct


def compute_level_deadline(
    db: Session,
    category: str,
    level_no: int,
    start_utc: Optional[datetime] = None,
    upvotes: int = 0,
    org_id: str = "default",
) -> datetime:
    base = ensure_utc(start_utc) or utc_now()
    duration: Optional[timedelta] = None

    demo_mins_raw = (get_config_value(db, "demo_deadline_minutes", "") or "").strip()
    if demo_mins_raw:
        try:
            demo_mins = float(demo_mins_raw)
            if demo_mins > 0:
                duration = timedelta(minutes=demo_mins)
        except ValueError:
            pass

    if duration is None:
        cat_clean = (category or "").strip()
        target_org_id = (org_id or "default").strip() or "default"
        sla_row = (
            db.query(models.EscalationSLA)
            .filter(
                models.EscalationSLA.org_id == target_org_id,
                models.EscalationSLA.category == cat_clean,
                models.EscalationSLA.level_no == level_no,
            )
            .first()
        )
        if not sla_row:
            sla_row = (
                db.query(models.EscalationSLA)
                .filter(
                    models.EscalationSLA.org_id == target_org_id,
                    models.EscalationSLA.category == "Default",
                    models.EscalationSLA.level_no == level_no,
                )
                .first()
            )
        hours = float(sla_row.deadline_hours) if sla_row else 48.0
        duration = timedelta(hours=hours)

    threshold, reduction_pct = _get_upvote_sla_settings(db)
    if threshold > 0 and (upvotes or 0) >= threshold and 0 < reduction_pct < 100:
        duration = duration * (1.0 - reduction_pct / 100.0)

    return base + duration


def apply_upvote_deadline_reduction(
    db: Session,
    c: models.Complaint,
    now_utc: Optional[datetime] = None,
) -> bool:
    """Shorten active complaint's level_deadline once upvotes reach upvote_threshold. Returns True if updated."""
    if c.status in ("Resolved", "Closed") or (c.escalation_status or "Active") != "Active":
        return False

    threshold, reduction_pct = _get_upvote_sla_settings(db)
    if threshold <= 0 or (c.upvotes or 0) < threshold or not (0 < reduction_pct < 100):
        return False

    now = ensure_utc(now_utc) or utc_now()
    cur_lvl = c.current_level or 1
    start_utc = _get_level_start_utc(db, c)
    reduced_deadline = compute_level_deadline(
        db, c.category, cur_lvl, start_utc, upvotes=c.upvotes or 0, org_id=c.org_id or "default"
    )
    target_deadline = max(now, reduced_deadline)

    current_deadline = ensure_utc(c.level_deadline)
    if current_deadline is None or target_deadline < current_deadline - timedelta(seconds=1):
        c.level_deadline = target_deadline
        db.add(models.TimelineEvent(
            complaint_id=c.id,
            step=f"Priority SLA Applied (L{cur_lvl})",
            status="completed",
            time_str=now.strftime("%d %b %H:%M UTC"),
            description=f"High community support ({c.upvotes} upvotes >= {threshold}) shortened L{cur_lvl} deadline by {reduction_pct:g}%.",
            order_idx=len(c.timeline_events) + 1,
        ))
        return True
    return False


def _get_level_start_utc(db: Session, c: models.Complaint) -> datetime:
    last_hist = (
        db.query(models.EscalationHistory)
        .filter(models.EscalationHistory.complaint_id == c.id, models.EscalationHistory.to_level == c.current_level)
        .order_by(models.EscalationHistory.id.desc())
        .first()
    )
    if last_hist and last_hist.at:
        return ensure_utc(last_hist.at)
    return ensure_utc(c.created_at) or utc_now()


def _get_level_designation(db: Session, level_no: int) -> str:
    lvl = db.query(models.EscalationLevel).filter(models.EscalationLevel.level_no == level_no).first()
    return lvl.designation if lvl else f"Level {level_no}"


def process_escalations(db: Session, now_utc: Optional[datetime] = None) -> dict:
    """
    Idempotent escalation engine:
    - Sends a one-time 75% reminder event per level.
    - Escalates overdue Active complaints to next level (or 'Escalated Outside' if final level).
    """
    now = ensure_utc(now_utc) or utc_now()
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    reminders_sent = 0
    escalated_count = 0
    outside_count = 0

    try:
        if is_sqlite:
            db.execute(text("BEGIN IMMEDIATE"))

        q = (
            db.query(models.Complaint)
            .filter(
                models.Complaint.status.notin_(["Resolved", "Closed"]),
                models.Complaint.escalation_status == "Active",
                models.Complaint.level_deadline.isnot(None),
            )
        )
        candidates = q.all() if is_sqlite else q.with_for_update().all()

        orgs_map = {
            o.id: o
            for o in db.query(models.Organization).all()
        }
        levels_by_org = {}
        for lvl in db.query(models.EscalationLevel).order_by(models.EscalationLevel.level_no.asc()).all():
            levels_by_org.setdefault(lvl.org_id or "default", {})[lvl.level_no] = lvl

        for c in candidates:
            c_org_id = c.org_id or "default"
            c_org = orgs_map.get(c_org_id)
            if c_org and c_org.tracking_only:
                continue

            levels_map = levels_by_org.get(c_org_id, {})
            deadline = ensure_utc(c.level_deadline)
            if deadline is None:
                continue

            # 1. Auto-escalate if deadline missed
            if now >= deadline:
                cur_lvl_no = c.current_level or 1
                cur_lvl_obj = levels_map.get(cur_lvl_no)
                next_lvl_obj = levels_map.get(cur_lvl_no + 1)

                if (cur_lvl_obj and cur_lvl_obj.is_final) or next_lvl_obj is None:
                    c.escalation_status = "Escalated Outside"
                    reason = f"Deadline missed at final level L{cur_lvl_no} ({cur_lvl_obj.designation if cur_lvl_obj else 'Final Authority'})"
                    db.add(models.EscalationHistory(
                        complaint_id=c.id,
                        from_level=cur_lvl_no,
                        to_level=cur_lvl_no,
                        reason=reason,
                        triggered_by="auto",
                        at=now,
                    ))
                    db.add(models.TimelineEvent(
                        complaint_id=c.id,
                        step="Escalated Outside",
                        status="current",
                        time_str=now.strftime("%d %b %H:%M UTC"),
                        description=reason,
                        order_idx=len(c.timeline_events) + 1,
                    ))
                    notify(db, "External Appeal Authority", "ESCALATED_OUTSIDE", c.id)
                    outside_count += 1
                else:
                    next_lvl_no = next_lvl_obj.level_no
                    new_deadline = compute_level_deadline(
                        db, c.category, next_lvl_no, now, upvotes=c.upvotes or 0, org_id=c_org_id
                    )
                    reason = f"SLA deadline missed at L{cur_lvl_no} ({cur_lvl_obj.designation if cur_lvl_obj else f'L{cur_lvl_no}'}); auto-escalated to L{next_lvl_no} ({next_lvl_obj.designation})"
                    c.current_level = next_lvl_no
                    c.level_deadline = new_deadline
                    c.is_breached = True
                    db.add(models.EscalationHistory(
                        complaint_id=c.id,
                        from_level=cur_lvl_no,
                        to_level=next_lvl_no,
                        reason=reason,
                        triggered_by="auto",
                        at=now,
                    ))
                    db.add(models.TimelineEvent(
                        complaint_id=c.id,
                        step=f"Escalated to L{next_lvl_no} ({next_lvl_obj.designation})",
                        status="current",
                        time_str=now.strftime("%d %b %H:%M UTC"),
                        description=reason,
                        order_idx=len(c.timeline_events) + 1,
                    ))
                    notify(db, f"L{next_lvl_no}:{next_lvl_obj.designation}", "AUTO_ESCALATED", c.id)
                    escalated_count += 1
                continue

            # 2. Check 75% SLA reminder (once per level)
            if (c.reminder_sent_level or 0) < (c.current_level or 1):
                start_utc = _get_level_start_utc(db, c)
                total_seconds = (deadline - start_utc).total_seconds()
                elapsed_seconds = (now - start_utc).total_seconds()
                if total_seconds > 0 and elapsed_seconds >= 0.75 * total_seconds:
                    cur_lvl_no = c.current_level or 1
                    desig = _get_level_designation(db, cur_lvl_no)
                    c.reminder_sent_level = cur_lvl_no
                    db.add(models.TimelineEvent(
                        complaint_id=c.id,
                        step=f"SLA 75% Reminder (L{cur_lvl_no})",
                        status="completed",
                        time_str=now.strftime("%d %b %H:%M UTC"),
                        description=f"75% of L{cur_lvl_no} ({desig}) SLA time elapsed.",
                        order_idx=len(c.timeline_events) + 1,
                    ))
                    notify(db, f"L{cur_lvl_no}:{desig}", "SLA_75_PERCENT_REMINDER", c.id)
                    reminders_sent += 1

        db.commit()
    except OperationalError:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    return {
        "remindersSent": reminders_sent,
        "escalated": escalated_count,
        "escalatedOutside": outside_count,
    }


async def escalation_background_worker():
    """Background loop running every 60 seconds (configurable) on FastAPI startup."""
    while True:
        interval = 60
        db = SessionLocal()
        try:
            raw = get_config_value(db, "check_interval_seconds", "60")
            try:
                interval = max(5, int(float(raw)))
            except ValueError:
                interval = 60
            process_escalations(db)
        except Exception as exc:
            print(f"[EscalationWorker] Error: {exc}")
        finally:
            db.close()
        await asyncio.sleep(interval)
