from datetime import datetime, timedelta, timezone
import re
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, inspect, text
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

import models
import payments
import schemas
from auth_utils import get_current_user, require_admin
from database import Base, SessionLocal, engine, get_db

router = APIRouter(tags=["Compensation"])

OFFER_EXPIRY_DAYS = 7

# Statutory compensation entitlement (INR) determined strictly on server by complaint urgency
STATUTORY_AMOUNT_BY_URGENCY = {
    "critical": 500,
    "high": 300,
    "medium": 200,
    "low": 200,
}

SLA_HOURS_BY_CATEGORY = {
    "garbage": 24,
    "roads": 48,
    "drainage": 24,
    "streetlights": 24,
    "water supply": 12,
    "water": 12,
}


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _format_utc_iso(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    return _ensure_utc(dt).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse_utc_timestamp(value: Optional[str]) -> Optional[datetime]:
    raw = (value or "").strip()
    if not raw:
        return None
    try:
        iso_candidate = raw[:-1] + "+00:00" if raw.endswith("Z") else raw
        return _ensure_utc(datetime.fromisoformat(iso_candidate))
    except ValueError:
        pass
    for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(raw, fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


def _parse_amount_inr(amount_str: Optional[str]) -> int:
    digits = re.sub(r"[^\d]", "", amount_str or "")
    if digits:
        val = int(digits)
        if val > 0:
            return val
    return 200


def compute_statutory_amount_inr(c: models.Complaint) -> int:
    urgency_key = (c.urgency or "Medium").strip().lower()
    return STATUTORY_AMOUNT_BY_URGENCY.get(urgency_key, 200)


def compute_reward_points(amount_inr: int) -> int:
    return max(50, int(amount_inr) // 4)


def is_complaint_sla_breached(c: models.Complaint) -> bool:
    if c.is_breached:
        return True
    if c.status == "Resolved":
        return False
    created_at_utc = _ensure_utc(c.created_at)
    sla_limit_utc = _parse_utc_timestamp(c.sla_deadline)
    if sla_limit_utc is None and created_at_utc is not None:
        sla_hours = SLA_HOURS_BY_CATEGORY.get((c.category or "").lower().strip(), 48)
        sla_limit_utc = created_at_utc + timedelta(hours=sla_hours)
    return sla_limit_utc is not None and _utc_now() > sla_limit_utc


def ensure_compensation_schema_migrations():
    """Safely migrate existing compensation_records rows and create audit/ward tables without deleting data."""
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    dt_tz_type = "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "DATETIME"
    with engine.begin() as conn:
        cols = {col["name"] for col in inspector.get_columns("compensation_records")}
        migrations = [
            ("amount_inr", "INTEGER DEFAULT 200 NOT NULL"),
            ("status", "TEXT DEFAULT 'Paid' NOT NULL"),
            ("chosen_option", "TEXT"),
            ("chosen_at", dt_tz_type),
            ("offered_at", dt_tz_type),
            ("expires_at", dt_tz_type),
            ("payout_id", "TEXT"),
            ("masked_upi_id", "TEXT"),
            ("points_awarded", "INTEGER"),
            ("donation_ward", "TEXT"),
            ("failure_reason", "TEXT"),
            ("created_at", dt_tz_type),
        ]
        for col_name, col_def in migrations:
            if col_name not in cols:
                conn.execute(text(f"ALTER TABLE compensation_records ADD COLUMN {col_name} {col_def}"))

        rows = conn.execute(text("SELECT id, amount, amount_inr FROM compensation_records")).fetchall()
        for row_id, amount_str, amount_inr in rows:
            parsed = _parse_amount_inr(amount_str)
            if not amount_inr or (amount_str and parsed != amount_inr):
                conn.execute(
                    text("UPDATE compensation_records SET amount_inr = :amt WHERE id = :rid"),
                    {"amt": parsed, "rid": row_id},
                )


# Call safely on module import
ensure_compensation_schema_migrations()


class OfferCompensationRequest(BaseModel):
    reason: Optional[str] = "Statutory SLA turnaround target exceeded"
    amount_inr: Optional[int] = None
    type: Optional[str] = None  # Accepted for backward-compat payload tolerance; server controls workflow


class ChooseCompensationRequest(BaseModel):
    option: Literal["points", "payout", "donate"]
    upi_id: Optional[str] = None


def on_compensation_status_notification_hook(
    complaint: models.Complaint,
    comp: models.CompensationRecord,
    old_status: Optional[str],
    new_status: str,
    message: str,
) -> None:
    """Extension hook for external notification/email systems (e.g. Ash's notification module)."""
    # Intentionally decoupled: external notification service can subscribe/hook here later.
    _ = (complaint.id, comp.id, old_status, new_status, message)


def notify_compensation_status_change(
    db: Session,
    complaint: models.Complaint,
    comp: models.CompensationRecord,
    old_status: Optional[str],
    new_status: str,
    timeline_message: str,
) -> None:
    """Append complaint timeline update entry and invoke notification hook on status change."""
    db.add(
        models.ComplaintUpdate(
            complaint_id=complaint.id,
            title=timeline_message,
            time_str="Just now",
            icon="award",
        )
    )
    on_compensation_status_notification_hook(complaint, comp, old_status, new_status, timeline_message)


def _record_audit(
    db: Session,
    comp: models.CompensationRecord,
    *,
    actor_id: Optional[str],
    actor_email: str,
    actor_role: str,
    action: str,
    old_status: Optional[str],
    new_status: str,
    details: str,
) -> None:
    db.add(
        models.CompensationAuditLog(
            compensation_id=comp.id,
            complaint_id=comp.complaint_id,
            actor_id=actor_id,
            actor_email=actor_email,
            actor_role=actor_role,
            action=action,
            old_status=old_status,
            new_status=new_status,
            details=details,
            created_at=_utc_now(),
        )
    )


def _expire_if_past_deadline(db: Session, comp: models.CompensationRecord, complaint: Optional[models.Complaint] = None) -> bool:
    if comp.status != "Offered" or not comp.expires_at:
        return False
    exp_utc = _ensure_utc(comp.expires_at)
    if exp_utc is not None and _utc_now() >= exp_utc:
        old_status = comp.status
        comp.status = "Expired"
        comp.comp_type = "Offer Expired (7-day window elapsed)"
        _record_audit(
            db,
            comp,
            actor_id=None,
            actor_email="system@fixmycity.org",
            actor_role="System",
            action="OFFER_EXPIRED",
            old_status=old_status,
            new_status="Expired",
            details="7-day citizen selection window expired.",
        )
        c_obj = complaint or comp.complaint
        if c_obj is not None:
            notify_compensation_status_change(
                db,
                c_obj,
                comp,
                old_status,
                "Expired",
                f"Compensation offer {comp.amount} expired after 7 days without selection",
            )
        return True
    return False


def _serialize_compensation(comp: models.CompensationRecord, include_audit: bool = True) -> dict:
    c = comp.complaint
    amt_inr = comp.amount_inr or _parse_amount_inr(comp.amount)
    audit_rows = sorted(comp.audit_logs, key=lambda a: a.id) if include_audit and comp.audit_logs else []
    masked_upi = comp.masked_upi_id
    return {
        "id": comp.id,
        "complaintId": comp.complaint_id,
        "complaintTitle": c.title if c else "",
        "category": c.category if c else "",
        "ward": c.ward if c else "",
        "citizenName": c.citizen_name if c else "",
        "citizenEmail": comp.citizen_email,
        "amount": comp.amount,
        "amountInr": amt_inr,
        "pointsEquivalent": compute_reward_points(amt_inr),
        "type": comp.comp_type,
        "reason": comp.reason,
        "date": comp.date_credited or (_format_utc_iso(comp.created_at) or ""),
        "status": comp.status,
        "chosenOption": comp.chosen_option,
        "chosenAt": _format_utc_iso(comp.chosen_at),
        "offeredAt": _format_utc_iso(comp.offered_at or comp.created_at),
        "expiresAt": _format_utc_iso(comp.expires_at),
        "payoutId": comp.payout_id,
        "maskedUpiId": masked_upi,
        "pointsAwarded": comp.points_awarded,
        "donationWard": comp.donation_ward,
        "failureReason": comp.failure_reason,
        "auditLogs": [
            {
                "id": a.id,
                "action": a.action,
                "oldStatus": a.old_status,
                "newStatus": a.new_status,
                "actorEmail": a.actor_email,
                "actorRole": a.actor_role,
                "details": a.details,
                "createdAt": _format_utc_iso(a.created_at),
            }
            for a in audit_rows
        ],
    }


def _find_compensation_by_identifier(
    db: Session,
    identifier: str,
    for_update: bool = False,
) -> Optional[models.CompensationRecord]:
    raw = (identifier or "").strip()
    if raw.isdigit():
        q = db.query(models.CompensationRecord).filter(models.CompensationRecord.id == int(raw))
        rec = q.with_for_update().first() if for_update else q.first()
        if rec:
            return rec
    q2 = db.query(models.CompensationRecord).filter(models.CompensationRecord.complaint_id == raw.upper())
    return q2.with_for_update().first() if for_update else q2.first()


def _create_or_reissue_offer(
    complaint_id: str,
    reason_text: Optional[str],
    db: Session,
    admin_user: models.User,
    custom_amount_inr: Optional[int] = None,
) -> models.CompensationRecord:
    db.rollback()
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    max_attempts = 5 if is_sqlite else 1

    clean_reason = (reason_text or "").strip() or "Citizen Charter SLA Deadline Exceeded"

    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))

            cq = db.query(models.Complaint).filter(models.Complaint.id == complaint_id.upper())
            c = cq.first() if is_sqlite else cq.with_for_update().first()
            if not c:
                db.rollback()
                raise HTTPException(status_code=404, detail="Complaint not found")

            existing = (
                db.query(models.CompensationRecord)
                .filter(models.CompensationRecord.complaint_id == c.id)
                .first()
            )
            if existing:
                _expire_if_past_deadline(db, existing, c)
                if existing.status not in ("Expired", "Failed"):
                    db.rollback()
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=f"Compensation has already been offered ({existing.status}) for this complaint.",
                    )

            if is_complaint_sla_breached(c):
                c.is_breached = True
            now_utc = _utc_now()
            expires_utc = now_utc + timedelta(days=OFFER_EXPIRY_DAYS)
            if custom_amount_inr is not None:
                if custom_amount_inr < 50 or custom_amount_inr > 50000:
                    db.rollback()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Compensation amount must be between ₹50 and ₹50,000.",
                    )
                amount_inr = int(custom_amount_inr)
            else:
                amount_inr = compute_statutory_amount_inr(c)
            amount_display = f"₹{amount_inr}"

            if existing and existing.status in ("Expired", "Failed"):
                old_status = existing.status
                existing.amount = amount_display
                existing.amount_inr = amount_inr
                existing.comp_type = "Citizen Choice Pending"
                existing.reason = clean_reason
                existing.status = "Offered"
                existing.chosen_option = None
                existing.chosen_at = None
                existing.offered_at = now_utc
                existing.expires_at = expires_utc
                existing.payout_id = None
                existing.masked_upi_id = None
                existing.points_awarded = None
                existing.donation_ward = None
                existing.failure_reason = None
                existing.date_credited = ""
                comp_rec = existing
                action_name = "OFFER_REISSUED"
            else:
                old_status = None
                comp_rec = models.CompensationRecord(
                    complaint_id=c.id,
                    citizen_email=c.citizen_email,
                    amount=amount_display,
                    amount_inr=amount_inr,
                    comp_type="Citizen Choice Pending",
                    reason=clean_reason,
                    date_credited="",
                    status="Offered",
                    offered_at=now_utc,
                    expires_at=expires_utc,
                    created_at=now_utc,
                )
                db.add(comp_rec)
                db.flush()
                action_name = "OFFER_APPROVED"

            _record_audit(
                db,
                comp_rec,
                actor_id=admin_user.id,
                actor_email=admin_user.email,
                actor_role="Admin",
                action=action_name,
                old_status=old_status,
                new_status="Offered",
                details=f"Server statutory amount {amount_display} offered for 7 days ({clean_reason}).",
            )
            notify_compensation_status_change(
                db,
                c,
                comp_rec,
                old_status,
                "Offered",
                f"Statutory compensation offer {amount_display} approved — citizen may choose payout option within 7 days",
            )

            db.commit()
            db.refresh(comp_rec)
            return comp_rec
        except HTTPException:
            raise
        except IntegrityError as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Compensation has already been offered for this complaint.",
            ) from exc
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                import time
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Compensation service is temporarily busy. Please retry.",
            ) from exc


@router.get("/api/compensation/mine")
def list_my_compensation_offers(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    rows = (
        db.query(models.CompensationRecord)
        .filter(func.lower(models.CompensationRecord.citizen_email) == current_user.email.strip().lower())
        .order_by(models.CompensationRecord.id.desc())
        .all()
    )
    changed = False
    for comp in rows:
        if _expire_if_past_deadline(db, comp):
            changed = True
    if changed:
        db.commit()
        for comp in rows:
            db.refresh(comp)

    return [_serialize_compensation(comp) for comp in rows]


@router.post("/api/compensation/{comp_id}/choose")
def choose_compensation_option(
    comp_id: str,
    req: ChooseCompensationRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    clean_upi = None
    if req.option == "payout":
        try:
            clean_upi = payments.validate_upi_id(req.upi_id or "")
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db.rollback()
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    max_attempts = 5 if is_sqlite else 1

    comp_numeric_id = None
    complaint_id_str = None
    citizen_name = current_user.name
    citizen_email = current_user.email
    amount_inr = 0

    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))

            comp = _find_compensation_by_identifier(db, comp_id, for_update=not is_sqlite)
            if not comp or not comp.complaint:
                db.rollback()
                raise HTTPException(status_code=404, detail="Compensation offer not found")

            c = comp.complaint
            is_owner = bool(
                current_user.role == "Citizen"
                and c.citizen_email
                and c.citizen_email.strip().lower() == current_user.email.strip().lower()
            )
            if not is_owner:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the citizen who owns this complaint can choose a compensation option.",
                )

            if _expire_if_past_deadline(db, comp, c):
                db.commit()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="This compensation offer has expired after 7 days. Request a re-offer from admin.",
                )

            if comp.status != "Offered" or comp.chosen_option is not None or comp.chosen_at is not None:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Compensation option already chosen (current status: {comp.status}).",
                )

            now_utc = _utc_now()
            amount_inr = comp.amount_inr or compute_statutory_amount_inr(c)
            comp.amount_inr = amount_inr
            comp.amount = f"₹{amount_inr}"
            comp.chosen_option = req.option
            comp.chosen_at = now_utc

            if req.option == "points":
                pts = compute_reward_points(amount_inr)
                comp.status = "Chosen"
                _record_audit(
                    db,
                    comp,
                    actor_id=current_user.id,
                    actor_email=current_user.email,
                    actor_role="Citizen",
                    action="CITIZEN_CHOSE_POINTS",
                    old_status="Offered",
                    new_status="Chosen",
                    details=f"Citizen selected Reward Points (+{pts} pts for {comp.amount}).",
                )
                comp.status = "Processing"
                _record_audit(
                    db,
                    comp,
                    actor_id=current_user.id,
                    actor_email=current_user.email,
                    actor_role="System",
                    action="POINTS_CREDIT_PROCESSING",
                    old_status="Chosen",
                    new_status="Processing",
                    details=f"Crediting +{pts} reward points to citizen balance.",
                )

                db.query(models.User).filter(
                    models.User.id == current_user.id,
                    models.User.role == "Citizen",
                ).update(
                    {models.User.points_balance: func.coalesce(models.User.points_balance, 0) + pts},
                    synchronize_session=False,
                )

                comp.status = "Paid"
                comp.points_awarded = pts
                comp.comp_type = f"Reward Points (+{pts} pts)"
                comp.date_credited = now_utc.strftime("%Y-%m-%d")
                _record_audit(
                    db,
                    comp,
                    actor_id=current_user.id,
                    actor_email=current_user.email,
                    actor_role="System",
                    action="COMPENSATION_PAID",
                    old_status="Processing",
                    new_status="Paid",
                    details=f"Credited +{pts} civic reward points immediately.",
                )
                notify_compensation_status_change(
                    db,
                    c,
                    comp,
                    "Offered",
                    "Paid",
                    f"Citizen chose Reward Points: +{pts} civic points credited",
                )
                db.commit()
                db.refresh(comp)
                updated_user = db.query(models.User).filter(models.User.id == current_user.id).first()
                res = _serialize_compensation(comp)
                res["newPointsBalance"] = updated_user.points_balance if updated_user else None
                return res

            if req.option == "donate":
                target_ward = c.ward or "City General Fund"
                comp.status = "Chosen"
                _record_audit(
                    db,
                    comp,
                    actor_id=current_user.id,
                    actor_email=current_user.email,
                    actor_role="Citizen",
                    action="CITIZEN_CHOSE_DONATE",
                    old_status="Offered",
                    new_status="Chosen",
                    details=f"Citizen selected Ward Civic Fund donation for {target_ward} ({comp.amount}).",
                )
                comp.status = "Processing"
                _record_audit(
                    db,
                    comp,
                    actor_id=current_user.id,
                    actor_email=current_user.email,
                    actor_role="System",
                    action="WARD_DONATION_PROCESSING",
                    old_status="Chosen",
                    new_status="Processing",
                    details=f"Recording {comp.amount} contribution into {target_ward} civic fund.",
                )

                fund = db.query(models.WardCivicFund).filter(models.WardCivicFund.ward == target_ward).first()
                if not fund:
                    fund = models.WardCivicFund(
                        ward=target_ward,
                        total_donated_inr=amount_inr,
                        donations_count=1,
                        updated_at=now_utc,
                    )
                    db.add(fund)
                else:
                    fund.total_donated_inr = (fund.total_donated_inr or 0) + amount_inr
                    fund.donations_count = (fund.donations_count or 0) + 1
                    fund.updated_at = now_utc

                comp.status = "Paid"
                comp.donation_ward = target_ward
                comp.comp_type = f"Ward Fund Donation ({target_ward})"
                comp.date_credited = now_utc.strftime("%Y-%m-%d")
                _record_audit(
                    db,
                    comp,
                    actor_id=current_user.id,
                    actor_email=current_user.email,
                    actor_role="System",
                    action="COMPENSATION_PAID",
                    old_status="Processing",
                    new_status="Paid",
                    details=f"Recorded {comp.amount} donation to {target_ward} Civic Fund.",
                )
                notify_compensation_status_change(
                    db,
                    c,
                    comp,
                    "Offered",
                    "Paid",
                    f"Citizen donated {comp.amount} compensation to {target_ward} Civic Fund",
                )
                db.commit()
                db.refresh(comp)
                return _serialize_compensation(comp)

            # Option == "payout": lock & transition to Processing BEFORE external payment gateway HTTP call
            masked_upi = payments.mask_upi_id(clean_upi)
            comp.masked_upi_id = masked_upi
            comp.comp_type = f"Bank/UPI Payout ({masked_upi})"
            comp.status = "Chosen"
            _record_audit(
                db,
                comp,
                actor_id=current_user.id,
                actor_email=current_user.email,
                actor_role="Citizen",
                action="CITIZEN_CHOSE_PAYOUT",
                old_status="Offered",
                new_status="Chosen",
                details=f"Citizen selected Bank/UPI payout to {masked_upi} ({comp.amount}).",
            )
            comp.status = "Processing"
            _record_audit(
                db,
                comp,
                actor_id=current_user.id,
                actor_email=current_user.email,
                actor_role="System",
                action="PAYOUT_GATEWAY_PROCESSING",
                old_status="Chosen",
                new_status="Processing",
                details=f"Initiating Razorpay payout of {comp.amount} to {masked_upi}.",
            )
            notify_compensation_status_change(
                db,
                c,
                comp,
                "Offered",
                "Processing",
                f"Citizen chose Bank/UPI payout ({masked_upi}) — payment gateway processing",
            )
            db.commit()
            comp_numeric_id = comp.id
            complaint_id_str = c.id
            break
        except HTTPException:
            raise
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                import time
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Compensation service is temporarily busy. Please retry.",
            ) from exc

    # Execute Razorpay gateway call outside DB write lock
    payout_res = payments.initiate_upi_payout(
        comp_id=comp_numeric_id,
        complaint_id=complaint_id_str,
        amount_inr=amount_inr,
        upi_id=clean_upi,
        citizen_name=citizen_name,
        citizen_email=citizen_email,
    )

    # Record final gateway outcome (Paid or Failed) atomically
    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))

            comp = db.query(models.CompensationRecord).filter(models.CompensationRecord.id == comp_numeric_id).first()
            c = comp.complaint
            now_utc = _utc_now()
            if payout_res.success and payout_res.payout_id:
                comp.status = "Paid"
                comp.payout_id = payout_res.payout_id
                comp.date_credited = now_utc.strftime("%Y-%m-%d")
                comp.failure_reason = None
                _record_audit(
                    db,
                    comp,
                    actor_id=current_user.id,
                    actor_email=current_user.email,
                    actor_role="System",
                    action="PAYOUT_GATEWAY_PAID",
                    old_status="Processing",
                    new_status="Paid",
                    details=f"Razorpay reference {payout_res.payout_id} ({payout_res.gateway_status}).",
                )
                notify_compensation_status_change(
                    db,
                    c,
                    comp,
                    "Processing",
                    "Paid",
                    f"Bank/UPI payout {comp.amount} completed (Ref: {payout_res.payout_id})",
                )
                db.commit()
                db.refresh(comp)
                res_payload = _serialize_compensation(comp)
                res_payload["paymentUrl"] = payout_res.payment_url
                res_payload["razorpayKeyId"] = payout_res.razorpay_key_id
                res_payload["amountPaise"] = payout_res.amount_paise
                return res_payload

            comp.status = "Failed"
            comp.failure_reason = payout_res.error or "Payment gateway failed."
            _record_audit(
                db,
                comp,
                actor_id=current_user.id,
                actor_email=current_user.email,
                actor_role="System",
                action="PAYOUT_GATEWAY_FAILED",
                old_status="Processing",
                new_status="Failed",
                details=comp.failure_reason,
            )
            notify_compensation_status_change(
                db,
                c,
                comp,
                "Processing",
                "Failed",
                f"Bank/UPI payout {comp.amount} failed: {comp.failure_reason}",
            )
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Payout failed at payment gateway: {comp.failure_reason}",
            )
        except HTTPException:
            raise
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                import time
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to save payout result. Please contact support.",
            ) from exc


@router.get("/api/admin/compensation")
def list_admin_compensations(
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    rows = db.query(models.CompensationRecord).order_by(models.CompensationRecord.id.desc()).all()
    changed = False
    for comp in rows:
        if _expire_if_past_deadline(db, comp):
            changed = True
    if changed:
        db.commit()
        for comp in rows:
            db.refresh(comp)

    ward_funds = db.query(models.WardCivicFund).order_by(models.WardCivicFund.total_donated_inr.desc()).all()
    serialized_offers = [_serialize_compensation(comp) for comp in rows]

    total_paid_inr = sum(o["amountInr"] for o in serialized_offers if o["status"] == "Paid")
    total_offered_inr = sum(
        o["amountInr"] for o in serialized_offers if o["status"] in ("Offered", "Chosen", "Processing")
    )
    total_disbursed_cash_inr = sum(
        o["amountInr"] for o in serialized_offers if o["status"] == "Paid" and o.get("chosenOption") == "payout"
    )
    total_donated_inr = sum(
        o["amountInr"] for o in serialized_offers if o["status"] == "Paid" and o.get("chosenOption") == "donate"
    )
    total_points_value_inr = sum(
        o["amountInr"] for o in serialized_offers if o["status"] == "Paid" and o.get("chosenOption") == "points"
    )
    total_offered = sum(1 for o in serialized_offers if o["status"] == "Offered")
    total_paid = sum(1 for o in serialized_offers if o["status"] == "Paid")
    total_expired = sum(1 for o in serialized_offers if o["status"] == "Expired")
    total_failed = sum(1 for o in serialized_offers if o["status"] == "Failed")

    return {
        "offers": serialized_offers,
        "wardFunds": [
            {
                "ward": wf.ward,
                "totalDonatedInr": wf.total_donated_inr,
                "donationsCount": wf.donations_count,
                "updatedAt": _format_utc_iso(wf.updated_at),
            }
            for wf in ward_funds
        ],
        "summary": {
            "totalOffers": len(serialized_offers),
            "offeredCount": total_offered,
            "paidCount": total_paid,
            "expiredCount": total_expired,
            "failedCount": total_failed,
            "totalPaidInr": total_paid_inr,
            "totalOfferedInr": total_offered_inr,
            "totalDisbursedCashInr": total_disbursed_cash_inr,
            "totalDonatedInr": total_donated_inr,
            "totalPointsValueInr": total_points_value_inr,
        },
    }


@router.post("/api/admin/compensation/{complaint_id}/offer")
@router.post("/api/admin/compensation/{complaint_id}/approve")
def admin_offer_compensation(
    complaint_id: str,
    req: Optional[OfferCompensationRequest] = None,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    reason = req.reason if req else None
    amount_inr = req.amount_inr if req else None
    comp = _create_or_reissue_offer(complaint_id, reason, db, admin_user, custom_amount_inr=amount_inr)
    return {
        "success": True,
        "offer": _serialize_compensation(comp),
    }


@router.post("/api/complaints/{complaint_id}/compensate")
def offer_compensation_compat(
    complaint_id: str,
    req: Optional[OfferCompensationRequest] = None,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    """Approve & offer statutory SLA compensation for a breached complaint (returns updated complaint view)."""
    reason = req.reason if req else None
    amount_inr = req.amount_inr if req else None
    comp = _create_or_reissue_offer(complaint_id, reason, db, admin_user, custom_amount_inr=amount_inr)
    import main as main_module
    c = db.query(models.Complaint).filter(models.Complaint.id == comp.complaint_id).first()
    return main_module.format_complaint(c, admin_user, db=db)
