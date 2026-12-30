from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

import escalation
import models
import rewards_engine
import tenancy
from auth_utils import get_current_user
from database import get_db

router = APIRouter(tags=["Recognition Rewards"])


def _build_user_rewards_payload(db: Session, user: models.User, org_id: Optional[str] = None) -> dict:
    rewards_engine.evaluate_badges_and_cosmetics(db, user)
    db.commit()

    balance = rewards_engine.get_ledger_balance(db, user.id)
    level_info = rewards_engine.get_level_info(db, balance)
    streak = rewards_engine.compute_user_streak(db, user.id)

    cq = db.query(models.Complaint).filter(models.Complaint.citizen_email == user.email)
    if org_id:
        cq = cq.filter(models.Complaint.org_id == org_id)
    my_complaints = cq.all()
    valid_reports = [c for c in my_complaints if c.master_id is None]
    resolved_count = sum(1 for c in valid_reports if c.status in ("Resolved", "Closed"))
    upvotes_received = sum(int(c.upvotes or 0) for c in valid_reports)

    earned_badges = {
        ub.badge_id: ub.awarded_at
        for ub in db.query(models.UserBadge).filter(models.UserBadge.user_id == user.id).all()
    }
    badges = [
        {
            "id": b.id,
            "slug": b.slug,
            "title": b.title,
            "description": b.description,
            "icon": b.icon,
            "threshold": b.threshold,
            "earned": b.id in earned_badges,
            "awardedAt": escalation.format_utc_iso(earned_badges[b.id]) if b.id in earned_badges else None,
        }
        for b in db.query(models.RewardBadge).all()
    ]

    unlocked_cos = {
        uc.cosmetic_id: uc.unlocked_at
        for uc in db.query(models.UserCosmetic).filter(models.UserCosmetic.user_id == user.id).all()
    }
    cosmetics = [
        {
            "id": c.id,
            "title": c.title,
            "kind": c.kind,
            "description": c.description,
            "minPoints": c.min_points,
            "badgeColor": c.badge_color,
            "unlocked": c.id in unlocked_cos,
            "equipped": user.active_cosmetic_id == c.id,
        }
        for c in db.query(models.RewardCosmetic).order_by(models.RewardCosmetic.min_points.asc()).all()
    ]

    ledger_rows = (
        db.query(models.PointsLedger)
        .filter(models.PointsLedger.user_id == user.id)
        .order_by(models.PointsLedger.id.desc())
        .limit(25)
        .all()
    )

    return {
        "balance": balance,
        "level": level_info["level"],
        "nextLevel": level_info["nextLevel"],
        "nextLevelMinPoints": level_info["nextLevelMinPoints"],
        "progressPercent": level_info["progressPercent"],
        "streak": streak,
        "impact": {
            "totalReports": len(valid_reports),
            "resolvedCount": resolved_count,
            "upvotesReceived": upvotes_received,
        },
        "badges": badges,
        "cosmetics": cosmetics,
        "activeCosmeticId": user.active_cosmetic_id,
        "leaderboardOptIn": bool(user.leaderboard_opt_in),
        "leaderboardNickname": user.leaderboard_nickname or "",
        "ledger": [
            {
                "id": r.id,
                "points": r.points,
                "reason": r.reason,
                "complaintId": r.complaint_id,
                "createdAt": escalation.format_utc_iso(r.created_at),
            }
            for r in ledger_rows
        ],
    }


@router.get("/api/rewards/me")
def get_my_recognition_rewards(
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return _build_user_rewards_payload(db, current_user, org_id=org.id)


@router.post("/api/rewards/cosmetics/{cosmetic_id}/equip")
def equip_cosmetic(
    cosmetic_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    rewards_engine.evaluate_badges_and_cosmetics(db, current_user)
    db.flush()
    unlocked = (
        db.query(models.UserCosmetic)
        .filter(
            models.UserCosmetic.user_id == current_user.id,
            models.UserCosmetic.cosmetic_id == cosmetic_id,
        )
        .first()
    )
    if not unlocked:
        raise HTTPException(status_code=403, detail="Cosmetic not unlocked yet.")
    current_user.active_cosmetic_id = cosmetic_id
    db.commit()
    return {"success": True, "activeCosmeticId": cosmetic_id}


@router.get("/api/public/leaderboard")
def get_public_leaderboard(
    ward: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Public opt-in leaderboard: exposes ONLY nickname, ward, points (from ledger), and level."""
    q = db.query(models.User).filter(models.User.leaderboard_opt_in == True)
    ward_clean = (ward or "").strip()
    if ward_clean and ward_clean.lower() != "all":
        q = q.filter(models.User.ward == ward_clean)
    users = q.all()

    entries = []
    for u in users:
        bal = rewards_engine.get_ledger_balance(db, u.id)
        lvl = rewards_engine.get_level_info(db, bal)["level"]
        nickname = (u.leaderboard_nickname or "").strip() or f"Citizen-{u.id[-4:].upper()}"
        entries.append({
            "nickname": nickname,
            "ward": u.ward,
            "points": bal,
            "level": lvl,
            "activeCosmeticId": u.active_cosmetic_id,
        })

    entries.sort(key=lambda x: (-x["points"], x["nickname"]))
    return {"entries": entries[:50]}


@router.get("/api/rewards/certificate")
def download_civic_certificate(
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    payload = _build_user_rewards_payload(db, current_user, org_id=org.id)
    pdf_bytes = rewards_engine.build_certificate_pdf(
        user=current_user,
        level=payload["level"],
        impact=payload["impact"],
        balance=payload["balance"],
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="civic-contributor-certificate.pdf"',
            "Cache-Control": "no-store",
        },
    )
