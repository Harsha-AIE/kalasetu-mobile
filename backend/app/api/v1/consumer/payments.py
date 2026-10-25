"""Cart quote, checkout and payment verification (C7, C8, C9, W6). OWNER: BE-MONEY.

All logic lives in app/services/payments.py (Razorpay adapter, atomic reservations, idempotent
finalize) and app/services/orders.py (order creation).
"""

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_consumer
from app.core.database import get_db
from app.schemas.order import CheckoutInput, CheckoutQuoteInput, CheckoutSession, Payment, PaymentResult, PaymentVerifyInput, Quote
from app.services import payments as payment_service

router = APIRouter()


@router.post("/checkout/quote", response_model=Quote, summary="C7 cart totals")
async def quote(payload: CheckoutQuoteInput, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    result, _ = await payment_service.build_quote(db, consumer, payload.artworkIds)
    return result


@router.post("/checkout", response_model=CheckoutSession, summary="C8 start payment")
async def checkout(payload: CheckoutInput, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await payment_service.create_checkout(db, consumer, payload)


@router.post("/payments/verify", response_model=PaymentResult, summary="C8 -> C9 confirm payment, create orders")
async def verify_payment(payload: PaymentVerifyInput, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await payment_service.verify_payment(db, consumer, payload)


@router.post("/payments/{payment_id}/cancel", response_model=Payment, summary="User closed the payment sheet")
async def cancel_payment(payment_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await payment_service.cancel_payment(db, consumer, payment_id)


@router.get("/payments/{payment_id}", response_model=Payment)
async def get_payment(payment_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    return payment_service.payment_view(await payment_service.get_buyer_payment(db, consumer, payment_id))
