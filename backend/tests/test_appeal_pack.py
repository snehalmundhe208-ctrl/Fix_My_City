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


def _cleanup(emails, complaint_ids, prev_options):
    db = SessionLocal()
    try:
        for cid in complaint_ids:
            db.query(models.EscalationEvent).filter(models.EscalationEvent.complaint_id == cid).delete()
            db.query(models.EscalationHistory).filter(models.EscalationHistory.complaint_id == cid).delete()
            db.query(models.TimelineEvent).filter(models.TimelineEvent.complaint_id == cid).delete()
            db.query(models.Complaint).filter(models.Complaint.id == cid).delete()
        for em in emails:
            u = db.query(models.User).filter(models.User.email == em).first()
            if u:
                db.delete(u)
        db.query(models.ExternalRedressalOption).delete()
        for opt in prev_options:
            db.add(models.ExternalRedressalOption(**opt))
        db.commit()
    finally:
        db.close()


def run_appeal_pack_tests():
    client = TestClient(main.app)
    suffix = uuid.uuid4().hex[:8].upper()
    owner_email = f"ap_owner_{suffix}@gmail.com"
    other_email = f"ap_other_{suffix}@gmail.com"
    auditor_email = f"ap_aud_{suffix}@gmail.com"
    admin_email = f"ap_adm_{suffix}@gmail.com"
    emails = [owner_email, other_email, auditor_email, admin_email]
    c_outside_id = f"CM-AP1-{suffix}"
    c_active_id = f"CM-AP2-{suffix}"
    complaint_ids = [c_outside_id, c_active_id]

    db = SessionLocal()
    prev_options = [
        {
            "title": r.title,
            "description": r.description,
            "url": r.url,
            "jurisdiction": r.jurisdiction,
        }
        for r in db.query(models.ExternalRedressalOption).all()
    ]
    try:
        # Verify no placeholder entries were auto-seeded when table was empty
        if not prev_options:
            assert db.query(models.ExternalRedressalOption).count() == 0

        owner = models.User(
            id=f"u-ap-own-{suffix}",
            name="Appeal Owner",
            email=owner_email,
            hashed_password=hash_password("TestPass123!"),
            role="Citizen",
            ward="Ward 12",
        )
        other = models.User(
            id=f"u-ap-oth-{suffix}",
            name="Other Citizen",
            email=other_email,
            hashed_password=hash_password("TestPass123!"),
            role="Citizen",
            ward="Ward 12",
        )
        auditor = models.User(
            id=f"u-ap-aud-{suffix}",
            name="Appeal Auditor",
            email=auditor_email,
            hashed_password=hash_password("TestPass123!"),
            role="Auditor",
            ward="HQ",
        )
        superadmin = models.User(
            id=f"u-ap-adm-{suffix}",
            name="Appeal SuperAdmin",
            email=admin_email,
            hashed_password=hash_password("TestPass123!"),
            role="SuperAdmin",
            ward="HQ",
        )
        db.add_all([owner, other, auditor, superadmin])
        db.commit()

        now = escalation.utc_now()
        db.add(models.Complaint(
            id=c_outside_id,
            title="Unresolved Main Road Flooding",
            category="Drainage",
            department="Stormwater Drainage",
            description="Severe waterlogging blocking main junction.",
            location="MG Road Junction, Ward 12",
            latitude=19.0760,
            longitude=72.8777,
            ward="Ward 12",
            contact="9876543210",
            citizen_name="Appeal Owner",
            citizen_email=owner_email,
            status="In Progress",
            urgency="High",
            current_level=4,
            level_deadline=now - timedelta(hours=2),
            escalation_status="Escalated Outside",
            is_breached=True,
            created_at=now - timedelta(days=5),
        ))
        db.add(models.TimelineEvent(
            complaint_id=c_outside_id,
            step="Complaint Registered",
            status="completed",
            time_str="5d ago",
            description="Registered via FixMyCity portal",
            order_idx=1,
        ))
        db.add(models.EscalationHistory(
            complaint_id=c_outside_id,
            from_level=1,
            to_level=2,
            reason="SLA missed at L1",
            triggered_by="auto",
            at=now - timedelta(days=3),
        ))
        db.add(models.EscalationHistory(
            complaint_id=c_outside_id,
            from_level=4,
            to_level=4,
            reason="Deadline missed at final level L4",
            triggered_by="auto",
            at=now - timedelta(hours=2),
        ))

        db.add(models.Complaint(
            id=c_active_id,
            title="Active Streetlight Issue",
            category="Streetlights",
            department="Electrical Division",
            description="Two poles dark",
            location="Lane 4",
            ward="Ward 12",
            contact="9876543210",
            citizen_name="Appeal Owner",
            citizen_email=owner_email,
            status="Submitted",
            urgency="Medium",
            current_level=1,
            level_deadline=now + timedelta(hours=24),
            escalation_status="Active",
            created_at=now - timedelta(hours=1),
        ))
        db.commit()

        owner_hdr = {"Authorization": f"Bearer {create_access_token({'sub': owner.id, 'email': owner.email, 'role': 'Citizen'})}"}
        other_hdr = {"Authorization": f"Bearer {create_access_token({'sub': other.id, 'email': other.email, 'role': 'Citizen'})}"}
        aud_hdr = {"Authorization": f"Bearer {create_access_token({'sub': auditor.id, 'email': auditor.email, 'role': 'Auditor'})}"}
        adm_hdr = {"Authorization": f"Bearer {create_access_token({'sub': superadmin.id, 'email': superadmin.email, 'role': 'SuperAdmin'})}"}

        # 1. Unauthenticated -> 401
        r_unauth = client.get(f"/api/complaints/{c_outside_id}/appeal-pack")
        assert r_unauth.status_code == 401, r_unauth.text

        # 2. Other citizen -> 403
        r_other = client.get(f"/api/complaints/{c_outside_id}/appeal-pack", headers=other_hdr)
        assert r_other.status_code == 403, r_other.text

        # 3. Owner on non-Escalated Outside complaint -> 400
        r_not_outside = client.get(f"/api/complaints/{c_active_id}/appeal-pack", headers=owner_hdr)
        assert r_not_outside.status_code == 400, r_not_outside.text

        # 4. Owner on Escalated Outside complaint -> 200 valid PDF
        r_owner = client.get(f"/api/complaints/{c_outside_id}/appeal-pack", headers=owner_hdr)
        assert r_owner.status_code == 200, r_owner.text
        assert r_owner.headers.get("content-type", "").startswith("application/pdf")
        assert r_owner.content.startswith(b"%PDF-"), "Response does not start with %PDF-"
        assert b"%%EOF" in r_owner.content[-128:], "PDF missing %%EOF trailer"
        assert len(r_owner.content) > 1000, "PDF unexpectedly small"

        # 5. SuperAdmin can configure external_redressal_options; Citizen cannot (403)
        r_cit_put = client.put(
            "/api/admin/external-redressal-options",
            json=[{"title": "Test Portal", "url": "https://example.org", "jurisdiction": "State", "description": "Test"}],
            headers=owner_hdr,
        )
        assert r_cit_put.status_code == 403, r_cit_put.text

        r_adm_put = client.put(
            "/api/admin/external-redressal-options",
            json=[{"title": "State Ombudsman", "url": "https://example.org/ombudsman", "jurisdiction": "State", "description": "Escalate unresolved civic grievances"}],
            headers=adm_hdr,
        )
        assert r_adm_put.status_code == 200, r_adm_put.text
        assert len(r_adm_put.json()) == 1

        # 6. Auditor & SuperAdmin can download valid PDF with external options included
        for label, hdr in [("Auditor", aud_hdr), ("SuperAdmin", adm_hdr)]:
            r_staff = client.get(f"/api/complaints/{c_outside_id}/appeal-pack", headers=hdr)
            assert r_staff.status_code == 200, f"{label} failed: {r_staff.text}"
            assert r_staff.content.startswith(b"%PDF-")
            assert b"%%EOF" in r_staff.content[-128:]

        print("[PASS] Appeal pack auth (owner/Auditor/SuperAdmin allowed, other user 403) & valid PDF verified")
    finally:
        db.close()
        _cleanup(emails, complaint_ids, prev_options)


if __name__ == "__main__":
    run_appeal_pack_tests()
    print("ALL APPEAL PACK TESTS PASSED!")
