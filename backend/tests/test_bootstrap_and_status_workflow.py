import os
import sys
import uuid
from unittest.mock import patch
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import main
import models
import seed
from auth_utils import create_access_token, hash_password
from database import SessionLocal


def _cleanup(emails, complaint_ids, officer_ids):
    db = SessionLocal()
    try:
        for cid in complaint_ids:
            db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.complaint_id == cid).delete()
            db.query(models.TimelineEvent).filter(models.TimelineEvent.complaint_id == cid).delete()
            db.query(models.ComplaintUpdate).filter(models.ComplaintUpdate.complaint_id == cid).delete()
            db.query(models.Comment).filter(models.Comment.complaint_id == cid).delete()
            db.query(models.ComplaintFeedback).filter(models.ComplaintFeedback.complaint_id == cid).delete()
            db.query(models.Complaint).filter(models.Complaint.id == cid).delete()
        for oid in officer_ids:
            db.query(models.Officer).filter(models.Officer.id == oid).delete()
        for em in emails:
            user = db.query(models.User).filter(models.User.email == em).first()
            if user:
                db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.user_id == user.id).delete()
                db.delete(user)
        db.commit()
    finally:
        db.close()


def run_bootstrap_and_status_tests():
    suffix = uuid.uuid4().hex[:8]
    client = TestClient(main.app)

    # 1. Verify hardcoded default passwords are removed from seed.py
    seed_path = os.path.join(BACKEND_DIR, "seed.py")
    with open(seed_path, "r", encoding="utf-8") as f:
        seed_src = f.read()
    assert "hash_password(\"citizenPass123\")" not in seed_src
    assert "hash_password(\"adminSecure123\")" not in seed_src
    print("[PASS] 1. No hardcoded default passwords assigned in seed.py.")

    # 2. Verify demo seeding is always disabled in production
    with patch.dict(os.environ, {"APP_ENV": "production", "ENABLE_DEMO_SEED": "true"}):
        assert seed._is_demo_seed_enabled() is False
    with patch.dict(os.environ, {"APP_ENV": "development", "ENABLE_DEMO_SEED": "true"}):
        assert seed._is_demo_seed_enabled() is True
    print("[PASS] 2. Demo seeding is strictly disabled when APP_ENV=production.")

    # 3. Verify weak/placeholder bootstrap password validation
    for weak_pw in ("", "short", "adminSecure123", "citizenPass123", "your-strong-initial-admin-password"):
        try:
            seed._validate_bootstrap_password(weak_pw, "BOOTSTRAP_ADMIN_PASSWORD", min_length=10)
            assert False, f"Weak password should be rejected: {weak_pw!r}"
        except ValueError:
            pass
    print("[PASS] 3. Weak/default bootstrap passwords are rejected.")

    # 4. Verify one-time admin bootstrap & mandatory password change after first login
    emails = []
    complaint_ids = []
    officer_ids = []

    db = SessionLocal()
    existing_admins = []
    try:
        # Temporarily check bootstrap in isolation only if no admin exists, otherwise test via must_change_password user
        existing_admins = db.query(models.User).filter(models.User.role == "Admin").all()
        if not existing_admins:
            boot_email = f"boot_admin_{suffix}@example.org"
            boot_pw = f"InitBoot!{suffix}99"
            emails.append(boot_email)
            with patch.dict(os.environ, {
                "BOOTSTRAP_ADMIN_EMAIL": boot_email,
                "BOOTSTRAP_ADMIN_PASSWORD": boot_pw,
            }):
                assert seed.bootstrap_admin(db) is True
                # Second call must be a no-op (strictly one-time)
                assert seed.bootstrap_admin(db) is False
            admin_user = db.query(models.User).filter(models.User.email == boot_email).first()
            assert admin_user is not None and admin_user.must_change_password is True
        else:
            boot_email = f"boot_admin_{suffix}@example.org"
            boot_pw = f"InitBoot!{suffix}99"
            emails.append(boot_email)
            admin_user = models.User(
                id=f"usr-boot-{suffix}",
                name="Bootstrap Admin",
                email=boot_email,
                hashed_password=hash_password(boot_pw),
                ward="Ward 12",
                role="Admin",
                points_balance=0,
                must_change_password=True,
            )
            db.add(admin_user)
            db.commit()
    finally:
        db.close()

    citizen_email = f"wf_citizen_{suffix}@example.com"
    citizen_id = f"usr-wf-cit-{suffix}"
    off_id = f"off-wf-{suffix}"
    emails.append(citizen_email)
    officer_ids.append(off_id)

    db = SessionLocal()
    try:
        db.add(models.User(
            id=citizen_id,
            name="Workflow Citizen",
            email=citizen_email,
            hashed_password=hash_password("CitizenValid!123"),
            ward="Ward 12",
            role="Citizen",
            points_balance=100,
            must_change_password=False,
        ))
        db.add(models.Officer(
            id=off_id,
            name="Officer Workflow",
            department="Roads & Civil Infrastructure",
            ward="Ward 12",
            phone="+91 90000 00009",
            active_cases=0,
            is_active=True,
        ))
        db.commit()
    finally:
        db.close()

    try:
        # Login with bootstrap password -> mustChangePassword=True
        login_res = client.post("/api/auth/login", json={"email": boot_email, "password": boot_pw})
        assert login_res.status_code == 200, login_res.text
        login_data = login_res.json()
        assert login_data["user"]["mustChangePassword"] is True
        admin_headers = {"Authorization": f"Bearer {login_data['token']}"}

        # Admin actions must be blocked until initial password is changed
        blocked_res = client.get("/api/admin/feedback", headers=admin_headers)
        assert blocked_res.status_code == 403, f"Expected 403 before password change, got {blocked_res.status_code}"

        # Reusing initial password must fail
        same_pw_res = client.put(
            "/api/auth/change-password",
            json={"current_password": boot_pw, "new_password": boot_pw},
            headers=admin_headers,
        )
        assert same_pw_res.status_code == 400

        # Changing to a new strong password clears mustChangePassword and unlocks admin endpoints
        new_pw = f"RotatedStrong!{suffix}"
        change_res = client.put(
            "/api/auth/change-password",
            json={"current_password": boot_pw, "new_password": new_pw},
            headers=admin_headers,
        )
        assert change_res.status_code == 200, change_res.text
        assert change_res.json()["user"]["mustChangePassword"] is False

        unlocked_res = client.get("/api/admin/feedback", headers=admin_headers)
        assert unlocked_res.status_code == 200, unlocked_res.text
        print("[PASS] 4. Initial admin must change password before accessing admin endpoints.")

        # 5. Status enum & workflow validation tests
        citizen_headers = {
            "Authorization": f"Bearer {create_access_token({'sub': citizen_id, 'email': citizen_email, 'role': 'Citizen'})}"
        }
        create_res = client.post(
            "/api/complaints",
            json={
                "title": f"Status workflow check {suffix}",
                "category": "Roads",
                "description": "Testing strict status transitions.",
                "location": "Main Cross",
                "ward": "Ward 12",
            },
            headers=citizen_headers,
        )
        assert create_res.status_code == 200, create_res.text
        cid = create_res.json()["id"]
        complaint_ids.append(cid)
        assert create_res.json()["status"] == "Submitted"

        # Invalid statuses rejected by Pydantic enum (422)
        for bad_status in ("Pending", "Done", "Invalid", ""):
            bad_res = client.put(
                f"/api/complaints/{cid}/status",
                json={"status": bad_status},
                headers=admin_headers,
            )
            assert bad_res.status_code == 422, f"Expected 422 for {bad_status!r}, got {bad_res.status_code}"

        # Jumping forward from Submitted must fail (400)
        for jump_status in ("In Progress", "Resolved", "Closed"):
            jump_res = client.put(
                f"/api/complaints/{cid}/status",
                json={"status": jump_status},
                headers=admin_headers,
            )
            assert jump_res.status_code == 400, f"Expected 400 jumping Submitted -> {jump_status}, got {jump_res.status_code}"

        # Assigning officer transitions Submitted -> Assigned
        assign_res = client.post(
            f"/api/complaints/{cid}/assign-officer",
            json={"officer_id": off_id},
            headers=admin_headers,
        )
        assert assign_res.status_code == 200 and assign_res.json()["status"] == "Assigned"

        # Backward / jump from Assigned rejected
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Submitted"}, headers=admin_headers).status_code == 400
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Resolved"}, headers=admin_headers).status_code == 400
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Closed"}, headers=admin_headers).status_code == 400

        # Assigned -> In Progress
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "In Progress"}, headers=admin_headers).status_code == 200

        # Backward / jump from In Progress rejected
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Assigned"}, headers=admin_headers).status_code == 400
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Submitted"}, headers=admin_headers).status_code == 400
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Closed"}, headers=admin_headers).status_code == 400

        # In Progress -> Resolved
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Resolved", "notes": "Verified work", "after_image_url": "/uploads/test_after.jpg"}, headers=admin_headers).status_code == 200

        # Backward move via PUT /status is rejected
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "In Progress"}, headers=admin_headers).status_code == 400
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Assigned"}, headers=admin_headers).status_code == 400

        # Explicit admin /reopen moves Resolved -> In Progress (since assigned)
        reopen_res = client.post(f"/api/complaints/{cid}/reopen", json={"notes": "Re-check needed"}, headers=admin_headers)
        assert reopen_res.status_code == 200 and reopen_res.json()["status"] == "In Progress"

        # In Progress -> Resolved -> Closed
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Resolved", "notes": "Verified work", "after_image_url": "/uploads/test_after.jpg"}, headers=admin_headers).status_code == 200
        closed_res = client.put(f"/api/complaints/{cid}/status", json={"status": "Closed", "notes": "Archived"}, headers=admin_headers)
        assert closed_res.status_code == 200 and closed_res.json()["status"] == "Closed"

        # Closed is terminal: no transitions and no reopen
        assert client.put(f"/api/complaints/{cid}/status", json={"status": "Resolved"}, headers=admin_headers).status_code == 400
        assert client.post(f"/api/complaints/{cid}/reopen", headers=admin_headers).status_code == 400

        # Legacy Pending migration check
        legacy_cid = f"CM-LEG-{suffix[:4]}".upper()
        complaint_ids.append(legacy_cid)
        db = SessionLocal()
        try:
            db.add(models.Complaint(
                id=legacy_cid,
                title="Legacy Pending Ticket",
                category="Garbage",
                description="Old status migration test",
                location="Ward 12",
                ward="Ward 12",
                contact="+91 90000 00001",
                status="Pending",
                urgency="Medium",
                citizen_name="Workflow Citizen",
                citizen_email=citizen_email,
                department="Solid Waste Management",
            ))
            db.commit()
        finally:
            db.close()
        main.ensure_complaint_status_migration()
        migrated = client.get(f"/api/complaints/{legacy_cid}", headers=admin_headers).json()
        assert migrated["status"] == "Submitted", f"Expected legacy Pending -> Submitted, got {migrated['status']}"

        # /api/stats returns both new statuses and backward-compatible keys
        stats = client.get("/api/stats", headers=admin_headers).json()
        for key in ("total", "submitted", "assigned", "inProgress", "resolved", "closed", "pending", "slaBreached"):
            assert key in stats, f"Missing stats key: {key}"
        assert stats["pending"] == stats["submitted"] + stats["assigned"]

        print("[PASS] 5. Status enum, workflow transitions, reopen, legacy migration, and stats all pass.")
        print("\nALL BOOTSTRAP & STATUS WORKFLOW TESTS PASSED!")
    finally:
        _cleanup(emails, complaint_ids, officer_ids)


if __name__ == "__main__":
    run_bootstrap_and_status_tests()
