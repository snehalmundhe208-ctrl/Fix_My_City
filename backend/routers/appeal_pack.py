from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

import models
import tenancy
from appeal_pdf import build_appeal_pack_pdf
from auth_utils import get_current_user, require_superadmin
from database import get_db

router = APIRouter(tags=["Appeal Pack"])


class ExternalRedressalOptionItem(BaseModel):
    title: str
    description: Optional[str] = ""
    url: str
    jurisdiction: Optional[str] = ""


@router.get("/api/external-redressal-options")
def list_external_redressal_options(db: Session = Depends(get_db)):
    rows = db.query(models.ExternalRedressalOption).order_by(models.ExternalRedressalOption.id.asc()).all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "description": r.description or "",
            "url": r.url,
            "jurisdiction": r.jurisdiction or "",
        }
        for r in rows
    ]


@router.put("/api/admin/external-redressal-options")
def update_external_redressal_options(
    items: List[ExternalRedressalOptionItem],
    db: Session = Depends(get_db),
    admin_user: models.User = Depends(require_superadmin),
):
    for item in items:
        if not item.title.strip() or not item.url.strip():
            raise HTTPException(status_code=400, detail="Each redressal option must include a title and url.")

    db.query(models.ExternalRedressalOption).delete()
    for item in items:
        db.add(models.ExternalRedressalOption(
            title=item.title.strip(),
            description=(item.description or "").strip(),
            url=item.url.strip(),
            jurisdiction=(item.jurisdiction or "").strip(),
        ))
    db.commit()
    return list_external_redressal_options(db)


@router.get("/api/complaints/{complaint_id}/appeal-pack")
def download_appeal_pack(
    complaint_id: str,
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

    is_owner = (
        current_user.role == "Citizen"
        and (c.citizen_email or "").strip().lower() == (current_user.email or "").strip().lower()
    )
    is_auditor_or_superadmin = current_user.role in ("Auditor", "SuperAdmin", "Admin")
    if not (is_owner or is_auditor_or_superadmin):
        raise HTTPException(
            status_code=403,
            detail="Only the complaint owner, Auditor, or SuperAdmin can download the appeal pack.",
        )

    if c.escalation_status != "Escalated Outside":
        raise HTTPException(
            status_code=400,
            detail="Appeal pack is only available when complaint escalation status is 'Escalated Outside'.",
        )

    pdf_bytes = build_appeal_pack_pdf(db, c)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="appeal-pack-{c.id}.pdf"',
            "Cache-Control": "no-store",
        },
    )
