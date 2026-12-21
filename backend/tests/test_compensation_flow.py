from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import os
import sys
import uuid
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import main
import models
import payments
import seed
from auth_utils import create_access_token, hash_password
from database import SessionLocal


def _cleanup(emails, complaint_ids, ward_names, prev_counter):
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

        for ward in ward_names:
            db.query(models.WardCivicFund).filter(models.WardCivicFund.ward == ward).delete()

        for em in emails:
            user = db.query(models.User).filter(models.User.email == em).first()
            if user:
                db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.user_id == user.id).delete()
                db.query(models.RewardTransaction).filter(models.RewardTransaction.user_id == user.id).delete()
                db.delete(user)

        if prev_counter is not None:
            counter = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first()
            if counter:
                counter.last_number = prev_counter

        db.commit()
    finally:
        db.close()


def run_compensation_flow_tests():
    db = SessionLocal()
    seed.ensure_reference_data(db)
    counter = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first()
    prev_counter = counter.last_number if counter else 0

    suffix = uuid.uuid4().hex[:8]
    owner_id = f"usr-comp1-{suffix}"
    other_id = f"usr-comp2-{suffix}"
    admin_id = f"usr-compadm-{suffix}"

    owner_email = f"comp_owner_{suffix}@example.com"
    other_email = f"comp_other_{suffix}@example.com"
    admin_email = f"comp_admin_{suffix}@example.com"
    test_ward = f"TestWard-{suffix}"

    emails = [owner_email, other_email, admin_email]
    complaint_ids = []

    try:
        db.add_all([
            models.User(
                id=owner_id,
                name="Comp Citizen",
                email=owner_email,
                phone="+91 90000 20001",
                ward=test_ward,
                role="Citizen",
                hashed_password=hash_password("Pass123!"),
                points_balance=100,
            ),
            models.User(
                id=other_id,
                name="Other Citizen",
                email=other_email,
                phone="+91 90000 20002",
                ward="Ward 5",
                role="Citizen",
                hashed_password=hash_password("Pass123!"),
                points_balance=100,
            ),
            models.User(
                id=admin_id,
                name="Comp Admin",
                email=admin_email,
                phone="+91 90000 20003",
                ward="Ward 1",
                role="Admin",
                hashed_password=hash_password("AdminPass123!"),
                points_balance=0,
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
        def _create_ticket(urgency="Medium"):
            r = client.post(
                "/api/complaints",
                json={
                    "title": f"Comp issue {urgency} {uuid.uuid4().hex[:4]}",
                    "category": "Roads",
                    "description": "Severe civic delay issue.",
                    "location": f"{test_ward} Street",
                    "ward": test_ward,
                    "urgency": urgency,
                },
                headers=owner_headers,
            )
            assert r.status_code == 200, r.text
            cid = r.json()["id"]
            complaint_ids.append(cid)
            return cid

        c_non_breached = _create_ticket("Medium")
        c_points = _create_ticket("Medium")      # Statutory ₹200 -> 50 pts
        c_payout = _create_ticket("High")        # Statutory ₹300
        c_donate = _create_ticket("Critical")    # Statutory ₹500
        c_expire = _create_ticket("Medium")      # Statutory ₹200 -> expire -> re-offer

        # Owner created 5 complaints: 100 + 5*15 = 175 pts
        # 1. Citizens are blocked from offering (403); Admin can offer anytime (even before SLA breach), but only ONCE
        res_citizen_offer = client.post(
            f"/api/admin/compensation/{c_non_breached}/offer",
            json={"reason": "Unauthorized attempt"},
            headers=owner_headers,
        )
        assert res_citizen_offer.status_code == 403

        res_admin_anytime = client.post(
            f"/api/admin/compensation/{c_non_breached}/offer",
            json={"reason": "Admin discretionary compensation"},
            headers=admin_headers,
        )
        assert res_admin_anytime.status_code == 200, f"Admin should be able to offer compensation anytime, got {res_admin_anytime.text}"
        assert res_admin_anytime.json()["offer"]["status"] == "Offered"

        # Second offer on the same complaint is strictly blocked (409)
        res_admin_repeat = client.post(
            f"/api/admin/compensation/{c_non_breached}/offer",
            json={"reason": "Duplicate offer attempt"},
            headers=admin_headers,
        )
        assert res_admin_repeat.status_code == 409, f"Expected 409 on second offer, got {res_admin_repeat.status_code}"

        # Mark test complaints SLA breached
        past_deadline = (datetime.now(timezone.utc) - timedelta(hours=6)).strftime("%Y-%m-%dT%H:%M:%SZ")
        db = SessionLocal()
        try:
            db.query(models.Complaint).filter(
                models.Complaint.id.in_([c_points, c_payout, c_donate, c_expire])
            ).update({models.Complaint.sla_deadline: past_deadline}, synchronize_session=False)
            db.commit()
        finally:
            db.close()

        # 2. Admin approves/offers compensation -> status "Offered", 7-day expiry, server-computed amount
        res_offer_pts = client.post(
            f"/api/admin/compensation/{c_points}/offer",
            json={"reason": "Exceeded 48h road repair SLA"},
            headers=admin_headers,
        )
        assert res_offer_pts.status_code == 200, res_offer_pts.text
        offer_pts = res_offer_pts.json()["offer"]
        assert offer_pts["status"] == "Offered"
        assert offer_pts["amount"] == "₹200"
        assert offer_pts["amountInr"] == 200
        assert offer_pts["pointsEquivalent"] == 50
        assert offer_pts["expiresAt"] is not None
        assert len(offer_pts["auditLogs"]) == 1
        assert offer_pts["auditLogs"][0]["action"] == "OFFER_APPROVED"

        # Duplicate offer for same active Offered complaint is blocked (409)
        res_dup_offer = client.post(
            f"/api/admin/compensation/{c_points}/offer",
            json={"reason": "Duplicate offer"},
            headers=admin_headers,
        )
        assert res_dup_offer.status_code == 409

        # Citizen sees offer in GET /api/compensation/mine; other citizen does not
        mine = client.get("/api/compensation/mine", headers=owner_headers).json()
        assert any(o["id"] == offer_pts["id"] and o["status"] == "Offered" for o in mine)
        other_mine = client.get("/api/compensation/mine", headers=other_headers).json()
        assert not any(o["id"] == offer_pts["id"] for o in other_mine)

        # 3. Non-owner citizen & Admin blocked from choosing (403)
        assert client.post(
            f"/api/compensation/{offer_pts['id']}/choose",
            json={"option": "points"},
            headers=other_headers,
        ).status_code == 403
        assert client.post(
            f"/api/compensation/{offer_pts['id']}/choose",
            json={"option": "points"},
            headers=admin_headers,
        ).status_code == 403

        # 4. Citizen chooses Option A: Reward Points (even if client tries passing bogus amount=99999, server ignores it)
        db = SessionLocal()
        try:
            pts_before = db.query(models.User).filter(models.User.id == owner_id).first().points_balance
        finally:
            db.close()

        # Concurrent choose race: 1 must succeed (200), others blocked (409)
        def _fire_choose_points():
            c = TestClient(main.app)
            return c.post(
                f"/api/compensation/{offer_pts['id']}/choose",
                json={"option": "points", "amount": 99999},
                headers=owner_headers,
            )

        with ThreadPoolExecutor(max_workers=5) as pool:
            res_pts_list = [f.result() for f in [pool.submit(_fire_choose_points) for _ in range(5)]]

        ok_pts = [r for r in res_pts_list if r.status_code == 200]
        conflict_pts = [r for r in res_pts_list if r.status_code == 409]
        assert len(ok_pts) == 1, f"Expected exactly 1 success on concurrent choose, got {[r.status_code for r in res_pts_list]}"
        assert len(conflict_pts) == 4

        paid_pts_data = ok_pts[0].json()
        assert paid_pts_data["status"] == "Paid"
        assert paid_pts_data["chosenOption"] == "points"
        assert paid_pts_data["pointsAwarded"] == 50
        assert [a["newStatus"] for a in paid_pts_data["auditLogs"]] == ["Offered", "Chosen", "Processing", "Paid"]

        # Double-choose after Paid is blocked (409)
        assert client.post(
            f"/api/compensation/{offer_pts['id']}/choose",
            json={"option": "donate"},
            headers=owner_headers,
        ).status_code == 409

        db = SessionLocal()
        try:
            pts_after = db.query(models.User).filter(models.User.id == owner_id).first().points_balance
            assert pts_after == pts_before + 50, f"Expected +50 points, got {pts_before} -> {pts_after}"
            c_pts_updates = [u.title for u in db.query(models.ComplaintUpdate).filter(models.ComplaintUpdate.complaint_id == c_points).all()]
            assert any("Reward Points" in t for t in c_pts_updates)
        finally:
            db.close()
        print("[PASS] 1. Offer SLA gate, owner-only choose, points option, server amount enforcement & concurrency work.")

        # 5. Option B: Bank/UPI Payout via Razorpay Gateway + Admin UPI masking + Gateway Failure/Re-offer
        res_offer_pay = client.post(
            f"/api/admin/compensation/{c_payout}/offer",
            json={"reason": "High urgency SLA breach"},
            headers=admin_headers,
        )
        assert res_offer_pay.status_code == 200
        offer_pay_id = res_offer_pay.json()["offer"]["id"]
        assert res_offer_pay.json()["offer"]["amount"] == "₹300"

        # Invalid UPI rejected (400) without consuming offer
        assert client.post(
            f"/api/compensation/{offer_pay_id}/choose",
            json={"option": "payout", "upi_id": "invalid-upi"},
            headers=owner_headers,
        ).status_code == 400

        # Gateway failure transitions to Failed cleanly
        raw_upi = "amit.secret99@okicici"
        failed_resp = MagicMock()
        failed_resp.status_code = 502
        failed_resp.json.return_value = {"error": {"description": "Gateway sandbox simulated error"}}
        with patch.object(payments.requests, "post", return_value=failed_resp):
            res_fail = client.post(
                f"/api/compensation/{offer_pay_id}/choose",
                json={"option": "payout", "upi_id": raw_upi},
                headers=owner_headers,
            )
        assert res_fail.status_code == 502

        # Verify status became Failed and admin can re-offer, and UPI is masked in admin endpoint!
        admin_list_after_fail = client.get("/api/admin/compensation", headers=admin_headers).json()
        admin_rec = next(o for o in admin_list_after_fail["offers"] if o["id"] == offer_pay_id)
        assert admin_rec["status"] == "Failed"
        assert raw_upi not in str(admin_list_after_fail), "Raw UPI ID must NEVER appear in admin compensation API!"
        assert admin_rec["maskedUpiId"] and "*" in admin_rec["maskedUpiId"] and "@okicici" in admin_rec["maskedUpiId"]

        # Admin re-offers Failed offer -> succeeds!
        res_reoffer_pay = client.post(
            f"/api/admin/compensation/{c_payout}/offer",
            json={"reason": "Retry after gateway failure"},
            headers=admin_headers,
        )
        assert res_reoffer_pay.status_code == 200
        assert res_reoffer_pay.json()["offer"]["status"] == "Offered"

        # Mock successful Razorpay payout/order response
        ok_resp = MagicMock()
        ok_resp.status_code = 200
        ok_resp.json.return_value = {"id": f"order_test_{suffix}", "status": "created"}
        with patch.object(payments.requests, "post", return_value=ok_resp):
            res_pay_ok = client.post(
                f"/api/compensation/{offer_pay_id}/choose",
                json={"option": "payout", "upi_id": raw_upi},
                headers=owner_headers,
            )
        assert res_pay_ok.status_code == 200, res_pay_ok.text
        pay_ok_data = res_pay_ok.json()
        assert pay_ok_data["status"] == "Paid"
        assert pay_ok_data["payoutId"] == f"order_test_{suffix}"
        assert raw_upi not in str(pay_ok_data)
        assert pay_ok_data["maskedUpiId"].endswith("@okicici")
        print("[PASS] 2. Bank/UPI payout via Razorpay works, masks UPI ID for admin, and handles gateway failures.")

        # 6. Option C: Donate to Ward Civic Fund
        res_offer_don = client.post(
            f"/api/admin/compensation/{c_donate}/offer",
            json={"reason": "Critical hazard SLA breach"},
            headers=admin_headers,
        )
        assert res_offer_don.status_code == 200
        offer_don_id = res_offer_don.json()["offer"]["id"]
        assert res_offer_don.json()["offer"]["amount"] == "₹500"

        res_don_ok = client.post(
            f"/api/compensation/{offer_don_id}/choose",
            json={"option": "donate"},
            headers=owner_headers,
        )
        assert res_don_ok.status_code == 200, res_don_ok.text
        don_data = res_don_ok.json()
        assert don_data["status"] == "Paid"
        assert don_data["chosenOption"] == "donate"
        assert don_data["donationWard"] == test_ward

        admin_after_don = client.get("/api/admin/compensation", headers=admin_headers).json()
        wf = next(w for w in admin_after_don["wardFunds"] if w["ward"] == test_ward)
        assert wf["totalDonatedInr"] == 500
        assert wf["donationsCount"] == 1
        print("[PASS] 3. Ward Civic Fund donation updates ward fund totals and marks compensation Paid.")

        # 7. Expiry: past 7-day deadline transitions to Expired, blocks choosing, allows admin re-offer
        res_offer_exp = client.post(
            f"/api/admin/compensation/{c_expire}/offer",
            json={"reason": "Expiry flow test"},
            headers=admin_headers,
        )
        assert res_offer_exp.status_code == 200
        offer_exp_id = res_offer_exp.json()["offer"]["id"]

        db = SessionLocal()
        try:
            rec = db.query(models.CompensationRecord).filter(models.CompensationRecord.id == offer_exp_id).first()
            rec.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
            db.commit()
        finally:
            db.close()

        # Choosing expired offer fails with 400 and marks status Expired
        res_choose_exp = client.post(
            f"/api/compensation/{offer_exp_id}/choose",
            json={"option": "points"},
            headers=owner_headers,
        )
        assert res_choose_exp.status_code == 400

        mine_after_exp = client.get("/api/compensation/mine", headers=owner_headers).json()
        exp_row = next(o for o in mine_after_exp if o["id"] == offer_exp_id)
        assert exp_row["status"] == "Expired"

        # Admin can re-offer after Expired -> fresh Offered state -> citizen can choose
        res_reoffer_exp = client.post(
            f"/api/admin/compensation/{c_expire}/offer",
            json={"reason": "Re-offered after expiry"},
            headers=admin_headers,
        )
        assert res_reoffer_exp.status_code == 200
        assert res_reoffer_exp.json()["offer"]["status"] == "Offered"

        res_choose_reoffered = client.post(
            f"/api/compensation/{offer_exp_id}/choose",
            json={"option": "donate"},
            headers=owner_headers,
        )
        assert res_choose_reoffered.status_code == 200
        assert res_choose_reoffered.json()["status"] == "Paid"
        print("[PASS] 4. 7-day offer expiry blocks selection and allows admin re-offer.")

        print("\nALL COMPENSATION CHOICE, PAYOUT, DONATION, MASKING & EXPIRY TESTS PASSED!")
    finally:
        _cleanup(emails, complaint_ids, [test_ward], prev_counter)


if __name__ == "__main__":
    run_compensation_flow_tests()
