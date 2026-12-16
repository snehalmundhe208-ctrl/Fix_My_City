import os
import smtplib
import ssl
from email.message import EmailMessage
from dotenv import dotenv_values

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BACKEND_DIR, ".env")

_PLACEHOLDER_MARKERS = (
    "your-gmail@gmail.com",
    "your-16-char-gmail-app-password",
    "your_app_password",
)


def _str_to_bool(val: str, default: bool = False) -> bool:
    if val is None or not str(val).strip():
        return default
    return str(val).strip().lower() in ("1", "true", "yes", "on")


def _load_smtp_config_from_env_file() -> dict:
    """Read SMTP settings exclusively from backend/.env."""
    if not os.path.exists(ENV_PATH):
        raise RuntimeError("Missing backend/.env configuration file for Gmail SMTP.")
    return {k: (v.strip() if isinstance(v, str) else "") for k, v in dotenv_values(ENV_PATH).items()}


def send_otp_email(recipient_email: str, otp_code: str, purpose: str = "Login Verification") -> None:
    """
    Send a 6-digit OTP directly to the user's registered email address via
    Gmail SMTP (smtp.gmail.com:587 STARTTLS) configured exclusively in backend/.env.
    """
    cfg = _load_smtp_config_from_env_file()

    smtp_host = cfg.get("SMTP_HOST", "")
    smtp_port_raw = cfg.get("SMTP_PORT", "587")
    smtp_user = cfg.get("SMTP_USER", "")
    smtp_pass = cfg.get("SMTP_PASS", "")
    use_tls = _str_to_bool(cfg.get("SMTP_USE_TLS"), default=True)

    try:
        smtp_port = int(smtp_port_raw)
    except ValueError as exc:
        raise RuntimeError("Invalid SMTP_PORT in backend/.env. Expected integer port 587.") from exc

    if not smtp_host or not smtp_user or not smtp_pass:
        raise RuntimeError(
            "Gmail SMTP credentials are missing in backend/.env. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS."
        )

    if smtp_user.lower() in _PLACEHOLDER_MARKERS or smtp_pass in _PLACEHOLDER_MARKERS:
        raise RuntimeError(
            "Gmail SMTP credentials in backend/.env are still set to placeholder values. Replace SMTP_USER and SMTP_PASS with your Gmail address and Google App Password."
        )

    target_email = (recipient_email or "").strip()
    if not target_email:
        raise RuntimeError("Recipient email address is required to send OTP.")

    # Sender address is always the authenticated Gmail account (SMTP_USER)
    sender_email = smtp_user

    msg = EmailMessage()
    msg["Subject"] = f"FixMyCity Security Code ({purpose})"
    msg["From"] = sender_email
    msg["To"] = target_email

    plain_body = (
        f"FixMyCity Civic Portal - {purpose}\n\n"
        f"Your 6-digit verification code is: {otp_code}\n\n"
        f"This code expires in 3 minutes and can only be used once.\n"
        f"If you did not request this code, please ignore this email."
    )

    html_body = f"""
    <div style="font-family: Inter, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff;">
      <div style="background-color: #0F1F3D; color: #ffffff; padding: 16px 20px; border-radius: 8px;">
        <h2 style="margin: 0; font-size: 18px;">FixMyCity Civic Portal</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #10B981;">{purpose}</p>
      </div>
      <div style="padding: 20px 4px;">
        <p style="font-size: 14px; color: #374151; margin-bottom: 16px;">
          Use the 6-digit one-time verification code below to complete your request:
        </p>
        <div style="background-color: #F8F9FB; border: 1px solid #D1D5DB; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 16px;">
          <span style="font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0F1F3D;">{otp_code}</span>
        </div>
        <p style="font-size: 13px; color: #6B7280; line-height: 1.5;">
          <strong>Security Notice:</strong> This OTP is valid for <strong>3 minutes</strong>, can only be used <strong>once</strong>, and accounts are temporarily locked for 15 minutes after 5 incorrect attempts.
        </p>
      </div>
    </div>
    """

    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()

    try:
        with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
            server.ehlo()
            if use_tls:
                server.starttls(context=context)
                server.ehlo()
            server.login(smtp_user, smtp_pass)
            server.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        raise RuntimeError(
            "Gmail SMTP authentication failed. Verify SMTP_USER and your 16-character Google App Password in backend/.env."
        ) from exc
    except smtplib.SMTPResponseException as exc:
        raise RuntimeError(
            f"Gmail SMTP delivery failed with status {exc.smtp_code}."
        ) from exc
    except Exception as exc:
        raise RuntimeError(f"Unable to deliver verification email via Gmail SMTP: {type(exc).__name__}") from exc
