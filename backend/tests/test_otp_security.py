import os
import sys
import smtplib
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
        db.query(models.LoginAttempt).filter(models.LoginAttempt.email == email).delete()
        db.query(models.OtpSession).filter(models.OtpSession.email == email).delete()
        db.query(models.User).filter(models.User.email == email).delete()
        db.commit()
    finally:
        db.close()


def run_otp_security_tests():
    client = TestClient(main.app)
    test_email = "otp.security.test@example.com"
    unknown_email = "unknown.security.test@example.com"
    user_a_email = "alice.citizen@example.org"
    user_b_email = "bob.resident@example.net"
    for addr in (test_email, unknown_email, user_a_email, user_b_email):
        cleanup_test_user(addr)

    captured_emails = []

    def fake_send_otp_email(recipient_email: str, otp_code: str, purpose: str = "Login Verification"):
        captured_emails.append({
            "to": recipient_email,
            "otp": otp_code,
            "purpose": purpose,
        })

    gmail_env_cfg = {
        "SMTP_HOST": "smtp.gmail.com",
        "SMTP_PORT": "587",
        "SMTP_USER": "civic.mailer@gmail.com",
        "SMTP_PASS": "abcd efgh ijkl mnop",
        "SMTP_FROM": "civic.mailer@gmail.com",
        "SMTP_USE_TLS": "true",
    }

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
            assert captured_emails[-1]["to"] == test_email
            reg_otp = captured_emails[-1]["otp"]
            assert len(reg_otp) == 6 and reg_otp.isdigit()
            print("[PASS] 1. Register omits demoOtp and targets user's registered email.")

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

            # 4. Direct password login returns JWT directly (NO OTP) & Resend invalidates older OTP
            emails_before_login = len(captured_emails)
            login_res = client.post("/api/auth/login", json={
                "email": test_email,
                "password": "TestPassword123!"
            })
            assert login_res.status_code == 200, login_res.text
            login_json = login_res.json()
            assert set(login_json.keys()) == {"success", "token", "user"}, f"Unexpected login keys: {login_json}"
            assert login_json["success"] is True
            assert len(captured_emails) == emails_before_login, "Login must NOT send OTP email"
            direct_token = login_json["token"]
            assert direct_token, f"Login must return JWT token directly: {login_json}"
            assert login_json["user"]["email"] == test_email

            me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {direct_token}"})
            assert me_res.status_code == 200, me_res.text
            assert me_res.json()["email"] == test_email

            # Wrong password & unknown email return identical 401 message
            bad_pw_res = client.post("/api/auth/login", json={
                "email": test_email,
                "password": "WrongPassword999!"
            })
            assert bad_pw_res.status_code == 401, bad_pw_res.text
            assert bad_pw_res.json()["detail"] == "Incorrect email or password."

            unknown_res = client.post("/api/auth/login", json={
                "email": unknown_email,
                "password": "AnyPassword123!"
            })
            assert unknown_res.status_code == 401, unknown_res.text
            assert unknown_res.json()["detail"] == "Incorrect email or password."

            # Resend invalidates older pending registration/forgot-password OTP
            resend_seed_res = client.post("/api/auth/forgot-password", json={"email": test_email})
            assert resend_seed_res.status_code == 200, resend_seed_res.text
            first_pending_otp = captured_emails[-1]["otp"]

            resend_res = client.post("/api/auth/resend-otp", json={"email": test_email})
            assert resend_res.status_code == 200, resend_res.text
            assert "demoOtp" not in resend_res.json(), "demoOtp leaked in resend-otp"
            second_pending_otp = captured_emails[-1]["otp"]

            old_try = client.post("/api/auth/verify-otp", json={
                "email": test_email,
                "otp": first_pending_otp
            })
            assert old_try.status_code == 400, "Superseded OTP should be invalidated"

            new_try = client.post("/api/auth/verify-otp", json={
                "email": test_email,
                "otp": second_pending_otp
            })
            assert new_try.status_code == 200, new_try.text
            print("[PASS] 4. Direct login returns JWT (no OTP), 401 matches for wrong/missing email, and Resend invalidates older OTP.")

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

            r5 = client.post("/api/auth/reset-password", json={
                "email": test_email,
                "otp": wrong_otp,
                "new_password": "NewPassword456!"
            })
            assert r5.status_code == 429, f"5th attempt expected 429 lock, got {r5.status_code}"

            locked_correct = client.post("/api/auth/reset-password", json={
                "email": test_email,
                "otp": fresh_otp,
                "new_password": "NewPassword456!"
            })
            assert locked_correct.status_code == 429, "Locked account must stay locked even with right OTP"

            locked_resend = client.post("/api/auth/resend-otp", json={"email": test_email})
            assert locked_resend.status_code == 429, "Locked account must block OTP resend"

            db = SessionLocal()
            try:
                u = db.query(models.User).filter(models.User.email == test_email).first()
                assert u.otp_locked_until is not None
                lock_mins = (u.otp_locked_until - datetime.utcnow()).total_seconds() / 60.0
                assert 14.0 <= lock_mins <= 15.1, f"Expected ~15 min lock, got {lock_mins}"
            finally:
                db.close()

            print("[PASS] 7. 5 failed attempts trigger a 15-minute lockout blocking further OTP checks/resends.")

            # 8. Multi-user isolation: different users receive OTPs at their own respective emails
            reg_a = client.post("/api/auth/register", json={
                "name": "Alice Citizen",
                "email": user_a_email,
                "password": "AlicePassword123!"
            })
            assert reg_a.status_code == 200
            mail_a = captured_emails[-1]

            reg_b = client.post("/api/auth/register", json={
                "name": "Bob Resident",
                "email": user_b_email,
                "password": "BobPassword123!"
            })
            assert reg_b.status_code == 200
            mail_b = captured_emails[-1]

            assert mail_a["to"] == user_a_email
            assert mail_b["to"] == user_b_email
            assert len(mail_a["otp"]) == 6 and len(mail_b["otp"]) == 6

            cross_try = client.post("/api/auth/verify-otp", json={
                "email": user_a_email,
                "otp": mail_b["otp"] if mail_b["otp"] != mail_a["otp"] else "999999"
            })
            assert cross_try.status_code == 400
            assert client.post("/api/auth/verify-otp", json={"email": user_a_email, "otp": mail_a["otp"]}).status_code == 200
            assert client.post("/api/auth/verify-otp", json={"email": user_b_email, "otp": mail_b["otp"]}).status_code == 200
            print("[PASS] 8. Multi-user registration/forgot-password sends OTPs exclusively to each user's registered email.")

            # 8b. Login brute-force protection (5 failed attempts -> 15-min 429 lockout) & Forgot-Password reset -> direct login
            # Note: test_email already had 1 wrong password attempt in step 4; clear login_attempts cleanly first
            db = SessionLocal()
            try:
                db.query(models.LoginAttempt).filter(models.LoginAttempt.email == test_email).delete()
                u = db.query(models.User).filter(models.User.email == test_email).first()
                u.otp_failed_attempts = 0
                u.otp_locked_until = None
                db.commit()
            finally:
                db.close()

            for attempt in range(1, 5):
                bad = client.post("/api/auth/login", json={
                    "email": test_email,
                    "password": f"WrongPass_{attempt}"
                })
                assert bad.status_code == 401, f"Attempt {attempt} expected 401, got {bad.status_code}"
                assert bad.json()["detail"] == "Incorrect email or password."

            bad5 = client.post("/api/auth/login", json={
                "email": test_email,
                "password": "WrongPass_5"
            })
            assert bad5.status_code == 429, f"5th failed login expected 429 lock, got {bad5.status_code}"
            assert bad5.json()["detail"] == "Too many failed attempts. Try again after 15 minutes."

            locked_valid = client.post("/api/auth/login", json={
                "email": test_email,
                "password": "TestPassword123!"
            })
            assert locked_valid.status_code == 429, "Locked account must stay 429 even with correct password"
            assert locked_valid.json()["detail"] == "Too many failed attempts. Try again after 15 minutes."

            db = SessionLocal()
            try:
                la = db.query(models.LoginAttempt).filter(models.LoginAttempt.email == test_email).first()
                assert la is not None and la.locked_until is not None
                lock_mins = (la.locked_until - datetime.utcnow()).total_seconds() / 60.0
                assert 14.0 <= lock_mins <= 15.1, f"Expected ~15 min login lock, got {lock_mins}"
                # Simulate lock expiry -> valid login succeeds and resets failed_attempts
                la.locked_until = datetime.utcnow() - timedelta(seconds=5)
                db.commit()
            finally:
                db.close()

            unlocked_ok = client.post("/api/auth/login", json={
                "email": test_email,
                "password": "TestPassword123!"
            })
            assert unlocked_ok.status_code == 200, unlocked_ok.text
            assert unlocked_ok.json().get("token")

            # Verify Admin & Citizen direct password login using isolated test accounts (no default seed passwords)
            temp_admin_email = "otp.test.admin@example.com"
            cleanup_test_user(temp_admin_email)
            db = SessionLocal()
            try:
                from auth_utils import hash_password as _hp
                db.add(models.User(
                    id="usr-otp-test-admin",
                    name="OTP Test Admin",
                    email=temp_admin_email,
                    hashed_password=_hp("StrongTempAdmin#99"),
                    ward="Ward 12",
                    role="Admin",
                    points_balance=0,
                    must_change_password=False,
                ))
                db.commit()
            finally:
                db.close()

            try:
                admin_ok = client.post("/api/auth/login", json={
                    "email": temp_admin_email,
                    "password": "StrongTempAdmin#99"
                })
                assert admin_ok.status_code == 200, admin_ok.text
                admin_json = admin_ok.json()
                assert set(admin_json.keys()) == {"success", "token", "user"}
                assert admin_json["user"]["role"] == "Admin"
                assert admin_json["user"]["mustChangePassword"] is False

                citizen_ok = client.post("/api/auth/login", json={
                    "email": test_email,
                    "password": "TestPassword123!"
                })
                assert citizen_ok.status_code == 200, citizen_ok.text
                citizen_json = citizen_ok.json()
                assert set(citizen_json.keys()) == {"success", "token", "user"}
                assert citizen_json["user"]["role"] == "Citizen"
            finally:
                cleanup_test_user(temp_admin_email)

            # Verify Forgot Password -> Email OTP -> Reset Password -> Direct Login with new password
            fp_ok = client.post("/api/auth/forgot-password", json={"email": test_email})
            assert fp_ok.status_code == 200
            fp_otp = captured_emails[-1]["otp"]
            reset_ok = client.post("/api/auth/reset-password", json={
                "email": test_email,
                "otp": fp_otp,
                "new_password": "ResetSuccessPassword789!"
            })
            assert reset_ok.status_code == 200, reset_ok.text

            old_pw_login = client.post("/api/auth/login", json={
                "email": test_email,
                "password": "TestPassword123!"
            })
            assert old_pw_login.status_code == 401

            new_pw_login = client.post("/api/auth/login", json={
                "email": test_email,
                "password": "ResetSuccessPassword789!"
            })
            assert new_pw_login.status_code == 200, new_pw_login.text
            assert new_pw_login.json().get("token")
            print("[PASS] 8b. 5 failed login attempts trigger 15-min 429 lockout; Admin/Citizen direct login & forgot-password OTP reset work.")

        # 9. Verify Gmail SMTP (smtp.gmail.com:587 STARTTLS), exclusive backend/.env reading, and From=SMTP_USER
        mock_smtp_instance = MagicMock()
        mock_smtp_cm = MagicMock()
        mock_smtp_cm.__enter__.return_value = mock_smtp_instance
        mock_smtp_cm.__exit__.return_value = False

        with patch.dict(os.environ, {
            "SMTP_HOST": "stale.example.com",
            "SMTP_USER": "stale@example.com",
            "SMTP_PASS": "stale_secret",
        }), patch("email_utils.dotenv_values", return_value=gmail_env_cfg), patch(
            "smtplib.SMTP", return_value=mock_smtp_cm
        ) as mock_smtp_cls:
            for idx, (target, code) in enumerate([
                ("alice.citizen@example.org", "135791"),
                ("bob.resident@example.net", "246802"),
            ]):
                email_utils.send_otp_email(target, code, purpose="Login Verification")
                mock_smtp_cls.assert_called_with("smtp.gmail.com", 587, timeout=15)
                mock_smtp_instance.starttls.assert_called()
                mock_smtp_instance.login.assert_called_with("civic.mailer@gmail.com", "abcd efgh ijkl mnop")
                sent_msg = mock_smtp_instance.send_message.call_args_list[idx][0][0]
                assert sent_msg["From"] == "civic.mailer@gmail.com"
                assert sent_msg["To"] == target
                assert code in sent_msg.get_body(preferencelist=("plain",)).get_content()
            print("[PASS] 9. Gmail SMTP uses smtp.gmail.com:587 STARTTLS exclusively from backend/.env with From=SMTP_USER.")

        # 10. End-to-end FastAPI register -> Gmail SMTP spy for two separate users
        mock_smtp_instance.reset_mock()
        cleanup_test_user(user_a_email)
        cleanup_test_user(user_b_email)
        with patch("email_utils.dotenv_values", return_value=gmail_env_cfg), patch(
            "smtplib.SMTP", return_value=mock_smtp_cm
        ):
            ra = client.post("/api/auth/register", json={"name": "Alice", "email": user_a_email, "password": "PasswordA123!"})
            rb = client.post("/api/auth/register", json={"name": "Bob", "email": user_b_email, "password": "PasswordB123!"})
            assert ra.status_code == 200 and rb.status_code == 200
            sent_messages = [call[0][0] for call in mock_smtp_instance.send_message.call_args_list]
            assert len(sent_messages) == 2
            assert sent_messages[0]["From"] == "civic.mailer@gmail.com"
            assert sent_messages[0]["To"] == user_a_email
            assert sent_messages[1]["From"] == "civic.mailer@gmail.com"
            assert sent_messages[1]["To"] == user_b_email
            print("[PASS] 10. Full API flow sends Gmail SMTP emails directly to Alice and Bob respectively.")

        # 11. Placeholder credentials and SMTPAuthenticationError fail safely without exposing secrets
        with patch("email_utils.dotenv_values", return_value={
            "SMTP_HOST": "smtp.gmail.com",
            "SMTP_PORT": "587",
            "SMTP_USER": "your-gmail@gmail.com",
            "SMTP_PASS": "your-16-char-gmail-app-password",
            "SMTP_USE_TLS": "true",
        }):
            try:
                email_utils.send_otp_email("alice.citizen@example.org", "123456")
                assert False, "Expected RuntimeError for placeholder credentials"
            except RuntimeError as err:
                assert "placeholder" in str(err).lower()
                assert "123456" not in str(err)

        mock_smtp_instance.reset_mock()
        mock_smtp_instance.login.side_effect = smtplib.SMTPAuthenticationError(535, b"Username and Password not accepted")
        with patch("email_utils.dotenv_values", return_value=gmail_env_cfg), patch(
            "smtplib.SMTP", return_value=mock_smtp_cm
        ):
            try:
                email_utils.send_otp_email("alice.citizen@example.org", "123456")
                assert False, "Expected RuntimeError on SMTPAuthenticationError"
            except RuntimeError as err:
                assert "authentication failed" in str(err).lower()
                assert "abcd efgh ijkl mnop" not in str(err)
                assert "123456" not in str(err)
                print("[PASS] 11. Placeholder credentials and auth errors fail cleanly without leaking secrets or OTP.")

        print("\nALL 12 GMAIL SMTP, DIRECT LOGIN & OTP SECURITY TESTS PASSED!")
    finally:
        for addr in (test_email, unknown_email, user_a_email, user_b_email):
            cleanup_test_user(addr)


if __name__ == "__main__":
    run_otp_security_tests()
