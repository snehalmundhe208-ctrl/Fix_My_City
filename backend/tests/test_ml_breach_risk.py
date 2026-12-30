import os
import sys
import tempfile

_tmp_dir = tempfile.TemporaryDirectory()
_demo_db_path = os.path.join(_tmp_dir.name, "ml_test_demo.db").replace("\\", "/")

os.environ["DEMO_MODE"] = "true"
os.environ["DEMO_DATABASE_URL"] = f"sqlite:///{_demo_db_path}"
os.environ["DISABLE_ESCALATION_WORKER"] = "true"

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402

import database  # noqa: E402
import main  # noqa: E402
import models  # noqa: E402
import seed_demo  # noqa: E402
from auth_utils import create_access_token  # noqa: E402
from ml import predict as ml_predict  # noqa: E402
from ml import train_breach_model  # noqa: E402


def run_ml_breach_risk_tests():
    # Seed 150 simulated complaints in isolated temp demo DB
    seed_res = seed_demo.seed_demo(force_count=150)
    assert seed_res["complaints"] == 150

    db = database.SessionLocal()
    try:
        citizen = db.query(models.User).filter(models.User.role == "Citizen").first()
        officer = db.query(models.User).filter(models.User.role == "Officer").first()
        admin = db.query(models.User).filter(models.User.role == "SuperAdmin").first()
        sample_c = db.query(models.Complaint).first()
        assert citizen and officer and admin and sample_c

        cit_hdr = {"Authorization": f"Bearer {create_access_token({'sub': citizen.id, 'email': citizen.email, 'role': 'Citizen'})}"}
        off_hdr = {"Authorization": f"Bearer {create_access_token({'sub': officer.id, 'email': officer.email, 'role': 'Officer'})}"}
        adm_hdr = {"Authorization": f"Bearer {create_access_token({'sub': admin.id, 'email': admin.email, 'role': 'SuperAdmin'})}"}
    finally:
        db.close()

    client = TestClient(main.app)

    # Point predict module to isolated temp model/metrics paths
    orig_model_path = ml_predict.DEFAULT_MODEL_PATH
    orig_metrics_path = ml_predict.DEFAULT_METRICS_PATH
    temp_model_path = os.path.join(_tmp_dir.name, "breach_model.joblib")
    temp_metrics_path = os.path.join(_tmp_dir.name, "metrics.json")
    ml_predict.DEFAULT_MODEL_PATH = temp_model_path
    ml_predict.DEFAULT_METRICS_PATH = temp_metrics_path

    try:
        # 1. Missing model file -> clean 503 for staff
        r_503 = client.get(f"/api/admin/complaints/{sample_c.id}/risk", headers=adm_hdr)
        assert r_503.status_code == 503, r_503.text

        # 2. Train model with chronological time-based split (zero leakage)
        metrics = train_breach_model.train_and_evaluate(
            model_path=temp_model_path,
            metrics_path=temp_metrics_path,
        )
        assert os.path.exists(temp_model_path)
        assert os.path.exists(temp_metrics_path)
        assert metrics["train_end_utc"] <= metrics["test_start_utc"], (
            f"Time split leakage: train_end={metrics['train_end_utc']} > test_start={metrics['test_start_utc']}"
        )
        assert 0.0 <= metrics["roc_auc"] <= 1.0
        assert len(metrics["confusion_matrix"]) == 2
        assert metrics["is_demo_data"] is True
        assert "simulated" in metrics["limitations"].lower()

        # 3. RBAC: Unauthenticated -> 401, Citizen -> 403
        assert client.get(f"/api/admin/complaints/{sample_c.id}/risk").status_code == 401
        assert client.get(f"/api/admin/complaints/{sample_c.id}/risk", headers=cit_hdr).status_code == 403
        assert client.get("/api/admin/ml/model-card", headers=cit_hdr).status_code == 403

        # 4. Officer & SuperAdmin -> 200 with valid risk [0, 1], band, top_factors
        for role_label, hdr in [("Officer", off_hdr), ("SuperAdmin", adm_hdr)]:
            r_ok = client.get(f"/api/admin/complaints/{sample_c.id}/risk", headers=hdr)
            assert r_ok.status_code == 200, f"{role_label} failed: {r_ok.text}"
            body = r_ok.json()
            assert 0.0 <= body["risk"] <= 1.0, body
            assert body["band"] in ("Low", "Medium", "High"), body
            assert isinstance(body["top_factors"], list) and 1 <= len(body["top_factors"]) <= 3, body

        r_card = client.get("/api/admin/ml/model-card", headers=adm_hdr)
        assert r_card.status_code == 200, r_card.text
        assert r_card.json()["chosen_model"] == metrics["chosen_model"]

        print(
            f"[PASS] ML breach risk verified (model={metrics['chosen_model']}, "
            f"roc_auc={metrics['roc_auc']}, leak-free chronological split, 503 when missing, RBAC enforced)"
        )
    finally:
        ml_predict.DEFAULT_MODEL_PATH = orig_model_path
        ml_predict.DEFAULT_METRICS_PATH = orig_metrics_path


if __name__ == "__main__":
    try:
        run_ml_breach_risk_tests()
        print("ALL ML BREACH RISK TESTS PASSED!")
    finally:
        database.engine.dispose()
        try:
            _tmp_dir.cleanup()
        except Exception:
            pass
