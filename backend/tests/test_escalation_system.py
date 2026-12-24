import os
import sys
import uuid
from datetime import datetime, timedelta, timezone

os.environ.setdefault("DISABLE_ESCALATION_WORKER", "true")

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402

import escalation  # noqa: E402
import main  # noqa: E402
import models  # noqa: E402
from auth_utils import create_access_token, hash_password  # noqa: E402
from database import SessionLocal  # noqa: E402


def _cleanup(emails, complaint_ids):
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
        for em in emails:
            u = db.query(models.User).filter(models.User.email == em).first()
            if u:
                db.query(models.Notification).filter(models.Notification.user_id == u.id).delete()
                db.delete(u)
        db.commit()
    finally:
        db.close()


def run_escalation_tests():
    client = TestClient(main.app)
    suffix = uuid.uuid4().hex[:8]
    citizen_email = f"esc_cit_{suffix}@gmail.com"
    admin_email = f"esc_adm_{suffix}@gmail.com"
    emails = [citizen_email, admin_email]
    complaint_ids = []

    db = SessionLocal()
    try:
        cit = models.User(
            id=f"usr-cit-{suffix}",
            name="Escalation Citizen",
            email=citizen_email,
            hashed_password=hash_password("CitizenPass@123"),
            phone="9822012345",
            ward="Ward 12",
            role="Citizen",
            points_balance=100,
        )
        adm = models.User(
            id=f"usr-adm-{suffix}",
            name="Escalation Admin",
            email=admin_email,
            hashed_password=hash_password("AdminPass@12345"),
            phone="9822099999",
            ward="HQ",
            role="Admin",
            points_balance=0,
        )
        db.add_all([cit, adm])
        db.commit()
        cit_token = create_access_token({"sub": cit.id, "email": cit.email, "role": "Citizen"})
        adm_token = create_access_token({"sub": adm.id, "email": adm.email, "role": "Admin"})
    finally:
        db.close()

    cit_headers = {"Authorization": f"Bearer {cit_token}"}
    adm_headers = {"Authorization": f"Bearer {adm_token}"}

    try:
        # 1. Admin config editability (levels, sla, demo_deadline_minutes)
        r_cfg = client.put(
            "/api/admin/escalation/config",
            json={"key": "demo_deadline_minutes", "value": "10"},
            headers=adm_headers,
        )
        assert r_cfg.status_code == 200, r_cfg.text
        assert r_cfg.json()["demo_deadline_minutes"]["value"] == "10"

        # Create complaint via API -> starts at L1 Active with UTC level_deadline
        r_create = client.post(
            "/api/complaints",
            json={
                "title": f"Broken water pipe {suffix}",
                "category": "Water Supply",
                "description": "Burst pipe near main road.",
                "location": "Ward 12 Main Road",
                "ward": "Ward 12",
                "contact": "9822012345",
                "urgency": "High",
            },
            headers=cit_headers,
        )
        assert r_create.status_code == 200, r_create.text
        cid = r_create.json()["id"]
        complaint_ids.append(cid)

        r_esc = client.get(f"/api/complaints/{cid}/escalation")
        assert r_esc.status_code == 200
        assert r_esc.json()["currentLevel"] == 1
        assert r_esc.json()["escalationStatus"] == "Active"
        assert r_esc.json()["designation"] == "Ward Officer"

        # 2. Reminder sent ONCE at 75% elapsed
        db = SessionLocal()
        try:
            c = db.query(models.Complaint).filter(models.Complaint.id == cid).first()
            now_ref = escalation.ensure_utc(c.created_at) + timedelta(minutes=8)  # 80% of 10 mins
            res1 = escalation.process_escalations(db, now_utc=now_ref)
            assert res1["remindersSent"] >= 1
            res2 = escalation.process_escalations(db, now_utc=now_ref + timedelta(seconds=10))
            ev_count = (
                db.query(models.EscalationEvent)
                .filter(models.EscalationEvent.complaint_id == cid, models.EscalationEvent.event == "SLA_75_PERCENT_REMINDER")
                .count()
            )
            assert ev_count == 1, f"Expected exactly 1 reminder event, got {ev_count}"
        finally:
            db.close()
        print("[PASS] 1. 75% SLA reminder fires once and never duplicates.")

        # 3. Auto-escalation L1 -> L2 -> L3 -> L4 & double-run idempotency
        db = SessionLocal()
        try:
            c = db.query(models.Complaint).filter(models.Complaint.id == cid).first()
            t_miss1 = escalation.ensure_utc(c.level_deadline) + timedelta(seconds=5)
            escalation.process_escalations(db, now_utc=t_miss1)
            # Double-run at same time must NOT escalate again
            escalation.process_escalations(db, now_utc=t_miss1)
            db.refresh(c)
            assert c.current_level == 2, f"Expected L2, got L{c.current_level}"

            # L2 -> L3 -> L4
            escalation.process_escalations(db, now_utc=escalation.ensure_utc(c.level_deadline) + timedelta(seconds=5))
            db.refresh(c)
            assert c.current_level == 3
            escalation.process_escalations(db, now_utc=escalation.ensure_utc(c.level_deadline) + timedelta(seconds=5))
            db.refresh(c)
            assert c.current_level == 4

            # Final level miss -> Escalated Outside
            escalation.process_escalations(db, now_utc=escalation.ensure_utc(c.level_deadline) + timedelta(seconds=5))
            db.refresh(c)
            assert c.escalation_status == "Escalated Outside"
        finally:
            db.close()

        r_esc_out = client.get(f"/api/complaints/{cid}/escalation")
        assert r_esc_out.json()["escalationStatus"] == "Escalated Outside"
        assert r_esc_out.json()["externalAppealUrl"]
        assert len(r_esc_out.json()["history"]) == 4
        print("[PASS] 2. Auto-escalation L1->L2->L3->L4->Escalated Outside & double-run idempotency work.")

        # 4. Pause ("need-more-info") & Citizen Reply resume
        r_create2 = client.post(
            "/api/complaints",
            json={
                "title": f"Streetlight pole dark {suffix}",
                "category": "Streetlights",
                "description": "Pole #14 dark.",
                "location": "Sector 4",
                "ward": "Ward 12",
                "contact": "9822012345",
            },
            headers=cit_headers,
        )
        assert r_create2.status_code == 200
        cid2 = r_create2.json()["id"]
        complaint_ids.append(cid2)

        r_pause = client.post(
            f"/api/admin/complaints/{cid2}/need-more-info",
            json={"reason": "Please share landmark pole number."},
            headers=adm_headers,
        )
        assert r_pause.status_code == 200
        assert r_pause.json()["escalationStatus"] == "Paused"
        deadline_before_pause = datetime.fromisoformat(r_pause.json()["levelDeadline"].replace("Z", "+00:00"))

        # Even way past deadline, Paused complaint does NOT escalate
        db = SessionLocal()
        try:
            escalation.process_escalations(db, now_utc=deadline_before_pause + timedelta(hours=5))
            c2 = db.query(models.Complaint).filter(models.Complaint.id == cid2).first()
            assert c2.current_level == 1 and c2.escalation_status == "Paused"
        finally:
            db.close()

        # Citizen replies -> clock resumes and deadline extends
        r_reply = client.post(
            f"/api/complaints/{cid2}/citizen-reply",
            json={"message": "Pole #14 opposite City Park."},
            headers=cit_headers,
        )
        assert r_reply.status_code == 200
        assert r_reply.json()["escalationStatus"] == "Active"
        print("[PASS] 3. Pause on need-more-info & resume on citizen reply work.")

        # 5. Resolve without 'after' photo or officer note blocked (400)
        r_bad_resolve = client.put(
            f"/api/complaints/{cid2}/status",
            json={"status": "Resolved", "notes": "Done without photo"},
            headers=adm_headers,
        )
        assert r_bad_resolve.status_code == 400, f"Expected 400 without after photo, got {r_bad_resolve.status_code}"

        r_bad_resolve2 = client.post(
            f"/api/complaints/{cid2}/resolve",
            data={"notes": "   ", "after_image_url": "/uploads/test_after.jpg"},
            headers=adm_headers,
        )
        assert r_bad_resolve2.status_code == 400, f"Expected 400 without note, got {r_bad_resolve2.status_code}"

        r_good_resolve = client.post(
            f"/api/complaints/{cid2}/resolve",
            data={"notes": "Replaced LED driver and tested.", "after_image_url": "/uploads/test_after.jpg"},
            headers=adm_headers,
        )
        assert r_good_resolve.status_code == 200, r_good_resolve.text
        assert r_good_resolve.json()["status"] == "Resolved"
        print("[PASS] 4. Resolve blocked without after photo + note; succeeds with both.")

        # 6. Citizen "not satisfied" -> reopen + escalate 1 level up with triggered_by='citizen_reopen'
        r_reopen = client.post(
            f"/api/complaints/{cid2}/confirm",
            json={"satisfied": False, "reason": "Light still flickers at night."},
            headers=cit_headers,
        )
        assert r_reopen.status_code == 200, r_reopen.text
        reopen_data = r_reopen.json()
        assert reopen_data["currentLevel"] == 2
        assert reopen_data["history"][-1]["triggeredBy"] == "citizen_reopen"
        print("[PASS] 5. Citizen reopen moves complaint to next level with triggered_by=citizen_reopen.")

        print("\nALL ESCALATION SYSTEM TESTS PASSED!")
    finally:
        # Reset demo_deadline_minutes back to empty
        client.put(
            "/api/admin/escalation/config",
            json={"key": "demo_deadline_minutes", "value": ""},
            headers=adm_headers,
        )
        _cleanup(emails, complaint_ids)


if __name__ == "__main__":
    run_escalation_tests()
