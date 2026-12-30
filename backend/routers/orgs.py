import json
import re
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

import escalation
import models
import tenancy
from auth_utils import get_current_user
from database import get_db

router = APIRouter(tags=["Organizations & Multi-Tenancy"])


class OrgCreateRequest(BaseModel):
    name: str
    slug: Optional[str] = None
    org_type: str = "municipal"
    is_public: bool = True
    requires_approval: bool = False
    tracking_only: Optional[bool] = None
    settings: Optional[dict] = None


class OrgSettingsUpdate(BaseModel):
    name: Optional[str] = None
    is_public: Optional[bool] = None
    requires_approval: Optional[bool] = None
    tracking_only: Optional[bool] = None
    settings: Optional[dict] = None


class JoinOrgRequest(BaseModel):
    invite_code: Optional[str] = None
    org_id: Optional[str] = None


class MemberUpdateRequest(BaseModel):
    status: Optional[str] = None  # active | pending | removed
    role: Optional[str] = None  # Citizen | Officer | Auditor | OrgAdmin
    level_no: Optional[int] = None


class CategoryItem(BaseModel):
    name: str
    desc: str = ""
    icon: str = "Road"
    sla_hours: int = 24


def _serialize_org(org: models.Organization, include_invite: bool = False) -> dict:
    try:
        settings = json.loads(org.settings_json or "{}")
    except Exception:
        settings = {}
    out = {
        "id": org.id,
        "name": org.name,
        "slug": org.slug,
        "orgType": org.org_type,
        "isPublic": bool(org.is_public),
        "requiresApproval": bool(org.requires_approval),
        "trackingOnly": bool(org.tracking_only),
        "isActive": bool(org.is_active),
        "settings": settings,
        "createdAt": escalation.format_utc_iso(org.created_at),
    }
    if include_invite:
        out["inviteCode"] = org.invite_code
    return out


# ---------------- Public & Join Endpoints ----------------

@router.get("/api/orgs/public")
def list_public_organizations(db: Session = Depends(get_db)):
    rows = (
        db.query(models.Organization)
        .filter(models.Organization.is_public == True, models.Organization.is_active == True)
        .order_by(models.Organization.name.asc())
        .all()
    )
    return [_serialize_org(r, include_invite=False) for r in rows]


@router.get("/api/orgs/mine")
def list_my_organizations(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    mems = (
        db.query(models.Membership)
        .filter(models.Membership.user_id == current_user.id, models.Membership.status != "removed")
        .all()
    )
    org_ids = [m.org_id for m in mems]
    orgs_map = {
        o.id: o
        for o in db.query(models.Organization).filter(models.Organization.id.in_(org_ids)).all()
    } if org_ids else {}

    result = []
    for m in mems:
        org = orgs_map.get(m.org_id)
        if not org or not org.is_active:
            continue
        item = _serialize_org(org, include_invite=(m.role == "OrgAdmin"))
        item["membership"] = {
            "role": m.role,
            "levelNo": m.level_no,
            "status": m.status,
        }
        result.append(item)
    return result


@router.post("/api/orgs/join")
def join_organization(
    req: JoinOrgRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    org = None
    if req.invite_code and req.invite_code.strip():
        code = req.invite_code.strip().upper()
        org = db.query(models.Organization).filter(models.Organization.invite_code == code).first()
    elif req.org_id and req.org_id.strip():
        org = tenancy._resolve_org_by_identifier(db, req.org_id)
        if org and not org.is_public:
            raise HTTPException(status_code=403, detail="This organization requires an invite code.")

    if not org or not org.is_active:
        raise HTTPException(status_code=404, detail="Organization not found or inactive.")

    existing = (
        db.query(models.Membership)
        .filter(models.Membership.user_id == current_user.id, models.Membership.org_id == org.id)
        .first()
    )
    if existing and existing.status == "active":
        return {"orgId": org.id, "slug": org.slug, "status": "active", "role": existing.role}

    new_status = "pending" if org.requires_approval else "active"
    if existing:
        existing.status = new_status
        existing.role = existing.role or "Citizen"
    else:
        db.add(models.Membership(
            user_id=current_user.id,
            org_id=org.id,
            role="Citizen",
            status=new_status,
        ))
    db.commit()
    return {"orgId": org.id, "slug": org.slug, "status": new_status, "role": "Citizen"}


# ---------------- Current Org & OrgAdmin Endpoints ----------------

@router.get("/api/org/current")
def get_current_org_details(
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.get_current_membership),
    db: Session = Depends(get_db),
):
    cats = (
        db.query(models.ServiceCategory)
        .filter(models.ServiceCategory.org_id == org.id)
        .order_by(models.ServiceCategory.name.asc())
        .all()
    )
    data = _serialize_org(org, include_invite=(mem.role == "OrgAdmin"))
    data["membership"] = {"role": mem.role, "levelNo": mem.level_no, "status": mem.status}
    data["categories"] = [
        {"id": c.id, "name": c.name, "desc": c.desc, "icon": c.icon, "slaHours": c.sla_hours}
        for c in cats
    ]
    return data


@router.put("/api/org/settings")
def update_org_settings(
    req: OrgSettingsUpdate,
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.require_org_admin),
    db: Session = Depends(get_db),
):
    if req.name is not None and req.name.strip():
        org.name = req.name.strip()
    if req.is_public is not None:
        org.is_public = bool(req.is_public)
    if req.requires_approval is not None:
        org.requires_approval = bool(req.requires_approval)
    if req.tracking_only is not None:
        org.tracking_only = bool(req.tracking_only)
    if req.settings is not None:
        try:
            cur = json.loads(org.settings_json or "{}")
        except Exception:
            cur = {}
        cur.update(req.settings)
        org.settings_json = json.dumps(cur)
    db.commit()
    return _serialize_org(org, include_invite=True)


@router.post("/api/org/invite-code/regenerate")
def regenerate_invite_code(
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.require_org_admin),
    db: Session = Depends(get_db),
):
    org.invite_code = tenancy.generate_invite_code()
    db.commit()
    return {"orgId": org.id, "inviteCode": org.invite_code}


@router.get("/api/org/categories")
def list_org_categories(
    org: models.Organization = Depends(tenancy.get_optional_org),
    db: Session = Depends(get_db),
):
    rows = db.query(models.ServiceCategory).filter(models.ServiceCategory.org_id == org.id).all()
    return [{"id": c.id, "name": c.name, "desc": c.desc, "icon": c.icon, "slaHours": c.sla_hours} for c in rows]


@router.put("/api/org/categories")
def update_org_categories(
    items: List[CategoryItem],
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.require_org_admin),
    db: Session = Depends(get_db),
):
    if not items:
        raise HTTPException(status_code=400, detail="At least one category is required.")
    db.query(models.ServiceCategory).filter(models.ServiceCategory.org_id == org.id).delete()
    for idx, it in enumerate(items):
        slug_part = re.sub(r"[^a-z0-9]+", "-", it.name.lower()).strip("-") or f"cat-{idx + 1}"
        db.add(models.ServiceCategory(
            id=f"{org.id}-{slug_part}-{idx + 1}",
            org_id=org.id,
            name=it.name.strip(),
            desc=it.desc.strip(),
            icon=it.icon,
            sla_hours=max(1, int(it.sla_hours)),
        ))
    db.commit()
    return list_org_categories(org=org, db=db)


@router.get("/api/org/members")
def list_org_members(
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.require_org_admin),
    db: Session = Depends(get_db),
):
    mems = db.query(models.Membership).filter(models.Membership.org_id == org.id).all()
    uids = [m.user_id for m in mems]
    users_map = {
        u.id: u
        for u in db.query(models.User).filter(models.User.id.in_(uids)).all()
    } if uids else {}

    out = []
    for m in mems:
        u = users_map.get(m.user_id)
        if not u:
            continue
        out.append({
            "userId": u.id,
            "name": u.name,
            "email": u.email,
            "role": m.role,
            "levelNo": m.level_no,
            "status": m.status,
            "createdAt": escalation.format_utc_iso(m.created_at),
        })
    return out


@router.put("/api/org/members/{user_id}")
def update_org_member(
    user_id: str,
    req: MemberUpdateRequest,
    org: models.Organization = Depends(tenancy.get_current_org),
    mem: models.Membership = Depends(tenancy.require_org_admin),
    db: Session = Depends(get_db),
):
    target = (
        db.query(models.Membership)
        .filter(models.Membership.user_id == user_id, models.Membership.org_id == org.id)
        .first()
    )
    if not target:
        raise HTTPException(status_code=404, detail="Membership not found in this organization.")
    if req.status is not None:
        if req.status not in ("active", "pending", "removed"):
            raise HTTPException(status_code=400, detail="Invalid membership status.")
        target.status = req.status
    if req.role is not None:
        if req.role not in ("Citizen", "Officer", "Auditor", "OrgAdmin"):
            raise HTTPException(status_code=400, detail="Invalid membership role.")
        target.role = req.role
    if req.level_no is not None:
        target.level_no = int(req.level_no)
    db.commit()
    return {
        "userId": target.user_id,
        "orgId": target.org_id,
        "role": target.role,
        "levelNo": target.level_no,
        "status": target.status,
    }


# ---------------- PlatformAdmin Endpoints ----------------

@router.get("/api/platform/orgs")
def platform_list_orgs(
    db: Session = Depends(get_db),
    platform_user: models.User = Depends(tenancy.require_platform_admin),
):
    rows = db.query(models.Organization).order_by(models.Organization.created_at.desc()).all()
    return [_serialize_org(r, include_invite=True) for r in rows]


@router.post("/api/platform/orgs")
def platform_create_org(
    req: OrgCreateRequest,
    db: Session = Depends(get_db),
    platform_user: models.User = Depends(tenancy.require_platform_admin),
):
    presets = tenancy.load_org_presets()
    org_type = (req.org_type or "municipal").strip().lower()
    if org_type not in presets:
        raise HTTPException(status_code=400, detail=f"Unsupported org_type '{org_type}'.")

    preset = presets[org_type]
    raw_slug = req.slug or req.name
    slug = re.sub(r"[^a-z0-9]+", "-", raw_slug.lower()).strip("-")
    if not slug:
        raise HTTPException(status_code=400, detail="Valid organization name or slug is required.")
    if db.query(models.Organization).filter(models.Organization.slug == slug).first():
        raise HTTPException(status_code=400, detail="Organization slug already exists.")

    settings = {
        "area_label": preset.get("area_label", "Ward"),
        "helpline": preset.get("helpline", ""),
        "default_language": preset.get("default_language", "en"),
    }
    if req.settings:
        settings.update(req.settings)

    tracking_only = (
        bool(req.tracking_only)
        if req.tracking_only is not None
        else bool(preset.get("tracking_only", False))
    )

    org = models.Organization(
        id=f"org-{uuid.uuid4().hex[:8]}",
        name=req.name.strip(),
        slug=slug,
        org_type=org_type,
        invite_code=tenancy.generate_invite_code(),
        is_public=bool(req.is_public),
        requires_approval=bool(req.requires_approval),
        tracking_only=tracking_only,
        is_active=True,
        settings_json=json.dumps(settings),
    )
    db.add(org)
    db.flush()
    tenancy.seed_org_defaults(db, org)
    db.commit()
    return _serialize_org(org, include_invite=True)


@router.patch("/api/platform/orgs/{org_id}/status")
def platform_toggle_org_status(
    org_id: str,
    is_active: bool = Query(...),
    db: Session = Depends(get_db),
    platform_user: models.User = Depends(tenancy.require_platform_admin),
):
    org = db.query(models.Organization).filter(models.Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    if org.id == "default" and not is_active:
        raise HTTPException(status_code=400, detail="Default organization cannot be deactivated.")
    org.is_active = bool(is_active)
    db.commit()
    return _serialize_org(org, include_invite=True)


# ---------------- Slug-Scoped Public Endpoints ----------------

@router.get("/api/public/{slug}/transparency")
def get_public_transparency_by_slug(
    slug: str,
    ward: Optional[str] = None,
    department: Optional[str] = None,
    db: Session = Depends(get_db),
):
    org = db.query(models.Organization).filter(models.Organization.slug == slug.lower()).first()
    if not org or not org.is_active or not org.is_public:
        raise HTTPException(status_code=404, detail="Public organization portal not found.")
    from routers.escalation import compute_transparency_payload
    return compute_transparency_payload(db=db, org=org, ward=ward, department=department)


@router.get("/api/public/{slug}/complaints/{complaint_id}")
def get_public_complaint_by_slug(
    slug: str,
    complaint_id: str,
    db: Session = Depends(get_db),
):
    org = db.query(models.Organization).filter(models.Organization.slug == slug.lower()).first()
    if not org or not org.is_active or not org.is_public:
        raise HTTPException(status_code=404, detail="Public organization portal not found.")
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found in this organization.")
    return {
        "id": c.id,
        "orgId": c.org_id,
        "orgName": org.name,
        "title": c.title,
        "category": c.category,
        "ward": c.ward,
        "status": c.status,
        "currentLevel": c.current_level or 1,
        "escalationStatus": c.escalation_status,
        "reportedAt": c.reported_at,
        "upvotes": c.upvotes or 0,
    }
