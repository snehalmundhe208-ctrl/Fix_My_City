import os
import sys
import uuid

os.environ.setdefault("DISABLE_ESCALATION_WORKER", "true")

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import models  # noqa: E402
from auth_utils import create_access_token, hash_password  # noqa: E402
from database import SessionLocal  # noqa: E402


def _cleanup(emails, complaint_ids, officer_ids):
    db = SessionLocal()
    try:
        for cid in complaint_ids:
            db.query(models.EscalationEvent).filter(models.EscalationEvent.complaint_id == cid).delete()
            db.query(models.EscalationHistory).filter(models.EscalationHistory.complaint_id == cid).delete()
            db.query(models.ComplaintFeedback).filter(models.ComplaintFeedback.complaint_id == cid).delete()
            db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.complaint_id == cid).delete()
            db.query(models.TimelineEvent).filter(models.TimelineEvent.complaint_id == cid).delete()
            db.query(models.ComplaintUpdate).filter(models.ComplaintUpdate.complaint_id == cid).delete()
            db.query(models.Comment).filter(models.Comment.complaint_id == cid).delete()
            db.query(models.Complaint).filter(models.Complaint.id == cid).delete()
        for oid in officer_ids:
            db.query(models.Officer).filter(models.Officer.id == oid).delete()
        for em in emails:
            u = db.query(models.User).filter(models.User.email == em).first()
            if u:
                db.query(models.Notification).filter(models.Notification.user_id == u.id).delete()
                db.delete(u)
        db.commit()
    finally:
        db.close()


def run_rbac_tests():
    client = TestClient(main.app)
    suffix = uuid.uuid4().hex[:8]
    cit_email = f"rbac_cit_{suffix}@gmail.com"
    off_email = f"rbac_off_{suffix}@gmail.com"
    aud_email = f"rbac_aud_{suffix}@gmail.com"
    sup_email = f"rbac_sup_{suffix}@gmail.com"
    emails = [cit_email, off_email, aud_email, sup_email]
    complaint_ids = []
    officer_ids = []

    db = SessionLocal()
    try:
        cit = models.User(
            id=f"usr-cit-{suffix}", name="RBAC Citizen", email=cit_email,
            hashed_password=hash_password("Citizen@123"), phone="9822011111",
            ward="Ward 12", role="Citizen", points_balance=100,
        )
        off = models.User(
            id=f"usr-off-{suffix}", name="RBAC Officer", email=off_email,
            hashed_password=hash_password("Officer@123"), phone="9822022222",
            ward="Ward 12", role="Officer", level_no=1, department="Water Supply",
        )
        aud = models.User(
            id=f"usr-aud-{suffix}", name="RBAC Auditor", email=aud_email,
            hashed_password=hash_password("Auditor@123"), phone="9822033333",
            ward="HQ", role="Auditor",
        )
        sup = models.User(
            id=f"usr-sup-{suffix}", name="RBAC SuperAdmin", email=sup_email,
            hashed_password=hash_password("SuperAdmin@123"), phone="9822044444",
            ward="HQ", role="SuperAdmin",
        )
        field_off = models.Officer(
            id=f"off-rbac-{suffix}", name="Field Engineer", department="Water Supply",
            ward="Ward 12", phone="9822055555", active_cases=0, is_active=True,
        )
        db.add_all([cit, off, aud, sup, field_off])
        db.commit()
        officer_ids.append(field_off.id)

        # Verify no legacy "Admin" role remains after migration
        legacy_admins = db.query(models.User).filter(models.User.role == "Admin").count()
        assert legacy_admins == 0, f"Expected 0 legacy Admin users, got {legacy_admins}"

        cit_h = {"Authorization": f"Bearer {create_access_token({'sub': cit.id, 'email': cit.email, 'role': cit.role})}"}
        off_h = {"Authorization": f"Bearer {create_access_token({'sub': off.id, 'email': off.email, 'role': off.role})}"}
        aud_h = {"Authorization": f"Bearer {create_access_token({'sub': aud.id, 'email': aud.email, 'role': aud.role})}"}
        sup_h = {"Authorization": f"Bearer {create_access_token({'sub': sup.id, 'email': sup.email, 'role': sup.role})}"}
    finally:
        db.close()

    try:
        # Create 2 complaints: C1 matches Officer (L1, Ward 12, Water Supply), C2 is Roads in Ward 5
        r1 = client.post("/api/complaints", json={
            "title": f"Water leak {suffix}", "category": "Water Supply",
            "description": "Pipe leak", "location": "Ward 12", "ward": "Ward 12", "contact": "9822011111",
        }, headers=cit_h)
        r2 = client.post("/api/complaints", json={
            "title": f"Road pothole {suffix}", "category": "Roads",
            "description": "Pothole", "location": "Ward 5", "ward": "Ward 5", "contact": "9822011111",
        }, headers=cit_h)
        assert r1.status_code == 200 and r2.status_code == 200
        c1_id, c2_id = r1.json()["id"], r2.json()["id"]
        complaint_ids.extend([c1_id, c2_id])

        # 1. Citizen forbidden checks (403)
        assert client.get("/api/auditor/overview", headers=cit_h).status_code == 403
        assert client.post(f"/api/complaints/{c1_id}/assign-officer", json={"officer_id": officer_ids[0]}, headers=cit_h).status_code == 403
        assert client.put("/api/admin/escalation/config", json={"key": "citizen_confirm_days", "value": "7"}, headers=cit_h).status_code == 403
        print("[PASS] 1. Citizen blocked (403) from staff/auditor/superadmin endpoints.")

        # 2. Officer scoping: sees C1, does NOT see C2; 403 on C2; allowed on C1; 403 on SuperAdmin/Auditor endpoints
        off_list_ids = {item["id"] for item in client.get("/api/complaints", headers=off_h).json()}
        assert c1_id in off_list_ids and c2_id not in off_list_ids, f"Officer list scoping failed: {off_list_ids}"
        assert client.get(f"/api/complaints/{c2_id}", headers=off_h).status_code == 403
        assert client.post(f"/api/complaints/{c2_id}/assign-officer", json={"officer_id": officer_ids[0]}, headers=off_h).status_code == 403
        assert client.put(f"/api/complaints/{c2_id}/status", json={"status": "In Progress"}, headers=off_h).status_code == 403
        assert client.post(f"/api/admin/complaints/{c2_id}/reply", json={"text": "No"}, headers=off_h).status_code == 403

        # Allowed on C1 (Officer's own level, ward, department)
        assert client.post(f"/api/complaints/{c1_id}/assign-officer", json={"officer_id": officer_ids[0]}, headers=off_h).status_code == 200
        assert client.put(f"/api/complaints/{c1_id}/status", json={"status": "In Progress", "notes": "Crew sent"}, headers=off_h).status_code == 200
        assert client.post(f"/api/admin/complaints/{c1_id}/reply", json={"text": "Work started"}, headers=off_h).status_code == 200

        # Officer forbidden on SuperAdmin & Auditor endpoints
        assert client.put("/api/admin/escalation/config", json={"key": "citizen_confirm_days", "value": "7"}, headers=off_h).status_code == 403
        assert client.post(f"/api/admin/complaints/{c1_id}/escalate", json={"reason": "Test"}, headers=off_h).status_code == 403
        assert client.get("/api/auditor/overview", headers=off_h).status_code == 403
        print("[PASS] 2. Officer scoped strictly to own level/ward/dept; 403 on others and SuperAdmin/Auditor routes.")

        # 3. Auditor: read-only access to all complaints + auditor overview; 403 on ALL write actions
        aud_ov = client.get("/api/auditor/overview", headers=aud_h)
        assert aud_ov.status_code == 200
        assert aud_ov.json()["summary"]["total"] >= 2
        assert client.get("/api/complaints", headers=aud_h).status_code == 200
        assert client.post(f"/api/complaints/{c1_id}/assign-officer", json={"officer_id": officer_ids[0]}, headers=aud_h).status_code == 403
        assert client.put(f"/api/complaints/{c1_id}/status", json={"status": "In Progress"}, headers=aud_h).status_code == 403
        assert client.post(f"/api/admin/complaints/{c1_id}/reply", json={"text": "Hi"}, headers=aud_h).status_code == 403
        assert client.post(f"/api/admin/complaints/{c1_id}/need-more-info", json={"reason": "Hi"}, headers=aud_h).status_code == 403
        assert client.post(f"/api/admin/complaints/{c1_id}/escalate", json={"reason": "Hi"}, headers=aud_h).status_code == 403
        assert client.put("/api/admin/escalation/config", json={"key": "citizen_confirm_days", "value": "7"}, headers=aud_h).status_code == 403
        print("[PASS] 3. Auditor has full read-only oversight and gets 403 on every mutation.")

        # 4. SuperAdmin: full access including config, manual escalate, and auditor overview
        assert client.get("/api/auditor/overview", headers=sup_h).status_code == 200
        assert client.post(f"/api/admin/complaints/{c2_id}/escalate", json={"reason": "SuperAdmin override"}, headers=sup_h).status_code == 200
        assert client.put("/api/admin/escalation/config", json={"key": "citizen_confirm_days", "value": "7"}, headers=sup_h).status_code == 200
        print("[PASS] 4. SuperAdmin has full access to escalation config, manual escalate, and auditor overview.")

        print("\nALL ROLE RBAC TESTS PASSED!")
    finally:
        _cleanup(emails, complaint_ids, officer_ids)


if __name__ == "__main__":
    run_rbac_tests()
