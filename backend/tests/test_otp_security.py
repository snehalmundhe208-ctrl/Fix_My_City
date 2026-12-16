import os
import sys
from datetime import datetime, timedelta
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import main
import models
from database import SessionLocal
import email_utils


def cleanup_test_user(email: str):
    db = SessionLocal()
    try:
        db.query(models.OtpSession).filter(models.OtpSession.email == email).delete()
        db.query(models.User).filter(models.User.email == email).delete()
        db.commit()
    finally:
        db.close()


def run_otp_security_tests():
    client = TestClient(main.app)
    test_email = "otp.security.test@example.com"
    cleanup_test_user(test_email)

    captured_emails = []

    def fake_send_otp_email(recipient_email: str, otp_code: str, purpose: str = "Login Verification"):
        captured_emails.append({
            "to": recipient_email,
            "otp": otp_code,
            "purpose": purpose,
        })

    try:
        with patch("main.send_otp_email", side_effect=fake_send_otp_email):
            # 1. Register: no demoOtp in response, OTP sent via email
            reg_res = client.post("/api/auth/register", json={
                "name": "OTP Security Tester",
                "email": test_email,
                "phone": "+91 98220 99999",
                "ward": "Ward 12",
                "password": "TestPassword123!"
            })
            assert reg_res.status_code == 200, reg_res.text
            reg_json = reg_res.json()
            assert "demoOtp" not in reg_json, f"demoOtp leaked in register: {reg_json}"
            assert len(captured_emails) == 1
            reg_otp = captured_emails[-1]["otp"]
            assert len(reg_otp) == 6 and reg_otp.isdigit()
            print("[PASS] 1. Register omits demoOtp and sends 6-digit OTP via email.")

            # 2. Master OTP "482910" must be rejected
            master_res = client.post("/api/auth/verify-otp", json={
                "email": test_email,
                "otp": "482910"
            })
            assert master_res.status_code == 400, f"Master OTP should fail, got {master_res.status_code}"
            print("[PASS] 2. Master OTP '482910' rejected in verify-otp.")

            # 3. Single-use OTP: first valid use succeeds, second use fails
            ok_res = client.post("/api/auth/verify-otp", json={
                "email": test_email,
                "otp": reg_otp
            })
            assert ok_res.status_code == 200, ok_res.text
            assert ok_res.json().get("token")

            reuse_res = client.post("/api/auth/verify-otp", json={
                "email": test_email,
                "otp": reg_otp
            })
            assert reuse_res.status_code == 400, f"OTP reuse should fail, got {reuse_res.status_code}"
            print("[PASS] 3. OTP is strictly single-use (second verification rejected).")

            # 4. Login omits demoOtp and sends new OTP; Resend invalidates previous OTP
            login_res = client.post("/api/auth/login", json={
                "email": test_email,
                "password": "TestPassword123!"
            })
            assert login_res.status_code == 200, login_res.text
            assert "demoOtp" not in login_res.json(), "demoOtp leaked in login"
            first_login_otp = captured_emails[-1]["otp"]

            resend_res = client.post("/api/auth/resend-otp", json={"email": test_email})
            assert resend_res.status_code == 200, resend_res.text
            assert "demoOtp" not in resend_res.json(), "demoOtp leaked in resend-otp"
            second_login_otp = captured_emails[-1]["otp"]

            old_try = client.post("/api/auth/verify-otp", json={
                "email": test_email,
                "otp": first_login_otp
            })
            assert old_try.status_code == 400, "Superseded OTP should be invalidated"

            new_try = client.post("/api/auth/verify-otp", json={
                "email": test_email,
                "otp": second_login_otp
            })
            assert new_try.status_code == 200, new_try.text
            print("[PASS] 4. Login & Resend omit demoOtp; Resend invalidates older OTP.")

            # 5. Forgot Password omits demoOtp, rejects master OTP "482910", and supports reset
            fp_res = client.post("/api/auth/forgot-password", json={"email": test_email})
            assert fp_res.status_code == 200, fp_res.text
            assert "demoOtp" not in fp_res.json(), "demoOtp leaked in forgot-password"
            reset_otp = captured_emails[-1]["otp"]

            master_reset_res = client.post("/api/auth/reset-password", json={
                "email": test_email,
                "otp": "482910",
                "new_password": "NewPassword456!"
            })
            assert master_reset_res.status_code == 400, "Master OTP should fail in reset-password"
            print("[PASS] 5. Forgot Password omits demoOtp and reset-password rejects '482910'.")

            # 6. 3-minute expiry enforcement
            db = SessionLocal()
            try:
                otp_row = (
                    db.query(models.OtpSession)
                    .filter(models.OtpSession.email == test_email, models.OtpSession.is_used == False)
                    .order_by(models.OtpSession.id.desc())
                    .first()
                )
                assert otp_row is not None
                diff_secs = (otp_row.expires_at - otp_row.created_at).total_seconds()
                assert 175 <= diff_secs <= 185, f"Expected ~180s expiry, got {diff_secs}"
                # Simulate > 3 minutes elapsed
                otp_row.expires_at = datetime.utcnow() - timedelta(seconds=5)
                db.commit()
            finally:
                db.close()

            expired_res = client.post("/api/auth/reset-password", json={
                "email": test_email,
                "otp": reset_otp,
                "new_password": "NewPassword456!"
            })
            assert expired_res.status_code == 400
            assert "3 minutes" in expired_res.json()["detail"].lower() or "expired" in expired_res.json()["detail"].lower()
            print("[PASS] 6. 3-minute OTP expiry enforced cleanly.")

            # 7. 5 wrong attempts -> 15-minute lockout
            # Reset user attempts first to count cleanly from 0
            db = SessionLocal()
            try:
                u = db.query(models.User).filter(models.User.email == test_email).first()
                u.otp_failed_attempts = 0
                u.otp_locked_until = None
                db.commit()
            finally:
                db.close()

            fp_res2 = client.post("/api/auth/forgot-password", json={"email": test_email})
            assert fp_res2.status_code == 200
            fresh_otp = captured_emails[-1]["otp"]
            wrong_otp = "000000" if fresh_otp != "000000" else "111111"

            for attempt in range(1, 5):
                r = client.post("/api/auth/reset-password", json={
                    "email": test_email,
                    "otp": wrong_otp,
                    "new_password": "NewPassword456!"
                })
                assert r.status_code == 400, f"Attempt {attempt} expected 400, got {r.status_code}"

            # 5th wrong try triggers 15-minute lock (429)
            r5 = client.post("/api/auth/reset-password", json={
                "email": test_email,
                "otp": wrong_otp,
                "new_password": "NewPassword456!"
            })
            assert r5.status_code == 429, f"5th attempt expected 429 lock, got {r5.status_code}"

            # Even submitting the correct OTP or requesting login/resend while locked must fail with 429
            locked_correct = client.post("/api/auth/reset-password", json={
                "email": test_email,
                "otp": fresh_otp,
                "new_password": "NewPassword456!"
            })
            assert locked_correct.status_code == 429, "Locked account must stay locked even with right OTP"

            locked_resend = client.post("/api/auth/resend-otp", json={"email": test_email})
            assert locked_resend.status_code == 429, "Locked account must block OTP resend"

            # Verify lock timestamp is ~15 minutes ahead
            db = SessionLocal()
            try:
                u = db.query(models.User).filter(models.User.email == test_email).first()
                assert u.otp_locked_until is not None
                lock_mins = (u.otp_locked_until - datetime.utcnow()).total_seconds() / 60.0
                assert 14.0 <= lock_mins <= 15.1, f"Expected ~15 min lock, got {lock_mins}"
            finally:
                db.close()

            print("[PASS] 7. 5 failed attempts trigger a 15-minute lockout blocking further OTP checks/resends.")

        # 8. Verify email_utils reads SMTP_* env vars and connects via SMTP_SSL
        mock_smtp_instance = MagicMock()
        mock_smtp_cm = MagicMock()
        mock_smtp_cm.__enter__.return_value = mock_smtp_instance
        mock_smtp_cm.__exit__.return_value = False

        with patch.dict(os.environ, {
            "SMTP_HOST": "smtp.resend.com",
            "SMTP_PORT": "465",
            "SMTP_USER": "resend",
            "SMTP_PASS": "re_test_key",
            "SMTP_FROM": "FixMyCity <onboarding@resend.dev>",
            "SMTP_USE_SSL": "true",
            "SMTP_USE_TLS": "false",
            "SMTP_OVERRIDE_TO": "",
        }), patch("smtplib.SMTP_SSL", return_value=mock_smtp_cm) as mock_ssl_cls:
            email_utils.send_otp_email("citizen@example.com", "654321", purpose="Test OTP")
            mock_ssl_cls.assert_called_once()
            mock_smtp_instance.login.assert_called_once_with("resend", "re_test_key")
            mock_smtp_instance.send_message.assert_called_once()
            sent_msg = mock_smtp_instance.send_message.call_args[0][0]
            assert sent_msg["To"] == "citizen@example.com"
            assert "654321" in sent_msg.get_body(preferencelist=("plain",)).get_content()

        # 9. Verify SMTP_OVERRIDE_TO routes sandbox emails cleanly and preserves account context
        mock_smtp_instance.reset_mock()
        with patch.dict(os.environ, {
            "SMTP_HOST": "smtp.resend.com",
            "SMTP_PORT": "465",
            "SMTP_USER": "resend",
            "SMTP_PASS": "re_test_key",
            "SMTP_FROM": "FixMyCity <onboarding@resend.dev>",
            "SMTP_USE_SSL": "true",
            "SMTP_USE_TLS": "false",
            "SMTP_OVERRIDE_TO": "snehalmundhe208@gmail.com",
        }), patch("smtplib.SMTP_SSL", return_value=mock_smtp_cm):
            email_utils.send_otp_email("amit.sharma@example.com", "987654", purpose="Login Verification")
            sent_msg = mock_smtp_instance.send_message.call_args[0][0]
            assert sent_msg["To"] == "snehalmundhe208@gmail.com"
            assert "amit.sharma@example.com" in sent_msg["Subject"]
            assert "987654" in sent_msg.get_body(preferencelist=("plain",)).get_content()
            print("[PASS] 8. email_utils sends OTP via SMTP env vars & supports SMTP_OVERRIDE_TO.")

        print("\nALL 8 OTP SECURITY & EMAIL TESTS PASSED!")
    finally:
        cleanup_test_user(test_email)


if __name__ == "__main__":
    run_otp_security_tests()
