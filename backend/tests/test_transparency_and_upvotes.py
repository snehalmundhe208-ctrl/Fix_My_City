import json
import os
import sys
import uuid
from datetime import timedelta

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


def run_transparency_and_upvote_tests():
    client = TestClient(main.app)
    suffix = uuid.uuid4().hex[:8].upper()
    ward_tag = f"Ward-T-{suffix}"
    secret_citizen_name = f"SecretCitizen-{suffix}"
    secret_citizen_email = f"secret_cit_{suffix}@gmail.com"
    secret_citizen_phone = f"998877{suffix[:4]}"
    secret_address = f"42 Private Lane {suffix}"
    secret_photo = f"/uploads/private_photo_{suffix}.jpg"
    secret_officer_name = f"SecretOfficer-{suffix}"
    secret_officer_email = f"secret_off_{suffix}@gmail.com"

    voter_emails = [f"voter_{i}_{suffix}@gmail.com" for i in range(4)]
    created_emails = [secret_citizen_email, secret_officer_email] + voter_emails
    created_cids = []

    db = SessionLocal()
    orig_threshold = escalation.get_config_value(db, "upvote_threshold", "5")
    orig_reduction = escalation.get_config_value(db, "upvote_reduction_percent", "25")
    try:
        escalation.seed_escalation_defaults(db)

        citizen = models.User(
            id=f"u-cit-{suffix}",
            name=secret_citizen_name,
            email=secret_citizen_email,
            phone=secret_citizen_phone,
            hashed_password=hash_password("TestPass123!"),
            role="Citizen",
            ward=ward_tag,
        )
        officer = models.User(
            id=f"u-off-{suffix}",
            name=secret_officer_name,
            email=secret_officer_email,
            phone="9000000001",
            hashed_password=hash_password("TestPass123!"),
            role="Officer",
            level_no=1,
            department="Roads",
            ward=ward_tag,
        )
        voters = [
            models.User(
                id=f"u-vot-{i}-{suffix}",
                name=f"Voter {i}",
                email=em,
                phone=f"91111111{i:02d}",
                hashed_password=hash_password("TestPass123!"),
                role="Citizen",
                ward=ward_tag,
            )
            for i, em in enumerate(voter_emails)
        ]
        db.add_all([citizen, officer] + voters)
        db.commit()

        now = escalation.utc_now()
        c_open_new = f"CM-TR1-{suffix}"
        c_open_old = f"CM-TR2-{suffix}"
        c_resolved = f"CM-TR3-{suffix}"
        created_cids.extend([c_open_new, c_open_old, c_resolved])

        # 1) Open 1-day-old complaint at L1 (not overdue)
        db.add(models.Complaint(
            id=c_open_new,
            title="Transparency Test Road Issue",
            category="Roads",
            department="Road Infrastructure",
            description="Pothole test",
            location=secret_address,
            ward=ward_tag,
            contact=secret_citizen_phone,
            citizen_name=secret_citizen_name,
            citizen_email=secret_citizen_email,
            image_url=secret_photo,
            status="In Progress",
            urgency="Medium",
            current_level=1,
            level_deadline=now + timedelta(hours=48),
            escalation_status="Active",
            created_at=now - timedelta(days=1),
        ))
        # 2) Open 10-day-old complaint at L2 (Escalated Outside + overdue)
        db.add(models.Complaint(
            id=c_open_old,
            title="Transparency Test Water Issue",
            category="Water Supply",
            department="Water Supply Board",
            description="Leak test",
            location=secret_address,
            ward=ward_tag,
            contact=secret_citizen_phone,
            citizen_name=secret_citizen_name,
            citizen_email=secret_citizen_email,
            image_url=secret_photo,
            status="Submitted",
            urgency="High",
            current_level=2,
            level_deadline=now - timedelta(hours=5),
            escalation_status="Escalated Outside",
            is_breached=True,
            created_at=now - timedelta(days=10),
        ))
        # 3) Resolved complaint
        db.add(models.Complaint(
            id=c_resolved,
            title="Transparency Test Resolved Garbage",
            category="Garbage",
            department="Solid Waste Management",
            description="Cleaned",
            location=secret_address,
            ward=ward_tag,
            contact=secret_citizen_phone,
            citizen_name=secret_citizen_name,
            citizen_email=secret_citizen_email,
            image_url=secret_photo,
            status="Resolved",
            urgency="Low",
            current_level=1,
            level_deadline=now + timedelta(hours=10),
            escalation_status="Active",
            created_at=now - timedelta(days=2),
            resolved_at=now - timedelta(days=1),
        ))

        # Configure upvote SLA settings in DB
        for k, v in [("upvote_threshold", "3"), ("upvote_reduction_percent", "50")]:
            row = db.query(models.EscalationConfig).filter(models.EscalationConfig.key == k).first()
            if row:
                row.value = v
            else:
                db.add(models.EscalationConfig(key=k, value=v, updated_at=now))
        db.commit()

        # --- TEST 1: Public Transparency Endpoint (no auth, aggregate only, no PII) ---
        res = client.get(f"/api/public/transparency?ward={ward_tag}")
        assert res.status_code == 200, res.text
        data = res.json()

        assert data["summary"]["total"] == 3, data
        assert data["summary"]["open"] == 2, data
        assert data["summary"]["resolved"] == 1, data
        assert data["summary"]["overdue"] == 1, data
        assert data["summary"]["escalatedOutside"] == 1, data

        buckets = {b["bucket"]: b["count"] for b in data["ageingBuckets"]}
        assert buckets["0-3"] == 1, buckets
        assert buckets["8-14"] == 1, buckets

        stuck = {s["levelNo"]: s["count"] for s in data["stuckByLevel"]}
        assert stuck[1] == 1 and stuck[2] == 1, stuck

        assert data["cityOfficialHandle"], "cityOfficialHandle missing"

        # Department filter check
        res_dept = client.get(f"/api/public/transparency?ward={ward_tag}&department=Roads")
        assert res_dept.status_code == 200, res_dept.text
        assert res_dept.json()["summary"]["total"] == 1

        # Strictly NO PII anywhere in response
        raw_json = json.dumps(data)
        for pii in (
            secret_citizen_name,
            secret_citizen_email,
            secret_citizen_phone,
            secret_address,
            secret_photo,
            secret_officer_name,
            secret_officer_email,
        ):
            assert pii not in raw_json, f"PII leaked in transparency endpoint: {pii}"
        print("[PASS] GET /api/public/transparency aggregate, filters & zero-PII verified")

        # --- TEST 2: Share Card escalation endpoint exposes cityOfficialHandle ---
        esc_res = client.get(f"/api/complaints/{c_open_new}/escalation")
        assert esc_res.status_code == 200, esc_res.text
        assert esc_res.json().get("cityOfficialHandle") == data["cityOfficialHandle"]
        print("[PASS] Escalation endpoint provides DB-configured cityOfficialHandle")

        # --- TEST 3: High-upvote deadline reduction ---
        # Create a fresh complaint at L1 with 48h deadline from now
        c_up_id = f"CM-UPV-{suffix}"
        created_cids.append(c_up_id)
        base_time = escalation.utc_now()
        initial_deadline = escalation.compute_level_deadline(db, "Roads", 1, base_time, upvotes=0)
        db.add(models.Complaint(
            id=c_up_id,
            title="High Upvote SLA Reduction Test",
            category="Roads",
            department="Road Infrastructure",
            description="Needs urgent fix",
            location="Main Road",
            ward=ward_tag,
            contact="9000000000",
            citizen_name=secret_citizen_name,
            citizen_email=secret_citizen_email,
            status="Submitted",
            urgency="High",
            current_level=1,
            level_deadline=initial_deadline,
            escalation_status="Active",
            created_at=base_time,
            upvotes=0,
        ))
        db.commit()

        # 2 upvotes -> below threshold (3), deadline must NOT shrink
        for idx in range(2):
            tok = create_access_token({"sub": voters[idx].id, "email": voters[idx].email, "role": "Citizen"})
            r = client.post(
                f"/api/complaints/{c_up_id}/upvote",
                headers={"Authorization": f"Bearer {tok}"},
            )
            assert r.status_code == 200, r.text
            assert r.json()["slaReduced"] is False, r.json()

        # 3rd upvote -> hits threshold (3), deadline must shrink by 50%
        tok3 = create_access_token({"sub": voters[2].id, "email": voters[2].email, "role": "Citizen"})
        r3 = client.post(
            f"/api/complaints/{c_up_id}/upvote",
            headers={"Authorization": f"Bearer {tok3}"},
        )
        assert r3.status_code == 200, r3.text
        body3 = r3.json()
        assert body3["upvotes"] == 3, body3
        assert body3["slaReduced"] is True, body3

        db.expire_all()
        updated_c = db.query(models.Complaint).filter(models.Complaint.id == c_up_id).first()
        new_dur = (escalation.ensure_utc(updated_c.level_deadline) - base_time).total_seconds()
        orig_dur = (escalation.ensure_utc(initial_deadline) - base_time).total_seconds()
        assert abs(new_dur - 0.5 * orig_dur) < 5.0, f"Expected ~50% duration, got {new_dur} vs {orig_dur}"

        # 4th upvote -> already reduced, no double reduction
        tok4 = create_access_token({"sub": voters[3].id, "email": voters[3].email, "role": "Citizen"})
        r4 = client.post(
            f"/api/complaints/{c_up_id}/upvote",
            headers={"Authorization": f"Bearer {tok4}"},
        )
        assert r4.status_code == 200, r4.text
        assert r4.json()["slaReduced"] is False, r4.json()
        print("[PASS] High-upvote deadline reduction verified (threshold=3, reduction=50%)")

    finally:
        # Restore original config values
        for k, v in [("upvote_threshold", orig_threshold), ("upvote_reduction_percent", orig_reduction)]:
            row = db.query(models.EscalationConfig).filter(models.EscalationConfig.key == k).first()
            if row:
                row.value = v
        db.commit()
        db.close()
        _cleanup(created_emails, created_cids)


if __name__ == "__main__":
    run_transparency_and_upvote_tests()
    print("ALL TRANSPARENCY & UPVOTE TESTS PASSED!")
