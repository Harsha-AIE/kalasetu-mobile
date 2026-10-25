"""Checkout, payments and the Razorpay adapter. OWNER: BE-MONEY.

Flow (one order per original, quantity always 1):
  quote()            price each artwork with services.money; unavailable lines are flagged, not errors
  create_checkout()  reserve every artwork atomically for RESERVATION_MINUTES, insert a `payments`
                     doc (status created) with the address + pricing snapshot, create the provider order
  verify_payment()   check the signature (mock: any "mock_pay_..." id + non-empty signature), then
                     finalize_payment()
  finalize_payment() idempotent: payment -> paid, then services.orders.create_orders_from_payment()
                     sells each artwork and creates its order + ledger entry. A line whose artwork was
                     sold to someone else meanwhile (late payment after the reservation expired) is
                     refunded instead of ordered. The webhook and /dev/payments/{id}/succeed use the
                     same function, so the order can never be created twice.
  cancel_payment()   sheet closed: payment cancelled, reservations released
  refund()           used by order cancellation and approved damage claims

RAZORPAY_MODE=mock simulates create/verify/refund. RAZORPAY_MODE=live calls the Razorpay REST API
(orders, refunds) and checks HMAC-SHA256 signatures with RAZORPAY_KEY_SECRET (payments) and
RAZORPAY_WEBHOOK_SECRET (webhooks).
"""

import asyncio
import hashlib
import hmac
import json
import logging
import secrets
from datetime import timedelta
from typing import Any, Mapping, Optional

import httpx
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument

from app.core.config import settings as env
from app.core.errors import AppError, bad_request, conflict, not_found
from app.models.base import id_or_code_filter, to_object_id, utcnow
from app.schemas.order import (
    CheckoutInput,
    CheckoutSession,
    Payment,
    PaymentPrefill,
    PaymentResult,
    PaymentVerifyInput,
    Quote,
    QuoteLine,
)
from app.services import money
from app.services.audit import audit
from app.services.settings import get_settings
from app.services.users import first_name

logger = logging.getLogger(__name__)

RESERVATION_MINUTES = 15
RAZORPAY_API = "https://api.razorpay.com/v1"
OPEN_STATUSES = ("created", "cancelled", "failed")  # a capture can still arrive for these
_METHODS = {"upi": "upi", "card": "card", "netbanking": "netbanking"}


# ---- Provider adapter ----------------------------------------------------------------------


class RazorpayAdapter:
    """Thin wrapper over the Razorpay REST API, with a mock mode for development."""

    def __init__(self) -> None:
        self.mode = env.RAZORPAY_MODE
        self.key_id = env.RAZORPAY_KEY_ID
        self._secret = env.RAZORPAY_KEY_SECRET
        self._webhook_secret = env.RAZORPAY_WEBHOOK_SECRET

    @property
    def provider(self) -> str:
        return "razorpay" if self.mode == "live" else "mock"

    async def _post(self, path: str, body: dict) -> dict:
        try:
            async with httpx.AsyncClient(timeout=15, auth=(self.key_id, self._secret)) as client:
                resp = await client.post(f"{RAZORPAY_API}{path}", json=body)
        except httpx.HTTPError as exc:
            logger.warning("Razorpay %s failed: %s", path, exc)
            raise AppError(502, "payment_provider_error", "The payment service is not reachable. Please try again.")
        if resp.status_code >= 400:
            logger.warning("Razorpay %s returned %s: %s", path, resp.status_code, resp.text[:500])
            raise AppError(502, "payment_provider_error", "The payment service refused the request. Please try again.")
        return resp.json()

    async def create_order(self, payment_id: str, amount: int) -> str:
        if self.mode != "live":
            return f"mock_order_{payment_id}"
        data = await self._post(
            "/orders",
            {"amount": money.to_paise(amount), "currency": "INR", "receipt": payment_id, "notes": {"paymentId": payment_id}},
        )
        return data["id"]

    def verify_signature(self, provider_order_id: str, provider_payment_id: str, signature: str) -> bool:
        if self.mode != "live":
            return provider_payment_id.startswith("mock_pay_") and bool(signature.strip())
        expected = hmac.new(self._secret.encode(), f"{provider_order_id}|{provider_payment_id}".encode(), hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature)

    def verify_webhook(self, raw_body: bytes, signature: Optional[str]) -> bool:
        if not self._webhook_secret or not signature:
            return False
        expected = hmac.new(self._webhook_secret.encode(), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature)

    async def refund(self, provider_payment_id: Optional[str], amount: int, notes: dict) -> dict:
        """Returns {"id", "status": "processed"|"pending"}."""
        if self.mode != "live" or not provider_payment_id or provider_payment_id.startswith("mock_"):
            return {"id": f"mock_rfnd_{secrets.token_hex(6)}", "status": "processed"}
        data = await self._post(f"/payments/{provider_payment_id}/refund", {"amount": money.to_paise(amount), "notes": notes})
        return {"id": data.get("id"), "status": "processed" if data.get("status") == "processed" else "pending"}


def get_adapter() -> RazorpayAdapter:
    return RazorpayAdapter()


# ---- Views ---------------------------------------------------------------------------------


def payment_view(doc: dict) -> Payment:
    return Payment(
        id=str(doc["_id"]),
        buyerId=str(doc["buyerId"]),
        artworkIds=doc.get("artworkIds") or [],
        orderIds=doc.get("orderIds") or [],
        amount=doc["amount"],
        currency=doc.get("currency", "INR"),
        provider=doc.get("provider", "mock"),
        providerOrderId=doc.get("providerOrderId"),
        providerPaymentId=doc.get("providerPaymentId"),
        method=doc.get("method"),
        status=doc["status"],
        refundedAmount=int(doc.get("refundedAmount") or 0),
        createdAt=doc["createdAt"],
        paidAt=doc.get("paidAt"),
    )


async def get_payment_doc(db: AsyncIOMotorDatabase, payment_id: str) -> dict:
    oid = to_object_id(payment_id)
    doc = await db.payments.find_one({"_id": oid}) if oid else None
    if not doc:
        raise not_found("Payment")
    return doc


async def get_buyer_payment(db: AsyncIOMotorDatabase, buyer: dict, payment_id: str) -> dict:
    doc = await get_payment_doc(db, payment_id)
    if str(doc["buyerId"]) != str(buyer["_id"]):
        raise not_found("Payment")
    return doc


# ---- Quote ---------------------------------------------------------------------------------


def artwork_image(artwork: dict) -> Optional[str]:
    photos = artwork.get("photos") or []
    front = next((p for p in photos if p.get("role") == "front"), None)
    if front:
        return front.get("url")
    if photos:
        return photos[0].get("url")
    return artwork.get("imageUrl")


async def _load_artworks(db: AsyncIOMotorDatabase, artwork_ids: list[str]) -> list[tuple[str, Optional[dict]]]:
    seen: set[str] = set()
    out: list[tuple[str, Optional[dict]]] = []
    for raw in artwork_ids:
        doc = await db.artworks.find_one(id_or_code_filter(raw, "code", "slug"))
        key = str(doc["_id"]) if doc else raw
        if key in seen:  # one line per original: duplicates collapse
            continue
        seen.add(key)
        out.append((raw, doc))
    return out


def _unavailable_reason(artwork: Optional[dict], buyer_id: str) -> Optional[str]:
    if not artwork:
        return "not_found"
    if artwork.get("status") == "sold":
        return "sold"
    if artwork.get("status") != "live" or artwork.get("price") is None:
        return "not_live"
    until = artwork.get("reservedUntil")
    if until and until > utcnow() and artwork.get("reservedByBuyer") != buyer_id:
        return "reserved"
    return None


async def build_quote(db: AsyncIOMotorDatabase, buyer: dict, artwork_ids: list[str]) -> tuple[Quote, list[dict]]:
    """Returns the Quote and, for the available lines, the internal snapshot used by checkout."""
    s = await get_settings(db)
    buyer_id = str(buyer["_id"])
    lines: list[QuoteLine] = []
    snapshots: list[dict] = []
    artwork_total = gst_total = shipping_total = 0
    for raw, art in await _load_artworks(db, artwork_ids):
        reason = _unavailable_reason(art, buyer_id)
        if not art:
            lines.append(
                QuoteLine(
                    artworkId=raw, title="Artwork not found", artistName="",
                    pricing={"buyerPrice": 0, "gstIncluded": 0, "shippingMode": "included", "shippingFee": 0, "total": 0},
                    available=False, unavailableReason=reason,
                )
            )
            continue
        breakdown = money.artwork_breakdown(art, s)
        if breakdown is None:
            breakdown = money.price_breakdown(0, art.get("shippingMode") or "included", art.get("widthIn"), art.get("heightIn"), s)
            reason = reason or "not_live"
        pricing = money.buyer_pricing(breakdown, art.get("previousPrice"), s)
        lines.append(
            QuoteLine(
                artworkId=str(art["_id"]),
                title=art.get("title") or "",
                artistName=art.get("artistName") or "",
                imageUrl=artwork_image(art),
                pricing=pricing,
                available=reason is None,
                unavailableReason=reason,
            )
        )
        if reason is None:
            artwork_total += breakdown.buyerPrice
            gst_total += breakdown.gst
            shipping_total += breakdown.shippingFee
            snapshots.append({"artworkId": str(art["_id"]), "artworkCode": art.get("code"), "breakdown": breakdown.model_dump()})
    quote = Quote(
        lines=lines,
        artworkTotal=artwork_total,
        gstIncluded=gst_total,
        shippingTotal=shipping_total,
        total=artwork_total + shipping_total,
    )
    return quote, snapshots


# ---- Reservations --------------------------------------------------------------------------


async def _reserve(db: AsyncIOMotorDatabase, artwork_id: str, payment_id: str, buyer_id: str, until) -> bool:
    """Atomic: succeeds only for a live artwork with no live reservation by another payment."""
    now = utcnow()
    res = await db.artworks.update_one(
        {
            "_id": ObjectId(artwork_id),
            "status": "live",
            "$or": [{"reservedUntil": None}, {"reservedUntil": {"$lte": now}}, {"reservedBy": payment_id}],
        },
        {"$set": {"reservedBy": payment_id, "reservedByBuyer": buyer_id, "reservedUntil": until}},
    )
    return res.matched_count == 1


async def release_reservations(db: AsyncIOMotorDatabase, payment_id: str) -> int:
    res = await db.artworks.update_many(
        {"reservedBy": payment_id},
        {"$unset": {"reservedBy": "", "reservedByBuyer": "", "reservedUntil": ""}},
    )
    return res.modified_count


# ---- Checkout ------------------------------------------------------------------------------


def _shipping_address(buyer: dict, payload: CheckoutInput) -> dict:
    if payload.addressId:
        addr = next((a for a in buyer.get("addresses") or [] if str(a.get("id")) == payload.addressId), None)
        if not addr:
            raise bad_request("That delivery address was not found.", code="address_not_found")
    else:
        addr = payload.address.model_dump()  # type: ignore[union-attr]
    keys = ("fullName", "phone", "line1", "line2", "area", "city", "state", "pincode")
    return {k: addr.get(k) for k in keys}


async def create_checkout(db: AsyncIOMotorDatabase, buyer: dict, payload: CheckoutInput) -> CheckoutSession:
    buyer_id = str(buyer["_id"])
    address = _shipping_address(buyer, payload)
    quote, snapshots = await build_quote(db, buyer, payload.artworkIds)
    unavailable = [line for line in quote.lines if not line.available]
    if unavailable:
        raise AppError(
            409,
            "artwork_unavailable",
            "Some pieces in your cart are no longer available.",
            [{"field": line.artworkId, "message": line.unavailableReason or "unavailable"} for line in unavailable],
        )

    artwork_ids = [snap["artworkId"] for snap in snapshots]
    # The buyer's own earlier unfinished checkouts for these pieces are abandoned: release them first.
    async for old in db.payments.find({"buyerId": buyer_id, "status": "created", "artworkIds": {"$in": artwork_ids}}):
        await _cancel(db, old, buyer, note="Replaced by a new checkout")

    now = utcnow()
    expires = now + timedelta(minutes=RESERVATION_MINUTES)
    adapter = get_adapter()
    doc: dict[str, Any] = {
        "buyerId": buyer_id,
        "buyerName": buyer.get("name") or address["fullName"],
        "buyerFirstName": first_name(buyer.get("name") or address["fullName"]),
        "buyerCity": address["city"],
        "buyerPhone": address.get("phone") or buyer.get("phone"),
        "artworkIds": artwork_ids,
        "lines": snapshots,
        "orderIds": [],
        "amount": quote.total,
        "currency": "INR",
        "provider": adapter.provider,
        "providerOrderId": None,
        "providerPaymentId": None,
        "method": payload.paymentMethod,
        "status": "created",
        "refundedAmount": 0,
        "refundedLines": [],
        "refunds": [],
        "shippingAddress": address,
        "quote": quote.model_dump(),
        "expiresAt": expires,
        "createdAt": now,
        "updatedAt": now,
    }
    inserted = await db.payments.insert_one(doc)
    pid = str(inserted.inserted_id)

    reserved: list[str] = []
    for art_id in artwork_ids:
        if not await _reserve(db, art_id, pid, buyer_id, expires):
            await release_reservations(db, pid)
            await db.payments.update_one({"_id": inserted.inserted_id}, {"$set": {"status": "cancelled", "updatedAt": utcnow(), "cancelNote": "reservation_failed"}})
            raise AppError(409, "artwork_unavailable", "Someone else is buying one of these pieces right now.", [{"field": art_id, "message": "reserved"}])
        reserved.append(art_id)

    try:
        provider_order_id = await adapter.create_order(pid, quote.total)
    except AppError:
        await release_reservations(db, pid)
        await db.payments.update_one({"_id": inserted.inserted_id}, {"$set": {"status": "failed", "updatedAt": utcnow()}})
        raise
    await db.payments.update_one({"_id": inserted.inserted_id}, {"$set": {"providerOrderId": provider_order_id}})

    return CheckoutSession(
        paymentId=pid,
        provider=adapter.provider,
        razorpayKeyId=adapter.key_id or None if adapter.provider == "razorpay" else None,
        razorpayOrderId=provider_order_id,
        amount=quote.total,
        amountPaise=money.to_paise(quote.total),
        expiresAt=expires,
        quote=quote,
        prefill=PaymentPrefill(name=doc["buyerName"], contact=doc["buyerPhone"], email=buyer.get("email")),
    )


async def _cancel(db: AsyncIOMotorDatabase, pay: dict, actor: Optional[Mapping[str, Any]], note: str) -> dict:
    updated = await db.payments.find_one_and_update(
        {"_id": pay["_id"], "status": "created"},
        {"$set": {"status": "cancelled", "cancelledAt": utcnow(), "cancelNote": note, "updatedAt": utcnow()}},
        return_document=ReturnDocument.AFTER,
    )
    if updated:
        await release_reservations(db, str(pay["_id"]))
        await audit(db, actor=actor, action="payment.cancel", area="Payments", entity=("payment", pay["_id"]),
                    summary=f"Payment {pay['_id']} cancelled ({note})", before={"status": "created"}, after={"status": "cancelled"})
        return updated
    return await db.payments.find_one({"_id": pay["_id"]}) or pay


async def cancel_payment(db: AsyncIOMotorDatabase, buyer: dict, payment_id: str) -> Payment:
    pay = await get_buyer_payment(db, buyer, payment_id)
    return payment_view(await _cancel(db, pay, buyer, note="Payment sheet closed"))


# ---- Verify / finalize ---------------------------------------------------------------------


async def verify_payment(db: AsyncIOMotorDatabase, buyer: dict, payload: PaymentVerifyInput) -> PaymentResult:
    from app.services import orders as order_service

    pay = await get_buyer_payment(db, buyer, payload.paymentId)
    if payload.razorpayOrderId != pay.get("providerOrderId"):
        raise bad_request("This payment does not match the checkout.", code="payment_verification_failed")
    if pay.get("providerPaymentId") and pay["providerPaymentId"] != payload.razorpayPaymentId and pay["status"] != "created":
        raise conflict("This checkout was already paid with a different payment.", code="payment_already_completed")
    if not get_adapter().verify_signature(payload.razorpayOrderId, payload.razorpayPaymentId, payload.razorpaySignature):
        raise bad_request("We could not verify this payment. If money was taken it will be refunded.", code="payment_verification_failed")
    pay, orders = await finalize_payment(db, str(pay["_id"]), provider_payment_id=payload.razorpayPaymentId, source="verify", actor=buyer)
    views = [await order_service.consumer_order_view(db, o) for o in orders]
    return PaymentResult(payment=payment_view(pay), orders=views)


async def finalize_payment(
    db: AsyncIOMotorDatabase,
    payment_id: str,
    *,
    provider_payment_id: Optional[str] = None,
    method: Optional[str] = None,
    source: str = "verify",
    actor: Optional[Mapping[str, Any]] = None,
) -> tuple[dict, list[dict]]:
    """Mark the payment paid and create its orders. Safe to call any number of times, concurrently,
    from verify, the webhook or /dev. Returns (payment doc, order docs)."""
    from app.services import orders as order_service

    pay = await get_payment_doc(db, payment_id)
    if pay["status"] in OPEN_STATUSES:
        now = utcnow()
        updates: dict[str, Any] = {
            "status": "paid",
            "paidAt": now,
            "paidVia": source,
            "providerPaymentId": provider_payment_id or pay.get("providerPaymentId") or f"mock_pay_{secrets.token_hex(6)}",
            "updatedAt": now,
        }
        if method in _METHODS:
            updates["method"] = method
        won = await db.payments.find_one_and_update(
            {"_id": pay["_id"], "status": pay["status"]}, {"$set": updates}, return_document=ReturnDocument.AFTER
        )
        if won:
            pay = won
            await audit(db, actor=actor, action="payment.paid", area="Payments", entity=("payment", pay["_id"]),
                        summary=f"Payment {money.format_inr(pay['amount'])} received ({source})",
                        before={"status": "created"}, after={"status": "paid", "providerPaymentId": pay["providerPaymentId"]})
        else:
            pay = await get_payment_doc(db, payment_id)
            # Another caller is finishing it; give it a moment so both callers return the same orders.
            for _ in range(10):
                if pay.get("ordersCreatedAt"):
                    break
                await asyncio.sleep(0.2)
                pay = await get_payment_doc(db, payment_id)
    if pay["status"] not in ("paid", "refunded", "partially_refunded"):
        raise conflict(f"This payment is {pay['status']}.", code="payment_not_payable")
    orders = await order_service.create_orders_from_payment(db, pay)
    return await get_payment_doc(db, payment_id), orders


async def mark_failed(db: AsyncIOMotorDatabase, pay: dict, reason: str) -> dict:
    updated = await db.payments.find_one_and_update(
        {"_id": pay["_id"], "status": "created"},
        {"$set": {"status": "failed", "failReason": reason, "updatedAt": utcnow()}},
        return_document=ReturnDocument.AFTER,
    )
    if updated:
        await release_reservations(db, str(pay["_id"]))
        await audit(db, actor=None, action="payment.failed", area="Payments", entity=("payment", pay["_id"]),
                    summary=f"Payment failed: {reason}", before={"status": "created"}, after={"status": "failed"})
        return updated
    return pay


# ---- Refunds -------------------------------------------------------------------------------


async def refund(
    db: AsyncIOMotorDatabase,
    payment_id: str,
    amount: int,
    *,
    reason: str,
    order_id: Optional[str] = None,
    line_artwork_id: Optional[str] = None,
    actor: Optional[Mapping[str, Any]] = None,
) -> dict:
    """Refund part or all of a payment. Idempotent per order (order_id) or per unsold line
    (line_artwork_id): a second call for the same key returns the first refund."""
    pay = await get_payment_doc(db, payment_id)
    key = f"order:{order_id}" if order_id else f"line:{line_artwork_id}" if line_artwork_id else f"manual:{secrets.token_hex(4)}"
    existing = next((r for r in pay.get("refunds") or [] if r.get("key") == key), None)
    if existing:
        return existing
    already = int(pay.get("refundedAmount") or 0)
    if amount <= 0 or already + amount > int(pay["amount"]):
        raise bad_request("Refund amount is more than what is left on this payment.", code="refund_exceeds_payment")
    entry = {"key": key, "amount": int(amount), "reason": reason, "orderId": order_id, "status": "pending", "providerRefundId": None, "createdAt": utcnow()}
    # Claim the refund slot atomically so concurrent callers can't refund twice.
    claimed = await db.payments.update_one(
        {"_id": pay["_id"], "refunds.key": {"$ne": key}, "refundedAmount": already},
        {"$push": {"refunds": entry}, "$inc": {"refundedAmount": int(amount)}, "$set": {"updatedAt": utcnow()}},
    )
    if claimed.matched_count == 0:
        pay = await get_payment_doc(db, payment_id)
        existing = next((r for r in pay.get("refunds") or [] if r.get("key") == key), None)
        if existing:
            return existing
        return await refund(db, payment_id, amount, reason=reason, order_id=order_id, line_artwork_id=line_artwork_id, actor=actor)
    try:
        result = await get_adapter().refund(pay.get("providerPaymentId"), amount, {"paymentId": payment_id, "reason": reason[:200]})
        entry["status"] = result["status"]
        entry["providerRefundId"] = result["id"]
    except AppError as exc:
        entry["status"] = "failed"
        logger.warning("Refund for payment %s failed: %s", payment_id, exc.message)
    pay = await get_payment_doc(db, payment_id)
    refunded = int(pay.get("refundedAmount") or 0)
    status = "refunded" if refunded >= int(pay["amount"]) else "partially_refunded"
    await db.payments.update_one(
        {"_id": pay["_id"], "refunds.key": key},
        {"$set": {"refunds.$.status": entry["status"], "refunds.$.providerRefundId": entry["providerRefundId"], "status": status, "updatedAt": utcnow()}},
    )
    await audit(db, actor=actor, action="payment.refund", area="Payments", entity=("payment", pay["_id"]),
                summary=f"Refund {money.format_inr(amount)} on payment {payment_id}: {reason}",
                after={"amount": amount, "status": entry["status"], "orderId": order_id})
    return entry


# ---- Webhook -------------------------------------------------------------------------------


async def handle_webhook(db: AsyncIOMotorDatabase, raw_body: bytes, signature: Optional[str], event_id: Optional[str]) -> None:
    adapter = get_adapter()
    if not adapter.verify_webhook(raw_body, signature):
        raise bad_request("Invalid webhook signature.", code="invalid_signature")
    try:
        event = json.loads(raw_body)
    except ValueError:
        raise bad_request("Invalid JSON.", code="invalid_payload")
    name = event.get("event")
    event_key = event_id or hashlib.sha256(raw_body).hexdigest()
    # Idempotency: each event id is processed once.
    seen = await db.webhook_events.find_one({"_id": event_key})
    if seen and seen.get("done"):
        return
    await db.webhook_events.update_one({"_id": event_key}, {"$setOnInsert": {"event": name, "receivedAt": utcnow(), "done": False}}, upsert=True)

    payload = event.get("payload") or {}
    pay_entity = (payload.get("payment") or {}).get("entity") or {}
    if name in ("payment.captured", "order.paid", "payment.failed"):
        order_id = pay_entity.get("order_id") or ((payload.get("order") or {}).get("entity") or {}).get("id")
        pay = await db.payments.find_one({"providerOrderId": order_id}) if order_id else None
        if pay:
            if name == "payment.failed":
                await mark_failed(db, pay, pay_entity.get("error_description") or "payment failed")
            else:
                await finalize_payment(db, str(pay["_id"]), provider_payment_id=pay_entity.get("id"), method=pay_entity.get("method"), source="webhook")
        else:
            logger.info("Webhook %s for unknown order %s", name, order_id)
    elif name in ("refund.processed", "refund.failed"):
        ref = (payload.get("refund") or {}).get("entity") or {}
        status = "processed" if name == "refund.processed" else "failed"
        await db.payments.update_one({"refunds.providerRefundId": ref.get("id")}, {"$set": {"refunds.$.status": status, "updatedAt": utcnow()}})
        await db.damage_claims.update_one(
            {"refund.providerRefundId": ref.get("id")},
            {"$set": {"refund.status": status, "refund.processedAt": utcnow() if status == "processed" else None}},
        )
    await db.webhook_events.update_one({"_id": event_key}, {"$set": {"done": True, "doneAt": utcnow()}})
