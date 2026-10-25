"""Payment provider webhooks. OWNER: BE-MONEY.

Verifies X-Razorpay-Signature (HMAC-SHA256 of the raw body with RAZORPAY_WEBHOOK_SECRET), then
handles payment.captured / order.paid / payment.failed / refund.processed / refund.failed through
the same idempotent code path as POST /consumer/payments/verify. Each event id
(X-Razorpay-Event-Id) is processed once.
"""

from typing import Optional

from fastapi import APIRouter, Depends, Header, Request
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_db
from app.schemas.common import OkResponse
from app.services import payments as payment_service

router = APIRouter()


@router.post("/razorpay", response_model=OkResponse)
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(default=None),
    x_razorpay_event_id: Optional[str] = Header(default=None),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    raw = await request.body()
    await payment_service.handle_webhook(db, raw, x_razorpay_signature, x_razorpay_event_id)
    return OkResponse()
