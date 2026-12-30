import io
import math
import os
import re
import shutil
import secrets
import uuid
import time
import difflib
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Union

from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException, Query, UploadFile, File, Form, status, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import text, case, func, inspect
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

# Base directory & environment variables
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BACKEND_DIR, ".env"))

from database import engine, get_db, Base, SessionLocal
import models
import schemas
from geocoding_utils import geocode_location, reverse_geocode
from auth_utils import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    require_admin,
    require_superadmin,
    require_officer_or_superadmin,
    require_auditor_or_superadmin,
    require_staff,
    ensure_officer_complaint_access,
    require_citizen_or_admin,
    STAFF_ROLES,
    SUPERADMIN_ROLES,
    get_optional_user
)
from email_utils import send_otp_email
from seed import seed_database

UPLOADS_DIR = os.path.join(BACKEND_DIR, "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)


def ensure_user_points_column():
    """Safely add points_balance column and ensure it is not null for existing users table."""
    inspector = inspect(engine)
    with engine.begin() as conn:
        user_cols = {col["name"] for col in inspector.get_columns("users")}
        if "points_balance" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN points_balance INTEGER DEFAULT 450"))
        conn.execute(text("UPDATE users SET points_balance = 450 WHERE points_balance IS NULL"))


def ensure_otp_security_columns():
    """Safely add OTP attempt/lockout and security columns to existing tables if missing (SQLite & PostgreSQL)."""
    inspector = inspect(engine)
    is_pg = engine.dialect.name == "postgresql"
    dt_type = "TIMESTAMP" if is_pg else "DATETIME"
    bool_false = "FALSE" if is_pg else "0"
    with engine.begin() as conn:
        user_cols = {col["name"] for col in inspector.get_columns("users")}
        if "otp_failed_attempts" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN otp_failed_attempts INTEGER DEFAULT 0"))
        if "otp_locked_until" not in user_cols:
            conn.execute(text(f"ALTER TABLE users ADD COLUMN otp_locked_until {dt_type}"))
        if "must_change_password" not in user_cols:
            conn.execute(text(f"ALTER TABLE users ADD COLUMN must_change_password BOOLEAN DEFAULT {bool_false} NOT NULL"))

        otp_cols = {col["name"] for col in inspector.get_columns("otp_sessions")}
        if "attempts" not in otp_cols:
            conn.execute(text("ALTER TABLE otp_sessions ADD COLUMN attempts INTEGER DEFAULT 0"))


def ensure_complaint_gps_columns():
    """Safely add latitude and longitude columns to existing complaints table if missing."""
    inspector = inspect(engine)
    with engine.begin() as conn:
        complaint_cols = {col["name"] for col in inspector.get_columns("complaints")}
        if "latitude" not in complaint_cols:
            conn.execute(text("ALTER TABLE complaints ADD COLUMN latitude FLOAT"))
        if "longitude" not in complaint_cols:
            conn.execute(text("ALTER TABLE complaints ADD COLUMN longitude FLOAT"))


def ensure_complaint_duplicate_columns():
    """Safely add master_id column to existing complaints table if missing."""
    inspector = inspect(engine)
    with engine.begin() as conn:
        complaint_cols = {col["name"] for col in inspector.get_columns("complaints")}
        if "master_id" not in complaint_cols:
            conn.execute(text("ALTER TABLE complaints ADD COLUMN master_id VARCHAR REFERENCES complaints(id)"))


def ensure_reward_security_schema():
    """Safely add unique index on claimed_rewards.code when safe."""
    with engine.begin() as conn:
        dup = conn.execute(
            text("SELECT code FROM claimed_rewards GROUP BY code HAVING COUNT(*) > 1 LIMIT 1")
        ).fetchone()
        if not dup:
            conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_claimed_rewards_code ON claimed_rewards (code)"))


def ensure_bugfix_schema_migrations():
    """Safely add columns and unique indexes for feedback and officer eligibility."""
    inspector = inspect(engine)
    is_pg = engine.dialect.name == "postgresql"
    bool_true = "TRUE" if is_pg else "1"
    with engine.begin() as conn:
        officer_cols = {col["name"] for col in inspector.get_columns("officers")}
        if "is_active" not in officer_cols:
            conn.execute(text(f"ALTER TABLE officers ADD COLUMN is_active BOOLEAN DEFAULT {bool_true} NOT NULL"))

        if inspector.has_table("complaint_feedback"):
            dup_fb = conn.execute(
                text(
                    "SELECT complaint_id, citizen_id FROM complaint_feedback "
                    "GROUP BY complaint_id, citizen_id HAVING COUNT(*) > 1 LIMIT 1"
                )
            ).fetchone()
            if not dup_fb:
                conn.execute(
                    text(
                        "CREATE UNIQUE INDEX IF NOT EXISTS uq_feedback_complaint_citizen "
                        "ON complaint_feedback (complaint_id, citizen_id)"
                    )
                )


def ensure_complaint_status_migration():
    """Safely migrate legacy complaint statuses (e.g. 'Pending') into the validated workflow."""
    with engine.begin() as conn:
        conn.execute(
            text(
                "UPDATE complaints SET status = 'Assigned' "
                "WHERE (status IS NULL OR TRIM(status) = '' OR LOWER(TRIM(status)) = 'pending') "
                "AND assigned_officer_id IS NOT NULL AND TRIM(assigned_officer_id) != ''"
            )
        )
        conn.execute(
            text(
                "UPDATE complaints SET status = 'Submitted' "
                "WHERE status IS NULL OR TRIM(status) = '' OR LOWER(TRIM(status)) = 'pending'"
            )
        )
        for canonical in ("Submitted", "Assigned", "In Progress", "Resolved", "Closed"):
            conn.execute(
                text("UPDATE complaints SET status = :canonical WHERE LOWER(TRIM(status)) = :lower_val AND status != :canonical"),
                {"canonical": canonical, "lower_val": canonical.lower()},
            )


def recalculate_officer_workloads(db: Session) -> list:
    """Recalculate every officer's active_cases from active (non-terminal) assigned complaints."""
    counts_rows = (
        db.query(models.Complaint.assigned_officer_id, func.count(models.Complaint.id))
        .filter(
            models.Complaint.assigned_officer_id.isnot(None),
            models.Complaint.status.notin_(schemas.TERMINAL_STATUSES),
        )
        .group_by(models.Complaint.assigned_officer_id)
        .all()
    )
    actual_by_officer = {officer_id: int(cnt) for officer_id, cnt in counts_rows}

    changes = []
    officers = db.query(models.Officer).all()
    for off in officers:
        expected = actual_by_officer.get(off.id, 0)
        previous = off.active_cases if off.active_cases is not None else 0
        if previous != expected or previous < 0:
            off.active_cases = max(0, expected)
            changes.append({
                "officerId": off.id,
                "name": off.name,
                "previousActiveCases": previous,
                "recalculatedActiveCases": off.active_cases,
            })
    return changes


def ensure_officer_workload_consistency():
    """Verify and repair inconsistent officer active_cases counts safely on startup."""
    db = SessionLocal()
    try:
        changes = recalculate_officer_workloads(db)
        if changes:
            db.commit()
    finally:
        db.close()


# Ensure database tables, schema updates, and initial seed data
Base.metadata.create_all(bind=engine)
ensure_user_points_column()
ensure_otp_security_columns()
ensure_complaint_gps_columns()
ensure_complaint_duplicate_columns()
ensure_reward_security_schema()
ensure_bugfix_schema_migrations()
import asyncio
import escalation
import tenancy
from routers.escalation import router as escalation_router
from routers.appeal_pack import router as appeal_pack_router
from routers.meta import router as meta_router
from routers.ml_risk import router as ml_risk_router
from routers.orgs import router as orgs_router

ensure_complaint_status_migration()
escalation.ensure_escalation_schema_migrations()
tenancy.ensure_multitenant_schema_migrations()
seed_database()
ensure_complaint_status_migration()
ensure_officer_workload_consistency()
escalation.seed_escalation_defaults()

app = FastAPI(
    title="FixMyCity Civic API",
    description="Backend API with JWT auth, role protection, SLA tracking and redressal management",
    version="1.0.0"
)
app.include_router(escalation_router)
app.include_router(appeal_pack_router)
app.include_router(meta_router)
app.include_router(ml_risk_router)
app.include_router(orgs_router)


@app.on_event("startup")
async def start_escalation_worker():
    if os.getenv("DISABLE_ESCALATION_WORKER", "").lower() != "true":
        asyncio.create_task(escalation.escalation_background_worker())



# Configure CORS strictly from ALLOWED_ORIGINS environment variable (comma-separated)
_raw_allowed_origins = os.getenv("ALLOWED_ORIGINS") or ""
ALLOWED_ORIGINS = [origin.strip() for origin in _raw_allowed_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded evidence files
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

SLA_HOURS = {
    "garbage": 24,
    "roads": 48,
    "drainage": 24,
    "streetlights": 24,
    "water supply": 12,
    "water": 12
}

def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def format_utc_iso(dt: datetime) -> str:
    return ensure_utc(dt).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_utc_timestamp(value: Optional[str]) -> Optional[datetime]:
    raw = (value or "").strip()
    if not raw:
        return None
    try:
        iso_candidate = raw[:-1] + "+00:00" if raw.endswith("Z") else raw
        parsed = datetime.fromisoformat(iso_candidate)
        return ensure_utc(parsed)
    except ValueError:
        pass
    for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(raw, fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


def get_sla_hours(category: str) -> int:
    cat = (category or "").lower().strip()
    return SLA_HOURS.get(cat, 48)

def compute_sla_deadline(created_dt: datetime, category: str) -> str:
    hours = get_sla_hours(category)
    deadline_dt = ensure_utc(created_dt) + timedelta(hours=hours)
    return format_utc_iso(deadline_dt)

BASE_URL = (os.getenv("BASE_URL") or "").strip().rstrip("/")

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_IMAGE_MIME_TO_FORMAT = {
    "image/jpeg": "JPEG",
    "image/jpg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}
FORMAT_TO_EXTENSION = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}


def _get_max_upload_bytes() -> int:
    raw_mb = (os.getenv("MAX_UPLOAD_MB") or "5").strip()
    try:
        mb = float(raw_mb)
    except ValueError:
        mb = 5.0
    if mb <= 0:
        mb = 5.0
    return int(mb * 1024 * 1024)


def _detect_image_magic_format(data: bytes) -> Optional[str]:
    if data.startswith(b"\xff\xd8\xff"):
        return "JPEG"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "PNG"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "WEBP"
    return None


async def _validate_and_save_evidence_image(upload_file: UploadFile) -> str:
    """Validate JPG/PNG/WEBP upload size, MIME, magic header, decode image, strip EXIF, save with UUID name."""
    ext = os.path.splitext(upload_file.filename or "")[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Only JPG, PNG, and WEBP images are allowed.",
        )

    declared_mime = (upload_file.content_type or "").split(";")[0].strip().lower()
    expected_format = ALLOWED_IMAGE_MIME_TO_FORMAT.get(declared_mime)
    if not expected_format:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file content-type. Only JPG, PNG, and WEBP images are allowed.",
        )

    max_bytes = _get_max_upload_bytes()
    chunks = []
    total_bytes = 0
    while True:
        chunk = await upload_file.read(1024 * 1024)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > max_bytes:
            max_mb_display = max_bytes / (1024 * 1024)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Image file too large. Maximum allowed size is {max_mb_display:g} MB.",
            )
        chunks.append(chunk)

    raw_bytes = b"".join(chunks)
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    magic_format = _detect_image_magic_format(raw_bytes)
    if not magic_format or magic_format != expected_format:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file header. File signature does not match declared JPG/PNG/WEBP content-type.",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as verify_img:
            verify_img.verify()
            verified_format = verify_img.format
    except (UnidentifiedImageError, Exception) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Corrupted or invalid image file.",
        ) from exc

    if verified_format != magic_format or verified_format not in FORMAT_TO_EXTENSION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Only valid JPG, PNG, and WEBP images are allowed.",
        )

    # Re-open image, apply orientation, copy pixels without EXIF/metadata, and save under UUID filename
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            transposed = ImageOps.exif_transpose(img)
            if verified_format == "JPEG" and transposed.mode in ("RGBA", "LA", "P"):
                transposed = transposed.convert("RGB")
            elif transposed.mode == "P":
                transposed = transposed.convert("RGBA")

            clean_img = Image.new(transposed.mode, transposed.size)
            clean_img.putdata(list(transposed.getdata()))

            saved_filename = f"{uuid.uuid4().hex}{FORMAT_TO_EXTENSION[verified_format]}"
            file_path = os.path.join(UPLOADS_DIR, saved_filename)
            if verified_format == "JPEG":
                clean_img.save(file_path, format="JPEG", quality=90)
            elif verified_format == "PNG":
                clean_img.save(file_path, format="PNG")
            else:
                clean_img.save(file_path, format="WEBP", quality=90)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to process uploaded image.",
        ) from exc

    return f"/uploads/{saved_filename}"


_TRUSTED_UPLOAD_FILENAME_RE = re.compile(r"^[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$", re.IGNORECASE)


def _validate_trusted_image_url(raw_url) -> str:
    """Allow only verified server-generated /uploads/<filename> image URLs; reject all external/untrusted values."""
    if not isinstance(raw_url, str):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid imageUrl. Only uploaded evidence images are allowed.",
        )

    candidate = raw_url.strip()
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid imageUrl. Only uploaded evidence images are allowed.",
        )

    if any(ch.isspace() for ch in candidate) or "?" in candidate or "#" in candidate or "\\" in candidate or ".." in candidate:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Untrusted or malformed imageUrl rejected. Upload an image file instead.",
        )

    relative_path = candidate
    if BASE_URL and candidate.startswith(f"{BASE_URL}/uploads/"):
        relative_path = candidate[len(BASE_URL):]

    if not relative_path.startswith("/uploads/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="External or untrusted imageUrl values are not allowed. Upload a valid JPG, PNG, or WEBP file.",
        )

    filename = relative_path[len("/uploads/"):]
    if "/" in filename or not _TRUSTED_UPLOAD_FILENAME_RE.match(filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Untrusted image storage path rejected.",
        )

    uploads_root = os.path.realpath(UPLOADS_DIR)
    resolved_path = os.path.realpath(os.path.join(uploads_root, filename))
    if not resolved_path.startswith(uploads_root + os.sep) or not os.path.isfile(resolved_path):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Referenced upload image does not exist on server storage.",
        )

    with open(resolved_path, "rb") as f:
        header = f.read(16)
    if _detect_image_magic_format(header) is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Referenced upload file is not a valid image.",
        )

    return f"/uploads/{filename}"


def _can_view_private_fields(c: models.Complaint, current_user: Optional[models.User]) -> bool:
    if not current_user:
        return False
    if current_user.role in STAFF_ROLES:
        return True
    return bool(
        c.citizen_email
        and current_user.email
        and c.citizen_email.strip().lower() == current_user.email.strip().lower()
    )


def _serialize_feedback(fb: models.ComplaintFeedback) -> schemas.FeedbackSchema:
    citizen_name = fb.citizen.name if fb.citizen else "Citizen"
    created_utc = ensure_utc(fb.created_at) or utc_now()
    updated_utc = ensure_utc(fb.updated_at) or created_utc
    return schemas.FeedbackSchema(
        id=fb.id,
        complaintId=fb.complaint_id,
        citizenId=fb.citizen_id,
        citizenName=citizen_name,
        rating=fb.rating,
        comment=fb.comment,
        createdAt=format_utc_iso(created_utc),
        updatedAt=format_utc_iso(updated_utc),
    )


def format_complaint(
    c: models.Complaint,
    current_user: Optional[models.User] = None,
    has_upvoted: Optional[bool] = None,
    db: Optional[Session] = None,
) -> dict:
    include_private = _can_view_private_fields(c, current_user)

    if has_upvoted is None:
        if current_user and db is not None:
            has_upvoted = (
                db.query(models.ComplaintUpvote)
                .filter(
                    models.ComplaintUpvote.user_id == current_user.id,
                    models.ComplaintUpvote.complaint_id == c.id,
                )
                .first()
                is not None
            )
        else:
            has_upvoted = False

    assigned_officer_dict = None
    if c.officer:
        officer_payload = {
            "name": c.officer.name,
            "designation": c.officer.department,
            "assignedAt": "Recently",
        }
        if include_private:
            officer_payload["phone"] = c.officer.phone
            assigned_officer_dict = schemas.OfficerInfo(**officer_payload)
        else:
            assigned_officer_dict = schemas.PublicOfficerInfo(**officer_payload)

    sorted_timeline = sorted(c.timeline_events, key=lambda t: t.order_idx)

    img = c.image_url
    if img and img.startswith("/uploads/") and BASE_URL:
        img = f"{BASE_URL}{img}"

    created_at_utc = ensure_utc(c.created_at)

    # Parse SLA deadline in UTC (falling back safely to created_at + SLA hours for legacy/empty records)
    sla_limit_utc = parse_utc_timestamp(c.sla_deadline)
    if sla_limit_utc is None and created_at_utc is not None:
        sla_limit_utc = created_at_utc + timedelta(hours=get_sla_hours(c.category))

    if sla_limit_utc is not None:
        sla_deadline_display = format_utc_iso(sla_limit_utc)
    else:
        sla_deadline_display = c.sla_deadline or ""

    reported_date_utc = parse_utc_timestamp(c.reported_date) or created_at_utc
    reported_date_display = format_utc_iso(reported_date_utc) if reported_date_utc else (c.reported_date or "")

    # Dynamic check if SLA is breached in UTC (past deadline and not resolved/closed)
    is_breached_dynamic = bool(c.is_breached)
    if not is_breached_dynamic and c.status not in schemas.TERMINAL_STATUSES and sla_limit_utc is not None:
        if utc_now() > sla_limit_utc:
            is_breached_dynamic = True

    # Ensure location is not raw coordinates in response
    display_location = c.location
    try:
        parts = [p.strip() for p in display_location.split(',')]
        if len(parts) == 2:
            float(parts[0])
            float(parts[1])
            # If it's still raw coordinates, use a placeholder to avoid showing lat/lng
            display_location = "Civic Issue Location"
    except (ValueError, Exception):
        pass

    base_data = {
        "id": c.id,
        "title": c.title,
        "category": c.category,
        "description": c.description,
        "location": display_location,
        "latitude": c.latitude,
        "longitude": c.longitude,
        "ward": c.ward,
        "status": c.status,
        "urgency": c.urgency,
        "reportedAt": c.reported_at,
        "reportedDate": reported_date_display,
        "citizenName": c.citizen_name,
        "department": c.department,
        "assignedOfficer": assigned_officer_dict,
        "upvotes": c.upvotes,
        "hasUpvoted": bool(has_upvoted),
        "commentsCount": len(c.comments),
        "comments": [
            schemas.CommentSchema(
                id=cm.id,
                user=cm.user_name,
                text=cm.text,
                time=cm.time_str,
                isOfficial=cm.is_official,
            ) for cm in c.comments
        ],
        "timeline": [
            schemas.TimelineEventSchema(
                step=t.step,
                status=t.status,
                time=t.time_str,
                desc=t.description,
            ) for t in sorted_timeline
        ],
        "updates": [
            schemas.ComplaintUpdateSchema(
                title=u.title,
                time=u.time_str,
                icon=u.icon,
            ) for u in c.updates
        ],
        "slaDeadline": sla_deadline_display,
        "isBreached": is_breached_dynamic,
        "currentLevel": c.current_level or 1,
        "levelDeadline": format_utc_iso(c.level_deadline) if c.level_deadline else None,
        "escalationStatus": c.escalation_status or "Active",
        "afterImageUrl": c.after_image_url,
        "officerResolveNote": c.officer_resolve_note,
        "imageUrl": img,
        "masterId": c.master_id,
        "childrenCount": len(c.children) if not c.master_id else 0,
    }

    if include_private:
        feedback_obj = _serialize_feedback(c.feedback) if c.feedback else None
        return schemas.ComplaintResponse(
            **base_data,
            contact=c.contact or "",
            citizenEmail=c.citizen_email or "",
            feedback=feedback_obj,
        ).model_dump()

    return schemas.PublicComplaintResponse(**base_data).model_dump()

def get_department_for_category(category: str) -> str:
    cat = (category or "").lower()
    if "garbage" in cat:
        return "Solid Waste Management"
    elif "road" in cat:
        return "Roads & Civil Infrastructure"
    elif "drain" in cat:
        return "Stormwater Drainage Dept"
    elif "light" in cat:
        return "Electrical Engineering Dept"
    elif "water" in cat:
        return "Water Supply & Sewage Board"
    return "Public Works Department"


def haversine_distance(lat1, lon1, lat2, lon2):
    R = 6371000  # meters
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2)**2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


@app.post("/api/complaints/check-duplicates")
def check_duplicates(
    req: schemas.DuplicateCheckRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    # Open complaints (not Resolved/Closed), same category
    query = db.query(models.Complaint).filter(
        models.Complaint.status.notin_(schemas.TERMINAL_STATUSES),
        models.Complaint.category == req.category,
        models.Complaint.master_id.is_(None), # Only check against master complaints
    )

    candidates = query.all()
    results = []

    for c in candidates:
        # Spatial check
        location_match = False
        if req.latitude is not None and req.longitude is not None and c.latitude is not None and c.longitude is not None:
            dist = haversine_distance(req.latitude, req.longitude, c.latitude, c.longitude)
            if dist <= 200:
                location_match = True
        elif req.ward and c.ward and req.ward.lower() == c.ward.lower():
            location_match = True

        if not location_match:
            continue

        # Description similarity
        sim = difflib.SequenceMatcher(None, req.description.lower(), c.description.lower()).ratio()
        if sim >= 0.35:
            results.append((sim, c))

    # Return top 3
    results.sort(key=lambda x: x[0], reverse=True)
    top_3 = results[:3]

    return [format_complaint(c, None, db=db) for _, c in top_3]


# ==================== Health ====================
@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": "FixMyCity Backend", "version": "1.0.0"}

# ==================== Auth Endpoints & OTP Security ====================
OTP_EXPIRY_MINUTES = 3
OTP_MAX_ATTEMPTS = 5
OTP_LOCK_MINUTES = 15

LOGIN_MAX_ATTEMPTS = 5
LOGIN_LOCK_MINUTES = 15
LOGIN_LOCK_MESSAGE = "Too many failed attempts. Try again after 15 minutes."
INVALID_CREDENTIALS_MESSAGE = "Incorrect email or password."


def _check_login_lock(email_clean: str, db: Session) -> None:
    """Enforce 15-minute login lockout after 5 incorrect password attempts."""
    attempt = db.query(models.LoginAttempt).filter(models.LoginAttempt.email == email_clean).first()
    if not attempt or not attempt.locked_until:
        return
    now = datetime.utcnow()
    if now < attempt.locked_until:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=LOGIN_LOCK_MESSAGE,
        )
    attempt.failed_attempts = 0
    attempt.locked_until = None
    attempt.updated_at = now
    db.commit()


def _record_failed_login(email_clean: str, db: Session) -> None:
    """Increment failed login attempts for an email and lock for 15 minutes at 5 failures."""
    now = datetime.utcnow()
    attempt = db.query(models.LoginAttempt).filter(models.LoginAttempt.email == email_clean).first()
    if not attempt:
        attempt = models.LoginAttempt(email=email_clean, failed_attempts=0, locked_until=None, updated_at=now)
        db.add(attempt)
    attempt.failed_attempts = (attempt.failed_attempts or 0) + 1
    attempt.updated_at = now

    if attempt.failed_attempts >= LOGIN_MAX_ATTEMPTS:
        attempt.locked_until = now + timedelta(minutes=LOGIN_LOCK_MINUTES)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=LOGIN_LOCK_MESSAGE,
        )
    db.commit()


def _clear_login_attempts(email_clean: str, db: Session) -> None:
    """Reset failed login counter on successful authentication."""
    attempt = db.query(models.LoginAttempt).filter(models.LoginAttempt.email == email_clean).first()
    if attempt and (attempt.failed_attempts or attempt.locked_until):
        attempt.failed_attempts = 0
        attempt.locked_until = None
        attempt.updated_at = datetime.utcnow()
        db.commit()


def _serialize_user(user: models.User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "ward": user.ward,
        "levelNo": user.level_no,
        "department": user.department,
        "pointsBalance": user.points_balance,
        "mustChangePassword": bool(user.must_change_password),
    }


def _check_otp_lock(user: models.User, db: Session) -> None:
    """Enforce 15-minute OTP lockout after 5 incorrect attempts."""
    if not user.otp_locked_until:
        return
    now = datetime.utcnow()
    if now < user.otp_locked_until:
        remaining_secs = max(1, int((user.otp_locked_until - now).total_seconds()))
        mins, secs = divmod(remaining_secs, 60)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many incorrect OTP attempts. Account verification is locked for 15 minutes (try again in {mins}m {secs}s).",
        )
    # Lock window expired: clear lock state
    user.otp_locked_until = None
    user.otp_failed_attempts = 0
    db.commit()


def _issue_and_email_otp(user: models.User, db: Session, purpose: str) -> None:
    """Invalidate older unused OTPs, generate a fresh 6-digit OTP, and email it via SMTP."""
    _check_otp_lock(user, db)

    # Invalidate previous unused OTPs for this email (strictly single active code)
    db.query(models.OtpSession).filter(
        models.OtpSession.email == user.email,
        models.OtpSession.is_used == False,
    ).update({"is_used": True})

    otp_code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.utcnow() + timedelta(minutes=OTP_EXPIRY_MINUTES)

    otp_session = models.OtpSession(
        email=user.email,
        otp_code=otp_code,
        expires_at=expires_at,
        is_used=False,
        attempts=0,
    )
    db.add(otp_session)
    db.flush()

    try:
        send_otp_email(user.email, otp_code, purpose=purpose)
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send verification OTP email: {exc}",
        )

    db.commit()


def _validate_and_consume_otp(user: models.User, otp_input: str, db: Session) -> None:
    """Validate 6-digit OTP (single-use, 3-min expiry, 5 failed attempts -> 15-min lock)."""
    _check_otp_lock(user, db)

    submitted_otp = (otp_input or "").strip()
    latest_otp = (
        db.query(models.OtpSession)
        .filter(
            models.OtpSession.email == user.email,
            models.OtpSession.is_used == False,
        )
        .order_by(models.OtpSession.created_at.desc(), models.OtpSession.id.desc())
        .first()
    )

    if latest_otp and datetime.utcnow() > latest_otp.expires_at:
        latest_otp.is_used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Codes are strictly valid for 3 minutes. Please request a new code.",
        )

    if (
        latest_otp
        and len(submitted_otp) == 6
        and submitted_otp.isdigit()
        and secrets.compare_digest(latest_otp.otp_code, submitted_otp)
    ):
        latest_otp.is_used = True
        user.otp_failed_attempts = 0
        user.otp_locked_until = None
        db.commit()
        return

    # Failed attempt: increment counter and apply 15-min lock at 5 failed tries
    user.otp_failed_attempts = (user.otp_failed_attempts or 0) + 1
    if latest_otp:
        latest_otp.attempts = (latest_otp.attempts or 0) + 1

    if user.otp_failed_attempts >= OTP_MAX_ATTEMPTS:
        user.otp_locked_until = datetime.utcnow() + timedelta(minutes=OTP_LOCK_MINUTES)
        db.query(models.OtpSession).filter(
            models.OtpSession.email == user.email,
            models.OtpSession.is_used == False,
        ).update({"is_used": True})
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed OTP attempts (5/5). OTP verification is locked for 15 minutes.",
        )

    remaining_attempts = OTP_MAX_ATTEMPTS - user.otp_failed_attempts
    db.commit()
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Invalid or already used verification code. {remaining_attempts} attempt(s) remaining before 15-minute lock.",
    )


@app.post("/api/auth/login")
def login(req: schemas.LoginRequest, db: Session = Depends(get_db)):
    email_clean = req.email.strip().lower()
    _check_login_lock(email_clean, db)

    user = db.query(models.User).filter(models.User.email == email_clean).first()

    if not user or not user.hashed_password or not verify_password(req.password, user.hashed_password):
        _record_failed_login(email_clean, db)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS_MESSAGE,
        )

    _clear_login_attempts(email_clean, db)

    access_token = create_access_token(
        data={"sub": user.id, "email": user.email, "role": user.role}
    )

    return {
        "success": True,
        "token": access_token,
        "user": _serialize_user(user),
    }


@app.post("/api/auth/register")
def register(req: schemas.RegisterRequest, db: Session = Depends(get_db)):
    name_clean = (req.name or "").strip()
    email_clean = (req.email or "").strip().lower()
    phone_digits = re.sub(r"[\s\-]+", "", (req.phone or "").strip())
    password_val = req.password or ""

    if len(name_clean) < 2 or not email_clean or not phone_digits or not password_val:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incomplete details. Please fill in Name, Email, 10-digit Phone Number, and Password.",
        )

    email_pattern = re.compile(r"^[a-zA-Z0-9._%+-]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$")
    if ".." in email_clean or not email_pattern.match(email_clean) or not email_clean.endswith("@gmail.com"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect mail ID. Only @gmail.com email addresses are allowed for registration.",
        )

    if not re.match(r"^\d{10}$", phone_digits):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Phone number invalid. Please enter a valid 10-digit phone number.",
        )

    if len(password_val) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters.",
        )

    existing = db.query(models.User).filter(models.User.email == email_clean).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists. Please log in."
        )

    # REGISTER CREATES CITIZEN ONLY
    new_user = models.User(
        id=f"usr-{int(datetime.utcnow().timestamp())}-{secrets.token_hex(4)}",
        name=name_clean,
        email=email_clean,
        hashed_password=hash_password(password_val),
        phone=phone_digits,
        ward=(req.ward or "").strip() or "Ward 12",
        role="Citizen",
        points_balance=100,
    )
    db.add(new_user)
    db.flush()
    if db.query(models.Organization).filter(models.Organization.id == "default").first():
        db.add(models.Membership(
            user_id=new_user.id,
            org_id="default",
            role="Citizen",
            status="active",
        ))
        db.flush()

    _issue_and_email_otp(new_user, db, purpose="Registration Verification")
    db.refresh(new_user)

    return {
        "success": True,
        "requireMfa": True,
        "email": new_user.email,
        "otpExpiresInSeconds": OTP_EXPIRY_MINUTES * 60,
        "message": "A 6-digit verification code has been sent to your registered email.",
        "user": _serialize_user(new_user),
    }


@app.post("/api/auth/resend-otp")
def resend_otp(req: schemas.ResendOtpRequest, db: Session = Depends(get_db)):
    email_clean = req.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == email_clean).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    _issue_and_email_otp(user, db, purpose="Verification Code Resent")

    return {
        "success": True,
        "email": user.email,
        "otpExpiresInSeconds": OTP_EXPIRY_MINUTES * 60,
        "message": "A fresh 6-digit verification code has been sent to your email.",
    }


@app.post("/api/auth/verify-otp")
def verify_otp(req: schemas.MfaVerifyRequest, db: Session = Depends(get_db)):
    email_clean = req.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == email_clean).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    _validate_and_consume_otp(user, req.otp, db)

    access_token = create_access_token(
        data={"sub": user.id, "email": user.email, "role": user.role}
    )

    destination = "/admin/auditor" if user.role == "Auditor" else ("/admin" if user.role in STAFF_ROLES else "/dashboard")
    return {
        "success": True,
        "token": access_token,
        "tokenType": "bearer",
        "destination": destination,
        "user": _serialize_user(user),
    }


# ==================== Forgot Password Flow ====================
@app.post("/api/auth/forgot-password")
def forgot_password(req: schemas.ForgotPasswordRequest, db: Session = Depends(get_db)):
    email_clean = req.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == email_clean).first()
    if not user:
        return {
            "success": True,
            "message": "If the email is registered, a password reset code has been sent via email.",
        }

    _issue_and_email_otp(user, db, purpose="Password Reset")

    return {
        "success": True,
        "message": "Reset verification code sent to your email.",
        "email": user.email,
        "expiresIn": OTP_EXPIRY_MINUTES * 60,
    }


@app.post("/api/auth/reset-password")
def reset_password(req: schemas.ResetPasswordRequest, db: Session = Depends(get_db)):
    email_clean = req.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == email_clean).first()
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")

    _validate_and_consume_otp(user, req.otp, db)

    user.hashed_password = hash_password(req.new_password)
    user.must_change_password = False
    db.commit()

    return {"success": True, "message": "Password reset successfully. You may now log in with your new password."}

# ==================== Profile Management ====================
@app.get("/api/auth/me")
def get_current_user_profile(current_user: models.User = Depends(get_current_user)):
    return _serialize_user(current_user)

@app.put("/api/auth/profile")
def update_profile(
    req: schemas.ProfileUpdateRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if req.name is not None and req.name.strip():
        current_user.name = req.name.strip()
    if req.phone is not None:
        current_user.phone = req.phone.strip()
    if req.ward is not None and req.ward.strip():
        current_user.ward = req.ward.strip()

    db.commit()
    db.refresh(current_user)

    return {
        "success": True,
        "user": _serialize_user(current_user)
    }

@app.put("/api/auth/change-password")
def change_password(
    req: schemas.ChangePasswordRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.hashed_password and not verify_password(req.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    min_len = 10 if current_user.must_change_password else 6
    if len(req.new_password) < min_len:
        raise HTTPException(status_code=400, detail=f"New password must be at least {min_len} characters.")

    if current_user.must_change_password and req.new_password == req.current_password:
        raise HTTPException(status_code=400, detail="New password must be different from the initial password.")

    current_user.hashed_password = hash_password(req.new_password)
    current_user.must_change_password = False
    db.commit()
    db.refresh(current_user)

    return {
        "success": True,
        "message": "Password changed successfully.",
        "user": _serialize_user(current_user),
    }

# ==================== Complaints Endpoints ====================
@app.get("/api/complaints")
def list_complaints(
    category: Optional[str] = None,
    ward: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    query = db.query(models.Complaint).filter(models.Complaint.org_id == org.id)

    if category and category.lower() != "all":
        query = query.filter(models.Complaint.category.ilike(f"%{category}%"))
    if ward and ward.lower() != "all":
        query = query.filter(models.Complaint.ward == ward)
    if status and status.lower() != "all":
        query = query.filter(models.Complaint.status.ilike(f"%{status}%"))
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (models.Complaint.title.ilike(search_filter)) |
            (models.Complaint.id.ilike(search_filter)) |
            (models.Complaint.description.ilike(search_filter)) |
            (models.Complaint.location.ilike(search_filter))
        )

    if current_user and current_user.role == "Officer":
        query = query.filter(models.Complaint.status.notin_(["Resolved", "Closed"]))
        if current_user.level_no is not None:
            query = query.filter(models.Complaint.current_level == current_user.level_no)
        u_ward = (current_user.ward or "").strip()
        if u_ward and u_ward.lower() not in ("all", "hq"):
            query = query.filter(models.Complaint.ward.ilike(u_ward))
        u_dept = (current_user.department or "").strip()
        if u_dept and u_dept.lower() != "all":
            query = query.filter(
                (models.Complaint.category.ilike(u_dept)) | (models.Complaint.department.ilike(u_dept))
            )

    complaints = query.order_by(models.Complaint.created_at.desc()).all()
    upvoted_ids = set()
    if current_user:
        upvoted_ids = {
            row[0]
            for row in db.query(models.ComplaintUpvote.complaint_id)
            .filter(models.ComplaintUpvote.user_id == current_user.id)
            .all()
        }
    return [format_complaint(c, current_user, has_upvoted=(c.id in upvoted_ids), db=db) for c in complaints]

def _next_complaint_id(db: Session) -> str:
    """Generate unique sequential complaint ID in CM-0001 format backed by ticket_counters table."""
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    q = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint")
    counter = q.first() if is_sqlite else q.with_for_update().first()
    if not counter:
        counter = models.TicketCounter(name="complaint", last_number=0)
        db.add(counter)
        db.flush()

    while True:
        counter.last_number += 1
        candidate = f"CM-{counter.last_number:04d}"
        if not db.query(models.Complaint).filter(models.Complaint.id == candidate).first():
            return candidate


def _parse_optional_coordinate(value, min_val: float, max_val: float, label: str) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid {label} coordinate."
        )
    if not math.isfinite(parsed) or parsed < min_val or parsed > max_val:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{label.capitalize()} must be between {min_val} and {max_val}."
        )
    return parsed


# Authenticated complaint submission with strict image upload validation and coordinate support
@app.post("/api/complaints")
async def create_complaint(
    request: Request,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    title = None
    category = "Roads"
    description = ""
    location = ""
    latitude = None
    longitude = None
    ward = current_user.ward or ""
    contact = current_user.phone or ""
    urgency = "Medium"
    citizen_name = current_user.name
    citizen_email = current_user.email
    image_url = None
    master_id = None

    content_type = request.headers.get("content-type", "")
    raw_image_url = None
    has_manual_image_url = False
    if "multipart/form-data" in content_type:
        form = await request.form()
        category = (form.get("category") or "Roads").strip()
        description = (form.get("description") or "").strip()
        location = (form.get("location") or "").strip()
        latitude = _parse_optional_coordinate(form.get("latitude"), -90.0, 90.0, "latitude")
        longitude = _parse_optional_coordinate(form.get("longitude"), -180.0, 180.0, "longitude")
        ward = (form.get("ward") or current_user.ward or "").strip()
        contact = (form.get("contact") or current_user.phone or "").strip()
        urgency = (form.get("urgency") or "Medium").strip()
        title = form.get("title")
        master_id = form.get("masterId")
        if "imageUrl" in form:
            raw_image_url = form.get("imageUrl")
            has_manual_image_url = raw_image_url not in (None, "")

        if has_manual_image_url:
            image_url = _validate_trusted_image_url(raw_image_url)

        upload_file = form.get("file")
        if upload_file and hasattr(upload_file, "filename") and upload_file.filename:
            image_url = await _validate_and_save_evidence_image(upload_file)
    else:
        try:
            body = await request.json()
            if not isinstance(body, dict):
                raise ValueError("JSON body must be an object")
            category = (body.get("category") or "Roads").strip()
            description = (body.get("description") or "").strip()
            location = (body.get("location") or "").strip()
            latitude = _parse_optional_coordinate(body.get("latitude"), -90.0, 90.0, "latitude")
            longitude = _parse_optional_coordinate(body.get("longitude"), -180.0, 180.0, "longitude")
            ward = (body.get("ward") or current_user.ward or "").strip()
            contact = (body.get("contact") or current_user.phone or "").strip()
            urgency = (body.get("urgency") or "Medium").strip()
            title = body.get("title")
            master_id = body.get("masterId")
            if "imageUrl" in body and body.get("imageUrl") is not None:
                raw_image_url = body.get("imageUrl")
                if raw_image_url != "":
                    image_url = _validate_trusted_image_url(raw_image_url)
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid JSON request payload.") from exc

    if master_id:
        master = db.query(models.Complaint).filter(models.Complaint.id == master_id).first()
        if not master:
            raise HTTPException(status_code=400, detail="Invalid master complaint ID.")
        # If it is a child, use its master
        if master.master_id:
            master_id = master.master_id
        else:
            master_id = master.id

    if not description:
        raise HTTPException(status_code=400, detail="Issue description is required.")
    if not location:
        location = ward or "Reported Location"
    if not ward:
        ward = "Unassigned Ward"

    complaint_id = _next_complaint_id(db)
    target_title = (title or "").strip() or f"{category} issue at {location}"
    department = get_department_for_category(category)
    now_utc = utc_now()
    now_str = format_utc_iso(now_utc)

    # Calculate SLA Deadline dynamically in UTC: created_at + SLA hours
    sla_time = compute_sla_deadline(now_utc, category)

    # Automatic Geocoding
    if latitude is None or longitude is None:
        try:
            g_lat, g_lng, g_loc = geocode_location(location)
            if g_lat and g_lng:
                latitude = g_lat
                longitude = g_lng
                location = g_loc
        except Exception:
            pass # Failure must not block submit
    else:
        # Coordinates were provided, check if location is just raw coordinates
        try:
            parts = [p.strip() for p in location.split(',')]
            if len(parts) == 2:
                float(parts[0])
                float(parts[1])
                # It's a coordinate string, try to get a human-readable one
                g_loc = reverse_geocode(latitude, longitude)
                if g_loc:
                    location = g_loc
        except (ValueError, Exception):
            pass

    new_c = models.Complaint(
        id=complaint_id,
        org_id=org.id,
        title=target_title,
        category=category,
        description=description,
        location=location,
        latitude=latitude,
        longitude=longitude,
        ward=ward,
        contact=contact,
        status=schemas.ComplaintStatus.SUBMITTED.value,
        urgency=urgency,
        reported_at="Just now",
        reported_date=now_str,
        citizen_name=citizen_name,
        citizen_email=citizen_email,
        department=department,
        assigned_officer_id=None,
        upvotes=1,
        sla_deadline=sla_time,
        is_breached=False,
        image_url=image_url,
        created_at=now_utc,
        master_id=master_id,
        current_level=1,
        level_deadline=None if org.tracking_only else escalation.compute_level_deadline(db, category, 1, now_utc, org_id=org.id),
        escalation_status="Tracking Only" if org.tracking_only else "Active",
    )
    db.add(new_c)
    db.flush()

    t1 = models.TimelineEvent(complaint_id=complaint_id, step="Complaint Registered", status="completed", time_str="Just now", description="Ticket logged successfully. Auto-routed to department.", order_idx=1)
    t2 = models.TimelineEvent(complaint_id=complaint_id, step="Assigned to Ward Officer", status="pending", time_str="Pending", description="Awaiting field triage.", order_idx=2)
    t3 = models.TimelineEvent(complaint_id=complaint_id, step="Field Inspection Completed", status="pending", time_str="Pending", description="Inspection pending.", order_idx=3)
    t4 = models.TimelineEvent(complaint_id=complaint_id, step="Work in Progress", status="pending", time_str="Pending", description="On-site execution pending.", order_idx=4)
    t5 = models.TimelineEvent(complaint_id=complaint_id, step="Resolved & Verified", status="pending", time_str="Pending", description="Final photo proof & citizen sign-off pending.", order_idx=5)

    update1 = models.ComplaintUpdate(complaint_id=complaint_id, title="Complaint logged via FixMyCity Civic Portal", time_str="Just now", icon="file-text")
    db.add_all([t1, t2, t3, t4, t5, update1])

    # Record creator's initial upvote in complaint_upvotes table
    db.add(models.ComplaintUpvote(user_id=current_user.id, complaint_id=complaint_id))

    # Reward authenticated reporting citizen with +15 civic points
    current_user.points_balance = (current_user.points_balance or 0) + 15

    # Notify admins of new complaint
    _notify_admins(db, f"New complaint reported: #{complaint_id} - {target_title}", complaint_id)

    # If it's a child, update master's support count
    if master_id:
        _update_master_support_count(master_id, db)

    db.commit()
    db.refresh(new_c)

    return format_complaint(new_c, current_user, has_upvoted=True, db=db)


def _update_master_support_count(master_id: str, db: Session):
    master = db.query(models.Complaint).filter(models.Complaint.id == master_id).first()
    if not master:
        return

    # Master support count = its upvotes + linked children by other citizens, no double count.
    # Its upvotes are in complaint_upvotes.
    # Linked children by other citizens: children whose citizen_email != master.citizen_email
    
    upvote_users = db.query(models.ComplaintUpvote.user_id).filter(models.ComplaintUpvote.complaint_id == master_id)
    
    # Children by other citizens
    child_users = db.query(models.User.id).join(models.Complaint, models.Complaint.citizen_email == models.User.email).filter(
        models.Complaint.master_id == master_id,
        models.Complaint.citizen_email != master.citizen_email
    )
    
    # Combine and count unique users
    total_support = db.query(func.count(func.distinct(models.User.id))).filter(
        models.User.id.in_(upvote_users.union(child_users))
    ).scalar()
    
    master.upvotes = total_support


def _create_notification(db: Session, user_id: str, message: str, complaint_id: Optional[str] = None, event_type: str = "general", title: str = "Notification"):
    notif = models.Notification(
        user_id=user_id,
        complaint_id=complaint_id,
        event_type=event_type,
        title=title,
        message=message,
        is_read=False,
        created_at=datetime.utcnow()
    )
    db.add(notif)
    db.flush()


def _notify_admins(db: Session, message: str, complaint_id: Optional[str] = None, event_type: str = "admin_alert", title: str = "Admin Alert"):
    admins = db.query(models.User).filter(models.User.role.in_(list(SUPERADMIN_ROLES))).all()
    for admin in admins:
        _create_notification(db, admin.id, message, complaint_id, event_type, title)


@app.get("/api/notifications", response_model=List[schemas.NotificationResponse])
def get_notifications(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    notifs = db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id
    ).order_by(models.Notification.created_at.desc()).limit(50).all()
    
    return [
        schemas.NotificationResponse(
            id=n.id,
            complaintId=n.complaint_id,
            message=n.message,
            isRead=n.is_read,
            createdAt=format_utc_iso(n.created_at)
        ) for n in notifs
    ]


@app.put("/api/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    notif = db.query(models.Notification).filter(
        models.Notification.id == notif_id,
        models.Notification.user_id == current_user.id
    ).first()
    if notif:
        notif.is_read = True
        db.commit()
    return {"success": True}


@app.put("/api/notifications/read-all")
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id
    ).update({"is_read": True})
    db.commit()
    return {"success": True}


@app.get("/api/complaints/{complaint_id}")
def get_complaint(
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
        raise HTTPException(status_code=404, detail="Complaint ticket not found")
    if current_user and current_user.role == "Officer":
        ensure_officer_complaint_access(current_user, c)
    return format_complaint(c, current_user, db=db)


@app.post("/api/complaints/{complaint_id}/upvote")
def upvote_complaint(
    complaint_id: str,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")

    existing = (
        db.query(models.ComplaintUpvote)
        .filter(
            models.ComplaintUpvote.user_id == current_user.id,
            models.ComplaintUpvote.complaint_id == c.id,
        )
        .first()
    )

    sla_reduced = False
    if existing:
        db.delete(existing)
        c.upvotes = max(0, (c.upvotes or 0) - 1)
        has_upvoted = False
    else:
        db.add(models.ComplaintUpvote(user_id=current_user.id, complaint_id=c.id))
        c.upvotes = (c.upvotes or 0) + 1
        has_upvoted = True
        import escalation as escalation_engine
        sla_reduced = escalation_engine.apply_upvote_deadline_reduction(db, c)

    db.commit()
    import escalation as escalation_engine
    return {
        "id": c.id,
        "upvotes": c.upvotes,
        "hasUpvoted": has_upvoted,
        "slaReduced": sla_reduced,
        "levelDeadline": escalation_engine.format_utc_iso(c.level_deadline),
    }

@app.post("/api/complaints/{complaint_id}/comments")
def add_comment(
    complaint_id: str,
    req: schemas.AddCommentRequest,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user) # Must be authenticated
):
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")

    new_cm = models.Comment(
        id=f"c-{int(datetime.utcnow().timestamp() * 1000)}",
        complaint_id=c.id,
        user_name=current_user.name,
        text=req.text,
        time_str="Just now",
        is_official=(current_user.role in STAFF_ROLES)
    )
    db.add(new_cm)
    
    if current_user.role == "Citizen":
        _notify_admins(db, f"New comment from citizen on #{c.id}", c.id)

    db.commit()

    return {
        "id": new_cm.id,
        "user": new_cm.user_name,
        "text": new_cm.text,
        "time": new_cm.time_str,
        "isOfficial": new_cm.is_official
    }


# ==================== Complaint Feedback Endpoints ====================
@app.post("/api/complaints/{complaint_id}/feedback")
def submit_complaint_feedback(
    complaint_id: str,
    req: schemas.FeedbackCreateRequest,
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
        raise HTTPException(status_code=404, detail="Complaint ticket not found")

    is_owner = bool(
        current_user.role == "Citizen"
        and c.citizen_email
        and current_user.email
        and c.citizen_email.strip().lower() == current_user.email.strip().lower()
    )
    if not is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the citizen who owns this complaint can submit feedback.",
        )

    if c.status not in schemas.TERMINAL_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Feedback can only be submitted after the complaint is resolved.",
        )

    existing = (
        db.query(models.ComplaintFeedback)
        .filter(
            models.ComplaintFeedback.complaint_id == c.id,
            models.ComplaintFeedback.citizen_id == current_user.id,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Feedback has already been submitted for this complaint.",
        )

    clean_comment = req.comment.strip() if req.comment and req.comment.strip() else None
    now_utc = utc_now()
    fb = models.ComplaintFeedback(
        complaint_id=c.id,
        citizen_id=current_user.id,
        rating=req.rating,
        comment=clean_comment,
        created_at=now_utc,
        updated_at=now_utc,
    )
    try:
        db.add(fb)
        _notify_admins(db, f"New feedback received for #{c.id}: {fb.rating}/5 stars", c.id)
        db.commit()
        db.refresh(fb)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Feedback has already been submitted for this complaint.",
        ) from exc

    return _serialize_feedback(fb).model_dump()


@app.get("/api/complaints/{complaint_id}/feedback")
def get_complaint_feedback(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    c = db.query(models.Complaint).filter(models.Complaint.id == complaint_id.upper()).first()
    if not c:
        raise HTTPException(status_code=404, detail="Complaint ticket not found")

    if not _can_view_private_fields(c, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view feedback for this complaint.",
        )

    fb = (
        db.query(models.ComplaintFeedback)
        .filter(models.ComplaintFeedback.complaint_id == c.id)
        .first()
    )
    if not fb:
        return None
    return _serialize_feedback(fb).model_dump()


@app.get("/api/admin/feedback")
def list_all_feedback_for_admin(
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    rows = (
        db.query(models.ComplaintFeedback)
        .order_by(models.ComplaintFeedback.created_at.desc())
        .all()
    )
    results = []
    for fb in rows:
        item = _serialize_feedback(fb).model_dump()
        comp = fb.complaint
        item["complaintTitle"] = comp.title if comp else ""
        item["category"] = comp.category if comp else ""
        item["ward"] = comp.ward if comp else ""
        item["complaintStatus"] = comp.status if comp else ""
        item["assignedOfficerName"] = comp.officer.name if (comp and comp.officer) else None
        results.append(item)
    return results


def _adjust_officer_active_cases(db: Session, officer_id: Optional[str], delta: int) -> None:
    if not officer_id or delta == 0:
        return
    if delta > 0:
        db.query(models.Officer).filter(models.Officer.id == officer_id).update(
            {models.Officer.active_cases: func.coalesce(models.Officer.active_cases, 0) + delta},
            synchronize_session=False,
        )
    else:
        dec = abs(delta)
        db.query(models.Officer).filter(models.Officer.id == officer_id).update(
            {
                models.Officer.active_cases: case(
                    (
                        func.coalesce(models.Officer.active_cases, 0) >= dec,
                        func.coalesce(models.Officer.active_cases, 0) - dec,
                    ),
                    else_=0,
                )
            },
            synchronize_session=False,
        )


def _is_complaint_sla_eligible(c: models.Complaint) -> bool:
    if c.is_breached:
        return True
    if c.status in schemas.TERMINAL_STATUSES:
        return False
    created_at_utc = ensure_utc(c.created_at)
    sla_limit_utc = parse_utc_timestamp(c.sla_deadline)
    if sla_limit_utc is None and created_at_utc is not None:
        sla_limit_utc = created_at_utc + timedelta(hours=get_sla_hours(c.category))
    return sla_limit_utc is not None and utc_now() > sla_limit_utc


# ==================== Protected Admin Endpoints ====================
# Citizen cannot call these endpoints -> 403 Forbidden
@app.get("/api/officers")
def list_officers(
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    is_admin = bool(current_user and current_user.role in STAFF_ROLES)
    officers = db.query(models.Officer).filter(models.Officer.org_id == org.id).all()
    results = []
    for off in officers:
        item = {
            "id": off.id,
            "name": off.name,
            "department": off.department,
            "ward": off.ward,
            "activeCases": max(0, off.active_cases or 0),
            "isActive": bool(True if off.is_active is None else off.is_active),
        }
        if is_admin:
            item["phone"] = off.phone
        results.append(item)
    return results


@app.post("/api/admin/officers/recalculate-workload")
def recalculate_officers_workload_endpoint(
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    db.rollback()
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    max_attempts = 5 if is_sqlite else 1

    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))
            changes = recalculate_officer_workloads(db)
            db.commit()
            return {
                "success": True,
                "updatedCount": len(changes),
                "changes": changes,
            }
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database temporarily busy. Please retry.",
            ) from exc


class OfficerCreateRequest(BaseModel):
    name: str
    department: str
    ward: str
    phone: Optional[str] = ""


@app.post("/api/admin/officers", status_code=status.HTTP_201_CREATED)
def create_officer(
    req: OfficerCreateRequest,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    name = (req.name or "").strip()
    department = (req.department or "").strip()
    ward = (req.ward or "").strip()
    phone = (req.phone or "").strip()
    if not name or not department or not ward:
        raise HTTPException(status_code=400, detail="Officer name, department, and ward are required.")

    officer_id = f"off-{uuid.uuid4().hex[:6]}"
    new_off = models.Officer(
        id=officer_id,
        name=name,
        department=department,
        ward=ward,
        phone=phone or "Not provided",
        active_cases=0,
        is_active=True,
    )
    db.add(new_off)
    db.commit()
    db.refresh(new_off)
    return {
        "id": new_off.id,
        "name": new_off.name,
        "department": new_off.department,
        "ward": new_off.ward,
        "phone": new_off.phone,
        "activeCases": 0,
        "isActive": True,
    }


@app.delete("/api/admin/officers/{officer_id}")
def delete_officer(
    officer_id: str,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    off = db.query(models.Officer).filter(models.Officer.id == officer_id).first()
    if not off:
        raise HTTPException(status_code=404, detail="Officer not found.")

    assigned_complaints = (
        db.query(models.Complaint)
        .filter(models.Complaint.assigned_officer_id == officer_id)
        .all()
    )
    now_str = format_ist_display()
    for c in assigned_complaints:
        c.assigned_officer_id = None
        db.add(models.TimelineEvent(
            complaint_id=c.id,
            title="Officer Unassigned",
            description=f"{off.name} was removed from the active roster. Complaint awaits reassignment.",
            timestamp=now_str,
            is_completed=True,
            is_current=False,
        ))

    db.delete(off)
    db.commit()
    return {"success": True, "deletedId": officer_id}


@app.post("/api/complaints/{complaint_id}/assign-officer")
def assign_officer(
    complaint_id: str,
    req: schemas.AssignOfficerRequest,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_officer_or_superadmin)
):
    officer_id_clean = (req.officer_id or "").strip()
    if not officer_id_clean:
        raise HTTPException(status_code=404, detail="Officer not found")

    db.rollback()
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    max_attempts = 5 if is_sqlite else 1

    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))

            cq = db.query(models.Complaint).filter(
                models.Complaint.id == complaint_id.upper(),
                models.Complaint.org_id == org.id,
            )
            c = cq.first() if is_sqlite else cq.with_for_update().first()
            if not c:
                db.rollback()
                raise HTTPException(status_code=404, detail="Complaint not found")
            ensure_officer_complaint_access(admin_user, c)

            officer = (
                db.query(models.Officer)
                .filter(models.Officer.id == officer_id_clean, models.Officer.org_id == org.id)
                .first()
            )
            if not officer:
                db.rollback()
                raise HTTPException(status_code=404, detail=f"Officer '{officer_id_clean}' not found")

            if officer.is_active is False:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Selected officer is inactive and not eligible for assignment.",
                )

            if c.status in schemas.TERMINAL_STATUSES:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Cannot assign an officer to a {c.status.lower()} complaint. Reopen the complaint first.",
                )

            prev_officer_id = c.assigned_officer_id
            prev_officer_name = c.officer.name if c.officer else None
            instructions_clean = (req.instructions or "").strip()

            if prev_officer_id == officer.id:
                # Repeated assignment to the same officer: do not alter either counter
                if instructions_clean:
                    for event in c.timeline_events:
                        if event.step == "Assigned to Ward Officer":
                            event.description = f"Assigned to {officer.name} ({officer.department}). {instructions_clean}".strip()
                    db.add(models.ComplaintUpdate(
                        complaint_id=c.id,
                        title=f"Dispatch instructions updated for {officer.name}",
                        time_str="Just now",
                        icon="user-check",
                    ))
                db.commit()
                db.refresh(c)
                return format_complaint(c, admin_user, db=db)

            if prev_officer_id:
                _adjust_officer_active_cases(db, prev_officer_id, -1)
            _adjust_officer_active_cases(db, officer.id, 1)

            c.assigned_officer_id = officer.id
            if c.status == schemas.ComplaintStatus.SUBMITTED.value:
                c.status = schemas.ComplaintStatus.ASSIGNED.value

            for event in c.timeline_events:
                if event.step == "Assigned to Ward Officer":
                    event.status = "completed"
                    event.time_str = "Just now"
                    event.description = f"Assigned to {officer.name} ({officer.department}). {instructions_clean}".strip()

            update_title = (
                f"Officer reassigned from {prev_officer_name} to {officer.name} ({officer.department})"
                if prev_officer_name
                else f"Officer assigned: {officer.name} ({officer.department})"
            )
            db.add(models.ComplaintUpdate(
                complaint_id=c.id,
                title=update_title,
                time_str="Just now",
                icon="user-check",
            ))

            # Notify citizen of officer assignment
            citizen = db.query(models.User).filter(models.User.email == c.citizen_email).first()
            if citizen:
                _create_notification(db, citizen.id, f"Officer {officer.name} has been assigned to your complaint #{c.id}", c.id)

            db.commit()
            db.refresh(c)
            return format_complaint(c, admin_user, db=db)
        except HTTPException:
            raise
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Assignment service is temporarily busy. Please retry.",
            ) from exc


@app.post("/api/complaints/{complaint_id}/unassign-officer")
def unassign_officer(
    complaint_id: str,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    db.rollback()
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    max_attempts = 5 if is_sqlite else 1

    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))

            cq = db.query(models.Complaint).filter(models.Complaint.id == complaint_id.upper())
            c = cq.first() if is_sqlite else cq.with_for_update().first()
            if not c:
                db.rollback()
                raise HTTPException(status_code=404, detail="Complaint not found")

            prev_officer_id = c.assigned_officer_id
            if not prev_officer_id:
                db.rollback()
                c = db.query(models.Complaint).filter(models.Complaint.id == complaint_id.upper()).first()
                return format_complaint(c, admin_user, db=db)

            prev_officer_name = c.officer.name if c.officer else prev_officer_id
            if c.status not in schemas.TERMINAL_STATUSES:
                _adjust_officer_active_cases(db, prev_officer_id, -1)

            c.assigned_officer_id = None
            if c.status in (schemas.ComplaintStatus.ASSIGNED.value, schemas.ComplaintStatus.IN_PROGRESS.value):
                c.status = schemas.ComplaintStatus.SUBMITTED.value

            for event in c.timeline_events:
                if event.step == "Assigned to Ward Officer":
                    event.status = "pending"
                    event.time_str = "Pending"
                    event.description = "Awaiting field officer assignment."
                elif event.step == "Work in Progress" and c.status not in schemas.TERMINAL_STATUSES:
                    event.status = "pending"
                    event.time_str = "Pending"

            db.add(models.ComplaintUpdate(
                complaint_id=c.id,
                title=f"Officer unassigned ({prev_officer_name})",
                time_str="Just now",
                icon="user-minus",
            ))

            db.commit()
            db.refresh(c)
            return format_complaint(c, admin_user, db=db)
        except HTTPException:
            raise
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Assignment service is temporarily busy. Please retry.",
            ) from exc


def _apply_status_to_complaint(db: Session, c: models.Complaint, new_status_enum: schemas.ComplaintStatus, notes: Optional[str]):
    new_status = new_status_enum.value
    prev_status = c.status
    
    if c.assigned_officer_id:
        was_active = prev_status not in schemas.TERMINAL_STATUSES
        will_be_active = new_status not in schemas.TERMINAL_STATUSES
        if was_active and not will_be_active:
            _adjust_officer_active_cases(db, c.assigned_officer_id, -1)
        elif not was_active and will_be_active:
            _adjust_officer_active_cases(db, c.assigned_officer_id, 1)

    c.status = new_status

    has_closed_event = False
    for event in c.timeline_events:
        if new_status_enum == schemas.ComplaintStatus.ASSIGNED:
            if event.step == "Assigned to Ward Officer":
                event.status = "completed"
                event.time_str = "Just now"
                if notes:
                    event.description = notes
                elif event.description in ("Awaiting field triage.", "Awaiting field officer assignment."):
                    event.description = "Complaint assigned for field action."
        elif new_status_enum == schemas.ComplaintStatus.IN_PROGRESS:
            if event.step == "Assigned to Ward Officer" and event.status == "pending":
                event.status = "completed"
                event.time_str = "Just now"
            elif event.step == "Work in Progress":
                event.status = "current"
                event.time_str = "In Progress"
                event.description = notes or "Work underway on site."
            elif event.step == "Resolved & Verified":
                event.status = "pending"
                event.time_str = "Pending"
                event.description = "Final photo proof & citizen sign-off pending."
        elif new_status_enum == schemas.ComplaintStatus.RESOLVED:
            if event.step in ("Assigned to Ward Officer", "Work in Progress"):
                event.status = "completed"
            elif event.step == "Resolved & Verified":
                event.status = "completed"
                event.time_str = "Just now"
                event.description = notes or "Resolution verified with photo proof."
        elif new_status_enum == schemas.ComplaintStatus.CLOSED:
            event.status = "completed"
            if event.step == "Ticket Closed":
                has_closed_event = True
                event.time_str = "Just now"
                event.description = notes or "Complaint closed and archived."

    if new_status_enum == schemas.ComplaintStatus.CLOSED and not has_closed_event:
        max_order = max((e.order_idx for e in c.timeline_events), default=5)
        db.add(models.TimelineEvent(
            complaint_id=c.id,
            step="Ticket Closed",
            status="completed",
            time_str="Just now",
            description=notes or "Complaint closed and archived.",
            order_idx=max_order + 1
        ))

    db.add(models.ComplaintUpdate(
        complaint_id=c.id,
        title=f"Status updated to {new_status}",
        time_str="Just now",
        icon="check-circle" if new_status_enum in schemas.TERMINAL_STATUSES else "clock"
    ))

    # Notify citizen of status change
    citizen = db.query(models.User).filter(models.User.email == c.citizen_email).first()
    if citizen:
        _create_notification(db, citizen.id, f"Your complaint #{c.id} status is now: {new_status}", c.id)


@app.put("/api/complaints/{complaint_id}/status")
def update_status(
    complaint_id: str,
    req: schemas.UpdateStatusRequest,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_officer_or_superadmin)
):
    new_status_enum = req.status
    new_status = new_status_enum.value

    db.rollback()
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    max_attempts = 5 if is_sqlite else 1

    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))

            cq = db.query(models.Complaint).filter(
                models.Complaint.id == complaint_id.upper(),
                models.Complaint.org_id == org.id,
            )
            c = cq.first() if is_sqlite else cq.with_for_update().first()
            if not c:
                db.rollback()
                raise HTTPException(status_code=404, detail="Complaint not found")
            ensure_officer_complaint_access(admin_user, c)

            prev_status = c.status
            try:
                prev_status_enum = schemas.ComplaintStatus(prev_status)
            except ValueError:
                # Normalize any legacy record before validating transition
                prev_status_enum = (
                    schemas.ComplaintStatus.ASSIGNED
                    if c.assigned_officer_id
                    else schemas.ComplaintStatus.SUBMITTED
                )
                prev_status = prev_status_enum.value

            allowed_next = schemas.ALLOWED_STATUS_TRANSITIONS.get(prev_status_enum, set())
            if new_status_enum != prev_status_enum and new_status_enum not in allowed_next:
                db.rollback()
                allowed_list = sorted(s.value for s in allowed_next)
                allowed_msg = ", ".join(allowed_list) if allowed_list else "none (terminal status)"
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Invalid status transition from '{prev_status}' to '{new_status}'. "
                        f"Allowed next status: {allowed_msg}."
                    ),
                )

            if new_status_enum == schemas.ComplaintStatus.RESOLVED:
                after_url = (req.after_image_url or c.after_image_url or "").strip()
                resolve_note = (req.notes or "").strip()
                if not after_url or not resolve_note:
                    db.rollback()
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Cannot mark Resolved without an 'after' photo and officer resolution note.",
                    )
                c.after_image_url = after_url
                c.officer_resolve_note = resolve_note
                c.resolved_at = utc_now()
                c.escalation_status = "Resolved"

            _apply_status_to_complaint(db, c, new_status_enum, req.notes)

            # Master status changes also apply to children
            if not c.master_id:
                for child in c.children:
                    _apply_status_to_complaint(db, child, new_status_enum, req.notes)

            db.commit()
            db.refresh(c)
            return format_complaint(c, admin_user, db=db)
        except HTTPException:
            raise
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Status update service is temporarily busy. Please retry.",
            ) from exc


@app.post("/api/complaints/{complaint_id}/reopen")
def reopen_complaint(
    complaint_id: str,
    req: Optional[schemas.ReopenComplaintRequest] = None,
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_admin),
):
    """Explicit admin action to reopen a Resolved complaint for further work."""
    db.rollback()
    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    max_attempts = 5 if is_sqlite else 1

    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))

            c = db.query(models.Complaint).filter(models.Complaint.id == complaint_id.upper()).first()
            if not c:
                db.rollback()
                raise HTTPException(status_code=404, detail="Complaint not found")

            if c.status != schemas.ComplaintStatus.RESOLVED.value:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Only resolved complaints can be reopened.",
                )

            notes_clean = ((req.notes if req else "") or "").strip()
            if c.assigned_officer_id:
                c.status = schemas.ComplaintStatus.IN_PROGRESS.value
                _adjust_officer_active_cases(db, c.assigned_officer_id, 1)
            else:
                c.status = schemas.ComplaintStatus.SUBMITTED.value

            for event in c.timeline_events:
                if event.step == "Work in Progress":
                    event.status = "current" if c.assigned_officer_id else "pending"
                    event.time_str = "In Progress" if c.assigned_officer_id else "Pending"
                    event.description = notes_clean or "Reopened by administrator for follow-up action."
                elif event.step == "Resolved & Verified":
                    event.status = "pending"
                    event.time_str = "Pending"
                    event.description = "Final photo proof & citizen sign-off pending."

            db.add(models.ComplaintUpdate(
                complaint_id=c.id,
                title=notes_clean or f"Complaint reopened by admin ({c.status})",
                time_str="Just now",
                icon="activity",
            ))

            _notify_admins(db, f"Complaint reopened: #{c.id}", c.id)

            db.commit()
            db.refresh(c)
            return format_complaint(c, admin_user, db=db)
        except HTTPException:
            raise
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Reopen service is temporarily busy. Please retry.",
            ) from exc


# Admin can reply to complaints from admin panel
@app.post("/api/admin/complaints/{complaint_id}/reply")
def admin_reply_complaint(
    complaint_id: str,
    req: schemas.AdminReplyRequest,
    admin_user: models.User = Depends(require_officer_or_superadmin),
    db: Session = Depends(get_db)
):
    c = db.query(models.Complaint).filter(models.Complaint.id == complaint_id.upper()).first()
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    ensure_officer_complaint_access(admin_user, c)

    new_cm = models.Comment(
        id=f"c-{int(datetime.utcnow().timestamp() * 1000)}",
        complaint_id=c.id,
        user_name=f"Admin ({admin_user.name})",
        text=req.text,
        time_str="Just now",
        is_official=True
    )
    db.add(new_cm)
    
    update_log = models.ComplaintUpdate(
        complaint_id=c.id,
        title=f"Official response issued: '{req.text[:40]}...'",
        time_str="Just now",
        icon="message-square"
    )
    db.add(update_log)
    
    # Notify citizen of admin reply
    citizen = db.query(models.User).filter(models.User.email == c.citizen_email).first()
    if citizen:
        _create_notification(db, citizen.id, f"Admin has replied to your complaint #{c.id}", c.id)

    db.commit()

    return {
        "success": True,
        "comment": {
            "id": new_cm.id,
            "user": new_cm.user_name,
            "text": new_cm.text,
            "time": new_cm.time_str,
            "isOfficial": True
        }
    }

# ==================== Rewards Endpoints ====================
def _generate_unique_voucher_code(db: Session, static_catalog_code: Optional[str] = None) -> str:
    """Generate a unique cryptographically random voucher code, never reusing static seeded codes."""
    for _ in range(10):
        candidate = f"FMC-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
        if static_catalog_code and candidate == static_catalog_code:
            continue
        exists_claim = db.query(models.ClaimedReward.id).filter(models.ClaimedReward.code == candidate).first()
        exists_tx = db.query(models.RewardTransaction.id).filter(models.RewardTransaction.voucher_code == candidate).first()
        if not exists_claim and not exists_tx:
            return candidate
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Unable to generate a unique voucher code. Please try again.",
    )


@app.get("/api/rewards")
def list_rewards(
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
):
    rewards = db.query(models.RewardItem).filter(models.RewardItem.org_id == org.id).all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "points": r.points,
            "category": r.category,
            "icon": r.icon,
            "description": r.description,
            "code": ""
        } for r in rewards
    ]


@app.post("/api/rewards/redeem")
def redeem_reward(
    req: schemas.RedeemRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user) # Must be authenticated citizen
):
    idempotency_key = (request.headers.get("Idempotency-Key") or req.idempotency_key or "").strip() or None

    # End any prior read transaction (e.g. from get_current_user) before acquiring atomic write lock
    db.rollback()

    is_sqlite = db.bind is not None and db.bind.dialect.name == "sqlite"
    max_attempts = 5 if is_sqlite else 1

    for attempt in range(max_attempts):
        try:
            if is_sqlite:
                db.execute(text("BEGIN IMMEDIATE"))

            reward = db.query(models.RewardItem).filter(models.RewardItem.id == req.reward_id).first()
            if not reward:
                db.rollback()
                raise HTTPException(status_code=404, detail="Reward catalog item not found")

            if reward.points is None or reward.points <= 0:
                db.rollback()
                raise HTTPException(status_code=400, detail="Invalid reward point configuration")

            user_q = db.query(models.User).filter(models.User.id == current_user.id)
            user_row = user_q.first() if is_sqlite else user_q.with_for_update().first()
            if not user_row:
                db.rollback()
                raise HTTPException(status_code=404, detail="User not found")

            if idempotency_key is not None:
                existing_tx = (
                    db.query(models.RewardTransaction)
                    .filter(
                        models.RewardTransaction.user_id == current_user.id,
                        models.RewardTransaction.idempotency_key == idempotency_key,
                    )
                    .first()
                )
                if existing_tx is not None:
                    db.rollback()
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Duplicate redemption request detected.",
                    )

            balance_before = user_row.points_balance or 0
            if balance_before < reward.points:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient reward points: balance is {balance_before}, but {reward.points} required"
                )

            updated_rows = (
                db.query(models.User)
                .filter(
                    models.User.id == current_user.id,
                    models.User.points_balance >= reward.points,
                )
                .update(
                    {models.User.points_balance: models.User.points_balance - reward.points},
                    synchronize_session=False,
                )
            )
            if updated_rows != 1:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Insufficient reward points for redemption.",
                )

            balance_after = balance_before - reward.points
            if balance_after < 0:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Insufficient reward points for redemption.",
                )

            now_utc = utc_now()
            voucher_code = _generate_unique_voucher_code(db, reward.code)
            claim_id = f"claim-{int(now_utc.timestamp())}-{secrets.token_hex(4)}"
            tx_id = f"rtx-{int(now_utc.timestamp())}-{secrets.token_hex(4)}"

            claimed = models.ClaimedReward(
                id=claim_id,
                user_email=user_row.email,
                reward_id=reward.id,
                title=reward.title,
                code=voucher_code,
                points_spent=reward.points,
                claimed_at=now_utc.strftime("%d %b %Y"),
            )
            db.add(claimed)
            db.flush()

            tx = models.RewardTransaction(
                id=tx_id,
                user_id=user_row.id,
                user_email=user_row.email,
                reward_id=reward.id,
                claimed_reward_id=claimed.id,
                voucher_code=voucher_code,
                points_deducted=reward.points,
                balance_before=balance_before,
                balance_after=balance_after,
                idempotency_key=idempotency_key,
                created_at=now_utc,
            )
            db.add(tx)
            db.commit()

            return {
                "success": True,
                "remainingPoints": balance_after,
                "transactionId": tx.id,
                "voucher": {
                    "id": claimed.id,
                    "title": claimed.title,
                    "code": claimed.code,
                    "pointsSpent": claimed.points_spent,
                    "claimedAt": claimed.claimed_at
                }
            }
        except HTTPException:
            raise
        except IntegrityError as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Duplicate or conflicting reward redemption detected.",
            ) from exc
        except OperationalError as exc:
            db.rollback()
            if "locked" in str(exc).lower() and attempt < max_attempts - 1:
                time.sleep(0.05 * (attempt + 1))
                continue
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Reward service is temporarily busy. Please retry.",
            ) from exc


@app.get("/api/rewards/claimed")
def list_claimed_rewards(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    claims = (
        db.query(models.ClaimedReward)
        .filter(models.ClaimedReward.user_email == current_user.email)
        .order_by(models.ClaimedReward.id.desc())
        .all()
    )
    return [
        {
            "id": cl.id,
            "rewardId": cl.reward_id,
            "title": cl.title,
            "code": cl.code,
            "pointsSpent": cl.points_spent,
            "claimedAt": cl.claimed_at,
        }
        for cl in claims
    ]


# ==================== Portal Content Endpoint (Database-Backed) ====================
@app.get("/api/portal/content")
def get_portal_content(
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
):
    categories = db.query(models.ServiceCategory).filter(models.ServiceCategory.org_id == org.id).all()
    announcements = db.query(models.Announcement).filter(models.Announcement.org_id == org.id).all()
    testimonials = db.query(models.Testimonial).all()
    return {
        "categories": [
            {
                "id": cat.id,
                "name": cat.name,
                "desc": cat.desc,
                "icon": cat.icon,
                "slaHours": cat.sla_hours,
            }
            for cat in categories
        ],
        "announcements": [
            {"id": a.id, "title": a.title, "date": a.date, "tag": a.tag}
            for a in announcements
        ],
        "testimonials": [
            {
                "id": tm.id,
                "name": tm.name,
                "locality": tm.locality,
                "initials": tm.initials,
                "stars": tm.stars,
                "quote": tm.quote,
            }
            for tm in testimonials
        ],
    }


# ==================== CityAssist RAG + DB Ticket Lookup Endpoint ====================
_ASSIST_STOPWORDS = {
    "a", "an", "the", "is", "are", "was", "were", "am", "be", "to", "of", "for",
    "in", "on", "at", "by", "with", "and", "or", "can", "i", "my", "me", "we",
    "you", "your", "how", "what", "when", "where", "who", "do", "does", "kya",
    "hai", "ka", "ki", "ke", "ko", "mein", "se", "aur", "please", "tell", "about",
}


def _tokenize_assist(text_val: str) -> list:
    tokens = re.findall(r"[a-z0-9]+", (text_val or "").lower())
    return [t for t in tokens if len(t) > 1 and t not in _ASSIST_STOPWORDS]


def _retrieve_rag_docs(query: str, db: Session, top_k: int = 2, org_id: str = "default") -> list:
    docs = db.query(models.KnowledgeDoc).filter(models.KnowledgeDoc.org_id == org_id).all()
    q_tokens = _tokenize_assist(query)
    if not docs or not q_tokens:
        return []

    doc_tokens_list = [_tokenize_assist(f"{d.title} {d.tags} {d.content}") for d in docs]
    n_docs = len(docs)
    df = Counter()
    for dtoks in doc_tokens_list:
        for tok in set(dtoks):
            df[tok] += 1

    def idf(tok: str) -> float:
        return math.log((1 + n_docs) / (1 + df.get(tok, 0))) + 1.0

    q_tf = Counter(q_tokens)
    q_vec = {tok: (cnt / len(q_tokens)) * idf(tok) for tok, cnt in q_tf.items()}
    q_norm = math.sqrt(sum(v * v for v in q_vec.values())) or 1.0

    scored = []
    for doc, dtoks in zip(docs, doc_tokens_list):
        if not dtoks:
            continue
        d_tf = Counter(dtoks)
        overlap = set(q_tf.keys()) & set(d_tf.keys())
        if not overlap:
            continue
        d_vec = {tok: (cnt / len(dtoks)) * idf(tok) for tok, cnt in d_tf.items()}
        d_norm = math.sqrt(sum(v * v for v in d_vec.values())) or 1.0
        dot = sum(q_vec[tok] * d_vec[tok] for tok in overlap)
        score = dot / (q_norm * d_norm)
        if score >= 0.12:
            scored.append((score, doc))

    scored.sort(key=lambda item: item[0], reverse=True)
    return scored[:top_k]


def _lookup_user_ticket_for_assist(
    message: str,
    current_user: Optional[models.User],
    db: Session,
    org_id: str = "default",
) -> Optional[schemas.AssistResponse]:
    ticket_match = re.search(r"\b(CM-\d+)\b", message, re.IGNORECASE)
    lower = message.lower()
    asks_status = bool(
        ticket_match
        or "my complaint" in lower
        or "my ticket" in lower
        or "complaint status" in lower
        or "ticket status" in lower
        or "mera complaint" in lower
        or "status of cm" in lower
    )
    if not asks_status:
        return None

    if not current_user:
        return schemas.AssistResponse(
            reply="Please sign in first to check your complaint status. For privacy, ticket status lookups are restricted to the logged-in complaint owner.",
            sources=[],
            usedTicketLookup=False,
        )

    if ticket_match:
        ticket_id = ticket_match.group(1).upper()
        complaint = (
            db.query(models.Complaint)
            .filter(
                models.Complaint.id == ticket_id,
                models.Complaint.org_id == org_id,
                models.Complaint.citizen_email == current_user.email,
            )
            .first()
        )
        if not complaint:
            return schemas.AssistResponse(
                reply=f"No complaint with ID {ticket_id} was found under your account ({current_user.email}). I can only show complaints you submitted.",
                sources=[],
                usedTicketLookup=True,
            )
        officer_info = f" Assigned officer: {complaint.officer.name}." if complaint.officer else " Officer assignment is pending."
        sla_info = f" SLA target: {complaint.sla_deadline}." if complaint.sla_deadline else ""
        return schemas.AssistResponse(
            reply=f"Ticket #{complaint.id} ({complaint.category} - {complaint.title}) is currently '{complaint.status}' under {complaint.department}.{officer_info}{sla_info}",
            sources=[f"Complaint DB: #{complaint.id}"],
            usedTicketLookup=True,
        )

    # No specific ticket ID: look up latest own complaints from DB
    my_complaints = (
        db.query(models.Complaint)
        .filter(
            models.Complaint.org_id == org_id,
            models.Complaint.citizen_email == current_user.email,
        )
        .order_by(models.Complaint.created_at.desc())
        .limit(3)
        .all()
    )
    if not my_complaints:
        return schemas.AssistResponse(
            reply="You do not have any submitted complaints in the database yet.",
            sources=["Complaint DB"],
            usedTicketLookup=True,
        )

    summaries = [f"#{c.id}: {c.status} ({c.category})" for c in my_complaints]
    return schemas.AssistResponse(
        reply=f"Your recent complaints: {'; '.join(summaries)}.",
        sources=[f"Complaint DB: #{c.id}" for c in my_complaints],
        usedTicketLookup=True,
    )


@app.post("/api/assist", response_model=schemas.AssistResponse)
def assist_chat(
    req: schemas.AssistRequest,
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    message = (req.message or "").strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    # 1. Deterministic database lookup for ticket status (never guessed by an LLM)
    ticket_response = _lookup_user_ticket_for_assist(message, current_user, db, org_id=org.id)
    if ticket_response is not None:
        return ticket_response

    # 2. RAG retrieval over database FAQ & SLA documents
    matched_docs = _retrieve_rag_docs(message, db, top_k=2, org_id=org.id)
    if not matched_docs:
        return schemas.AssistResponse(
            reply="Mujhe iska jawab pata nahi hai (I don't know). I can only answer questions found in FixMyCity's FAQ and SLA documents, or check your own complaint status when signed in.",
            sources=[],
            usedTicketLookup=False,
        )

    top_docs = [doc for _, doc in matched_docs]
    answer_text = " ".join(doc.content for doc in top_docs)
    return schemas.AssistResponse(
        reply=answer_text,
        sources=[f"{doc.doc_type}: {doc.title}" for doc in top_docs],
        usedTicketLookup=False,
    )

# ==================== Fully Dynamic Stats Endpoint ====================
@app.get("/api/stats")
def get_stats(
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
):
    is_admin = bool(current_user and current_user.role in STAFF_ROLES)
    base_q = db.query(models.Complaint).filter(models.Complaint.org_id == org.id)
    total = base_q.count()
    submitted = base_q.filter(models.Complaint.status == schemas.ComplaintStatus.SUBMITTED.value).count()
    assigned = base_q.filter(models.Complaint.status == schemas.ComplaintStatus.ASSIGNED.value).count()
    in_progress = base_q.filter(models.Complaint.status == schemas.ComplaintStatus.IN_PROGRESS.value).count()
    resolved = base_q.filter(models.Complaint.status == schemas.ComplaintStatus.RESOLVED.value).count()
    closed = base_q.filter(models.Complaint.status == schemas.ComplaintStatus.CLOSED.value).count()
    pending = submitted + assigned
    sla_breached = base_q.filter(models.Complaint.is_breached == True).count()

    distinct_categories = [
        cat for (cat,) in base_q.with_entities(models.Complaint.category).distinct().all() if cat
    ]
    by_category = {
        cat: base_q.filter(models.Complaint.category == cat).count()
        for cat in distinct_categories
    }

    officers = db.query(models.Officer).filter(models.Officer.org_id == org.id).all()
    officer_workload = []
    active_officers_count = 0
    for off in officers:
        is_active_flag = bool(True if off.is_active is None else off.is_active)
        if is_active_flag:
            active_officers_count += 1
        entry = {
            "id": off.id,
            "name": off.name,
            "department": off.department,
            "ward": off.ward,
            "activeCases": max(0, off.active_cases or 0),
            "isActive": is_active_flag,
        }
        if is_admin:
            entry["phone"] = off.phone
        officer_workload.append(entry)

    resolved_rows = (
        base_q.with_entities(models.Complaint.created_at, models.Complaint.resolved_at)
        .filter(
            models.Complaint.resolved_at.isnot(None),
            models.Complaint.created_at.isnot(None),
        )
        .all()
    )
    resolution_hours_list = []
    for c_at, r_at in resolved_rows:
        c_utc = c_at if c_at.tzinfo else c_at.replace(tzinfo=timezone.utc)
        r_utc = r_at if r_at.tzinfo else r_at.replace(tzinfo=timezone.utc)
        diff_hrs = (r_utc - c_utc).total_seconds() / 3600.0
        if diff_hrs >= 0:
            resolution_hours_list.append(diff_hrs)
    avg_resolution_hours = (
        round(sum(resolution_hours_list) / len(resolution_hours_list), 1)
        if resolution_hours_list
        else None
    )

    return {
        "total": total,
        "submitted": submitted,
        "assigned": assigned,
        "inProgress": in_progress,
        "resolved": resolved,
        "closed": closed,
        "pending": pending,
        "slaBreached": sla_breached,
        "activeOfficers": active_officers_count,
        "avgResolutionHours": avg_resolution_hours,
        "byCategory": by_category,
        "officerWorkload": officer_workload
    }
