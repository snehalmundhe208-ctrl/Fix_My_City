import asyncio
from collections import defaultdict, deque
from datetime import datetime, timezone
import threading
import time
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

import auth_utils
from database import get_db
from image_validation import validate_and_sanitize_image_bytes
import models
import schemas
import tenancy
import vision

router = APIRouter(tags=["AI Photo Classification"])

RATE_LIMIT_MAX_REQUESTS = 10
RATE_LIMIT_WINDOW_SECONDS = 60.0
_RATE_LIMIT_LOCK = threading.Lock()
_USER_REQUEST_TIMESTAMPS: dict[str, deque[float]] = defaultdict(deque)

_FALLBACK_CATEGORIES = ["Garbage", "Roads", "Drainage", "Water Supply", "Streetlights", "Other"]


def reset_rate_limiter() -> None:
    """Clear per-user rate-limit state (used in automated tests)."""
    with _RATE_LIMIT_LOCK:
        _USER_REQUEST_TIMESTAMPS.clear()


def _enforce_user_rate_limit(user_id: str) -> None:
    now = time.monotonic()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    with _RATE_LIMIT_LOCK:
        bucket = _USER_REQUEST_TIMESTAMPS[user_id]
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= RATE_LIMIT_MAX_REQUESTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Maximum 10 AI photo classifications per minute.",
            )
        bucket.append(now)


@router.get("/api/ai/photo-status")
def get_ai_photo_status():
    provider = vision.get_vision_provider()
    return {
        "enabled": provider is not None,
        "provider": provider.provider_name if provider is not None else None,
    }


@router.post("/api/ai/classify-photo", response_model=schemas.AiPhotoClassifyResponse)
async def classify_photo_issue(
    photo: UploadFile = File(...),
    current_user: models.User = Depends(auth_utils.get_current_user),
    db: Session = Depends(get_db),
    org: models.Organization = Depends(tenancy.get_current_org),
):
    _enforce_user_rate_limit(current_user.id)

    provider = vision.get_vision_provider()
    if provider is None:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "enabled": False,
                "detail": "AI photo classification is disabled because VISION_API_KEY is not configured.",
            },
        )

    clean_bytes, _verified_format, canonical_mime = await validate_and_sanitize_image_bytes(photo)

    db_categories = [
        row[0]
        for row in (
            db.query(models.ServiceCategory.name)
            .filter(models.ServiceCategory.org_id == org.id)
            .order_by(models.ServiceCategory.id.asc())
            .all()
        )
        if row and row[0]
    ]
    allowed_categories = db_categories or list(_FALLBACK_CATEGORIES)

    try:
        result = await asyncio.to_thread(
            provider.classify_photo, clean_bytes, canonical_mime, allowed_categories
        )
    except vision.VisionProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI photo classification failed: {exc}",
        ) from exc
    finally:
        # Ensure photo bytes are never kept or logged beyond provider inference
        del clean_bytes

    uncertain = result.confidence < 0.7
    log_id = f"ai-{uuid.uuid4().hex[:16]}"
    log_entry = models.AiPhotoClassificationLog(
        id=log_id,
        org_id=org.id,
        user_id=current_user.id,
        suggested_category=result.category,
        confidence=result.confidence,
        suggested_urgency=result.urgency,
        suggested_description=result.description,
        reason=result.reason,
        uncertain=uncertain,
        accepted=None,
    )
    db.add(log_entry)
    db.commit()

    return schemas.AiPhotoClassifyResponse(
        enabled=True,
        logId=log_id,
        category=result.category,
        confidence=result.confidence,
        urgency=result.urgency,
        description=result.description,
        reason=result.reason,
        uncertain=uncertain,
    )


@router.post("/api/ai/classify-photo/{log_id}/feedback", response_model=schemas.AiPhotoFeedbackResponse)
def record_ai_photo_feedback(
    log_id: str,
    payload: schemas.AiPhotoFeedbackRequest,
    current_user: models.User = Depends(auth_utils.get_current_user),
    db: Session = Depends(get_db),
    org: models.Organization = Depends(tenancy.get_current_org),
):
    entry = (
        db.query(models.AiPhotoClassificationLog)
        .filter(
            models.AiPhotoClassificationLog.id == log_id,
            models.AiPhotoClassificationLog.user_id == current_user.id,
            models.AiPhotoClassificationLog.org_id == org.id,
        )
        .first()
    )
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI classification log entry not found.",
        )

    entry.accepted = bool(payload.accepted)
    entry.final_category = payload.finalCategory.strip() if isinstance(payload.finalCategory, str) and payload.finalCategory.strip() else None
    entry.decided_at = datetime.now(timezone.utc)
    db.commit()

    return schemas.AiPhotoFeedbackResponse(
        ok=True,
        logId=entry.id,
        accepted=entry.accepted,
        finalCategory=entry.final_category,
    )


@router.get("/api/admin/ai/accuracy", response_model=schemas.AiAccuracyStatsResponse)
def get_admin_ai_accuracy(
    _staff: models.User = Depends(auth_utils.require_staff),
    db: Session = Depends(get_db),
    org: models.Organization = Depends(tenancy.get_current_org),
):
    base_query = db.query(models.AiPhotoClassificationLog).filter(
        models.AiPhotoClassificationLog.org_id == org.id
    )
    total_suggestions = base_query.count()
    accepted_count = base_query.filter(models.AiPhotoClassificationLog.accepted.is_(True)).count()
    rejected_count = base_query.filter(models.AiPhotoClassificationLog.accepted.is_(False)).count()
    total_reviewed = accepted_count + rejected_count
    accuracy_percent = round((accepted_count / total_reviewed) * 100.0, 1) if total_reviewed > 0 else 0.0

    return schemas.AiAccuracyStatsResponse(
        totalSuggestions=total_suggestions,
        totalReviewed=total_reviewed,
        acceptedCount=accepted_count,
        rejectedCount=rejected_count,
        accuracyPercent=accuracy_percent,
    )
