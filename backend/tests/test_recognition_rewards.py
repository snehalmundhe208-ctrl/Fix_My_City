import os
import sys
import uuid
from datetime import datetime, timezone

os.environ.setdefault("DISABLE_ESCALATION_WORKER", "true")

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import models  # noqa: E402
import rewards_engine  # noqa: E402
from auth_utils import create_access_token, hash_password  # noqa: E402
from database import SessionLocal  # noqa: E402


def _cleanup(emails, complaint_ids):
    db = SessionLocal()
    try:
        for cid in complaint_ids:
            db.query(models.PointsLedger).filter(models.PointsLedger.complaint_id == cid).delete()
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
                db.query(models.UserCosmetic).filter(models.UserCosmetic.user_id == u.id).delete()
                db.query(models.UserBadge).filter(models.UserBadge.user_id == u.id).delete()
                db.query(models.PointsLedger).filter(models.PointsLedger.user_id == u.id).delete()
                db.query(models.Membership).filter(models.Membership.user_id == u.id).delete()
                db.query(models.Notification).filter(models.Notification.user_id == u.id).delete()
                db.delete(u)
        db.commit()
    finally:
        db.close()


def run_recognition_rewards_tests():
    client = TestClient(main.app)
    suffix = uuid.uuid4().hex[:8]
    cit1_email = f"rw_cit1_{suffix}@gmail.com"
    cit2_email = f"rw_cit2_{suffix}@gmail.com"
    adm_email = f"rw_adm_{suffix}@gmail.com"
    emails = [cit1_email, cit2_email, adm_email]
    complaint_ids = []

    db = SessionLocal()
    try:
        cit1 = models.User(
            id=f"usr-rw1-{suffix}",
            name="Real Secret Name One",
            email=cit1_email,
            phone="9800000001",
            ward="Ward 12",
            role="Citizen",
            hashed_password=hash_password("TestPass123!"),
            points_balance=0,
            leaderboard_opt_in=False,
            leaderboard_nickname=None,
        )
        cit2 = models.User(
            id=f"usr-rw2-{suffix}",
            name="Real Secret Name Two",
            email=cit2_email,
            phone="9800000002",
            ward="Ward 12",
            role="Citizen",
            hashed_password=hash_password("TestPass123!"),
            points_balance=0,
            leaderboard_opt_in=True,
            leaderboard_nickname=f"CivicHero_{suffix}",
        )
        adm = models.User(
            id=f"usr-rwa-{suffix}",
            name="Admin User",
            email=adm_email,
            phone="9800000003",
            ward="Ward 1",
            role="SuperAdmin",
            hashed_password=hash_password("TestPass123!"),
            points_balance=0,
        )
        db.add_all([cit1, cit2, adm])
        db.flush()

        for u, role in [(cit1, "Citizen"), (cit2, "Citizen"), (adm, "OrgAdmin")]:
            db.add(
                models.Membership(
                    user_id=u.id,
                    org_id="default",
                    role=role,
                    status="active",
                )
            )
        db.commit()

        tok1 = create_access_token({"sub": cit1.id, "email": cit1.email, "role": "Citizen"})
        tok2 = create_access_token({"sub": cit2.id, "email": cit2.email, "role": "Citizen"})
        tok_adm = create_access_token({"sub": adm.id, "email": adm.email, "role": "SuperAdmin"})

        h1 = {"Authorization": f"Bearer {tok1}"}
        h2 = {"Authorization": f"Bearer {tok2}"}
        hadm = {"Authorization": f"Bearer {tok_adm}"}

        # 1. Legacy voucher/redeem endpoints are removed
        r_old1 = client.post("/api/rewards/redeem", json={"reward_id": "rw-1"}, headers=h1)
        assert r_old1.status_code in (404, 405), f"Expected 404/405 for /api/rewards/redeem, got {r_old1.status_code}"
        r_old2 = client.get("/api/rewards/claimed", headers=h1)
        assert r_old2.status_code in (404, 405), f"Expected 404/405 for /api/rewards/claimed, got {r_old2.status_code}"
        r_old3 = client.get("/api/rewards")
        assert r_old3.status_code in (404, 405), f"Expected 404/405 for /api/rewards, got {r_old3.status_code}"
        print("[PASS] 1. Legacy voucher/redeem endpoints removed")

        # 2. Submit verified complaint -> awards 15 points in ledger & unlocks First Report badge
        r_cmp = client.post(
            "/api/complaints",
            json={
                "title": f"Broken streetlight near gate {suffix}",
                "category": "Streetlights",
                "description": "Streetlight is completely dark at night.",
                "location": "Gate 2, Ward 12",
                "ward": "Ward 12",
                "urgency": "Medium",
            },
            headers=h1,
        )
        assert r_cmp.status_code in (200, 201), f"Create complaint failed: {r_cmp.status_code} {r_cmp.text}"
        c1_payload = r_cmp.json()
        cid1 = (c1_payload.get("complaint") or c1_payload)["id"]
        complaint_ids.append(cid1)

        r_me = client.get("/api/rewards/me", headers=h1)
        assert r_me.status_code == 200, f"GET /api/rewards/me failed: {r_me.text}"
        me_data = r_me.json()
        assert me_data["balance"] == 15, f"Expected 15 pts, got {me_data['balance']}"
        assert me_data["level"] == "Bronze", f"Expected Bronze, got {me_data['level']}"
        earned_slugs = {b["slug"] for b in me_data["badges"] if b["earned"]}
        assert "first-report" in earned_slugs, f"Expected first-report badge, got {earned_slugs}"
        print("[PASS] 2. Complaint submission awards ledger points and unlocks First Report badge")

        # 3. Upvote awards points to owner (not upvoter)
        r_up = client.post(f"/api/complaints/{cid1}/upvote", headers=h2)
        assert r_up.status_code == 200, f"Upvote failed: {r_up.text}"
        r_me_after_up = client.get("/api/rewards/me", headers=h1)
        assert r_me_after_up.json()["balance"] == 17, f"Expected 17 pts after upvote, got {r_me_after_up.json()['balance']}"
        print("[PASS] 3. Upvote awards points to complaint owner")

        # 4. Rejecting/marking duplicate claws back points via negative ledger entry
        r_rej = client.put(
            f"/api/complaints/{cid1}/status",
            json={"status": "Assigned", "notes": "Rejected as invalid duplicate test"},
            headers=hadm,
        )
        assert r_rej.status_code == 200, f"Reject failed: {r_rej.text}"
        r_me_after_rej = client.get("/api/rewards/me", headers=h1)
        assert r_me_after_rej.json()["balance"] == 0, f"Expected 0 pts after clawback, got {r_me_after_rej.json()['balance']}"
        print("[PASS] 4. Rejected complaint triggers negative ledger clawback")

        # 5. Daily cap & cosmetic unlock/equip
        db_sess = SessionLocal()
        try:
            cit2_row = db_sess.query(models.User).filter(models.User.id == cit2.id).first()
            # Award points via engine to test daily cap (cap=100)
            p1 = rewards_engine.award_points(db_sess, cit2_row, 60, "test_bonus_1")
            p2 = rewards_engine.award_points(db_sess, cit2_row, 60, "test_bonus_2")
            db_sess.commit()
            assert p1 == 60, f"Expected 60, got {p1}"
            assert p2 == 40, f"Expected 40 (daily cap 100), got {p2}"
            bal2 = rewards_engine.get_ledger_balance(db_sess, cit2.id)
            assert bal2 == 100, f"Expected 100 balance, got {bal2}"
        finally:
            db_sess.close()

        r_me2 = client.get("/api/rewards/me", headers=h2)
        cosmetics = r_me2.json()["cosmetics"]
        unlocked = [c for c in cosmetics if c["unlocked"]]
        assert len(unlocked) >= 1, "Expected at least one unlocked cosmetic at 100 pts"
        target_cosmetic = unlocked[0]["id"]
        r_eq = client.post(f"/api/rewards/cosmetics/{target_cosmetic}/equip", json={}, headers=h2)
        assert r_eq.status_code == 200 and r_eq.json()["activeCosmeticId"] == target_cosmetic
        print("[PASS] 5. Daily cap enforced and cosmetic unlocked/equipped")

        # 6. Leaderboard opt-in only & no PII leak
        r_lb = client.get("/api/public/leaderboard?ward=Ward%2012")
        assert r_lb.status_code == 200
        entries = r_lb.json()["entries"]
        nicknames = [e["nickname"] for e in entries]
        assert f"CivicHero_{suffix}" in nicknames, f"Opted-in user missing from leaderboard: {nicknames}"
        serialized_lb = str(entries)
        assert "Real Secret Name One" not in serialized_lb
        assert "Real Secret Name Two" not in serialized_lb
        assert cit1_email not in serialized_lb
        assert cit2_email not in serialized_lb
        print("[PASS] 6. Public leaderboard strictly opt-in and leaks no real names or emails")

        # 7. Certificate PDF generation
        r_cert = client.get("/api/rewards/certificate", headers=h2)
        assert r_cert.status_code == 200, f"Certificate failed: {r_cert.status_code} {r_cert.text}"
        assert r_cert.headers.get("content-type", "").startswith("application/pdf")
        assert r_cert.content.startswith(b"%PDF-"), "Certificate response is not a valid PDF"
        print("[PASS] 7. Civic Contributor Certificate PDF generated cleanly")

        # 8. Points NEVER affect complaint priority or escalation
        db_sess = SessionLocal()
        try:
            # Give cit2 5,000 extra points directly in ledger (bypassing daily cap)
            db_sess.add(
                models.PointsLedger(
                    user_id=cit2.id,
                    points=5000,
                    reason="test_high_points",
                    created_at=datetime.now(timezone.utc),
                )
            )
            db_sess.commit()
        finally:
            db_sess.close()

        r_low = client.post(
            "/api/complaints",
            json={
                "title": f"Pothole priority check low {suffix}",
                "category": "Roads",
                "description": "Same pothole check",
                "location": "Road A",
                "ward": "Ward 12",
                "urgency": "Medium",
            },
            headers=h1,
        )
        r_high = client.post(
            "/api/complaints",
            json={
                "title": f"Pothole priority check high {suffix}",
                "category": "Roads",
                "description": "Same pothole check",
                "location": "Road B",
                "ward": "Ward 12",
                "urgency": "Medium",
            },
            headers=h2,
        )
        assert r_low.status_code in (200, 201) and r_high.status_code in (200, 201)
        c_low_raw = r_low.json()
        c_high_raw = r_high.json()
        c_low = c_low_raw.get("complaint") or c_low_raw
        c_high = c_high_raw.get("complaint") or c_high_raw
        complaint_ids.extend([c_low["id"], c_high["id"]])

        assert c_low["urgency"] == c_high["urgency"] == "Medium"
        assert c_low.get("currentLevel", 1) == c_high.get("currentLevel", 1) == 1
        print("[PASS] 8. Points never affect complaint priority or escalation level")
    finally:
        db.close()
        _cleanup(emails, complaint_ids)


if __name__ == "__main__":
    run_recognition_rewards_tests()
    print("\nALL RECOGNITION REWARDS TESTS PASSED!")
