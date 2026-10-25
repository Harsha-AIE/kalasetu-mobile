"""Public website endpoints: waitlist, banners, FAQs, landing stats, order lookup and contact form.

- POST /waitlist is idempotent per (email, type): a repeat returns alreadyJoined=true (200).
- GET /orders/lookup needs the order code AND the buyer's phone (last 4 digits are enough) so
  order status can't be enumerated; "no order" and "wrong phone" give the same 404.
- POST /support/contact creates a guest ticket (requesterType guest).
- Write endpoints and the lookup are rate-limited per IP.
"""

import secrets
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request, Response, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.api.deps import client_ip
from app.core.database import get_db
from app.core.errors import AppError
from app.models.base import to_object_id, utcnow
from app.schemas.content import Banner, BannerPlacement, Faq, FaqAudience, PublicStats, WaitlistInput, WaitlistJoined, WaitlistStats
from app.schemas.order import ORDER_STATUS_LABELS
from app.schemas.support import GuestContactInput, SupportTicket
from app.schemas.views import OrderLookup
from app.services import ledger
from app.services import orders as order_service
from app.services import rate_limit
from app.services.admin_views import banner_view, demo_baseline, faq_view, fmt_day, ticket_view
from app.services.audit import audit
from app.services.ids import next_ticket_code
from app.services.settings import get_settings
from app.services.site_queries import waitlist_stats as compute_waitlist_stats

router = APIRouter()

SUBJECTS = {
    "damage": "Damage in transit",
    "pickup_delay": "Pickup delay",
    "payout": "Payout question",
    "address_change": "Change delivery address",
    "certificate": "Certificate",
    "order": "Order question",
    "find_request": "Find an artwork",
    "artist_question": "Question about an artwork",
    "other": "General question",
}

LOOKUP_MESSAGES = {
    "placed": "Your payment is safe with KalaSetu. The artist is preparing your artwork for pickup.",
    "pickup_scheduled": "Your payment is safe with KalaSetu. Our logistics partner is collecting the artwork from the artist.",
    "ready_for_pickup": "Your payment is safe with KalaSetu. The artwork is packed and waiting for pickup.",
    "in_transit": "Your artwork is on its way. Your money stays with KalaSetu until it is delivered.",
    "out_for_delivery": "Your artwork is out for delivery today. Your money stays with KalaSetu until it is delivered.",
    "completed": "Delivered and complete. The artist has been or will soon be paid.",
    "damage_claim": "Your damage report is with our team. The artist's payment is frozen until we decide.",
    "cancelled": "This order was cancelled. Any refund goes back to your original payment method.",
}


def _digits(value: Optional[str]) -> str:
    return "".join(ch for ch in (value or "") if ch.isdigit())


@router.post("/waitlist", response_model=WaitlistJoined, status_code=status.HTTP_201_CREATED)
async def join_waitlist(payload: WaitlistInput, request: Request, response: Response, db: AsyncIOMotorDatabase = Depends(get_db)):
    rate_limit.check("waitlist", client_ip(request) or "", limit=10, window_seconds=600)
    email = payload.email.lower().strip()
    now = utcnow()
    doc = {
        **payload.model_dump(),
        "email": email,
        "name": payload.name.strip(),
        "phone": _digits(payload.phone)[-10:] or None,
        "status": "new",
        "createdAt": now,
        "updatedAt": now,
        "ip": client_ip(request),
    }
    try:
        await db.waitlist.insert_one(doc)
    except DuplicateKeyError:
        response.status_code = status.HTTP_200_OK
        return WaitlistJoined(alreadyJoined=True)
    return WaitlistJoined()


@router.get("/waitlist/stats", response_model=WaitlistStats)
async def waitlist_stats(db: AsyncIOMotorDatabase = Depends(get_db)):
    return await compute_waitlist_stats(db)


@router.get("/stats", response_model=PublicStats)
async def public_stats(db: AsyncIOMotorDatabase = Depends(get_db)):
    base = (await demo_baseline(db)).get("kpis") or {}
    return PublicStats(
        liveArtworks=await db.artworks.count_documents({"status": "live"}) + int(base.get("liveArtworks") or 0),
        verifiedArtists=await db.users.count_documents({"role": "artist", "status": {"$ne": "suspended"}, "artistProfile.verification.status": "verified"}) + int(base.get("verifiedArtists") or 0),
        artForms=await db.categories.count_documents({"kind": "art_form", "visible": True}),
        waitlist=await compute_waitlist_stats(db),
    )


@router.get("/banners", response_model=list[Banner], summary="Live banners only")
async def live_banners(placement: Optional[BannerPlacement] = None, db: AsyncIOMotorDatabase = Depends(get_db)):
    now = utcnow()
    query: dict = {
        "status": "live",
        "$and": [
            {"$or": [{"startsAt": None}, {"startsAt": {"$lte": now}}]},
            {"$or": [{"endsAt": None}, {"endsAt": {"$gt": now}}]},
        ],
    }
    if placement:
        query["placement"] = placement
    docs = await db.banners.find(query).sort("publishedAt", -1).to_list(50)
    return [banner_view(d).model_copy(update={"publishedBy": None}) for d in docs]


@router.get("/faqs", response_model=list[Faq], summary="Visible FAQs, ordered")
async def list_faqs(audience: Optional[FaqAudience] = None, db: AsyncIOMotorDatabase = Depends(get_db)):
    query: dict = {"visible": True}
    if audience and audience != "all":
        query["audience"] = {"$in": [audience, "all"]}
    docs = await db.faqs.find(query).sort([("category", 1), ("order", 1)]).to_list(500)
    return [faq_view(d) for d in docs]


@router.get("/orders/lookup", response_model=OrderLookup, summary="W8 'Where is my money?'")
async def lookup_order(
    request: Request,
    code: str = Query(min_length=4, max_length=20),
    phone: str = Query(min_length=4, max_length=15, description="Buyer phone or its last 4 digits"),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    rate_limit.check("order_lookup", client_ip(request) or "", limit=20, window_seconds=600)
    no_match = AppError(404, "not_found", "We couldn't find an order with that number and phone. Check both and try again.")
    given = _digits(phone)
    order = await db.orders.find_one({"code": code.strip().upper()})
    if not order or len(given) < 4:
        raise no_match
    phones = {_digits(order.get("buyerPhone")), _digits((order.get("shippingAddress") or {}).get("phone"))}
    buyer = await db.users.find_one({"_id": to_object_id(order.get("buyerId"))}, {"phone": 1}) if order.get("buyerId") else None
    phones.add(_digits((buyer or {}).get("phone")))
    if not any(p and p.endswith(given[-10:] if len(given) >= 10 else given) for p in phones):
        raise no_match
    order = await order_service.refresh_due(db, order)
    entry = await ledger.entry_for_order(db, str(order["_id"]))
    chip = order_service.order_money_chip(order, entry)
    st = order["status"]
    message = LOOKUP_MESSAGES.get(st, "")
    if st == "delivered":
        hours = (await get_settings(db)).damageWindowHours
        message = f"Delivered. Report any transit damage with photos within {hours} hours of delivery."
        if entry and entry.get("holdUntil"):
            message += f" Your payment reaches the artist after {fmt_day(entry['holdUntil'])}."
    return OrderLookup(
        code=order["code"],
        artworkTitle=(order.get("artwork") or {}).get("title", ""),
        status=st,
        statusLabel=ORDER_STATUS_LABELS.get(st, st),
        moneyChip=chip,
        amount=int((order.get("pricing") or {}).get("total") or 0),
        placedAt=order["createdAt"],
        expectedDeliveryAt=order.get("expectedDeliveryAt"),
        deliveredAt=order.get("deliveredAt"),
        message=message,
    )


@router.post("/support/contact", response_model=SupportTicket, status_code=status.HTTP_201_CREATED)
async def contact_support(payload: GuestContactInput, request: Request, db: AsyncIOMotorDatabase = Depends(get_db)):
    rate_limit.check("contact", client_ip(request) or "", limit=5, window_seconds=600)
    now = utcnow()
    name = payload.name.strip()
    order_code = payload.orderCode.strip().upper() if payload.orderCode else None
    subject = SUBJECTS.get(payload.category, "General question") + (f" ({order_code})" if order_code else "")
    doc = {
        "code": await next_ticket_code(db),
        "requesterType": "guest",
        "requesterId": None,
        "requesterName": name,
        "requesterCity": None,
        "contactEmail": payload.email.lower(),
        "contactPhone": _digits(payload.phone)[-10:] or None,
        "category": payload.category,
        "subject": subject,
        "orderId": None,  # never linked from an unauthenticated form; support matches it by code
        "orderCode": order_code,
        "priority": "urgent" if payload.category == "damage" else "normal",
        "status": "open",
        "assignedToId": None,
        "assignedToName": None,
        "claimId": None,
        "messages": [{"id": secrets.token_hex(8), "authorType": "requester", "authorName": name, "body": payload.message, "attachments": [], "internal": False, "at": now}],
        "lastMessageAt": now,
        "createdAt": now,
        "updatedAt": now,
        "ip": client_ip(request),
    }
    await db.support_tickets.insert_one(doc)
    await audit(db, actor=None, action="ticket.guest_create", area="Support", entity=("ticket", doc["_id"]),
                summary=f"Website contact form opened {doc['code']} ({subject})", ip=client_ip(request))
    return ticket_view(doc, include_internal=False)
