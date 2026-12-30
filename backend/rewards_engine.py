import io
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import func, inspect, text
from sqlalchemy.orm import Session

import escalation
import models
from database import Base, SessionLocal, engine


def ensure_rewards_schema_migrations():
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    is_pg = engine.dialect.name == "postgresql"
    bool_def = "BOOLEAN DEFAULT FALSE NOT NULL" if is_pg else "BOOLEAN DEFAULT 0 NOT NULL"
    with engine.begin() as conn:
        user_cols = {c["name"] for c in inspector.get_columns("users")}
        if "leaderboard_opt_in" not in user_cols:
            conn.execute(text(f"ALTER TABLE users ADD COLUMN leaderboard_opt_in {bool_def}"))
        if "leaderboard_nickname" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN leaderboard_nickname TEXT"))
        if "active_cosmetic_id" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN active_cosmetic_id TEXT"))


def seed_rewards_defaults(db: Optional[Session] = None):
    own = db is None
    if own:
        db = SessionLocal()
    try:
        now = escalation.utc_now()
        default_configs = [
            ("reward_pts_verified_complaint", "15", "Points awarded when a valid non-duplicate complaint is submitted/verified"),
            ("reward_pts_resolved", "25", "Points awarded when a citizen's complaint is resolved"),
            ("reward_pts_confirmed", "10", "Points awarded when a citizen confirms resolution"),
            ("reward_pts_upvote_received", "2", "Points awarded to complaint owner per upvote received"),
            ("reward_upvote_pts_cap_per_complaint", "20", "Max upvote points a single complaint can earn"),
            ("reward_daily_cap", "100", "Maximum positive recognition points a user can earn per UTC day"),
            ("reward_level_bronze_min", "0", "Minimum points for Bronze level"),
            ("reward_level_silver_min", "150", "Minimum points for Silver level"),
            ("reward_level_gold_min", "400", "Minimum points for Gold level"),
        ]
        for k, v, desc in default_configs:
            if not db.query(models.EscalationConfig).filter(models.EscalationConfig.key == k).first():
                db.add(models.EscalationConfig(key=k, value=v, description=desc, updated_at=now))

        if db.query(models.RewardBadge).count() == 0:
            db.add_all([
                models.RewardBadge(
                    id="badge-first-report",
                    slug="first-report",
                    title="First Report",
                    description="Submitted your first valid civic complaint",
                    icon="Flag",
                    rule_key="reports_count",
                    threshold=1,
                ),
                models.RewardBadge(
                    id="badge-verified-reporter",
                    slug="verified-reporter",
                    title="Verified Reporter",
                    description="Submitted 3 or more valid civic complaints",
                    icon="ShieldCheck",
                    rule_key="verified_count",
                    threshold=3,
                ),
                models.RewardBadge(
                    id="badge-5-fixed",
                    slug="5-issues-fixed",
                    title="5 Issues Fixed",
                    description="5 of your reported civic issues reached Resolved/Closed",
                    icon="CheckCircle2",
                    rule_key="resolved_count",
                    threshold=5,
                ),
                models.RewardBadge(
                    id="badge-ward-champion",
                    slug="ward-champion",
                    title="Ward Champion",
                    description="Reached Gold level recognition points",
                    icon="Trophy",
                    rule_key="points",
                    threshold=400,
                ),
                models.RewardBadge(
                    id="badge-streak",
                    slug="streak",
                    title="Streak",
                    description="Active civic participation for 3 consecutive days",
                    icon="Flame",
                    rule_key="streak",
                    threshold=3,
                ),
            ])

        if db.query(models.RewardCosmetic).count() == 0:
            db.add_all([
                models.RewardCosmetic(
                    id="cos-hardhat-amber",
                    title="Saffron Safety Helmet",
                    kind="mascot_accessory",
                    description="Equip Chintu mascot with a celebratory saffron civic helmet",
                    min_points=0,
                    badge_color="#E8890C",
                ),
                models.RewardCosmetic(
                    id="cos-frame-silver",
                    title="Silver Steward Frame",
                    kind="profile_frame",
                    description="Silver recognition frame for your citizen avatar",
                    min_points=150,
                    badge_color="#64748B",
                ),
                models.RewardCosmetic(
                    id="cos-cape-gold",
                    title="Gold Champion Crest",
                    kind="mascot_accessory",
                    description="Gold Civic Champion crest for Chintu & your profile",
                    min_points=400,
                    badge_color="#D97706",
                ),
            ])

        db.commit()
    finally:
        if own:
            db.close()


def _cfg_int(db: Session, key: str, default: int) -> int:
    raw = (escalation.get_config_value(db, key, str(default)) or str(default)).strip()
    try:
        return int(float(raw))
    except ValueError:
        return default


def get_ledger_balance(db: Session, user_id: str) -> int:
    total = (
        db.query(func.coalesce(func.sum(models.PointsLedger.points), 0))
        .filter(models.PointsLedger.user_id == user_id)
        .scalar()
    )
    return max(0, int(total or 0))


def get_level_info(db: Session, balance: int) -> dict:
    bronze_min = _cfg_int(db, "reward_level_bronze_min", 0)
    silver_min = _cfg_int(db, "reward_level_silver_min", 150)
    gold_min = _cfg_int(db, "reward_level_gold_min", 400)

    if balance >= gold_min:
        return {
            "level": "Gold",
            "nextLevel": None,
            "nextLevelMinPoints": gold_min,
            "progressPercent": 100,
        }
    if balance >= silver_min:
        span = max(1, gold_min - silver_min)
        pct = min(100, max(0, int(round(((balance - silver_min) / span) * 100))))
        return {
            "level": "Silver",
            "nextLevel": "Gold",
            "nextLevelMinPoints": gold_min,
            "progressPercent": pct,
        }
    span = max(1, silver_min - bronze_min)
    pct = min(100, max(0, int(round(((balance - bronze_min) / span) * 100))))
    return {
        "level": "Bronze",
        "nextLevel": "Silver",
        "nextLevelMinPoints": silver_min,
        "progressPercent": pct,
    }


def compute_user_streak(db: Session, user_id: str) -> int:
    rows = (
        db.query(models.PointsLedger.created_at)
        .filter(models.PointsLedger.user_id == user_id, models.PointsLedger.points > 0)
        .order_by(models.PointsLedger.created_at.desc())
        .all()
    )
    days = sorted({escalation.ensure_utc(r[0]).date() for r in rows if r[0]}, reverse=True)
    if not days:
        return 0
    today = escalation.utc_now().date()
    if days[0] < today - timedelta(days=1):
        return 0
    streak = 1
    for i in range(len(days) - 1):
        if days[i] - days[i + 1] == timedelta(days=1):
            streak += 1
        else:
            break
    return streak


def evaluate_badges_and_cosmetics(db: Session, user: models.User):
    balance = get_ledger_balance(db, user.id)
    my_complaints = (
        db.query(models.Complaint)
        .filter(models.Complaint.citizen_email == user.email)
        .all()
    )
    valid_reports = [c for c in my_complaints if c.master_id is None]
    resolved_reports = [c for c in valid_reports if c.status in ("Resolved", "Closed")]
    streak = compute_user_streak(db, user.id)

    metrics_map = {
        "reports_count": len(valid_reports),
        "verified_count": len(valid_reports),
        "resolved_count": len(resolved_reports),
        "points": balance,
        "streak": streak,
    }

    existing_badge_ids = {
        ub.badge_id
        for ub in db.query(models.UserBadge).filter(models.UserBadge.user_id == user.id).all()
    }
    for badge in db.query(models.RewardBadge).all():
        if badge.id not in existing_badge_ids and metrics_map.get(badge.rule_key, 0) >= badge.threshold:
            db.add(models.UserBadge(user_id=user.id, badge_id=badge.id))

    existing_cos_ids = {
        uc.cosmetic_id
        for uc in db.query(models.UserCosmetic).filter(models.UserCosmetic.user_id == user.id).all()
    }
    for cos in db.query(models.RewardCosmetic).all():
        if cos.id not in existing_cos_ids and balance >= (cos.min_points or 0):
            db.add(models.UserCosmetic(user_id=user.id, cosmetic_id=cos.id))


def award_points(
    db: Session,
    user: models.User,
    points: int,
    reason: str,
    complaint_id: Optional[str] = None,
    respect_daily_cap: bool = True,
) -> int:
    if not user or points == 0:
        return 0

    delta = int(points)
    now = escalation.utc_now()
    if delta > 0 and respect_daily_cap:
        daily_cap = _cfg_int(db, "reward_daily_cap", 100)
        day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        earned_today = (
            db.query(func.coalesce(func.sum(models.PointsLedger.points), 0))
            .filter(
                models.PointsLedger.user_id == user.id,
                models.PointsLedger.points > 0,
                models.PointsLedger.created_at >= day_start,
            )
            .scalar()
        )
        remaining = max(0, daily_cap - int(earned_today or 0))
        delta = min(delta, remaining)
        if delta <= 0:
            return 0

    db.add(models.PointsLedger(
        user_id=user.id,
        points=delta,
        reason=reason,
        complaint_id=complaint_id,
        created_at=now,
    ))
    db.flush()

    user.points_balance = get_ledger_balance(db, user.id)
    evaluate_badges_and_cosmetics(db, user)
    return delta


def award_upvote_points_to_owner(db: Session, complaint: models.Complaint) -> int:
    if not complaint or complaint.master_id is not None:
        return 0
    owner = db.query(models.User).filter(models.User.email == complaint.citizen_email).first()
    if not owner:
        return 0

    per_upvote = _cfg_int(db, "reward_pts_upvote_received", 2)
    per_complaint_cap = _cfg_int(db, "reward_upvote_pts_cap_per_complaint", 20)
    already_earned = (
        db.query(func.coalesce(func.sum(models.PointsLedger.points), 0))
        .filter(
            models.PointsLedger.user_id == owner.id,
            models.PointsLedger.complaint_id == complaint.id,
            models.PointsLedger.reason.like("Upvote received%"),
        )
        .scalar()
    )
    remaining_cap = max(0, per_complaint_cap - int(already_earned or 0))
    pts = min(per_upvote, remaining_cap)
    if pts <= 0:
        return 0
    return award_points(db, owner, pts, f"Upvote received on #{complaint.id}", complaint_id=complaint.id)


def clawback_complaint_points(
    db: Session,
    complaint: models.Complaint,
    reason: str = "Complaint marked duplicate or rejected",
) -> int:
    if not complaint:
        return 0
    owner = db.query(models.User).filter(models.User.email == complaint.citizen_email).first()
    if not owner:
        return 0

    net_for_complaint = (
        db.query(func.coalesce(func.sum(models.PointsLedger.points), 0))
        .filter(
            models.PointsLedger.user_id == owner.id,
            models.PointsLedger.complaint_id == complaint.id,
        )
        .scalar()
    )
    net_val = int(net_for_complaint or 0)
    if net_val <= 0:
        return 0

    db.add(models.PointsLedger(
        user_id=owner.id,
        points=-net_val,
        reason=f"{reason} (#{complaint.id})",
        complaint_id=complaint.id,
        created_at=escalation.utc_now(),
    ))
    db.flush()
    owner.points_balance = get_ledger_balance(db, owner.id)
    return -net_val


def build_certificate_pdf(user: models.User, level: str, impact: dict, balance: int) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=landscape(A4),
        leftMargin=22 * mm,
        rightMargin=22 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title=f"Civic Contributor Certificate - {user.name}",
    )
    styles = getSampleStyleSheet()
    head_style = ParagraphStyle(
        "CertHead",
        parent=styles["Heading1"],
        fontSize=24,
        leading=28,
        alignment=1,
        textColor=colors.HexColor("#2B1F17"),
        spaceAfter=6,
    )
    sub_style = ParagraphStyle(
        "CertSub",
        parent=styles["Normal"],
        fontSize=12,
        leading=16,
        alignment=1,
        textColor=colors.HexColor("#B85D3B"),
        spaceAfter=14,
    )
    name_style = ParagraphStyle(
        "CertName",
        parent=styles["Heading1"],
        fontSize=22,
        leading=26,
        alignment=1,
        textColor=colors.HexColor("#0F1F3D"),
        spaceAfter=10,
    )
    body_style = ParagraphStyle(
        "CertBody",
        parent=styles["Normal"],
        fontSize=11,
        leading=16,
        alignment=1,
        textColor=colors.HexColor("#3D312A"),
        spaceAfter=14,
    )
    disc_style = ParagraphStyle(
        "CertDisc",
        parent=styles["Normal"],
        fontSize=9,
        leading=12,
        alignment=1,
        textColor=colors.HexColor("#6B5D52"),
    )

    today_str = escalation.utc_now().strftime("%d %B %Y")
    story = [
        Spacer(1, 10),
        Paragraph("FIXMYCITY CIVIC RECOGNITION PORTAL", sub_style),
        Paragraph("Civic Contributor Certificate", head_style),
        Spacer(1, 6),
        Paragraph("This certificate of participation is proudly presented to", body_style),
        Paragraph(escape(user.name or "Citizen"), name_style),
        Paragraph(
            f"For achieving <b>{escape(level)} Level</b> civic recognition in <b>{escape(user.ward or 'City')}</b> "
            f"with <b>{balance}</b> recognition points.",
            body_style,
        ),
    ]

    summary_tbl = Table(
        [
            ["Total Valid Reports", "Issues Resolved", "Community Upvotes", "Recognition Level", "Date Issued"],
            [
                str(impact.get("totalReports", 0)),
                str(impact.get("resolvedCount", 0)),
                str(impact.get("upvotesReceived", 0)),
                level,
                today_str,
            ],
        ],
        colWidths=[42 * mm, 42 * mm, 45 * mm, 45 * mm, 45 * mm],
    )
    summary_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#3D312A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#FAF6F0")),
        ("GRID", (0, 0), (-1, -1), 0.75, colors.HexColor("#D8CCB9")),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(summary_tbl)
    story.append(Spacer(1, 20))
    story.append(
        Paragraph(
            "Certificate of participation. Official government certificate nahi. "
            "(Non-monetary civic recognition issued by FixMyCity.)",
            disc_style,
        )
    )

    doc.build(story)
    return buf.getvalue()
