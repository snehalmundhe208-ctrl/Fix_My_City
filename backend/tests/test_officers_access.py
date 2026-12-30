import os
import sys
import tempfile
import uuid

_TMP_DB = os.path.join(tempfile.gettempdir(), f"fixmycity_officers_{uuid.uuid4().hex[:8]}.db")
os.environ["DEMO_MODE"] = "true"
os.environ["DEMO_DATABASE_URL"] = f"sqlite:///{_TMP_DB.replace(chr(92), '/')}"
os.environ["DISABLE_ESCALATION_WORKER"] = "true"
os.environ.setdefault("JWT_SECRET", "test-secret-for-officers-access-suite-only-123456")

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402
import main  # noqa: E402
import models  # noqa: E402
from auth_utils import create_access_token, hash_password  # noqa: E402
from database import SessionLocal  # noqa: E402


def run_officers_access_tests():
    client = TestClient(main.app)
    db = SessionLocal()
    try:
        org_b = models.Organization(
            id="org-b",
            name="Org B",
            slug="org-b",
            org_type="municipal",
            invite_code="ORGB0001",
            is_public=True,
            is_active=True,
        )
        db.add(org_b)

        off_a = models.Officer(
            id="off-org-a",
            org_id="default",
            name="Officer Org A",
            department="Roads",
            ward="Ward 1",
            phone="9999900001",
            active_cases=1,
            is_active=True,
        )
        off_b = models.Officer(
            id="off-org-b",
            org_id="org-b",
            name="Officer Org B",
            department="Water Supply",
            ward="Ward 2",
            phone="9999900002",
            active_cases=2,
            is_active=True,
        )
        db.add_all([off_a, off_b])

        pw = hash_password("TestPass123!")
        users = [
            ("u-cit", "cit@gmail.com", "Citizen", "Citizen"),
            ("u-off", "off@gmail.com", "Officer", "Officer"),
            ("u-aud", "aud@gmail.com", "Auditor", "Auditor"),
            ("u-orgadm", "orgadm@gmail.com", "Citizen", "OrgAdmin"),
            ("u-sup", "sup@gmail.com", "SuperAdmin", "OrgAdmin"),
        ]
        for uid, email, urole, mrole in users:
            db.add(
                models.User(
                    id=uid,
                    name=uid,
                    email=email,
                    hashed_password=pw,
                    role=urole,
                    points_balance=0,
                )
            )
            db.flush()
            db.add(
                models.Membership(
                    user_id=uid,
                    org_id="default",
                    role=mrole,
                    status="active",
                )
            )
        db.commit()

        # 1. Unauthenticated -> 401
        r_anon = client.get("/api/officers")
        assert r_anon.status_code == 401, f"Expected 401 for anon, got {r_anon.status_code}"
        print("[PASS] 1. Unauthenticated GET /api/officers returns 401")

        # 2. Citizen -> 403
        tok_cit = create_access_token({"sub": "u-cit", "email": "cit@gmail.com", "role": "Citizen"})
        r_cit = client.get("/api/officers", headers={"Authorization": f"Bearer {tok_cit}"})
        assert r_cit.status_code == 403, f"Expected 403 for Citizen, got {r_cit.status_code}"
        print("[PASS] 2. Citizen GET /api/officers returns 403")

        # 3. Officer, Auditor, OrgAdmin, SuperAdmin -> 200, no phone/email, tenant-isolated
        staff_cases = [
            ("u-off", "off@gmail.com", "Officer"),
            ("u-aud", "aud@gmail.com", "Auditor"),
            ("u-orgadm", "orgadm@gmail.com", "Citizen"),
            ("u-sup", "sup@gmail.com", "SuperAdmin"),
        ]
        for uid, email, role in staff_cases:
            tok = create_access_token({"sub": uid, "email": email, "role": role})
            res = client.get("/api/officers", headers={"Authorization": f"Bearer {tok}"})
            assert res.status_code == 200, f"Expected 200 for {uid}, got {res.status_code}: {res.text}"
            rows = res.json()
            ids = {r["id"] for r in rows}
            assert "off-org-a" in ids, f"Expected org-a officer for {uid}"
            assert "off-org-b" not in ids, f"Tenant leak: org-b officer visible to {uid}"
            for row in rows:
                assert "phone" not in row, f"phone leaked in /api/officers response: {row}"
                assert "email" not in row, f"email leaked in /api/officers response: {row}"
        print("[PASS] 3. Officer/Auditor/OrgAdmin/SuperAdmin get 200, no phone/email, tenant-isolated")
    finally:
        db.close()
        try:
            if os.path.exists(_TMP_DB):
                os.remove(_TMP_DB)
        except Exception:
            pass


if __name__ == "__main__":
    run_officers_access_tests()
    print("\nALL OFFICERS ACCESS TESTS PASSED!")
