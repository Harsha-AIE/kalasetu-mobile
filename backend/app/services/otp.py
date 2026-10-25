"""Phone OTP behind a provider adapter.

OTP_MODE=test      fixed code 123456 for any number; nothing is sent.
OTP_MODE=combirds  random 6-digit code sent by SMS through the Combirds (edumarc) API.

Codes are stored hashed in `otp_codes`, expire after OTP_EXPIRE_SECONDS, allow
OTP_MAX_ATTEMPTS wrong tries, and sends are limited per phone per hour.
"""

import logging
import re
import secrets
from datetime import timedelta
from typing import Protocol

import httpx
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.errors import AppError, bad_request, rate_limited
from app.core.security import keyed_hash
from app.models.base import utcnow

logger = logging.getLogger(__name__)

TEST_CODE = "123456"


def normalize_phone(raw: str) -> str:
    """'+91 98765 43210', '9876543210', '919876543210' -> '+919876543210'."""
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not re.fullmatch(r"[6-9]\d{9}", digits):
        raise bad_request("Enter a valid 10-digit Indian mobile number.", code="invalid_phone")
    return f"+91{digits}"


def mask_phone(phone: str) -> str:
    """'+919876543210' -> '98765 4••••'."""
    digits = phone[-10:]
    return f"{digits[:5]} {digits[5]}••••"


class OtpProvider(Protocol):
    name: str

    async def send(self, phone: str, code: str) -> None: ...


class TestOtpProvider:
    name = "test"

    async def send(self, phone: str, code: str) -> None:
        logger.info("OTP test mode: no SMS sent to %s (use %s).", mask_phone(phone), TEST_CODE)


class CombirdsOtpProvider:
    name = "combirds"

    async def send(self, phone: str, code: str) -> None:
        if not (settings.COMBIRDS_API_KEY and settings.COMBIRDS_SENDER_ID and settings.COMBIRDS_TEMPLATE_ID):
            raise AppError(503, "otp_unavailable", "SMS is not configured. Please try again later.")
        payload = {
            "number": [phone[-10:]],
            "message": settings.COMBIRDS_MESSAGE_TEMPLATE.format(code=code),
            "senderId": settings.COMBIRDS_SENDER_ID,
            "templateId": settings.COMBIRDS_TEMPLATE_ID,
        }
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                response = await client.post(
                    settings.COMBIRDS_BASE_URL, json=payload, headers={"apikey": settings.COMBIRDS_API_KEY}
                )
            response.raise_for_status()
        except httpx.HTTPError:
            logger.exception("Combirds SMS send failed for %s", mask_phone(phone))
            raise AppError(502, "otp_send_failed", "We could not send the code. Please try again.")


def get_provider() -> OtpProvider:
    return CombirdsOtpProvider() if settings.OTP_MODE == "combirds" else TestOtpProvider()


async def request_otp(db: AsyncIOMotorDatabase, phone: str, role: str) -> None:
    now = utcnow()
    recent = await db.otp_codes.count_documents(
        {"phone": phone, "role": role, "createdAt": {"$gte": now - timedelta(hours=1)}}
    )
    if recent >= settings.OTP_MAX_SENDS_PER_HOUR:
        raise rate_limited("Too many codes requested. Please wait a while and try again.")
    last = await db.otp_codes.find_one({"phone": phone, "role": role}, sort=[("createdAt", -1)])
    if last and (now - last["createdAt"]).total_seconds() < settings.OTP_RESEND_SECONDS:
        raise rate_limited("Please wait a few seconds before asking for a new code.", code="otp_resend_too_soon")

    code = TEST_CODE if settings.OTP_MODE == "test" else f"{secrets.randbelow(1_000_000):06d}"
    await get_provider().send(phone, code)
    await db.otp_codes.insert_one(
        {
            "phone": phone,
            "role": role,
            "codeHash": keyed_hash(f"{phone}:{role}:{code}"),
            "attempts": 0,
            "used": False,
            "createdAt": now,
            "expiresAt": now + timedelta(seconds=settings.OTP_EXPIRE_SECONDS),
        }
    )


async def verify_otp(db: AsyncIOMotorDatabase, phone: str, role: str, code: str) -> None:
    """Raise AppError unless the code is valid. Consumes the code on success."""
    if settings.OTP_MODE == "test":
        if code != TEST_CODE:
            raise bad_request("That code does not match. In test mode the code is 123456.", code="otp_invalid")
        await db.otp_codes.update_many({"phone": phone, "role": role, "used": False}, {"$set": {"used": True}})
        return

    now = utcnow()
    record = await db.otp_codes.find_one(
        {"phone": phone, "role": role, "used": False, "expiresAt": {"$gt": now}}, sort=[("createdAt", -1)]
    )
    if not record:
        raise bad_request("The code has expired. Ask for a new one.", code="otp_expired")
    if record["attempts"] >= settings.OTP_MAX_ATTEMPTS:
        raise rate_limited("Too many wrong tries. Ask for a new code.", code="otp_locked")
    if not secrets.compare_digest(record["codeHash"], keyed_hash(f"{phone}:{role}:{code}")):
        await db.otp_codes.update_one({"_id": record["_id"]}, {"$inc": {"attempts": 1}})
        left = settings.OTP_MAX_ATTEMPTS - record["attempts"] - 1
        raise bad_request(
            f"That code does not match. Check the SMS and try again. {max(left, 0)} tries left.",
            code="otp_invalid",
        )
    await db.otp_codes.update_one({"_id": record["_id"]}, {"$set": {"used": True}})
