import os
import smtplib
import ssl
from email.message import EmailMessage
from dotenv import load_dotenv

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BACKEND_DIR, ".env")
load_dotenv(ENV_PATH)


def _str_to_bool(val: str, default: bool = False) -> bool:
    if val is None:
        return default
    return val.strip().lower() in ("1", "true", "yes", "on")


def send_otp_email(recipient_email: str, otp_code: str, purpose: str = "Login Verification") -> None:
    """
    Send a 6-digit OTP purely via configured SMTP environment variables.
    Supports optional SMTP_OVERRIDE_TO for Resend sandbox/testing mode where
    onboarding@resend.dev can only deliver to the Resend account owner's email.
    Raises RuntimeError if SMTP settings are missing or delivery fails.
    """
    load_dotenv(ENV_PATH, override=False)

    smtp_host = os.getenv("SMTP_HOST", "").strip()
    smtp_port = int(os.getenv("SMTP_PORT", "465"))
    smtp_user = os.getenv("SMTP_USER", "").strip()
    smtp_pass = os.getenv("SMTP_PASS", "").strip()
    smtp_from = os.getenv("SMTP_FROM", "").strip() or smtp_user
    override_to = os.getenv("SMTP_OVERRIDE_TO", "").strip()
    use_ssl = _str_to_bool(os.getenv("SMTP_USE_SSL"), default=(smtp_port == 465))
    use_tls = _str_to_bool(os.getenv("SMTP_USE_TLS"), default=(smtp_port == 587))

    if not smtp_host or not smtp_user or not smtp_pass or not smtp_from:
        raise RuntimeError(
            "Email service is not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM."
        )

    actual_to = override_to if override_to else recipient_email
    sandbox_notice = ""
    subject_suffix = ""
    if override_to and override_to.lower() != recipient_email.lower():
        subject_suffix = f" [Account: {recipient_email}]"
        sandbox_notice = f"Sandbox routing active — requested for account: {recipient_email}\n\n"

    msg = EmailMessage()
    msg["Subject"] = f"FixMyCity Security Code ({purpose}){subject_suffix}"
    msg["From"] = smtp_from
    msg["To"] = actual_to

    plain_body = (
        f"FixMyCity Civic Portal - {purpose}\n\n"
        f"{sandbox_notice}"
        f"Your 6-digit verification code is: {otp_code}\n\n"
        f"This code expires in 3 minutes and can only be used once.\n"
        f"If you did not request this code, please ignore this email."
    )

    sandbox_html = ""
    if sandbox_notice:
        sandbox_html = (
            f'<p style="font-size: 12px; color: #92400E; background-color: #FEF3C7; '
            f'border: 1px solid #FDE68A; border-radius: 6px; padding: 8px 12px; margin-bottom: 14px;">'
            f'<strong>Sandbox Routing:</strong> Requested for account <code>{recipient_email}</code></p>'
        )

    html_body = f"""
    <div style="font-family: Inter, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff;">
      <div style="background-color: #0F1F3D; color: #ffffff; padding: 16px 20px; border-radius: 8px;">
        <h2 style="margin: 0; font-size: 18px;">FixMyCity Civic Portal</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #10B981;">{purpose}</p>
      </div>
      <div style="padding: 20px 4px;">
        {sandbox_html}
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
        if use_ssl:
            with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=15, context=context) as server:
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
        else:
            with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
                if use_tls:
                    server.starttls(context=context)
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
    except smtplib.SMTPResponseException as exc:
        err_text = exc.smtp_error.decode("utf-8", errors="ignore") if isinstance(exc.smtp_error, bytes) else str(exc.smtp_error)
        if exc.smtp_code == 550 and "resend.com/domains" in err_text:
            raise RuntimeError(
                "Resend testing mode restricts recipients when sending from onboarding@resend.dev. "
                "Verify a domain at resend.com/domains and update SMTP_FROM, or set SMTP_OVERRIDE_TO to your verified Resend email in backend/.env for local testing."
            ) from exc
        raise RuntimeError(f"SMTP delivery failed ({exc.smtp_code}): {err_text}") from exc
    except Exception as exc:
        raise RuntimeError(f"Unable to deliver verification email: {exc}") from exc
