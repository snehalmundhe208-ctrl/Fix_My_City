import io
import os
import re
import sys
import uuid
from PIL import Image
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import main
import models
import seed
from auth_utils import create_access_token, hash_password
from database import SessionLocal


def _make_png_bytes() -> bytes:
    img = Image.new("RGB", (32, 32), color=(16, 185, 129))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _cleanup(emails, complaint_ids, uploaded_files, prev_counter):
    db = SessionLocal()
    try:
        for cid in complaint_ids:
            db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.complaint_id == cid).delete()
            db.query(models.TimelineEvent).filter(models.TimelineEvent.complaint_id == cid).delete()
            db.query(models.ComplaintUpdate).filter(models.ComplaintUpdate.complaint_id == cid).delete()
            db.query(models.Comment).filter(models.Comment.complaint_id == cid).delete()
            db.query(models.CompensationRecord).filter(models.CompensationRecord.complaint_id == cid).delete()
            db.query(models.Complaint).filter(models.Complaint.id == cid).delete()
        for em in emails:
            user = db.query(models.User).filter(models.User.email == em).first()
            db.query(models.ClaimedReward).filter(models.ClaimedReward.user_email == em).delete()
            if user:
                db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.user_id == user.id).delete()
                db.delete(user)
        if prev_counter is not None:
            counter = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first()
            if counter:
                counter.last_number = prev_counter
        db.commit()
    finally:
        db.close()

    for fpath in uploaded_files:
        if fpath and os.path.exists(fpath):
            os.remove(fpath)


def run_p1_p2_tests():
    db = SessionLocal()
    seed.ensure_reference_data(db)
    counter = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first()
    prev_counter = counter.last_number if counter else 0

    suffix = uuid.uuid4().hex[:8]
    user_a_id = f"usr-{uuid.uuid4().hex[:8]}"
    user_b_id = f"usr-{uuid.uuid4().hex[:8]}"
    user_a_email = f"p1a_{suffix}@example.com"
    user_b_email = f"p1b_{suffix}@example.com"
    created_emails = [user_a_email, user_b_email]
    created_complaints = []
    uploaded_files = []

    try:
        user_a = models.User(
            id=user_a_id,
            name="P1 User A",
            email=user_a_email,
            phone="9876543210",
            ward="Ward 5",
            role="Citizen",
            hashed_password=hash_password("Secret@123"),
            points_balance=100,
        )
        user_b = models.User(
            id=user_b_id,
            name="P1 User B",
            email=user_b_email,
            phone="9876543211",
            ward="Ward 8",
            role="Citizen",
            hashed_password=hash_password("Secret@123"),
            points_balance=0,
        )
        db.add(user_a)
        db.add(user_b)
        db.commit()
        db.refresh(user_a)
        db.refresh(user_b)
    finally:
        db.close()

    token_a = create_access_token({"sub": user_a_id, "role": "Citizen"})
    token_b = create_access_token({"sub": user_b_id, "role": "Citizen"})
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    client = TestClient(main.app)

    try:
        # 1. CORS enforcement from ALLOWED_ORIGINS env var
        assert len(main.ALLOWED_ORIGINS) > 0, "ALLOWED_ORIGINS must contain at least one configured origin"
        allowed_origin = main.ALLOWED_ORIGINS[0]
        res_cors_ok = client.get("/api/health", headers={"Origin": allowed_origin})
        assert res_cors_ok.status_code == 200
        assert res_cors_ok.headers.get("access-control-allow-origin") == allowed_origin

        res_cors_bad = client.get("/api/health", headers={"Origin": "https://unauthorized-origin.invalid"})
        assert res_cors_bad.headers.get("access-control-allow-origin") is None
        print("[PASS] 1. CORS enforces ALLOWED_ORIGINS and rejects unconfigured origins")

        # 2. Sequential ticket ID (CM-XXXX) & BASE_URL media URL formatting
        png_bytes = _make_png_bytes()
        res_c1 = client.post(
            "/api/complaints",
            data={
                "title": f"Broken water pipe {suffix}",
                "category": "Water Supply",
                "description": "Heavy water leakage near Ward 5 junction.",
                "location": "Ward 5 Main Junction",
                "ward": "Ward 5",
                "contact": "9876543210",
            },
            files={"file": ("evidence.png", png_bytes, "image/png")},
            headers=headers_a,
        )
        assert res_c1.status_code == 200, res_c1.text
        c1 = res_c1.json()
        cid1 = c1["id"]
        created_complaints.append(cid1)
        assert re.match(r"^CM-\d{4,}$", cid1), f"Unexpected ticket ID format: {cid1}"
        assert c1.get("imageUrl"), "Expected uploaded imageUrl in complaint response"
        if c1.get("imageUrl") and "/uploads/" in c1["imageUrl"]:
            fname = c1["imageUrl"].split("/uploads/", 1)[1]
            uploaded_files.append(os.path.join(main.UPLOADS_DIR, fname))
        if main.BASE_URL:
            assert c1["imageUrl"].startswith(f"{main.BASE_URL}/uploads/"), c1["imageUrl"]

        res_c2 = client.post(
            "/api/complaints",
            json={
                "title": f"Streetlight out {suffix}",
                "category": "Streetlights",
                "description": "Dark alley near Ward 8 school.",
                "location": "Ward 8 Lane 2",
                "ward": "Ward 8",
                "contact": "9876543211",
            },
            headers=headers_b,
        )
        assert res_c2.status_code == 200, res_c2.text
        c2 = res_c2.json()
        cid2 = c2["id"]
        created_complaints.append(cid2)
        assert re.match(r"^CM-\d{4,}$", cid2), f"Unexpected ticket ID format: {cid2}"
        assert int(cid2.split("-")[1]) == int(cid1.split("-")[1]) + 1, f"Non-sequential IDs: {cid1}, {cid2}"
        print("[PASS] 2. Sequential CM-XXXX ticket IDs and BASE_URL attachment paths work")

        # 3. Single upvote per user, toggle behavior, and real hasUpvoted flag
        res_guest_view = client.get(f"/api/complaints/{cid1}")
        assert res_guest_view.status_code == 200
        assert res_guest_view.json()["hasUpvoted"] is False

        res_a_view = client.get(f"/api/complaints/{cid1}", headers=headers_a)
        assert res_a_view.json()["hasUpvoted"] is True
        assert res_a_view.json()["upvotes"] == 1

        res_guest_upvote = client.post(f"/api/complaints/{cid1}/upvote")
        assert res_guest_upvote.status_code == 401

        res_b_up1 = client.post(f"/api/complaints/{cid1}/upvote", headers=headers_b)
        assert res_b_up1.status_code == 200, res_b_up1.text
        assert res_b_up1.json() == {"id": cid1, "upvotes": 2, "hasUpvoted": True}

        res_b_view = client.get(f"/api/complaints/{cid1}", headers=headers_b)
        assert res_b_view.json()["hasUpvoted"] is True
        assert res_b_view.json()["upvotes"] == 2

        res_b_list = client.get("/api/complaints", headers=headers_b)
        matched_in_list = [item for item in res_b_list.json() if item["id"] == cid1]
        assert len(matched_in_list) == 1 and matched_in_list[0]["hasUpvoted"] is True

        # Repeat press toggles off
        res_b_up2 = client.post(f"/api/complaints/{cid1}/upvote", headers=headers_b)
        assert res_b_up2.status_code == 200
        assert res_b_up2.json() == {"id": cid1, "upvotes": 1, "hasUpvoted": False}
        print("[PASS] 3. Upvote table enforces unique user toggle and returns real hasUpvoted state")

        # 4. Rewards catalog, server balance (/api/auth/me), redeem, and claimed rewards
        res_me_before = client.get("/api/auth/me", headers=headers_a)
        assert res_me_before.status_code == 200
        bal_before = res_me_before.json()["pointsBalance"]
        assert bal_before == 115, f"Expected 100 + 15 points, got {bal_before}"

        res_rewards = client.get("/api/rewards")
        assert res_rewards.status_code == 200
        rewards = res_rewards.json()
        assert len(rewards) >= 1
        affordable = next((r for r in rewards if r["points"] <= bal_before), None)
        assert affordable is not None

        res_redeem = client.post(
            "/api/rewards/redeem",
            json={"reward_id": affordable["id"]},
            headers=headers_a,
        )
        assert res_redeem.status_code == 200, res_redeem.text
        rem = res_redeem.json()["remainingPoints"]
        assert rem == bal_before - affordable["points"]

        res_me_after = client.get("/api/auth/me", headers=headers_a)
        assert res_me_after.json()["pointsBalance"] == rem

        res_claimed = client.get("/api/rewards/claimed", headers=headers_a)
        assert res_claimed.status_code == 200
        assert any(item["rewardId"] == affordable["id"] for item in res_claimed.json())
        print("[PASS] 4. Rewards catalog, /api/auth/me balance, redeem, and claimed vouchers match DB")

        # 5. Live DB stats & portal content endpoints
        res_stats = client.get("/api/stats")
        assert res_stats.status_code == 200
        assert res_stats.json()["total"] >= 2

        res_portal = client.get("/api/portal/content")
        assert res_portal.status_code == 200
        portal = res_portal.json()
        assert len(portal["categories"]) >= 5
        assert len(portal["announcements"]) >= 1
        assert len(portal["testimonials"]) >= 1
        print("[PASS] 5. /api/stats and /api/portal/content serve real database data")

        # 6. CityAssist RAG & DB-backed owner-scoped ticket lookup
        res_rag_sla = client.post("/api/assist", json={"message": "What is the SLA time for water supply complaints?"})
        assert res_rag_sla.status_code == 200, res_rag_sla.text
        rag_data = res_rag_sla.json()
        assert rag_data["usedTicketLookup"] is False
        assert "12" in rag_data["reply"]
        assert len(rag_data["sources"]) > 0

        res_rag_faq = client.post("/api/assist", json={"message": "How many reward points do I earn when reporting a complaint?"})
        assert res_rag_faq.status_code == 200
        assert "15" in res_rag_faq.json()["reply"]

        res_ticket_guest = client.post("/api/assist", json={"message": f"What is the status of #{cid1}?"})
        assert res_ticket_guest.status_code == 200
        assert res_ticket_guest.json()["usedTicketLookup"] is False
        assert "sign in" in res_ticket_guest.json()["reply"].lower()

        res_ticket_owner = client.post(
            "/api/assist",
            json={"message": f"Check status of #{cid1}"},
            headers=headers_a,
        )
        assert res_ticket_owner.status_code == 200
        owner_reply = res_ticket_owner.json()
        assert owner_reply["usedTicketLookup"] is True
        assert cid1 in owner_reply["reply"]
        assert "Submitted" in owner_reply["reply"]

        # User B must NOT see User A's complaint via CityAssist
        res_ticket_other = client.post(
            "/api/assist",
            json={"message": f"Check status of #{cid1}"},
            headers=headers_b,
        )
        assert res_ticket_other.status_code == 200
        other_reply = res_ticket_other.json()
        assert other_reply["usedTicketLookup"] is True
        assert "under your account" in other_reply["reply"].lower()
        assert "Broken water pipe" not in other_reply["reply"]

        # Out-of-scope question returns 'pata nahi' fallback
        res_unknown = client.post(
            "/api/assist",
            json={"message": "Explain quantum astrophysics black hole thermodynamics recipe"},
        )
        assert res_unknown.status_code == 200
        assert "pata nahi" in res_unknown.json()["reply"].lower()
        assert res_unknown.json()["sources"] == []
        print("[PASS] 6. /api/assist answers via DB RAG, restricts ticket lookup to owner, and replies 'pata nahi' when unknown")

        print("\nALL P1 & P2 INTEGRATION TESTS PASSED (6/6).")
    finally:
        _cleanup(created_emails, created_complaints, uploaded_files, prev_counter)


if __name__ == "__main__":
    run_p1_p2_tests()
