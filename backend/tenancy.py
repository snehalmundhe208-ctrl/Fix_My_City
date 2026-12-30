import json
import os
import secrets
from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

import models
from auth_utils import get_current_user, get_optional_user
from database import Base, SessionLocal, engine

PRESETS_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "presets", "org_presets.json")


def load_org_presets() -> dict:
    with open(PRESETS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def generate_invite_code() -> str:
    return secrets.token_hex(4).upper()


def _map_user_role_to_membership_role(user_role: str) -> str:
    if user_role in ("SuperAdmin", "Admin", "OrgAdmin"):
        return "OrgAdmin"
    if user_role in ("Officer", "Auditor", "Citizen"):
        return user_role
    return "Citizen"


def _sqlite_recreate_escalation_tables_if_needed():
    """On SQLite, replace legacy global unique constraints on escalation_levels/escalation_sla with org-scoped ones."""
    with engine.begin() as conn:
        lvl_indexes = conn.execute(text("PRAGMA index_list(escalation_levels)")).fetchall()
        needs_lvl_rebuild = False
        for idx in lvl_indexes:
            idx_name = idx[1]
            is_unique = bool(idx[2])
            if is_unique:
                cols = [r[2] for r in conn.execute(text(f"PRAGMA index_info('{idx_name}')")).fetchall()]
                if cols == ["level_no"]:
                    needs_lvl_rebuild = True
                    break

        if needs_lvl_rebuild:
            conn.execute(text("""
                CREATE TABLE escalation_levels_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    org_id TEXT NOT NULL DEFAULT 'default',
                    level_no INTEGER NOT NULL,
                    designation TEXT NOT NULL,
                    department TEXT,
                    is_final BOOLEAN NOT NULL DEFAULT 0,
                    UNIQUE(org_id, level_no)
                )
            """))
            conn.execute(text("""
                INSERT INTO escalation_levels_new (id, org_id, level_no, designation, department, is_final)
                SELECT id, COALESCE(NULLIF(org_id, ''), 'default'), level_no, designation, department, is_final
                FROM escalation_levels
            """))
            conn.execute(text("DROP TABLE escalation_levels"))
            conn.execute(text("ALTER TABLE escalation_levels_new RENAME TO escalation_levels"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_escalation_levels_org_id ON escalation_levels(org_id)"))

        sla_indexes = conn.execute(text("PRAGMA index_list(escalation_sla)")).fetchall()
        needs_sla_rebuild = False
        for idx in sla_indexes:
            idx_name = idx[1]
            is_unique = bool(idx[2])
            if is_unique:
                cols = [r[2] for r in conn.execute(text(f"PRAGMA index_info('{idx_name}')")).fetchall()]
                if cols == ["category", "level_no"]:
                    needs_sla_rebuild = True
                    break

        if needs_sla_rebuild:
            conn.execute(text("""
                CREATE TABLE escalation_sla_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    org_id TEXT NOT NULL DEFAULT 'default',
                    category TEXT NOT NULL,
                    level_no INTEGER NOT NULL,
                    deadline_hours REAL NOT NULL,
                    UNIQUE(org_id, category, level_no)
                )
            """))
            conn.execute(text("""
                INSERT INTO escalation_sla_new (id, org_id, category, level_no, deadline_hours)
                SELECT id, COALESCE(NULLIF(org_id, ''), 'default'), category, level_no, deadline_hours
                FROM escalation_sla
            """))
            conn.execute(text("DROP TABLE escalation_sla"))
            conn.execute(text("ALTER TABLE escalation_sla_new RENAME TO escalation_sla"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_escalation_sla_org_id ON escalation_sla(org_id)"))


def ensure_multitenant_schema_migrations():
    """Safely add organizations, memberships, and org_id columns without losing any existing data."""
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    is_pg = engine.dialect.name == "postgresql"

    tenant_tables = [
        "officers",
        "complaints",
        "reward_items",
        "knowledge_docs",
        "service_categories",
        "announcements",
        "escalation_levels",
        "escalation_sla",
    ]

    with engine.begin() as conn:
        for tbl in tenant_tables:
            if not inspector.has_table(tbl):
                continue
            cols = {c["name"] for c in inspector.get_columns(tbl)}
            if "org_id" not in cols:
                conn.execute(text(f"ALTER TABLE {tbl} ADD COLUMN org_id TEXT DEFAULT 'default' NOT NULL"))
                conn.execute(text(f"CREATE INDEX IF NOT EXISTS ix_{tbl}_org_id ON {tbl}(org_id)"))

        if is_pg:
            conn.execute(text("ALTER TABLE escalation_levels DROP CONSTRAINT IF EXISTS escalation_levels_level_no_key"))
            conn.execute(text("DROP INDEX IF EXISTS ix_escalation_levels_level_no"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_escalation_levels_level_no ON escalation_levels(level_no)"))
            conn.execute(text("ALTER TABLE escalation_sla DROP CONSTRAINT IF EXISTS uq_escalation_sla_cat_level"))

    if not is_pg:
        _sqlite_recreate_escalation_tables_if_needed()

    if is_pg:
        with engine.begin() as conn:
            conn.execute(text("""
                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_escalation_level_org_no') THEN
                        ALTER TABLE escalation_levels ADD CONSTRAINT uq_escalation_level_org_no UNIQUE (org_id, level_no);
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_escalation_sla_org_cat_level') THEN
                        ALTER TABLE escalation_sla ADD CONSTRAINT uq_escalation_sla_org_cat_level UNIQUE (org_id, category, level_no);
                    END IF;
                END $$;
            """))

    # Seed default organization and backfill memberships for all existing users
    db = SessionLocal()
    try:
        presets = load_org_presets()
        mun_preset = presets.get("municipal", {})
        default_org = db.query(models.Organization).filter(models.Organization.id == "default").first()
        if not default_org:
            default_settings = {
                "area_label": mun_preset.get("area_label", "Ward"),
                "helpline": mun_preset.get("helpline", ""),
                "email": mun_preset.get("email", ""),
                "wards": mun_preset.get("wards", []),
                "map_center": mun_preset.get("map_center"),
                "default_language": mun_preset.get("default_language", "en"),
            }
            default_org = models.Organization(
                id="default",
                name="Default Municipal Corporation",
                slug="default",
                org_type="municipal",
                invite_code="DEFAULT1",
                is_public=True,
                requires_approval=False,
                tracking_only=False,
                is_active=True,
                settings_json=json.dumps(default_settings),
            )
            db.add(default_org)
            db.commit()

        existing_users = db.query(models.User).all()
        for u in existing_users:
            if u.role == "PlatformAdmin":
                continue
            mem = (
                db.query(models.Membership)
                .filter(models.Membership.user_id == u.id, models.Membership.org_id == "default")
                .first()
            )
            if not mem:
                db.add(models.Membership(
                    user_id=u.id,
                    org_id="default",
                    role=_map_user_role_to_membership_role(u.role),
                    level_no=u.level_no,
                    status="active",
                ))
        db.commit()
    finally:
        db.close()


def seed_org_defaults(db: Session, org: models.Organization):
    """Populate org-scoped categories, escalation levels, and SLAs from presets/org_presets.json."""
    presets = load_org_presets()
    preset = presets.get(org.org_type, presets.get("municipal", {}))

    if db.query(models.ServiceCategory).filter(models.ServiceCategory.org_id == org.id).count() == 0:
        for cat in preset.get("categories", []):
            db.add(models.ServiceCategory(
                id=f"{org.id}-{cat['slug']}",
                org_id=org.id,
                name=cat["name"],
                desc=cat["desc"],
                icon=cat.get("icon", "Road"),
                sla_hours=int(cat.get("sla_hours", 24)),
            ))

    levels = preset.get("escalation_levels", [])
    if db.query(models.EscalationLevel).filter(models.EscalationLevel.org_id == org.id).count() == 0:
        for lvl in levels:
            db.add(models.EscalationLevel(
                org_id=org.id,
                level_no=int(lvl["level_no"]),
                designation=lvl["designation"],
                department=None,
                is_final=bool(lvl.get("is_final", False)),
            ))

    if db.query(models.EscalationSLA).filter(models.EscalationSLA.org_id == org.id).count() == 0:
        for cat in preset.get("categories", []):
            base_hrs = float(cat.get("sla_hours", 24))
            for lvl in levels:
                lvl_no = int(lvl["level_no"])
                db.add(models.EscalationSLA(
                    org_id=org.id,
                    category=cat["name"],
                    level_no=lvl_no,
                    deadline_hours=base_hrs * max(1, lvl_no),
                ))
        for lvl in levels:
            lvl_no = int(lvl["level_no"])
            db.add(models.EscalationSLA(
                org_id=org.id,
                category="Default",
                level_no=lvl_no,
                deadline_hours=24.0 * max(1, lvl_no),
            ))
    db.flush()


def _resolve_org_by_identifier(db: Session, org_identifier: str) -> Optional[models.Organization]:
    clean = (org_identifier or "").strip()
    if not clean:
        return None
    return (
        db.query(models.Organization)
        .filter((models.Organization.id == clean) | (models.Organization.slug == clean.lower()))
        .first()
    )


def get_current_org(
    request: Request,
    db: Session = Depends(get_db) if False else None,
    current_user: models.User = Depends(get_current_user),
) -> models.Organization:
    raise RuntimeError("Use tenancy.current_org_dep")


from database import get_db  # noqa: E402


def get_current_org(
    request: Request,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> models.Organization:
    header_org = (request.headers.get("X-Org-Id") or "").strip()
    if header_org:
        org = _resolve_org_by_identifier(db, header_org)
        if not org or not org.is_active:
            raise HTTPException(status_code=403, detail="Organization not found, inactive, or access denied.")
        mem = (
            db.query(models.Membership)
            .filter(
                models.Membership.user_id == current_user.id,
                models.Membership.org_id == org.id,
                models.Membership.status == "active",
            )
            .first()
        )
        if not mem:
            raise HTTPException(status_code=403, detail="Forbidden: No active membership in the requested organization.")
        return org

    # No X-Org-Id header: resolve user's default/first active membership
    mem = (
        db.query(models.Membership)
        .filter(
            models.Membership.user_id == current_user.id,
            models.Membership.org_id == "default",
            models.Membership.status == "active",
        )
        .first()
    )
    if not mem:
        mem = (
            db.query(models.Membership)
            .filter(
                models.Membership.user_id == current_user.id,
                models.Membership.status == "active",
            )
            .order_by(models.Membership.id.asc())
            .first()
        )
    if not mem:
        has_any_membership = (
            db.query(models.Membership)
            .filter(models.Membership.user_id == current_user.id)
            .first()
        )
        if not has_any_membership and current_user.role != "PlatformAdmin":
            default_org = db.query(models.Organization).filter(models.Organization.id == "default", models.Organization.is_active == True).first()
            if default_org:
                return default_org
        raise HTTPException(status_code=403, detail="Forbidden: Your membership is pending approval or inactive.")
    org = db.query(models.Organization).filter(models.Organization.id == mem.org_id, models.Organization.is_active == True).first()
    if not org:
        raise HTTPException(status_code=403, detail="Organization is inactive or unavailable.")
    return org


def get_optional_org(
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(get_optional_user),
) -> models.Organization:
    if current_user is not None:
        return get_current_org(request=request, db=db, current_user=current_user)

    header_org = (request.headers.get("X-Org-Id") or "").strip()
    if header_org:
        org = _resolve_org_by_identifier(db, header_org)
        if not org or not org.is_active or not org.is_public:
            raise HTTPException(status_code=403, detail="Organization is private, inactive, or unavailable.")
        return org

    org = db.query(models.Organization).filter(models.Organization.id == "default").first()
    if not org:
        raise HTTPException(status_code=404, detail="Default organization not initialized.")
    return org


def get_current_membership(
    request: Request,
    org: models.Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> models.Membership:
    mem = (
        db.query(models.Membership)
        .filter(
            models.Membership.user_id == current_user.id,
            models.Membership.org_id == org.id,
            models.Membership.status == "active",
        )
        .first()
    )
    if not mem:
        header_org = (request.headers.get("X-Org-Id") or "").strip()
        has_any = db.query(models.Membership).filter(models.Membership.user_id == current_user.id).first()
        if not header_org and not has_any and org.id == "default" and current_user.role != "PlatformAdmin":
            return models.Membership(
                user_id=current_user.id,
                org_id=org.id,
                role=_map_user_role_to_membership_role(current_user.role),
                level_no=current_user.level_no,
                status="active",
            )
        raise HTTPException(status_code=403, detail="Active membership required.")
    return mem


def require_org_admin(
    request: Request,
    org: models.Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> models.Membership:
    mem = get_current_membership(request=request, org=org, db=db, current_user=current_user)
    if mem.role != "OrgAdmin":
        raise HTTPException(status_code=403, detail="Forbidden: OrgAdmin role required for this organization.")
    return mem


def require_platform_admin(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    if current_user.role != "PlatformAdmin":
        raise HTTPException(status_code=403, detail="Forbidden: PlatformAdmin role required.")
    return current_user
