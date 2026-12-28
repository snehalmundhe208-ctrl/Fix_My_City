import os
import sys
import tempfile

_tmp_dir = tempfile.TemporaryDirectory()
_demo_db_path = os.path.join(_tmp_dir.name, "test_demo.db").replace("\\", "/")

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


def run_demo_seed_tests():
    # 1. Run seeder first time (default 3200 complaints)
    res1 = seed_demo.seed_demo()
    assert res1["skipped"] is False, res1
    assert res1["complaints"] >= 3000, f"Expected >=3000 complaints, got {res1['complaints']}"

    db = database.SessionLocal()
    try:
        complaints = db.query(models.Complaint).all()
        assert len(complaints) >= 3000

        wards = {c.ward for c in complaints}
        assert len(wards) == 10, f"Expected 10 wards, got {len(wards)}: {wards}"

        bbox = seed_demo._get_bbox_from_env()
        for c in complaints:
            assert c.latitude is not None and c.longitude is not None
            assert bbox["min_lat"] <= c.latitude <= bbox["max_lat"], f"Lat out of bbox: {c.latitude}"
            assert bbox["min_lng"] <= c.longitude <= bbox["max_lng"], f"Lng out of bbox: {c.longitude}"

        # Good ward vs poor ward check
        w1 = [c for c in complaints if c.ward == "Ward 1"]
        w10 = [c for c in complaints if c.ward == "Ward 10"]
        w1_res_rate = sum(1 for c in w1 if c.status == "Resolved") / len(w1)
        w10_res_rate = sum(1 for c in w10 if c.status == "Resolved") / len(w10)
        assert w1_res_rate > w10_res_rate, f"Expected Ward 1 ({w1_res_rate:.2f}) > Ward 10 ({w10_res_rate:.2f})"

        # Seasonal monsoon check (Jun-Sep vs Oct-Feb drainage share)
        monsoon = [c for c in complaints if c.created_at.month in (6, 7, 8, 9)]
        winter = [c for c in complaints if c.created_at.month in (10, 11, 12, 1, 2)]
        monsoon_drain = sum(1 for c in monsoon if c.category == "Drainage") / len(monsoon)
        winter_drain = sum(1 for c in winter if c.category == "Drainage") / len(winter)
        assert monsoon_drain > winter_drain, f"Expected monsoon drainage ({monsoon_drain:.2f}) > winter ({winter_drain:.2f})"

        hist_cnt = db.query(models.EscalationHistory).count()
        fb_cnt = db.query(models.ComplaintFeedback).count()
        up_cnt = db.query(models.ComplaintUpvote).count()
        usr_cnt = db.query(models.User).count()
        assert hist_cnt > 0 and fb_cnt > 0 and up_cnt > 0

        # 2. Re-run seeder -> idempotent, zero duplicates
        res2 = seed_demo.seed_demo()
        assert res2["skipped"] is True, res2
        assert db.query(models.Complaint).count() == len(complaints)
        assert db.query(models.User).count() == usr_cnt
        assert db.query(models.EscalationHistory).count() == hist_cnt
        assert db.query(models.ComplaintFeedback).count() == fb_cnt
        assert db.query(models.ComplaintUpvote).count() == up_cnt
    finally:
        db.close()

    # 3. Verify /api/meta returns demo_mode: true
    client = TestClient(main.app)
    r_meta = client.get("/api/meta")
    assert r_meta.status_code == 200, r_meta.text
    assert r_meta.json()["demo_mode"] is True, r_meta.json()

    print(
        f"[PASS] Demo seed verified: {res1['complaints']} complaints, "
        f"{hist_cnt} escalation history, {fb_cnt} feedback, {up_cnt} upvotes; idempotent on re-run; /api/meta demo_mode=True"
    )


if __name__ == "__main__":
    try:
        run_demo_seed_tests()
        print("ALL DEMO SEED TESTS PASSED!")
    finally:
        database.engine.dispose()
        try:
            _tmp_dir.cleanup()
        except Exception:
            pass
