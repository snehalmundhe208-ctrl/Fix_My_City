import json
import os
import sys
from datetime import datetime, timezone
from typing import Optional

import joblib
import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, precision_score, recall_score, roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import database  # noqa: E402
import models  # noqa: E402
from ml.features import (  # noqa: E402
    ALL_FEATURES,
    CATEGORICAL_FEATURES,
    NUMERIC_FEATURES,
    compute_point_in_time_backlogs,
    ensure_utc,
    extract_complaint_features,
)

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
DEFAULT_MODEL_PATH = os.path.join(MODELS_DIR, "breach_model.joblib")
DEFAULT_METRICS_PATH = os.path.join(MODELS_DIR, "metrics.json")


def _to_matrix(rows):
    """Build object/numeric dicts cleanly without requiring pandas."""
    return {
        "X_list": rows,
    }


class DictListVectorizerWrapper:
    """Lightweight transformer converting list of feature dicts into ordered 2D arrays."""

    def __init__(self, cat_cols, num_cols):
        self.cat_cols = list(cat_cols)
        self.num_cols = list(num_cols)

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        # Returns list of rows for ColumnTransformer? ColumnTransformer expects 2D array or DataFrame.
        arr = np.empty((len(X), len(self.cat_cols) + len(self.num_cols)), dtype=object)
        for i, row in enumerate(X):
            for j, c in enumerate(self.cat_cols):
                arr[i, j] = str(row[c])
            for k, n in enumerate(self.num_cols):
                arr[i, len(self.cat_cols) + k] = float(row[n])
        return arr


def _rows_to_array(rows):
    arr = np.empty((len(rows), len(CATEGORICAL_FEATURES) + len(NUMERIC_FEATURES)), dtype=object)
    for i, row in enumerate(rows):
        for j, c in enumerate(CATEGORICAL_FEATURES):
            arr[i, j] = str(row[c])
        for k, n in enumerate(NUMERIC_FEATURES):
            arr[i, len(CATEGORICAL_FEATURES) + k] = float(row[n])
    return arr


def train_and_evaluate(
    model_path: Optional[str] = None,
    metrics_path: Optional[str] = None,
) -> dict:
    model_out = model_path or DEFAULT_MODEL_PATH
    metrics_out = metrics_path or DEFAULT_METRICS_PATH
    os.makedirs(os.path.dirname(model_out), exist_ok=True)
    os.makedirs(os.path.dirname(metrics_out), exist_ok=True)

    db = database.SessionLocal()
    try:
        complaints = (
            db.query(models.Complaint)
            .order_by(models.Complaint.created_at.asc(), models.Complaint.id.asc())
            .all()
        )
        if len(complaints) < 10:
            raise RuntimeError(f"Need at least 10 complaints to train breach model (found {len(complaints)}).")

        backlogs = compute_point_in_time_backlogs(complaints)
        feature_rows = [extract_complaint_features(c, backlogs[i]) for i, c in enumerate(complaints)]
        targets = np.array(
            [
                1
                if (
                    bool(c.is_breached)
                    or c.escalation_status == "Escalated Outside"
                    or (c.current_level or 1) > 1
                )
                else 0
                for c in complaints
            ],
            dtype=int,
        )

        # Strict chronological 80/20 split (no random shuffle, zero future leakage)
        split_idx = int(len(complaints) * 0.80)
        split_idx = max(6, min(len(complaints) - 3, split_idx))

        X_train = _rows_to_array(feature_rows[:split_idx])
        y_train = targets[:split_idx]
        X_test = _rows_to_array(feature_rows[split_idx:])
        y_test = targets[split_idx:]

        if len(np.unique(y_train)) < 2:
            raise RuntimeError(
                "Training split needs both breached and non-breached complaints to fit the classifier."
            )

        train_end_utc = ensure_utc(complaints[split_idx - 1].created_at).strftime("%Y-%m-%dT%H:%M:%SZ")
        test_start_utc = ensure_utc(complaints[split_idx].created_at).strftime("%Y-%m-%dT%H:%M:%SZ")

        cat_indices = list(range(len(CATEGORICAL_FEATURES)))
        num_indices = list(range(len(CATEGORICAL_FEATURES), len(CATEGORICAL_FEATURES) + len(NUMERIC_FEATURES)))

        def _make_preprocessor():
            return ColumnTransformer(
                transformers=[
                    ("cat", OneHotEncoder(handle_unknown="ignore"), cat_indices),
                    ("num", StandardScaler(), num_indices),
                ]
            )

        candidates_def = [
            (
                "GradientBoostingClassifier",
                Pipeline([
                    ("prep", _make_preprocessor()),
                    ("clf", GradientBoostingClassifier(n_estimators=120, max_depth=3, random_state=42)),
                ]),
            ),
            (
                "LogisticRegression",
                Pipeline([
                    ("prep", _make_preprocessor()),
                    ("clf", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
                ]),
            ),
        ]

        candidates_metrics = {}
        best_name = None
        best_pipe = None
        best_auc = -1.0

        for name, pipe in candidates_def:
            pipe.fit(X_train, y_train)
            probs = pipe.predict_proba(X_test)[:, 1]
            preds = (probs >= 0.5).astype(int)

            if len(np.unique(y_test)) > 1:
                auc = float(roc_auc_score(y_test, probs))
            else:
                auc = 0.5
            prec = float(precision_score(y_test, preds, zero_division=0))
            rec = float(recall_score(y_test, preds, zero_division=0))
            cm = confusion_matrix(y_test, preds, labels=[0, 1]).tolist()

            candidates_metrics[name] = {
                "roc_auc": round(auc, 4),
                "precision": round(prec, 4),
                "recall": round(rec, 4),
                "confusion_matrix": cm,
            }
            if auc > best_auc:
                best_auc = auc
                best_name = name
                best_pipe = pipe

        best_metrics = candidates_metrics[best_name]
        is_demo = bool(database.DEMO_MODE)
        limitations = (
            "Trained on simulated historical data (simulated data par train hua hai); "
            "performance reflects synthetic ward and seasonal patterns, not live municipal outcomes."
            if is_demo
            else "Trained on historical database records; predictions depend on data completeness and may shift if SLA rules change."
        )

        prep = best_pipe.named_steps["prep"]
        encoded_feature_names = list(prep.get_feature_names_out())

        artifact = {
            "pipeline": best_pipe,
            "model_name": best_name,
            "categorical_features": CATEGORICAL_FEATURES,
            "numeric_features": NUMERIC_FEATURES,
            "encoded_feature_names": encoded_feature_names,
        }
        joblib.dump(artifact, model_out)

        metrics_payload = {
            "chosen_model": best_name,
            "roc_auc": best_metrics["roc_auc"],
            "precision": best_metrics["precision"],
            "recall": best_metrics["recall"],
            "confusion_matrix": best_metrics["confusion_matrix"],
            "candidates": candidates_metrics,
            "split_strategy": "Chronological time-based 80/20 split (no random shuffle)",
            "train_count": int(len(X_train)),
            "test_count": int(len(X_test)),
            "total_count": int(len(complaints)),
            "positive_rate_test": round(float(np.mean(y_test)), 4),
            "train_end_utc": train_end_utc,
            "test_start_utc": test_start_utc,
            "data_source": "DEMO simulated data" if is_demo else "Production / Live database",
            "is_demo_data": is_demo,
            "features": ALL_FEATURES,
            "limitations": limitations,
            "trained_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
        with open(metrics_out, "w", encoding="utf-8") as f:
            json.dump(metrics_payload, f, indent=2)

        return metrics_payload
    finally:
        db.close()


if __name__ == "__main__":
    result = train_and_evaluate()
    print(json.dumps(result, indent=2))
