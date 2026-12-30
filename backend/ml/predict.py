import json
import os
from typing import Dict, List, Optional

import joblib
import numpy as np
from sqlalchemy.orm import Session

import models
from ml.features import (
    CATEGORICAL_FEATURES,
    NUMERIC_FEATURES,
    compute_point_in_time_backlogs,
    compute_single_ward_backlog,
    extract_complaint_features,
)

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
DEFAULT_MODEL_PATH = os.path.join(MODELS_DIR, "breach_model.joblib")
DEFAULT_METRICS_PATH = os.path.join(MODELS_DIR, "metrics.json")

_MODEL_CACHE = {"path": None, "mtime": None, "artifact": None}


class ModelNotAvailableError(RuntimeError):
    pass


def _load_artifact(model_path: Optional[str] = None) -> dict:
    path = model_path or DEFAULT_MODEL_PATH
    if not os.path.exists(path):
        raise ModelNotAvailableError("SLA breach prediction model file is not trained/available yet.")
    mtime = os.path.getmtime(path)
    if _MODEL_CACHE["path"] != path or _MODEL_CACHE["mtime"] != mtime or _MODEL_CACHE["artifact"] is None:
        _MODEL_CACHE["artifact"] = joblib.load(path)
        _MODEL_CACHE["path"] = path
        _MODEL_CACHE["mtime"] = mtime
    return _MODEL_CACHE["artifact"]


def load_model_card(metrics_path: Optional[str] = None) -> dict:
    path = metrics_path or DEFAULT_METRICS_PATH
    if not os.path.exists(path):
        raise ModelNotAvailableError("Model card metrics file is not available yet.")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _risk_band(prob: float) -> str:
    if prob >= 0.70:
        return "High"
    if prob >= 0.35:
        return "Medium"
    return "Low"


def _humanize_factor(raw_name: str, feature_row: dict) -> str:
    clean = raw_name.replace("cat__", "").replace("num__", "")
    if clean.startswith("x0_"):
        val = clean[len("x0_"):]
        return f"Category: {val}"
    if clean.startswith("x1_"):
        val = clean[len("x1_"):]
        return f"Ward: {val}"
    idx_map = {f"x{len(CATEGORICAL_FEATURES) + i}": col for i, col in enumerate(NUMERIC_FEATURES)}
    col = idx_map.get(clean, clean)
    labels = {
        "ward_open_backlog": f"Ward open backlog ({feature_row.get('ward_open_backlog', 0)} open)",
        "current_level": f"Escalation level (L{feature_row.get('current_level', 1)})",
        "urgency_score": f"Urgency level ({feature_row.get('urgency_score', 2)}/3)",
        "upvotes": f"Citizen upvotes ({feature_row.get('upvotes', 0)})",
        "description_length": f"Description length ({feature_row.get('description_length', 0)} chars)",
        "month": f"Seasonal month ({feature_row.get('month', 1)})",
        "weekday": f"Submission weekday ({feature_row.get('weekday', 0)})",
        "hour": f"Submission hour ({feature_row.get('hour', 0)}:00 UTC)",
    }
    return labels.get(col, col)


def _extract_top_factors(artifact: dict, X_row: np.ndarray, feature_row: dict, top_k: int = 3) -> List[dict]:
    pipe = artifact["pipeline"]
    prep = pipe.named_steps["prep"]
    clf = pipe.named_steps["clf"]
    transformed = prep.transform(X_row)
    if hasattr(transformed, "toarray"):
        transformed = transformed.toarray()
    vec = transformed[0]

    names = artifact.get("encoded_feature_names") or [f"f_{i}" for i in range(len(vec))]

    if hasattr(clf, "coef_"):
        weights = clf.coef_[0]
        contribs = np.abs(weights * vec)
        signed = weights * vec
    elif hasattr(clf, "feature_importances_"):
        importances = clf.feature_importances_
        contribs = importances * np.where(vec != 0, np.maximum(1.0, np.abs(vec)), 0.0)
        signed = contribs
    else:
        return []

    ranked_indices = np.argsort(-contribs)
    seen_labels = set()
    factors = []
    for idx in ranked_indices:
        if contribs[idx] <= 0 and len(factors) > 0:
            break
        label = _humanize_factor(names[idx], feature_row)
        if label in seen_labels:
            continue
        seen_labels.add(label)
        factors.append({
            "feature": names[idx],
            "label": label,
            "impact": round(float(signed[idx]), 4),
        })
        if len(factors) >= top_k:
            break
    return factors


def _row_to_array(feature_row: dict) -> np.ndarray:
    arr = np.empty((1, len(CATEGORICAL_FEATURES) + len(NUMERIC_FEATURES)), dtype=object)
    for j, c in enumerate(CATEGORICAL_FEATURES):
        arr[0, j] = str(feature_row[c])
    for k, n in enumerate(NUMERIC_FEATURES):
        arr[0, len(CATEGORICAL_FEATURES) + k] = float(feature_row[n])
    return arr


def predict_complaint_risk(
    db: Session,
    c: models.Complaint,
    model_path: Optional[str] = None,
) -> dict:
    artifact = _load_artifact(model_path)
    backlog = compute_single_ward_backlog(db, c)
    feature_row = extract_complaint_features(c, backlog)
    X_row = _row_to_array(feature_row)
    prob = float(artifact["pipeline"].predict_proba(X_row)[0][1])
    prob = min(1.0, max(0.0, prob))

    return {
        "complaintId": c.id,
        "risk": round(prob, 4),
        "band": _risk_band(prob),
        "top_factors": _extract_top_factors(artifact, X_row, feature_row, top_k=3),
    }


def predict_batch_risks(
    db: Session,
    complaints: List[models.Complaint],
    model_path: Optional[str] = None,
) -> Dict[str, dict]:
    artifact = _load_artifact(model_path)
    if not complaints:
        return {}

    ordered = sorted(complaints, key=lambda x: (x.created_at or 0, x.id))
    backlogs = compute_point_in_time_backlogs(ordered)
    rows = [extract_complaint_features(c, backlogs[i]) for i, c in enumerate(ordered)]

    arr = np.empty((len(rows), len(CATEGORICAL_FEATURES) + len(NUMERIC_FEATURES)), dtype=object)
    for i, r in enumerate(rows):
        for j, c_col in enumerate(CATEGORICAL_FEATURES):
            arr[i, j] = str(r[c_col])
        for k, n_col in enumerate(NUMERIC_FEATURES):
            arr[i, len(CATEGORICAL_FEATURES) + k] = float(r[n_col])

    probs = artifact["pipeline"].predict_proba(arr)[:, 1]
    out = {}
    for i, comp in enumerate(ordered):
        p = min(1.0, max(0.0, float(probs[i])))
        out[comp.id] = {
            "complaintId": comp.id,
            "risk": round(p, 4),
            "band": _risk_band(p),
        }
    return out
