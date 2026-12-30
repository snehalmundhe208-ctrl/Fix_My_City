import os
import uuid
from datetime import timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

import escalation
import models
import tenancy
from auth_utils import (
    ensure_officer_complaint_access,
    get_current_user,
    get_optional_user,
    require_auditor_or_superadmin,
    require_officer_or_superadmin,
    require_superadmin,
)
from database import get_db

router = APIRouter(tags=["Escalation"])

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOADS_DIR = os.path.join(BACKEND_DIR, "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)


class EscalationLevelItem(BaseModel):
    level_no: int
    designation: str
    department: Optional[str] = None
    is_final: bool = False


class EscalationSLAItem(BaseModel):
    category: str
    level_no: int
    deadline_hours: float


class EscalationConfigUpdate(BaseModel):
    key: str
    value: str
    description: Optional[str] = None


class ManualEscalateRequest(BaseModel):
    reason: Optional[str] = "Manually escalated by administrator"


class NeedMoreInfoRequest(BaseModel):
    reason: str


class CitizenReplyRequest(BaseModel):
    message: str


class CitizenConfirmRequest(BaseModel):
    satisfied: bool
    reason: Optional[str] = ""


@router.get("/api/escalation/levels")
def list_escalation_levels(
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(models.EscalationLevel)
        .filter(models.EscalationLevel.org_id == org.id)
        .order_by(models.EscalationLevel.level_no.asc())
        .all()
    )
    return [
        {
            "id": r.id,
            "orgId": r.org_id,
            "levelNo": r.level_no,
            "designation": r.designation,
            "department": r.department,
            "isFinal": bool(r.is_final),
        }
        for r in rows
    ]


@router.put("/api/admin/escalation/levels")
def update_escalation_levels(
    items: List[EscalationLevelItem],
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.require_org_admin),
    db: Session = Depends(get_db),
):
    if not items:
        raise HTTPException(status_code=400, detail="At least one escalation level is required.")
    db.query(models.EscalationLevel).filter(models.EscalationLevel.org_id == org.id).delete()
    for it in items:
        db.add(models.EscalationLevel(
            org_id=org.id,
            level_no=it.level_no,
            designation=it.designation.strip(),
            department=(it.department or "").strip() or None,
            is_final=bool(it.is_final),
        ))
    db.commit()
    return list_escalation_levels(org=org, db=db)


@router.get("/api/escalation/sla")
def list_escalation_sla(
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(models.EscalationSLA)
        .filter(models.EscalationSLA.org_id == org.id)
        .order_by(models.EscalationSLA.category.asc(), models.EscalationSLA.level_no.asc())
        .all()
    )
    return [
        {
            "id": r.id,
            "orgId": r.org_id,
            "category": r.category,
            "levelNo": r.level_no,
            "deadlineHours": r.deadline_hours,
        }
        for r in rows
    ]


@router.put("/api/admin/escalation/sla")
def upsert_escalation_sla(
    items: List[EscalationSLAItem],
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.require_org_admin),
    db: Session = Depends(get_db),
):
    for it in items:
        if it.deadline_hours <= 0:
            raise HTTPException(status_code=400, detail="deadline_hours must be positive.")
        existing = (
            db.query(models.EscalationSLA)
            .filter(
                models.EscalationSLA.org_id == org.id,
                models.EscalationSLA.category == it.category.strip(),
                models.EscalationSLA.level_no == it.level_no,
            )
            .first()
        )
        if existing:
            existing.deadline_hours = float(it.deadline_hours)
        else:
            db.add(models.EscalationSLA(
                org_id=org.id,
                category=it.category.strip(),
                level_no=it.level_no,
                deadline_hours=float(it.deadline_hours),
            ))
    db.commit()
    return list_escalation_sla(org=org, db=db)


@router.get("/api/escalation/config")
def get_escalation_config(db: Session = Depends(get_db)):
    rows = db.query(models.EscalationConfig).order_by(models.EscalationConfig.key.asc()).all()
    return {
        r.key: {
            "value": r.value,
            "description": r.description,
            "updatedAt": escalation.format_utc_iso(r.updated_at),
        }
        for r in rows
    }


@router.put("/api/admin/escalation/config")
def update_escalation_config(
    req: EscalationConfigUpdate,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_superadmin),
):
    row = db.query(models.EscalationConfig).filter(models.EscalationConfig.key == req.key.strip()).first()
    now = escalation.utc_now()
    if row:
        row.value = req.value
        if req.description is not None:
            row.description = req.description
        row.updated_at = now
    else:
        db.add(models.EscalationConfig(
            key=req.key.strip(),
            value=req.value,
            description=req.description,
            updated_at=now,
        ))
    db.commit()
    return get_escalation_config(db)


def _serialize_escalation(c: models.Complaint, db: Session) -> dict:
    lvl = (
        db.query(models.EscalationLevel)
        .filter(
            models.EscalationLevel.org_id == (c.org_id or "default"),
            models.EscalationLevel.level_no == (c.current_level or 1),
        )
        .first()
    )
    history = (
        db.query(models.EscalationHistory)
        .filter(models.EscalationHistory.complaint_id == c.id)
        .order_by(models.EscalationHistory.id.asc())
        .all()
    )
    appeal_url = (
        escalation.get_config_value(db, "external_appeal_url", "https://cpgrams.gov.in")
        if c.escalation_status == "Escalated Outside"
        else None
    )

    return {
        "complaintId": c.id,
        "currentLevel": c.current_level or 1,
        "designation": lvl.designation if lvl else f"Level {c.current_level or 1}",
        "isFinalLevel": bool(lvl.is_final) if lvl else False,
        "levelDeadline": escalation.format_utc_iso(c.level_deadline),
        "escalationStatus": c.escalation_status,
        "pausedAt": escalation.format_utc_iso(c.paused_at),
        "resolvedAt": escalation.format_utc_iso(c.resolved_at),
        "afterImageUrl": c.after_image_url,
        "officerResolveNote": c.officer_resolve_note,
        "externalAppealUrl": appeal_url,
        "cityOfficialHandle": escalation.get_config_value(db, "city_official_handle", "@FixMyCityDesk"),
        "history": [
            {
                "id": h.id,
                "fromLevel": h.from_level,
                "toLevel": h.to_level,
                "reason": h.reason,
                "triggeredBy": h.triggered_by,
                "at": escalation.format_utc_iso(h.at),
            }
            for h in history
        ],
    }


@router.get("/api/complaints/{complaint_id}/escalation")
def get_complaint_escalation(
    complaint_id: str,
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if current_user and current_user.role == "Officer":
        ensure_officer_complaint_access(current_user, c)
    return _serialize_escalation(c, db)


@router.post("/api/admin/complaints/{complaint_id}/escalate")
def manual_escalate_complaint(
    complaint_id: str,
    req: Optional[ManualEscalateRequest] = None,
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.require_org_admin),
    db: Session = Depends(get_db),
):
    if org.tracking_only:
        raise HTTPException(status_code=400, detail="Escalation is disabled for tracking-only organizations.")
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if c.status in ("Resolved", "Closed"):
        raise HTTPException(status_code=400, detail="Cannot escalate a resolved or closed complaint.")

    now = escalation.utc_now()
    cur_lvl = c.current_level or 1
    cur_obj = (
        db.query(models.EscalationLevel)
        .filter(models.EscalationLevel.org_id == org.id, models.EscalationLevel.level_no == cur_lvl)
        .first()
    )
    next_obj = (
        db.query(models.EscalationLevel)
        .filter(models.EscalationLevel.org_id == org.id, models.EscalationLevel.level_no == cur_lvl + 1)
        .first()
    )
    reason = (req.reason if req else None) or "Manually escalated by administrator"

    if (cur_obj and cur_obj.is_final) or next_obj is None:
        c.escalation_status = "Escalated Outside"
        to_lvl = cur_lvl
        step_title = "Escalated Outside"
        recipient = "External Appeal Authority"
        ev_name = "ESCALATED_OUTSIDE"
    else:
        to_lvl = next_obj.level_no
        c.current_level = to_lvl
        c.level_deadline = escalation.compute_level_deadline(db, c.category, to_lvl, now, org_id=org.id)
        c.escalation_status = "Active"
        c.paused_at = None
        step_title = f"Escalated to L{to_lvl} ({next_obj.designation})"
        recipient = f"L{to_lvl}:{next_obj.designation}"
        ev_name = "MANUAL_ESCALATED"

    db.add(models.EscalationHistory(
        complaint_id=c.id,
        from_level=cur_lvl,
        to_level=to_lvl,
        reason=reason,
        triggered_by="manual",
        at=now,
    ))
    db.add(models.TimelineEvent(
        complaint_id=c.id,
        step=step_title,
        status="current",
        time_str=now.strftime("%d %b %H:%M UTC"),
        description=reason,
        order_idx=len(c.timeline_events) + 1,
    ))
    escalation.notify(db, recipient, ev_name, c.id)
    db.commit()
    return _serialize_escalation(c, db)


@router.post("/api/admin/complaints/{complaint_id}/need-more-info")
def pause_for_more_info(
    complaint_id: str,
    req: NeedMoreInfoRequest,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_officer_or_superadmin),
):
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    ensure_officer_complaint_access(admin_user, c)
    if c.status in ("Resolved", "Closed"):
        raise HTTPException(status_code=400, detail="Cannot pause a resolved or closed complaint.")
    if c.escalation_status == "Paused":
        raise HTTPException(status_code=409, detail="Escalation clock is already paused.")

    now = escalation.utc_now()
    c.escalation_status = "Paused"
    c.paused_at = now
    reason = (req.reason or "").strip() or "Administrator requested additional details from citizen."
    db.add(models.TimelineEvent(
        complaint_id=c.id,
        step="Escalation Paused (Need More Info)",
        status="current",
        time_str=now.strftime("%d %b %H:%M UTC"),
        description=reason,
        order_idx=len(c.timeline_events) + 1,
    ))
    escalation.notify(db, c.citizen_email, "NEED_MORE_INFO_PAUSED", c.id)
    db.commit()
    return _serialize_escalation(c, db)


@router.post("/api/complaints/{complaint_id}/citizen-reply")
def citizen_reply_resume(
    complaint_id: str,
    req: CitizenReplyRequest,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if c.citizen_email.strip().lower() != current_user.email.strip().lower():
        raise HTTPException(status_code=403, detail="Only the complaint owner can reply to resume the clock.")
    msg = (req.message or "").strip()
    if not msg:
        raise HTTPException(status_code=400, detail="Reply message is required.")

    now = escalation.utc_now()
    if c.escalation_status == "Paused" and c.paused_at:
        paused_delta = now - escalation.ensure_utc(c.paused_at)
        if c.level_deadline:
            c.level_deadline = escalation.ensure_utc(c.level_deadline) + paused_delta
        else:
            c.level_deadline = escalation.compute_level_deadline(db, c.category, c.current_level or 1, now)
        c.escalation_status = "Active"
        c.paused_at = None

    db.add(models.Comment(
        id=f"cmt-{uuid.uuid4().hex[:8]}",
        complaint_id=c.id,
        user_name=current_user.name,
        text=msg,
        time_str="Just now",
        is_official=False,
    ))
    db.add(models.TimelineEvent(
        complaint_id=c.id,
        step="Citizen Replied — Clock Resumed",
        status="completed",
        time_str=now.strftime("%d %b %H:%M UTC"),
        description=msg,
        order_idx=len(c.timeline_events) + 1,
    ))
    escalation.notify(db, f"L{c.current_level or 1}", "CITIZEN_REPLIED_RESUMED", c.id)
    db.commit()
    return _serialize_escalation(c, db)


@router.post("/api/complaints/{complaint_id}/resolve")
async def resolve_complaint_with_proof(
    complaint_id: str,
    notes: str = Form(...),
    after_image_url: Optional[str] = Form(None),
    after_photo: Optional[UploadFile] = File(None),
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_officer_or_superadmin),
):
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    ensure_officer_complaint_access(admin_user, c)

    clean_note = (notes or "").strip()
    saved_after_url = (after_image_url or "").strip() or None

    if after_photo is not None and after_photo.filename:
        ext = os.path.splitext(after_photo.filename)[1].lower() or ".jpg"
        if ext not in (".jpg", ".jpeg", ".png", ".webp"):
            raise HTTPException(status_code=400, detail="After photo must be JPG, PNG, or WEBP.")
        raw = await after_photo.read()
        if not raw:
            raise HTTPException(status_code=400, detail="Uploaded after photo is empty.")
        fname = f"after_{uuid.uuid4().hex}{ext}"
        with open(os.path.join(UPLOADS_DIR, fname), "wb") as f:
            f.write(raw)
        saved_after_url = f"/uploads/{fname}"

    if not saved_after_url or not clean_note:
        raise HTTPException(
            status_code=400,
            detail="Cannot mark Resolved without an 'after' photo and officer resolution note.",
        )

    import main as main_module
    import rewards_engine
    import schemas

    now = escalation.utc_now()
    c.after_image_url = saved_after_url
    c.officer_resolve_note = clean_note
    c.resolved_at = now
    c.escalation_status = "Resolved"
    main_module._apply_status_to_complaint(db, c, schemas.ComplaintStatus.RESOLVED, clean_note)
    if not c.master_id:
        owner = db.query(models.User).filter(models.User.email == c.citizen_email).first()
        if owner:
            pts_res = rewards_engine._cfg_int(db, "reward_pts_resolved", 25)
            rewards_engine.award_points(db, owner, pts_res, f"Complaint resolved (#{c.id})", complaint_id=c.id)
    escalation.notify(db, c.citizen_email, "COMPLAINT_RESOLVED_CONFIRM_7D", c.id)
    db.commit()
    db.refresh(c)
    return main_module.format_complaint(c, admin_user, db=db)


@router.post("/api/complaints/{complaint_id}/confirm")
def citizen_confirm_or_reopen(
    complaint_id: str,
    req: CitizenConfirmRequest,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if c.citizen_email.strip().lower() != current_user.email.strip().lower():
        raise HTTPException(status_code=403, detail="Only the complaint owner can confirm or reopen.")
    if c.status != "Resolved":
        raise HTTPException(status_code=400, detail="Complaint must be in Resolved status to confirm or reopen.")

    now = escalation.utc_now()
    confirm_days = int(float(escalation.get_config_value(db, "citizen_confirm_days", "7") or "7"))
    if c.resolved_at and now > escalation.ensure_utc(c.resolved_at) + timedelta(days=confirm_days):
        raise HTTPException(status_code=400, detail=f"The {confirm_days}-day confirmation window has expired.")

    if req.satisfied:
        import rewards_engine
        c.status = "Closed"
        db.add(models.TimelineEvent(
            complaint_id=c.id,
            step="Citizen Confirmed Resolution",
            status="completed",
            time_str=now.strftime("%d %b %H:%M UTC"),
            description="Citizen confirmed satisfaction with the resolution.",
            order_idx=len(c.timeline_events) + 1,
        ))
        if not c.master_id:
            pts_conf = rewards_engine._cfg_int(db, "reward_pts_confirmed", 10)
            rewards_engine.award_points(db, current_user, pts_conf, f"Resolution confirmed (#{c.id})", complaint_id=c.id)
        escalation.notify(db, f"L{c.current_level or 1}", "CITIZEN_CONFIRMED", c.id)
        db.commit()
        return {"success": True, "status": c.status, "currentLevel": c.current_level}

    # Not satisfied -> reopen and escalate 1 level up
    cur_lvl = c.current_level or 1
    next_obj = db.query(models.EscalationLevel).filter(models.EscalationLevel.level_no == cur_lvl + 1).first()
    to_lvl = next_obj.level_no if next_obj else cur_lvl
    reason = (req.reason or "").strip() or "Citizen marked not satisfied within 7-day confirmation window."

    if c.assigned_officer_id:
        import main as main_module
        main_module._adjust_officer_active_cases(db, c.assigned_officer_id, 1)

    c.status = "In Progress"
    c.current_level = to_lvl
    c.escalation_status = "Active"
    c.paused_at = None
    c.resolved_at = None
    c.level_deadline = escalation.compute_level_deadline(db, c.category, to_lvl, now)

    db.add(models.EscalationHistory(
        complaint_id=c.id,
        from_level=cur_lvl,
        to_level=to_lvl,
        reason=reason,
        triggered_by="citizen_reopen",
        at=now,
    ))
    db.add(models.TimelineEvent(
        complaint_id=c.id,
        step=f"Reopened by Citizen (L{to_lvl})",
        status="current",
        time_str=now.strftime("%d %b %H:%M UTC"),
        description=reason,
        order_idx=len(c.timeline_events) + 1,
    ))
    escalation.notify(db, f"L{to_lvl}", "CITIZEN_REOPENED_ESCALATED", c.id)
    db.commit()
    return _serialize_escalation(c, db)


@router.get("/api/auditor/overview")
def get_auditor_overview(
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    auditor_user: models.User = Depends(require_auditor_or_superadmin),
):
    """Read-only auditor view: all complaints, escalation history, breached list, and oldest pending list."""
    now = escalation.utc_now()
    all_rows = (
        db.query(models.Complaint)
        .filter(models.Complaint.org_id == org.id)
        .order_by(models.Complaint.created_at.asc())
        .all()
    )
    cids = [c.id for c in all_rows]
    history_rows = (
        db.query(models.EscalationHistory)
        .filter(models.EscalationHistory.complaint_id.in_(cids))
        .order_by(models.EscalationHistory.id.asc())
        .all()
    ) if cids else []
    history_by_cid = {}
    for h in history_rows:
        history_by_cid.setdefault(h.complaint_id, []).append({
            "id": h.id,
            "fromLevel": h.from_level,
            "toLevel": h.to_level,
            "reason": h.reason,
            "triggeredBy": h.triggered_by,
            "at": escalation.format_utc_iso(h.at),
        })

    def _serialize_auditor_item(c: models.Complaint) -> dict:
        created_utc = escalation.ensure_utc(c.created_at) or now
        age_hours = round(max(0.0, (now - created_utc).total_seconds() / 3600.0), 1)
        deadline_utc = escalation.ensure_utc(c.level_deadline)
        is_overdue = bool(
            deadline_utc
            and c.status not in ("Resolved", "Closed")
            and c.escalation_status == "Active"
            and now >= deadline_utc
        )
        return {
            "id": c.id,
            "title": c.title,
            "category": c.category,
            "ward": c.ward,
            "status": c.status,
            "urgency": c.urgency,
            "currentLevel": c.current_level or 1,
            "escalationStatus": c.escalation_status or "Active",
            "levelDeadline": escalation.format_utc_iso(c.level_deadline),
            "isBreached": bool(c.is_breached or is_overdue or c.escalation_status == "Escalated Outside"),
            "createdAt": escalation.format_utc_iso(created_utc),
            "ageHours": age_hours,
            "history": history_by_cid.get(c.id, []),
        }

    serialized = [_serialize_auditor_item(c) for c in all_rows]
    breached = [item for item in serialized if item["isBreached"] or item["escalationStatus"] == "Escalated Outside"]
    oldest_pending = [item for item in serialized if item["status"] not in ("Resolved", "Closed")]

    return {
        "summary": {
            "total": len(serialized),
            "active": len(oldest_pending),
            "breached": len(breached),
            "escalatedOutside": sum(1 for item in serialized if item["escalationStatus"] == "Escalated Outside"),
            "resolved": sum(1 for item in serialized if item["status"] == "Resolved"),
            "closed": sum(1 for item in serialized if item["status"] == "Closed"),
        },
        "breachedComplaints": breached,
        "oldestPendingComplaints": oldest_pending[:25],
        "allComplaints": list(reversed(serialized)),
    }


def compute_transparency_payload(
    db: Session,
    org: models.Organization,
    ward: Optional[str] = None,
    department: Optional[str] = None,
) -> dict:
    """
    Public aggregate-only transparency dashboard data scoped to a single organization.
    Never exposes citizen/officer names, emails, phones, photos, or street addresses.
    """
    now = escalation.utc_now()
    all_complaints = db.query(models.Complaint).filter(models.Complaint.org_id == org.id).all()
    levels = (
        db.query(models.EscalationLevel)
        .filter(models.EscalationLevel.org_id == org.id)
        .order_by(models.EscalationLevel.level_no.asc())
        .all()
    )
    levels_map = {lvl.level_no: lvl.designation for lvl in levels}

    all_wards = sorted({(c.ward or "Unassigned").strip() or "Unassigned" for c in all_complaints})
    all_departments = sorted({(c.category or "General").strip() or "General" for c in all_complaints})

    ward_filter = (ward or "").strip()
    dept_filter = (department or "").strip()

    filtered = []
    for c in all_complaints:
        c_ward = (c.ward or "Unassigned").strip() or "Unassigned"
        c_dept = (c.category or "General").strip() or "General"
        if ward_filter and ward_filter.lower() != "all" and c_ward.lower() != ward_filter.lower():
            continue
        if dept_filter and dept_filter.lower() != "all" and c_dept.lower() != dept_filter.lower():
            continue
        filtered.append((c, c_ward, c_dept))

    ageing_buckets = {"0-3": 0, "4-7": 0, "8-14": 0, "15+": 0}
    stuck_counts = {lvl.level_no: 0 for lvl in levels}
    ward_stats = {}
    dept_stats = {}

    total = len(filtered)
    open_count = 0
    resolved_count = 0
    overdue_count = 0
    escalated_outside_count = 0

    for c, c_ward, c_dept in filtered:
        is_open = c.status not in ("Resolved", "Closed")
        is_outside = (c.escalation_status == "Escalated Outside")
        deadline_utc = escalation.ensure_utc(c.level_deadline)
        is_overdue = bool(
            is_open
            and (
                is_outside
                or bool(c.is_breached)
                or (c.escalation_status == "Active" and deadline_utc is not None and now >= deadline_utc)
            )
        )

        if is_open:
            open_count += 1
            created_utc = escalation.ensure_utc(c.created_at) or now
            age_days = max(0.0, (now - created_utc).total_seconds() / 86400.0)
            if age_days <= 3:
                ageing_buckets["0-3"] += 1
            elif age_days <= 7:
                ageing_buckets["4-7"] += 1
            elif age_days <= 14:
                ageing_buckets["8-14"] += 1
            else:
                ageing_buckets["15+"] += 1

            lvl_no = c.current_level or 1
            stuck_counts[lvl_no] = stuck_counts.get(lvl_no, 0) + 1
        else:
            resolved_count += 1

        if is_overdue:
            overdue_count += 1
        if is_outside:
            escalated_outside_count += 1

        for bucket_map, key_val, field_name in (
            (ward_stats, c_ward, "ward"),
            (dept_stats, c_dept, "department"),
        ):
            if key_val not in bucket_map:
                bucket_map[key_val] = {
                    field_name: key_val,
                    "total": 0,
                    "open": 0,
                    "resolved": 0,
                    "overdue": 0,
                    "escalatedOutside": 0,
                }
            row = bucket_map[key_val]
            row["total"] += 1
            if is_open:
                row["open"] += 1
            else:
                row["resolved"] += 1
            if is_overdue:
                row["overdue"] += 1
            if is_outside:
                row["escalatedOutside"] += 1

    stuck_by_level = [
        {
            "levelNo": lvl_no,
            "designation": levels_map.get(lvl_no, f"Level {lvl_no}"),
            "count": count,
        }
        for lvl_no, count in sorted(stuck_counts.items())
    ]

    return {
        "summary": {
            "total": total,
            "open": open_count,
            "resolved": resolved_count,
            "overdue": overdue_count,
            "escalatedOutside": escalated_outside_count,
        },
        "ageingBuckets": [
            {"bucket": "0-3", "label": "0-3 days", "count": ageing_buckets["0-3"]},
            {"bucket": "4-7", "label": "4-7 days", "count": ageing_buckets["4-7"]},
            {"bucket": "8-14", "label": "8-14 days", "count": ageing_buckets["8-14"]},
            {"bucket": "15+", "label": "15+ days", "count": ageing_buckets["15+"]},
        ],
        "stuckByLevel": stuck_by_level,
        "byWard": sorted(ward_stats.values(), key=lambda x: (-x["open"], x["ward"])),
        "byDepartment": sorted(dept_stats.values(), key=lambda x: (-x["open"], x["department"])),
        "filters": {
            "wards": all_wards,
            "departments": all_departments,
        },
        "cityOfficialHandle": escalation.get_config_value(db, "city_official_handle", "@FixMyCityDesk"),
        "generatedAt": escalation.format_utc_iso(now),
    }


@router.get("/api/public/transparency")
def get_public_transparency(
    ward: Optional[str] = None,
    department: Optional[str] = None,
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
):
    return compute_transparency_payload(db=db, org=org, ward=ward, department=department)
