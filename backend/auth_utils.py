import os
import bcrypt
import jwt
from datetime import datetime, timedelta
from typing import Optional
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from database import get_db
import models

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BACKEND_DIR, ".env"))

_JWT_PLACEHOLDERS = {
    "",
    "your-strong-random-jwt-secret-key",
    "change-me",
    "secret",
}

SECRET_KEY = (os.getenv("JWT_SECRET") or "").strip()
if SECRET_KEY.lower() in _JWT_PLACEHOLDERS:
    raise RuntimeError(
        "JWT_SECRET environment variable is required and must not be a placeholder. "
        "Set JWT_SECRET in backend/.env before starting the server."
    )

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", str(60 * 24)))

security = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not hashed_password:
        return False
    try:
        return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))
    except Exception:
        return False


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "iat": datetime.utcnow()})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.PyJWTError:
        return None


def get_current_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db)
) -> models.User:
    if not auth or not auth.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = auth.credentials
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user_id: str = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token payload",
        )
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return user


STAFF_ROLES = {"SuperAdmin", "Officer", "Auditor", "Admin"}
SUPERADMIN_ROLES = {"SuperAdmin", "Admin"}


def require_superadmin(current_user: models.User = Depends(get_current_user)) -> models.User:
    if current_user.role not in SUPERADMIN_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: SuperAdmin role required for this operation",
        )
    if current_user.must_change_password:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Password change required before accessing administrative operations.",
        )
    return current_user


require_admin = require_superadmin


def require_officer_or_superadmin(current_user: models.User = Depends(get_current_user)) -> models.User:
    if current_user.role not in (SUPERADMIN_ROLES | {"Officer"}):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Officer or SuperAdmin role required",
        )
    if current_user.must_change_password:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Password change required before accessing operations.",
        )
    return current_user


def require_auditor_or_superadmin(current_user: models.User = Depends(get_current_user)) -> models.User:
    if current_user.role not in (SUPERADMIN_ROLES | {"Auditor"}):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Auditor or SuperAdmin role required",
        )
    return current_user


def require_staff(current_user: models.User = Depends(get_current_user)) -> models.User:
    if current_user.role not in STAFF_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Staff role required",
        )
    return current_user


def ensure_officer_complaint_access(user: models.User, complaint: models.Complaint) -> None:
    if user.role != "Officer":
        return
    if complaint.status in ("Resolved", "Closed"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Officers can only act on active complaints at their assigned level.",
        )
    if user.level_no is not None and (complaint.current_level or 1) != user.level_no:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Forbidden: Complaint is at L{complaint.current_level or 1}, but your account is L{user.level_no}.",
        )
    user_ward = (user.ward or "").strip()
    if user_ward and user_ward.lower() not in ("all", "hq"):
        if (complaint.ward or "").strip().lower() != user_ward.lower():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: Complaint belongs to a different ward.",
            )
    user_dept = (user.department or "").strip()
    if user_dept and user_dept.lower() != "all":
        comp_cat = (complaint.category or "").strip().lower()
        comp_dept = (complaint.department or "").strip().lower()
        if user_dept.lower() not in (comp_cat, comp_dept):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: Complaint belongs to a different department.",
            )


def require_citizen_or_admin(current_user: models.User = Depends(get_current_user)) -> models.User:
    if current_user.role not in ({"Citizen"} | STAFF_ROLES):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Access denied"
        )
    return current_user


def get_optional_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db)
) -> Optional[models.User]:
    if not auth or not auth.credentials:
        return None
    try:
        payload = decode_access_token(auth.credentials)
        if not payload:
            return None
        user_id = payload.get("sub")
        return db.query(models.User).filter(models.User.id == user_id).first()
    except Exception:
        return None
