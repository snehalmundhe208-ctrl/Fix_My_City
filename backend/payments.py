import os
import re
from dataclasses import dataclass
from typing import Optional

import requests

RAZORPAY_API_BASE = "https://api.razorpay.com/v1"
_UPI_REGEX = re.compile(r"^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z0-9]{2,64}$")

_PLACEHOLDER_SECRETS = {
    "",
    "rzp_test_your_key_id",
    "your_razorpay_key_secret",
    "change-me",
}


@dataclass
class PayoutResult:
    success: bool
    payout_id: Optional[str] = None
    gateway: str = "razorpay"
    gateway_status: Optional[str] = None
    error: Optional[str] = None
    payment_url: Optional[str] = None
    razorpay_key_id: Optional[str] = None
    amount_paise: Optional[int] = None


def validate_upi_id(upi_id: str) -> str:
    """Validate and normalize a UPI VPA string."""
    cleaned = (upi_id or "").strip()
    if not cleaned or not _UPI_REGEX.match(cleaned):
        raise ValueError("Please enter a valid UPI ID (e.g., citizen@okicici).")
    return cleaned


def mask_upi_id(upi_id: Optional[str]) -> Optional[str]:
    """Mask a UPI ID so administrators never see the full VPA."""
    raw = (upi_id or "").strip()
    if not raw or "@" not in raw:
        return None
    local, domain = raw.split("@", 1)
    if len(local) <= 2:
        masked_local = f"{local[0]}***"
    elif len(local) <= 4:
        masked_local = f"{local[0]}***{local[-1]}"
    else:
        masked_local = f"{local[:2]}****{local[-2:]}"
    return f"{masked_local}@{domain}"


def _get_razorpay_credentials() -> tuple[str, str, Optional[str]]:
    key_id = (os.getenv("RAZORPAY_KEY_ID") or "").strip()
    key_secret = (os.getenv("RAZORPAY_KEY_SECRET") or "").strip()
    account_number = (os.getenv("RAZORPAYX_ACCOUNT_NUMBER") or "").strip() or None

    if key_id in _PLACEHOLDER_SECRETS or key_secret in _PLACEHOLDER_SECRETS:
        raise RuntimeError(
            "Razorpay API credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are missing or placeholders."
        )
    return key_id, key_secret, account_number


def initiate_upi_payout(
    *,
    comp_id: int,
    complaint_id: str,
    amount_inr: int,
    upi_id: str,
    citizen_name: str,
    citizen_email: str,
) -> PayoutResult:
    """Initiate a compensation payout through Razorpay (Payouts when RazorpayX account configured, else Orders API)."""
    try:
        clean_upi = validate_upi_id(upi_id)
    except ValueError as exc:
        return PayoutResult(success=False, error=str(exc))

    try:
        key_id, key_secret, account_number = _get_razorpay_credentials()
    except RuntimeError as exc:
        return PayoutResult(success=False, error=str(exc))

    masked = mask_upi_id(clean_upi) or "masked@upi"
    amount_paise = int(amount_inr) * 100
    if amount_paise <= 0:
        return PayoutResult(success=False, error="Invalid compensation amount for payout.")

    try:
        if account_number:
            payload = {
                "account_number": account_number,
                "amount": amount_paise,
                "currency": "INR",
                "mode": "UPI",
                "purpose": "payout",
                "reference_id": f"FMC-{complaint_id}-{comp_id}"[:40],
                "narration": f"FixMyCity SLA Comp {complaint_id}"[:30],
                "fund_account": {
                    "account_type": "vpa",
                    "vpa": {"address": clean_upi},
                    "contact": {
                        "name": (citizen_name or "FixMyCity Citizen")[:50],
                        "email": citizen_email,
                        "type": "customer",
                    },
                },
                "notes": {
                    "complaint_id": complaint_id,
                    "compensation_id": str(comp_id),
                    "masked_upi": masked,
                },
            }
            resp = requests.post(
                f"{RAZORPAY_API_BASE}/payouts",
                json=payload,
                auth=(key_id, key_secret),
                timeout=12,
            )
        else:
            payload = {
                "amount": amount_paise,
                "currency": "INR",
                "receipt": f"fmc_comp_{complaint_id}_{comp_id}"[:40],
                "notes": {
                    "flow": "civic_sla_compensation_upi_payout",
                    "complaint_id": complaint_id,
                    "compensation_id": str(comp_id),
                    "masked_upi": masked,
                },
            }
            resp = requests.post(
                f"{RAZORPAY_API_BASE}/orders",
                json=payload,
                auth=(key_id, key_secret),
                timeout=12,
            )

        data = {}
        try:
            data = resp.json()
        except ValueError:
            data = {}

        if 200 <= resp.status_code < 300 and data.get("id"):
            payment_url = None
            if not account_number:
                try:
                    pl_resp = requests.post(
                        f"{RAZORPAY_API_BASE}/payment_links",
                        json={
                            "amount": amount_paise,
                            "currency": "INR",
                            "description": f"FixMyCity SLA Compensation #{complaint_id}",
                            "notes": {"complaint_id": complaint_id, "masked_upi": masked},
                        },
                        auth=(key_id, key_secret),
                        timeout=8,
                    )
                    if 200 <= pl_resp.status_code < 300:
                        payment_url = pl_resp.json().get("short_url")
                except Exception:
                    payment_url = None

            return PayoutResult(
                success=True,
                payout_id=str(data["id"]),
                gateway="razorpay",
                gateway_status=str(data.get("status") or "created"),
                payment_url=payment_url,
                razorpay_key_id=key_id,
                amount_paise=amount_paise,
            )

        err_msg = (
            (data.get("error") or {}).get("description")
            or data.get("message")
            or f"Payment gateway rejected payout (HTTP {resp.status_code})."
        )
        return PayoutResult(success=False, error=err_msg)
    except requests.RequestException as exc:
        return PayoutResult(
            success=False,
            error=f"Payment gateway network error: {exc.__class__.__name__}",
        )
