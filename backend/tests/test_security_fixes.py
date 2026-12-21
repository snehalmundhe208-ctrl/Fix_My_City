from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import io
import os
import sys
import uuid
from unittest.mock import patch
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


def _make_image_bytes(fmt: str = "PNG") -> bytes:
    img = Image.new("RGB", (32, 32), color=(15, 31, 61))
    buf = io.BytesIO()
    img.save(buf, format=fmt)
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
            if user:
                db.query(models.RewardTransaction).filter(models.RewardTransaction.user_id == user.id).delete()
                db.query(models.ComplaintUpvote).filter(models.ComplaintUpvote.user_id == user.id).delete()
            db.query(models.ClaimedReward).filter(models.ClaimedReward.user_email == em).delete()
            if user:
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


def run_security_fixes_tests():
    db = SessionLocal()
    seed.ensure_reference_data(db)
    counter = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first()
    prev_counter = counter.last_number if counter else 0

    suffix = uuid.uuid4().hex[:8]
    u1_id = f"usr-{uuid.uuid4().hex[:10]}"
    u2_id = f"usr-{uuid.uuid4().hex[:10]}"
    u3_id = f"usr-{uuid.uuid4().hex[:10]}"
    u1_email = f"secfix1_{suffix}@example.com"
    u2_email = f"secfix2_{suffix}@example.com"
    u3_email = f"secfix3_{suffix}@example.com"
    emails = [u1_email, u2_email, u3_email]
    complaint_ids = []
    uploaded_files = []

    try:
        u1 = models.User(
            id=u1_id,
            name="Reward Tester 1",
            email=u1_email,
            phone="+91 90001 00001",
            ward="Ward 12",
            role="Citizen",
            hashed_password=hash_password("Pass123!"),
            points_balance=350,
        )
        u2 = models.User(
            id=u2_id,
            name="Reward Concurrency 100",
            email=u2_email,
            phone="+91 90001 00002",
            ward="Ward 5",
            role="Citizen",
            hashed_password=hash_password("Pass123!"),
            points_balance=100,
        )
        u3 = models.User(
            id=u3_id,
            name="Reward Concurrency 250",
            email=u3_email,
            phone="+91 90001 00003",
            ward="Ward 8",
            role="Citizen",
            hashed_password=hash_password("Pass123!"),
            points_balance=250,
        )
        db.add_all([u1, u2, u3])
        db.commit()
    finally:
        db.close()

    t1 = create_access_token({"sub": u1_id, "email": u1_email, "role": "Citizen"})
    t2 = create_access_token({"sub": u2_id, "email": u2_email, "role": "Citizen"})
    t3 = create_access_token({"sub": u3_id, "email": u3_email, "role": "Citizen"})
    h1 = {"Authorization": f"Bearer {t1}"}
    h2 = {"Authorization": f"Bearer {t2}"}
    h3 = {"Authorization": f"Bearer {t3}"}

    client = TestClient(main.app)

    try:
        # =====================================================================
        # 1. Reward Voucher Security Tests
        # =====================================================================
        catalog = client.get("/api/rewards").json()
        r1 = next(r for r in catalog if r["id"] == "r1")
        assert r1["code"] == "", f"Catalog should not leak static seeded voucher code, got {r1['code']}"

        # 1a. Unique random voucher codes per redemption & never reuse BUS-PASS-7729
        red1 = client.post("/api/rewards/redeem", json={"reward_id": "r1"}, headers=h1)
        assert red1.status_code == 200, red1.text
        d1 = red1.json()
        code1 = d1["voucher"]["code"]
        assert code1 and code1.startswith("FMC-") and code1 != "BUS-PASS-7729"
        assert d1["remainingPoints"] == 250
        assert d1["transactionId"]

        # Duplicate request with same Idempotency-Key must be rejected with 409 and NOT deduct points
        dup_key = f"idem-{uuid.uuid4().hex}"
        red2 = client.post(
            "/api/rewards/redeem",
            json={"reward_id": "r1", "idempotency_key": dup_key},
            headers=h1,
        )
        assert red2.status_code == 200, red2.text
        code2 = red2.json()["voucher"]["code"]
        assert code2 != code1 and code2 != "BUS-PASS-7729"
        assert red2.json()["remainingPoints"] == 150

        red2_dup_body = client.post(
            "/api/rewards/redeem",
            json={"reward_id": "r1", "idempotency_key": dup_key},
            headers=h1,
        )
        assert red2_dup_body.status_code == 409, f"Expected 409 duplicate rejection, got {red2_dup_body.status_code}"

        red2_dup_header = client.post(
            "/api/rewards/redeem",
            json={"reward_id": "r1"},
            headers={**h1, "Idempotency-Key": dup_key},
        )
        assert red2_dup_header.status_code == 409

        db = SessionLocal()
        try:
            u1_db = db.query(models.User).filter(models.User.id == u1_id).first()
            assert u1_db.points_balance == 150, f"Expected 150 remaining points, got {u1_db.points_balance}"
            u1_claims = db.query(models.ClaimedReward).filter(models.ClaimedReward.user_email == u1_email).all()
            u1_txs = db.query(models.RewardTransaction).filter(models.RewardTransaction.user_id == u1_id).all()
            assert len(u1_claims) == 2, f"Expected 2 claims, got {len(u1_claims)}"
            assert len(u1_txs) == 2, f"Expected 2 transaction records, got {len(u1_txs)}"
            assert {c.id for c in u1_claims} == {tx.claimed_reward_id for tx in u1_txs}
        finally:
            db.close()
        print("[PASS] 1a. Unique voucher codes generated, seeded code unused, duplicate requests blocked, 1 tx per redemption.")

        # 1b. Concurrent redemptions with 100 pts (only 1 can succeed, never negative)
        def fire_redeem(headers, idem_key=None):
            c = TestClient(main.app)
            req_headers = dict(headers)
            if idem_key:
                req_headers["Idempotency-Key"] = idem_key
            return c.post("/api/rewards/redeem", json={"reward_id": "r1"}, headers=req_headers)

        with ThreadPoolExecutor(max_workers=6) as pool:
            futures = [pool.submit(fire_redeem, h2) for _ in range(6)]
            responses = [f.result() for f in futures]

        ok_100 = [r for r in responses if r.status_code == 200]
        fail_100 = [r for r in responses if r.status_code == 400]
        assert len(ok_100) == 1, f"Expected exactly 1 success for 100 pts, got {len(ok_100)}: {[r.status_code for r in responses]}"
        assert len(fail_100) == 5

        db = SessionLocal()
        try:
            u2_db = db.query(models.User).filter(models.User.id == u2_id).first()
            assert u2_db.points_balance == 0, f"Balance must be 0 (never negative), got {u2_db.points_balance}"
            u2_claims = db.query(models.ClaimedReward).filter(models.ClaimedReward.user_email == u2_email).all()
            u2_txs = db.query(models.RewardTransaction).filter(models.RewardTransaction.user_id == u2_id).all()
            assert len(u2_claims) == 1 and len(u2_txs) == 1
        finally:
            db.close()

        # 1c. Concurrent redemptions with 250 pts (max 2 can succeed -> 50 left, unique codes)
        with ThreadPoolExecutor(max_workers=6) as pool:
            futures_250 = [pool.submit(fire_redeem, h3) for _ in range(6)]
            responses_250 = [f.result() for f in futures_250]

        ok_250 = [r for r in responses_250 if r.status_code == 200]
        fail_250 = [r for r in responses_250 if r.status_code == 400]
        assert len(ok_250) == 2, f"Expected 2 successes for 250 pts, got {len(ok_250)}: {[r.status_code for r in responses_250]}"
        assert len(fail_250) == 4
        codes_250 = [r.json()["voucher"]["code"] for r in ok_250]
        assert len(set(codes_250)) == 2, f"Concurrent redemptions produced duplicate codes: {codes_250}"

        # Concurrent duplicate request with shared Idempotency-Key on remaining 50 pts? Use u1 (150 pts) with 100-pt reward
        shared_key = f"race-idem-{uuid.uuid4().hex}"
        with ThreadPoolExecutor(max_workers=5) as pool:
            futures_idem = [pool.submit(fire_redeem, h1, shared_key) for _ in range(5)]
            responses_idem = [f.result() for f in futures_idem]

        ok_idem = [r for r in responses_idem if r.status_code == 200]
        dup_idem = [r for r in responses_idem if r.status_code == 409]
        assert len(ok_idem) == 1 and len(dup_idem) == 4, f"Unexpected concurrent idempotency results: {[r.status_code for r in responses_idem]}"

        db = SessionLocal()
        try:
            u3_db = db.query(models.User).filter(models.User.id == u3_id).first()
            assert u3_db.points_balance == 50
            assert db.query(models.RewardTransaction).filter(models.RewardTransaction.user_id == u3_id).count() == 2
            u1_db = db.query(models.User).filter(models.User.id == u1_id).first()
            assert u1_db.points_balance == 50
            assert db.query(models.RewardTransaction).filter(models.RewardTransaction.user_id == u1_id).count() == 3
        finally:
            db.close()
        print("[PASS] 1b/1c. Concurrent redemptions & concurrent duplicate idempotency keys stay atomic with zero negative balance.")

        # =====================================================================
        # 2. Complaint Image Validation Tests
        # =====================================================================
        malicious_urls = [
            "https://evil.example.com/tracker.png",
            "http://169.254.169.254/latest/meta-data",
            "//evil.example.com/phish.jpg",
            "javascript:alert(1)",
            "data:image/svg+xml,<svg onload=alert(1)>",
            "/uploads/../main.py",
            "/uploads/does_not_exist_12345.png",
            "/images/pothole.svg",
            "uploads/no_leading_slash.jpg",
        ]
        for bad_url in malicious_urls:
            r_json = client.post(
                "/api/complaints",
                json={
                    "category": "Roads",
                    "description": "Malicious imageUrl JSON bypass attempt",
                    "location": "Ward 12",
                    "imageUrl": bad_url,
                },
                headers=h1,
            )
            assert r_json.status_code == 400, f"JSON imageUrl={bad_url!r} should be rejected with 400, got {r_json.status_code}"

            r_form = client.post(
                "/api/complaints",
                data={
                    "category": "Roads",
                    "description": "Malicious imageUrl FormData bypass attempt",
                    "location": "Ward 12",
                    "imageUrl": bad_url,
                },
                headers=h1,
            )
            assert r_form.status_code == 400, f"Form imageUrl={bad_url!r} should be rejected with 400, got {r_form.status_code}"

        # Invalid files (SVG, empty, oversized, spoofed extension/MIME)
        r_svg = client.post(
            "/api/complaints",
            data={"category": "Roads", "description": "SVG upload test", "location": "Ward 12"},
            files={"file": ("xss.svg", io.BytesIO(b"<svg xmlns='http://www.w3.org/2000/svg'/>"), "image/svg+xml")},
            headers=h1,
        )
        assert r_svg.status_code == 400

        r_empty = client.post(
            "/api/complaints",
            data={"category": "Roads", "description": "Empty file test", "location": "Ward 12"},
            files={"file": ("empty.png", io.BytesIO(b""), "image/png")},
            headers=h1,
        )
        assert r_empty.status_code == 400

        png_bytes = _make_image_bytes("PNG")
        with patch.dict(os.environ, {"MAX_UPLOAD_MB": "0.0001"}):
            r_oversize = client.post(
                "/api/complaints",
                data={"category": "Roads", "description": "Oversize test", "location": "Ward 12"},
                files={"file": ("large.png", io.BytesIO(png_bytes), "image/png")},
                headers=h1,
            )
            assert r_oversize.status_code == 400

        # Valid upload succeeds and produces trusted /uploads/<uuid>.png URL
        r_valid = client.post(
            "/api/complaints",
            data={"category": "Water Supply", "description": "Valid pipe burst photo", "location": "Main Road"},
            files={"file": ("pipe.png", io.BytesIO(png_bytes), "image/png")},
            headers=h1,
        )
        assert r_valid.status_code == 200, r_valid.text
        c_valid = r_valid.json()
        complaint_ids.append(c_valid["id"])
        valid_img_url = c_valid["imageUrl"]
        assert valid_img_url and "/uploads/" in valid_img_url
        fname = valid_img_url.split("/uploads/", 1)[1]
        uploaded_files.append(os.path.join(main.UPLOADS_DIR, fname))

        # Trusted server-generated storage URL referencing an existing validated upload is accepted
        r_trusted = client.post(
            "/api/complaints",
            json={
                "category": "Roads",
                "description": "Reusing validated server upload URL",
                "location": "Main Road",
                "imageUrl": f"/uploads/{fname}",
            },
            headers=h1,
        )
        assert r_trusted.status_code == 200, r_trusted.text
        complaint_ids.append(r_trusted.json()["id"])
        print("[PASS] 2. Untrusted/malicious imageUrl values and invalid files rejected; valid uploads preserved.")

        # =====================================================================
        # 3. SLA Timezone Consistency Tests
        # =====================================================================
        # 3a. Newly created complaint has UTC ISO-8601 Z timestamps & exact SLA hour delta
        rep_dt = datetime.fromisoformat(c_valid["reportedDate"].replace("Z", "+00:00"))
        sla_dt = datetime.fromisoformat(c_valid["slaDeadline"].replace("Z", "+00:00"))
        assert c_valid["reportedDate"].endswith("Z") and c_valid["slaDeadline"].endswith("Z")
        assert rep_dt.tzinfo == timezone.utc and sla_dt.tzinfo == timezone.utc
        assert (sla_dt - rep_dt) == timedelta(hours=12), f"Water Supply SLA must be 12h, got {sla_dt - rep_dt}"
        assert c_valid["isBreached"] is False

        # 3b. UTC breach comparison & legacy DB compatibility + non-UTC offset normalization
        past_utc = (datetime.now(timezone.utc) - timedelta(minutes=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
        future_utc = (datetime.now(timezone.utc) + timedelta(minutes=30)).strftime("%Y-%m-%dT%H:%M:%SZ")
        ist = timezone(timedelta(hours=5, minutes=30))
        # A future IST time that is actually 2 minutes in the PAST in UTC:
        past_ist_str = (datetime.now(timezone.utc) - timedelta(minutes=2)).astimezone(ist).isoformat()
        # A time that is 30 minutes in the FUTURE in UTC formatted in IST:
        future_ist_str = (datetime.now(timezone.utc) + timedelta(minutes=30)).astimezone(ist).isoformat()
        # Legacy naive UTC string (old DB format "YYYY-MM-DD HH:MM")
        legacy_past_naive = (datetime.now(timezone.utc) - timedelta(hours=2)).strftime("%Y-%m-%d %H:%M")

        tz_cases = [
            (f"CM-TZ1-{suffix[:4]}".upper(), "Submitted", past_utc, True),
            (f"CM-TZ2-{suffix[:4]}".upper(), "Submitted", future_utc, False),
            (f"CM-TZ3-{suffix[:4]}".upper(), "Resolved", past_utc, False),
            (f"CM-TZ4-{suffix[:4]}".upper(), "Submitted", past_ist_str, True),
            (f"CM-TZ5-{suffix[:4]}".upper(), "Submitted", future_ist_str, False),
            (f"CM-TZ6-{suffix[:4]}".upper(), "Submitted", legacy_past_naive, True),
            (f"CM-TZ7-{suffix[:4]}".upper(), "Submitted", "", True),  # Empty sla_deadline falls back to naive created_at + SLA
        ]

        db = SessionLocal()
        try:
            for cid_case, st, deadline_val, _ in tz_cases:
                complaint_ids.append(cid_case)
                old_created = datetime.utcnow() - timedelta(hours=60) if deadline_val == "" else datetime.utcnow()
                db.add(
                    models.Complaint(
                        id=cid_case,
                        title=f"Timezone edge case {cid_case}",
                        category="Roads",
                        description="Timezone consistency check",
                        location="Ward 12",
                        ward="Ward 12",
                        contact="+91 90001 00001",
                        status=st,
                        urgency="Medium",
                        reported_at="Recently",
                        reported_date=legacy_past_naive,
                        citizen_name="Reward Tester 1",
                        citizen_email=u1_email,
                        department="Roads & Civil Infrastructure",
                        sla_deadline=deadline_val,
                        is_breached=False,
                        created_at=old_created,
                    )
                )
            db.commit()
        finally:
            db.close()

        for cid_case, _, _, expected_breached in tz_cases:
            res_tz = client.get(f"/api/complaints/{cid_case}", headers=h1)
            assert res_tz.status_code == 200, res_tz.text
            payload = res_tz.json()
            assert payload["isBreached"] is expected_breached, (
                f"{cid_case}: expected isBreached={expected_breached}, got {payload['isBreached']} "
                f"(slaDeadline={payload['slaDeadline']})"
            )
            assert payload["slaDeadline"].endswith("Z"), f"Expected UTC Z format, got {payload['slaDeadline']}"
            assert payload["reportedDate"].endswith("Z"), f"Expected UTC Z format, got {payload['reportedDate']}"

        print("[PASS] 3. Complaint timestamps stored/compared in UTC and legacy DB records handled cleanly.")
        print("\nALL REWARD, IMAGE VALIDATION & SLA TIMEZONE TESTS PASSED!")
    finally:
        _cleanup(emails, complaint_ids, uploaded_files, prev_counter)


if __name__ == "__main__":
    run_security_fixes_tests()
