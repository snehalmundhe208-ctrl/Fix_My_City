from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import tenancy
from auth_utils import require_staff, require_superadmin
from database import get_db
from ml.predict import (
    ModelNotAvailableError,
    load_model_card,
    predict_batch_risks,
    predict_complaint_risk,
)
from ml.train_breach_model import train_and_evaluate

router = APIRouter(tags=["ML Risk"])


@router.get("/api/admin/complaints/{complaint_id}/risk")
def get_complaint_breach_risk(
    complaint_id: str,
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    staff_user: models.User = Depends(require_staff),
):
    c = (
        db.query(models.Complaint)
        .filter(models.Complaint.id == complaint_id.upper(), models.Complaint.org_id == org.id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    try:
        return predict_complaint_risk(db, c)
    except ModelNotAvailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.get("/api/admin/ml/risk-scores")
def get_all_complaint_risk_scores(
    org: models.Organization = Depends(tenancy.get_current_org),
    db: Session = Depends(get_db),
    staff_user: models.User = Depends(require_staff),
):
    complaints = db.query(models.Complaint).filter(models.Complaint.org_id == org.id).all()
    try:
        scores = predict_batch_risks(db, complaints)
        return {"available": True, "scores": scores}
    except ModelNotAvailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.get("/api/admin/ml/model-card")
def get_ml_model_card(
    staff_user: models.User = Depends(require_staff),
):
    try:
        return load_model_card()
    except ModelNotAvailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.post("/api/admin/ml/train")
def retrain_breach_model(
    admin_user: models.User = Depends(require_superadmin),
):
    try:
        return train_and_evaluate()
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
