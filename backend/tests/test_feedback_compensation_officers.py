from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import os
import sys
import uuid
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import main
import models
import seed
from auth_utils import create_access_token, hash_password
from database import SessionLocal


def _cleanup(emails, complaint_ids, officer_ids, prev_counter):
    db = SessionLocal()
    try:
        for cid in complaint_ids:
            db.query(models.CompensationAuditLog).filter(models.CompensationAuditLog.complaint_id == cid).delete()
            db.query(models.ComplaintFeedback).filter(models.ComplaintFeedback.complaint_id == cid).delete()
            db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.complaint_id == cid).delete()
            db.query(models.TimelineEvent).filter(models.TimelineEvent.complaint_id == cid).delete()
            db.query(models.ComplaintUpdate).filter(models.ComplaintUpdate.complaint_id == cid).delete()
            db.query(models.Comment).filter(models.Comment.complaint_id == cid).delete()
            db.query(models.CompensationRecord).filter(models.CompensationRecord.complaint_id == cid).delete()
            db.query(models.Complaint).filter(models.Complaint.id == cid).delete()

        for oid in officer_ids:
            db.query(models.Officer).filter(models.Officer.id == oid).delete()

        for em in emails:
            user = db.query(models.User).filter(models.User.email == em).first()
            if user:
                db.query(models.ComplaintFeedback).filter(models.ComplaintFeedback.citizen_id == user.id).delete()
                db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.user_id == user.id).delete()
                db.query(models.RewardTransaction).filter(models.RewardTransaction.user_id == user.id).delete()
            db.query(models.ClaimedReward).filter(models.ClaimedReward.user_email == em).delete()
            if user:
                db.delete(user)

        if prev_counter is not None:
            counter = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first()
            if counter:
                counter.last_number = prev_counter

        main.recalculate_officer_workloads(db)
        db.commit()
    finally:
        db.close()


def run_bugfix_tests():
    db = SessionLocal()
    seed.ensure_reference_data(db)
    counter = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first()
    prev_counter = counter.last_number if counter else 0

    suffix = uuid.uuid4().hex[:8]
    owner_id = f"usr-fb1-{suffix}"
    other_id = f"usr-fb2-{suffix}"
    admin_id = f"usr-adm-{suffix}"

    owner_email = f"fb_owner_{suffix}@example.com"
    other_email = f"fb_other_{suffix}@example.com"
    admin_email = f"fb_admin_{suffix}@example.com"

    off_a_id = f"off-test-a-{suffix}"
    off_b_id = f"off-test-b-{suffix}"
    off_inactive_id = f"off-test-inactive-{suffix}"

    emails = [owner_email, other_email, admin_email]
    complaint_ids = []
    officer_ids = [off_a_id, off_b_id, off_inactive_id]

    try:
        db.add_all([
            models.User(
                id=owner_id,
                name="Feedback Owner",
                email=owner_email,
                phone="+91 90000 10001",
                ward="Ward 12",
                role="Citizen",
                hashed_password=hash_password("Pass123!"),
                points_balance=100,
            ),
            models.User(
                id=other_id,
                name="Other Citizen",
                email=other_email,
                phone="+91 90000 10002",
                ward="Ward 5",
                role="Citizen",
                hashed_password=hash_password("Pass123!"),
                points_balance=100,
            ),
            models.User(
                id=admin_id,
                name="Bugfix Admin",
                email=admin_email,
                phone="+91 90000 10003",
                ward="Ward 12",
                role="Admin",
                hashed_password=hash_password("AdminPass123!"),
                points_balance=0,
            ),
            models.Officer(
                id=off_a_id,
                name="Officer Alpha",
                department="Roads & Civil Infrastructure",
                ward="Ward 12",
                phone="+91 91111 00001",
                active_cases=0,
                is_active=True,
            ),
            models.Officer(
                id=off_b_id,
                name="Officer Beta",
                department="Solid Waste Management",
                ward="Ward 5",
                phone="+91 91111 00002",
                active_cases=0,
                is_active=True,
            ),
            models.Officer(
                id=off_inactive_id,
                name="Officer Inactive",
                department="Water Supply & Sewage Board",
                ward="Ward 3",
                phone="+91 91111 00003",
                active_cases=0,
                is_active=False,
            ),
        ])
        db.commit()
    finally:
        db.close()

    owner_headers = {"Authorization": f"Bearer {create_access_token({'sub': owner_id, 'email': owner_email, 'role': 'Citizen'})}"}
    other_headers = {"Authorization": f"Bearer {create_access_token({'sub': other_id, 'email': other_email, 'role': 'Citizen'})}"}
    admin_headers = {"Authorization": f"Bearer {create_access_token({'sub': admin_id, 'email': admin_email, 'role': 'Admin'})}"}

    client = TestClient(main.app)

    try:
        # Create test complaints via API
        r_c1 = client.post(
            "/api/complaints",
            json={
                "title": f"Broken footpath {suffix}",
                "category": "Roads",
                "description": "Footpath slabs damaged near junction.",
                "location": "Ward 12 Square",
                "ward": "Ward 12",
            },
            headers=owner_headers,
        )
        assert r_c1.status_code == 200, r_c1.text
        c1_id = r_c1.json()["id"]
        complaint_ids.append(c1_id)

        r_c2 = client.post(
            "/api/complaints",
            json={
                "title": f"SLA delayed water leak {suffix}",
                "category": "Water Supply",
                "description": "Main pipeline leak unaddressed beyond SLA.",
                "location": "Ward 5 Cross",
                "ward": "Ward 5",
            },
            headers=owner_headers,
        )
        assert r_c2.status_code == 200, r_c2.text
        c2_id = r_c2.json()["id"]
        complaint_ids.append(c2_id)

        r_c3 = client.post(
            "/api/complaints",
            json={
                "title": f"Concurrent SLA breach {suffix}",
                "category": "Garbage",
                "description": "Garbage dump uncollected past SLA.",
                "location": "Ward 5 Market",
                "ward": "Ward 5",
            },
            headers=owner_headers,
        )
        assert r_c3.status_code == 200, r_c3.text
        c3_id = r_c3.json()["id"]
        complaint_ids.append(c3_id)

        # Citizen owns owner_headers; starting points = 100 + 3*15 = 145
        # =====================================================================
        # TEST GROUP 1: OFFICER ASSIGNMENT, INVALID ID, REASSIGNMENT, WORKLOAD
        # =====================================================================
        # 1a. Invalid / blank officer IDs must return 404 (no fallback to first officer)
        res_invalid_off = client.post(
            f"/api/complaints/{c1_id}/assign-officer",
            json={"officer_id": "nonexistent-officer-999"},
            headers=admin_headers,
        )
        assert res_invalid_off.status_code == 404, f"Expected 404 for invalid officer, got {res_invalid_off.status_code}"

        res_blank_off = client.post(
            f"/api/complaints/{c1_id}/assign-officer",
            json={"officer_id": "   "},
            headers=admin_headers,
        )
        assert res_blank_off.status_code == 404

        # Verify complaint remains unassigned
        c1_check = client.get(f"/api/complaints/{c1_id}", headers=admin_headers).json()
        assert c1_check["assignedOfficer"] is None, "Complaint must remain unassigned after invalid officer error"

        # 1b. Inactive officer rejected with 400
        res_inactive = client.post(
            f"/api/complaints/{c1_id}/assign-officer",
            json={"officer_id": off_inactive_id},
            headers=admin_headers,
        )
        assert res_inactive.status_code == 400, f"Expected 400 for inactive officer, got {res_inactive.status_code}"

        def _get_cases(oid):
            rows = client.get("/api/officers", headers=admin_headers).json()
            return next(r["activeCases"] for r in rows if r["id"] == oid)

        # 1c. First assignment increments Officer A activeCases once (0 -> 1)
        assert _get_cases(off_a_id) == 0
        assert _get_cases(off_b_id) == 0
        res_a1 = client.post(
            f"/api/complaints/{c1_id}/assign-officer",
            json={"officer_id": off_a_id, "instructions": "Initial triage"},
            headers=admin_headers,
        )
        assert res_a1.status_code == 200, res_a1.text
        assert res_a1.json()["assignedOfficer"]["name"] == "Officer Alpha"
        assert res_a1.json()["status"] == "Assigned"
        assert _get_cases(off_a_id) == 1
        assert _get_cases(off_b_id) == 0

        # 1d. Repeated assignment to the SAME officer does not change counters
        res_a_repeat = client.post(
            f"/api/complaints/{c1_id}/assign-officer",
            json={"officer_id": off_a_id, "instructions": "Updated note"},
            headers=admin_headers,
        )
        assert res_a_repeat.status_code == 200, res_a_repeat.text
        assert _get_cases(off_a_id) == 1, "Repeated assignment to same officer must not increment activeCases"

        # 1e. Reassignment from Officer A to Officer B decrements A (1 -> 0) and increments B (0 -> 1)
        res_reassign = client.post(
            f"/api/complaints/{c1_id}/assign-officer",
            json={"officer_id": off_b_id, "instructions": "Reassigned to Ward 5 team"},
            headers=admin_headers,
        )
        assert res_reassign.status_code == 200, res_reassign.text
        assert res_reassign.json()["assignedOfficer"]["name"] == "Officer Beta"
        assert _get_cases(off_a_id) == 0, "Previous officer activeCases must decrement on reassignment"
        assert _get_cases(off_b_id) == 1, "New officer activeCases must increment on reassignment"

        # 1f. Move Assigned -> In Progress -> Resolved (decrements Officer B 1 -> 0); repeated Resolve stays idempotent
        res_in_prog = client.put(
            f"/api/complaints/{c1_id}/status",
            json={"status": "In Progress", "notes": "Crew dispatched"},
            headers=admin_headers,
        )
        assert res_in_prog.status_code == 200, res_in_prog.text
        assert _get_cases(off_b_id) == 1

        res_resolve = client.put(
            f"/api/complaints/{c1_id}/status",
            json={"status": "Resolved", "notes": "Footpath slabs replaced"},
            headers=admin_headers,
        )
        assert res_resolve.status_code == 200, res_resolve.text
        assert _get_cases(off_b_id) == 0

        res_resolve_again = client.put(
            f"/api/complaints/{c1_id}/status",
            json={"status": "Resolved", "notes": "Double resolve check"},
            headers=admin_headers,
        )
        assert res_resolve_again.status_code == 200
        assert _get_cases(off_b_id) == 0

        # Cannot assign officer to resolved complaint
        res_assign_resolved = client.post(
            f"/api/complaints/{c1_id}/assign-officer",
            json={"officer_id": off_a_id},
            headers=admin_headers,
        )
        assert res_assign_resolved.status_code == 400

        # 1g. Reopening resolved complaint via explicit /reopen action increments assigned officer's activeCases (0 -> 1)
        res_reopen = client.post(
            f"/api/complaints/{c1_id}/reopen",
            json={"notes": "Reopened for follow-up inspection"},
            headers=admin_headers,
        )
        assert res_reopen.status_code == 200, res_reopen.text
        assert _get_cases(off_b_id) == 1, "Reopening resolved complaint must increment assigned officer activeCases"

        # 1h. Unassign decrements Officer B (1 -> 0) and clears officer
        res_unassign = client.post(
            f"/api/complaints/{c1_id}/unassign-officer",
            headers=admin_headers,
        )
        assert res_unassign.status_code == 200, res_unassign.text
        assert res_unassign.json()["assignedOfficer"] is None
        assert res_unassign.json()["status"] == "Submitted"
        assert _get_cases(off_b_id) == 0

        # Assign again and resolve for feedback tests, plus test workload recalculation repair
        assert client.post(
            f"/api/complaints/{c1_id}/assign-officer",
            json={"officer_id": off_a_id},
            headers=admin_headers,
        ).status_code == 200
        assert _get_cases(off_a_id) == 1

        # Simulate drifted/negative counters in DB and verify recalculation fixes them safely
        db = SessionLocal()
        try:
            db.query(models.Officer).filter(models.Officer.id == off_a_id).update({models.Officer.active_cases: 99})
            db.query(models.Officer).filter(models.Officer.id == off_b_id).update({models.Officer.active_cases: -5})
            db.commit()
        finally:
            db.close()

        recalc_res = client.post("/api/admin/officers/recalculate-workload", headers=admin_headers)
        assert recalc_res.status_code == 200, recalc_res.text
        assert _get_cases(off_a_id) == 1
        assert _get_cases(off_b_id) == 0
        print("[PASS] 1. Officer assignment, invalid ID 404, reassignment, resolve/reopen/unassign, and recalculation work.")

        # =====================================================================
        # TEST GROUP 2: CITIZEN FEEDBACK PERSISTENCE & AUTHORIZATION
        # =====================================================================
        # 2a. Unauthenticated feedback submission & retrieval rejected with 401
        assert client.post(f"/api/complaints/{c1_id}/feedback", json={"rating": 5}).status_code == 401
        assert client.get(f"/api/complaints/{c1_id}/feedback").status_code == 401

        # 2b. Feedback blocked before complaint is Resolved (400)
        res_fb_early = client.post(
            f"/api/complaints/{c1_id}/feedback",
            json={"rating": 5, "comment": "Too early"},
            headers=owner_headers,
        )
        assert res_fb_early.status_code == 400, f"Expected 400 before resolution, got {res_fb_early.status_code}"

        # Advance c1_id Assigned -> In Progress -> Resolved
        assert client.put(
            f"/api/complaints/{c1_id}/status",
            json={"status": "In Progress", "notes": "Repair started"},
            headers=admin_headers,
        ).status_code == 200
        assert client.put(
            f"/api/complaints/{c1_id}/status",
            json={"status": "Resolved", "notes": "Completed cleanly"},
            headers=admin_headers,
        ).status_code == 200
        assert _get_cases(off_a_id) == 0

        # 2c. Non-owner Citizen & Admin cannot submit feedback (403)
        res_fb_other = client.post(
            f"/api/complaints/{c1_id}/feedback",
            json={"rating": 4, "comment": "Not my complaint"},
            headers=other_headers,
        )
        assert res_fb_other.status_code == 403

        res_fb_admin = client.post(
            f"/api/complaints/{c1_id}/feedback",
            json={"rating": 5, "comment": "Admin spoofing"},
            headers=admin_headers,
        )
        assert res_fb_admin.status_code == 403

        # 2d. Non-owner Citizen cannot retrieve private feedback endpoint (403)
        assert client.get(f"/api/complaints/{c1_id}/feedback", headers=other_headers).status_code == 403

        # 2e. Complaint owner submits feedback after resolution (persisted in DB)
        res_fb_ok = client.post(
            f"/api/complaints/{c1_id}/feedback",
            json={"rating": 5, "comment": "Prompt repair by ward team!"},
            headers=owner_headers,
        )
        assert res_fb_ok.status_code == 200, res_fb_ok.text
        fb_saved = res_fb_ok.json()
        assert fb_saved["complaintId"] == c1_id
        assert fb_saved["citizenId"] == owner_id
        assert fb_saved["rating"] == 5
        assert fb_saved["comment"] == "Prompt repair by ward team!"
        assert fb_saved["createdAt"] and fb_saved["updatedAt"]

        # 2f. Duplicate feedback submission rejected with 409
        res_fb_dup = client.post(
            f"/api/complaints/{c1_id}/feedback",
            json={"rating": 1, "comment": "Duplicate attempt"},
            headers=owner_headers,
        )
        assert res_fb_dup.status_code == 409

        # 2g. Retrieve persisted feedback across fresh endpoints (owner, admin, and admin feedback list)
        res_fb_get_owner = client.get(f"/api/complaints/{c1_id}/feedback", headers=owner_headers)
        assert res_fb_get_owner.status_code == 200
        assert res_fb_get_owner.json()["comment"] == "Prompt repair by ward team!"

        res_detail_owner = client.get(f"/api/complaints/{c1_id}", headers=owner_headers).json()
        assert res_detail_owner["feedback"]["rating"] == 5

        res_detail_public = client.get(f"/api/complaints/{c1_id}").json()
        assert "feedback" not in res_detail_public

        res_admin_fb_list = client.get("/api/admin/feedback", headers=admin_headers)
        assert res_admin_fb_list.status_code == 200
        assert any(row["complaintId"] == c1_id and row["rating"] == 5 for row in res_admin_fb_list.json())
        print("[PASS] 2. Citizen feedback requires owner + resolved, blocks duplicates (409), and persists for tracking & admin.")

        # =====================================================================
        # TEST GROUP 3: COMPENSATION SLA ELIGIBILITY & IDEMPOTENCY / CONCURRENCY
        # =====================================================================
        # 3a. Citizen blocked from crediting compensation (403)
        res_comp_citizen = client.post(
            f"/api/complaints/{c2_id}/compensate",
            json={"amount": "₹250", "type": "Cash DBT Bank Transfer", "reason": "Self-credit attempt"},
            headers=other_headers,
        )
        assert res_comp_citizen.status_code == 403

        # 3b. Ineligible (not SLA breached) complaint rejected with 400; points unchanged
        res_comp_inelig = client.post(
            f"/api/complaints/{c2_id}/compensate",
            json={"amount": "₹250", "type": "Cash DBT Bank Transfer", "reason": "Not breached yet"},
            headers=admin_headers,
        )
        assert res_comp_inelig.status_code == 400, f"Expected 400 for non-breached complaint, got {res_comp_inelig.status_code}"

        # Make c2_id and c3_id SLA-breached via past sla_deadline in DB
        past_deadline = (datetime.now(timezone.utc) - timedelta(hours=4)).strftime("%Y-%m-%dT%H:%M:%SZ")
        db = SessionLocal()
        try:
            db.query(models.Complaint).filter(models.Complaint.id.in_([c2_id, c3_id])).update(
                {models.Complaint.sla_deadline: past_deadline},
                synchronize_session=False,
            )
            db.commit()
            pts_before = db.query(models.User).filter(models.User.id == owner_id).first().points_balance
        finally:
            db.close()

        # 3c. Eligible complaint receives Offered compensation; duplicate offer returns 409; points only credited after citizen chooses
        res_comp1 = client.post(
            f"/api/complaints/{c2_id}/compensate",
            json={"reason": "Exceeded 12h Water SLA"},
            headers=admin_headers,
        )
        assert res_comp1.status_code == 200, res_comp1.text
        comp1_data = res_comp1.json()
        assert comp1_data["isBreached"] is True
        assert comp1_data["compensationCredited"]["status"] == "Offered"
        assert comp1_data["compensationCredited"]["amount"] == "₹200"

        # Repeated sequential offer call is blocked (409) and credits zero points
        res_comp2 = client.post(
            f"/api/complaints/{c2_id}/compensate",
            json={"reason": "Repeated request"},
            headers=admin_headers,
        )
        assert res_comp2.status_code == 409, f"Expected 409 on duplicate offer, got {res_comp2.status_code}"

        db = SessionLocal()
        try:
            pts_still_before = db.query(models.User).filter(models.User.id == owner_id).first().points_balance
            assert pts_still_before == pts_before
            c2_comp_rows = db.query(models.CompensationRecord).filter(models.CompensationRecord.complaint_id == c2_id).count()
            assert c2_comp_rows == 1
        finally:
            db.close()

        # Citizen chooses points -> +50 points credited once
        comp2_id = comp1_data["compensationCredited"]["id"]
        res_choose_c2 = client.post(
            f"/api/compensation/{comp2_id}/choose",
            json={"option": "points"},
            headers=owner_headers,
        )
        assert res_choose_c2.status_code == 200, res_choose_c2.text
        assert res_choose_c2.json()["status"] == "Paid"
        assert client.post(
            f"/api/compensation/{comp2_id}/choose",
            json={"option": "points"},
            headers=owner_headers,
        ).status_code == 409

        db = SessionLocal()
        try:
            pts_after_c2 = db.query(models.User).filter(models.User.id == owner_id).first().points_balance
            assert pts_after_c2 == pts_before + 50, f"Expected +50 points once, got {pts_before} -> {pts_after_c2}"
        finally:
            db.close()

        # 3d. Concurrent offer requests on c3_id: exactly 1 offer succeeds (200), others get 409
        def _fire_comp():
            c = TestClient(main.app)
            return c.post(
                f"/api/complaints/{c3_id}/compensate",
                json={"reason": "Concurrent SLA test"},
                headers=admin_headers,
            )

        with ThreadPoolExecutor(max_workers=6) as pool:
            futures = [pool.submit(_fire_comp) for _ in range(6)]
            comp_responses = [f.result() for f in futures]

        ok_offers = [r for r in comp_responses if r.status_code == 200]
        conflict_offers = [r for r in comp_responses if r.status_code == 409]
        assert len(ok_offers) == 1 and len(conflict_offers) == 5, (
            f"Unexpected concurrent offer results: {[r.status_code for r in comp_responses]}"
        )

        c3_comp_id = ok_offers[0].json()["compensationCredited"]["id"]
        # Concurrent choose on c3_comp_id: only 1 succeeds (+50 points once)
        def _fire_choose_c3():
            c = TestClient(main.app)
            return c.post(
                f"/api/compensation/{c3_comp_id}/choose",
                json={"option": "points"},
                headers=owner_headers,
            )

        with ThreadPoolExecutor(max_workers=5) as pool:
            choose_responses = [f.result() for f in [pool.submit(_fire_choose_c3) for _ in range(5)]]

        assert len([r for r in choose_responses if r.status_code == 200]) == 1
        assert len([r for r in choose_responses if r.status_code == 409]) == 4

        db = SessionLocal()
        try:
            pts_after_c3 = db.query(models.User).filter(models.User.id == owner_id).first().points_balance
            assert pts_after_c3 == pts_after_c2 + 50, (
                f"Concurrent compensation credited duplicate points! {pts_after_c2} -> {pts_after_c3}"
            )
            c3_comp_rows = db.query(models.CompensationRecord).filter(models.CompensationRecord.complaint_id == c3_id).count()
            assert c3_comp_rows == 1, f"Expected 1 CompensationRecord on concurrency, got {c3_comp_rows}"
        finally:
            db.close()

        print("[PASS] 3. Compensation verifies SLA, prevents citizen abuse, and stays atomic under repeated & concurrent calls.")
        print("\nALL FEEDBACK, COMPENSATION & OFFICER WORKLOAD TESTS PASSED!")
    finally:
        _cleanup(emails, complaint_ids, officer_ids, prev_counter)


if __name__ == "__main__":
    run_bugfix_tests()
