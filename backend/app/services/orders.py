"""Order lifecycle, damage claims, order views and purchase invoices. OWNER: BE-MONEY.

Admin routers (BE-ADMIN), the artist "ready for pickup" action and /dev shortcuts call these
functions; nothing else writes order status. Functions taking `order_ref` accept an order id or
code (KS-9834).

Flow: placed -> pickup_scheduled -> ready_for_pickup -> in_transit -> out_for_delivery -> delivered -> completed
      side states: damage_claim, cancelled
- Only ops/admin move logistics (advance_status). The artist may only do pickup_scheduled ->
  ready_for_pickup, with the packing checklist complete (mark_ready_for_pickup).
- delivered: deliveredAt, damageWindowEndsAt; ledger.start_hold (holdUntil = deliveredAt + hold days)
- completed: damage window closed with no claim (complete_due_orders job) or a claim rejected
- cancelled (before delivery): refund the buyer, cancel the ledger entry, artwork back to live
- damage claim (buyer, within the window): urgent ticket + claim doc, order -> damage_claim, entry frozen
  approve -> full refund, entry cancelled, order cancelled; reject -> entry unfrozen, order completed
- every change appends to order.timeline (status, at, note, by) and is audited
"""

import hashlib
import secrets
from datetime import datetime, time, timedelta, timezone
from typing import Any, Literal, Mapping, Optional

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.core.errors import bad_request, conflict, forbidden, not_found
from app.models.base import id_or_code_filter, to_object_id, utcnow
from app.schemas.order import (
    ORDER_FLOW,
    ORDER_STATUS_LABELS,
    ArtistOrder,
    ArtistOrderCounts,
    ArtistOrderList,
    ArtistOrderPricing,
    ClaimRef,
    ConsumerOrder,
    ConsumerOrderPricing,
    Invoice,
    InvoiceLine,
    InvoiceParty,
    Order,
    OrderStep,
    PackingUpdate,
    TicketRef,
)
from app.schemas.support import DamageClaim
from app.services import catalog, ids, ledger, money
from app.services import payments as payment_service
from app.services.audit import audit
from app.services.settings import get_settings
from app.services.users import first_name

Actor = Optional[Mapping[str, Any]]
IST = timezone(timedelta(hours=5, minutes=30))

PRE_DELIVERY = ("placed", "pickup_scheduled", "ready_for_pickup", "in_transit", "out_for_delivery")
ARTIST_TABS: dict[str, tuple[str, ...]] = {
    "pickup": ("placed", "pickup_scheduled", "ready_for_pickup"),
    "in_transit": ("in_transit", "out_for_delivery"),
    "completed": ("delivered", "completed"),
    "other": ("damage_claim", "cancelled"),
}
CONSUMER_PAST = ("completed", "cancelled")
MIN_PACKING_PHOTOS = 3


def _by(actor: Actor) -> str:
    return (actor or {}).get("name") or "System"


def _event(status: str, actor: Actor, note: Optional[str], at: Optional[datetime] = None) -> dict:
    return {"status": status, "at": at or utcnow(), "note": note, "by": _by(actor)}


# ---- Lookup --------------------------------------------------------------------------------


async def get_order_doc(db: AsyncIOMotorDatabase, order_ref: str) -> dict:
    doc = await db.orders.find_one(id_or_code_filter(order_ref, "code"))
    if not doc:
        raise not_found("Order")
    return doc


async def get_buyer_order(db: AsyncIOMotorDatabase, buyer: dict, order_ref: str) -> dict:
    doc = await get_order_doc(db, order_ref)
    if str(doc["buyerId"]) != str(buyer["_id"]):
        raise not_found("Order")
    return doc


async def get_artist_order(db: AsyncIOMotorDatabase, artist: dict, order_ref: str) -> dict:
    doc = await get_order_doc(db, order_ref)
    if str(doc["artistId"]) != str(artist["_id"]):
        raise not_found("Order")
    return doc


async def refresh_due(db: AsyncIOMotorDatabase, order: dict) -> dict:
    """Release-on-read for one order: complete it / release its entry if their time has come."""
    if order.get("status") == "delivered":
        await complete_due_orders(db, order_id=str(order["_id"]))
    await ledger.release_due_entries(db, order_id=str(order["_id"]))
    return await db.orders.find_one({"_id": order["_id"]}) or order


# ---- Creation from a verified payment --------------------------------------------------------


def _order_oid(payment_id: str, artwork_id: str) -> ObjectId:
    """Deterministic order _id per (payment, artwork): a second insert is a duplicate-key no-op,
    so an order can never be created twice for the same payment line."""
    return ObjectId(hashlib.sha256(f"order:{payment_id}:{artwork_id}".encode()).digest()[:12])


async def _artist_for(db: AsyncIOMotorDatabase, artwork: dict) -> Optional[dict]:
    raw = artwork.get("artistId")
    oid = to_object_id(raw)
    doc = await db.users.find_one({"_id": oid, "role": "artist"}) if oid else None
    if not doc and raw:
        doc = await db.users.find_one({"artistProfile.slug": raw, "role": "artist"})
    return doc


def _place(artist: Optional[dict]) -> Optional[str]:
    p = (artist or {}).get("artistProfile") or {}
    parts = [x for x in (p.get("village"), p.get("state")) if x]
    return ", ".join(parts) or None


def _default_pickup_window(now: datetime) -> tuple[datetime, datetime]:
    """Tomorrow 10 am - 1 pm India time."""
    day = (now.astimezone(IST) + timedelta(days=1)).date()
    start = datetime.combine(day, time(10, 0), tzinfo=IST).astimezone(timezone.utc)
    return start, start + timedelta(hours=3)


async def create_orders_from_payment(db: AsyncIOMotorDatabase, pay: dict) -> list[dict]:
    """One order per paid line. Sells each artwork atomically (only if still live and reserved by
    this payment, or its reservation lapsed with nobody else holding it). A line whose artwork is
    gone is refunded instead. Idempotent and safe under concurrent calls. Returns order docs."""
    pid = str(pay["_id"])
    orders: list[dict] = []
    for line in pay.get("lines") or []:
        aid = line["artworkId"]
        oid = _order_oid(pid, aid)
        existing = await db.orders.find_one({"_id": oid})
        if existing:
            orders.append(existing)
            continue
        if aid in (pay.get("refundedLines") or []):
            continue
        now = utcnow()
        art = await db.artworks.find_one_and_update(
            {
                "_id": ObjectId(aid),
                "$or": [
                    {"status": "live", "$or": [{"reservedBy": pid}, {"reservedUntil": None}, {"reservedUntil": {"$lte": now}}]},
                    {"status": "sold", "soldPaymentId": pid},
                ],
            },
            {"$set": {"status": "sold", "soldAt": now, "soldPaymentId": pid, "soldOrderId": str(oid)},
             "$unset": {"reservedBy": "", "reservedByBuyer": "", "reservedUntil": ""}},
            return_document=ReturnDocument.AFTER,
        )
        if not art:
            await payment_service.refund(db, pid, money.line_total(line["breakdown"]), reason="Artwork was sold to another buyer", line_artwork_id=aid)
            await db.payments.update_one({"_id": pay["_id"]}, {"$addToSet": {"refundedLines": aid}})
            continue

        artist = await _artist_for(db, art)
        breakdown = line["breakdown"]  # price snapshot taken at checkout
        address = pay["shippingAddress"]
        doc = {
            "_id": oid,
            "code": await ids.next_order_code(db),
            "status": "placed",
            "artworkId": aid,
            "artwork": {
                "id": aid,
                "code": art.get("code") or "",
                "slug": art.get("slug") or aid,
                "title": art.get("title") or "",
                "imageUrl": payment_service.artwork_image(art),
                "widthIn": art.get("widthIn"),
                "heightIn": art.get("heightIn"),
                "artForm": art.get("artForm"),
            },
            "artistId": str(artist["_id"]) if artist else str(art.get("artistId")),
            "artistName": (artist or {}).get("name") or art.get("artistName") or "",
            "artistPlace": _place(artist),
            "buyerId": pay["buyerId"],
            "buyerName": pay.get("buyerName") or address["fullName"],
            "buyerFirstName": pay.get("buyerFirstName") or first_name(address["fullName"]),
            "buyerCity": address["city"],
            "buyerPhone": address.get("phone"),
            "shippingAddress": address,
            "pricing": breakdown,
            "paymentId": pid,
            "payment": {
                "paymentId": pid,
                "method": pay.get("method"),
                "provider": pay.get("provider", "mock"),
                "providerPaymentId": pay.get("providerPaymentId"),
                "status": "paid",
                "paidAt": pay.get("paidAt") or now,
            },
            "pickup": {},
            "packing": {"dry": False, "signedAndStickered": False, "wrappedFlat": False, "photosTaken": False, "photoUrls": []},
            "timeline": [_event("placed", None, f"Paid {money.format_inr(money.line_total(breakdown))}")],
            "expectedDeliveryAt": now + timedelta(days=7),
            "deliveredAt": None,
            "damageWindowEndsAt": None,
            "completedAt": None,
            "cancelledAt": None,
            "cancelReason": None,
            "refundedAmount": 0,
            "claimId": None,
            "certificateId": art.get("certificateId"),
            "invoiceNumber": await ids.next_invoice_number(db, "KSI"),
            "createdAt": now,
            "updatedAt": now,
        }
        try:
            await db.orders.insert_one(doc)
        except DuplicateKeyError:
            doc = await db.orders.find_one({"_id": oid})
            orders.append(doc)
            continue
        await ledger.create_entry_for_order(db, doc)
        await catalog.bump_artist_stats(db, doc["artistId"], sold=1, liveWorks=-1)
        await audit(db, actor=None, action="order.create", area="Orders", entity=("order", oid),
                    summary=f"Order {doc['code']} placed: {doc['artwork']['title']} for {money.format_inr(money.line_total(breakdown))}",
                    after={"status": "placed", "paymentId": pid})
        orders.append(doc)
    await db.payments.update_one(
        {"_id": pay["_id"]},
        {"$set": {"orderIds": [str(o["_id"]) for o in orders], "ordersCreatedAt": utcnow()}},
    )
    return orders


# ---- Status transitions ----------------------------------------------------------------------


async def _move(
    db: AsyncIOMotorDatabase,
    order: dict,
    to_status: str,
    actor: Actor,
    note: Optional[str],
    at: Optional[datetime] = None,
    extra: Optional[dict] = None,
    action: str = "order.status",
    from_statuses: Optional[tuple[str, ...]] = None,
) -> dict:
    """Conditional status write (fails cleanly if someone else moved the order first)."""
    at = at or utcnow()
    allowed = from_statuses or (order["status"],)
    updated = await db.orders.find_one_and_update(
        {"_id": order["_id"], "status": {"$in": list(allowed)}},
        {"$set": {"status": to_status, "updatedAt": utcnow(), **(extra or {})}, "$push": {"timeline": _event(to_status, actor, note, at)}},
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        current = await db.orders.find_one({"_id": order["_id"]}, {"status": 1})
        raise conflict(f"Order {order['code']} is now {(current or {}).get('status')}. Refresh and try again.", code="order_changed")
    await audit(db, actor=actor, action=action, area="Orders", entity=("order", order["_id"]),
                summary=f"{_by(actor)} moved {order['code']} {order['status']} -> {to_status}" + (f" ({note})" if note else ""),
                before={"status": order["status"]}, after={"status": to_status, **{k: v for k, v in (extra or {}).items() if not k.startswith("packing")}})
    return updated


async def _apply_step(db: AsyncIOMotorDatabase, order: dict, to_status: str, actor: Actor, note: Optional[str], at: Optional[datetime]) -> dict:
    s = await get_settings(db)
    at = at or utcnow()
    extra: dict[str, Any] = {}
    if to_status == "pickup_scheduled" and not (order.get("pickup") or {}).get("code"):
        start, end = _default_pickup_window(at)
        extra["pickup"] = {**(order.get("pickup") or {}), "windowStart": start, "windowEnd": end, "code": ids.pickup_code()}
    elif to_status == "in_transit":
        extra["pickup.collectedAt"] = at
    elif to_status == "delivered":
        extra["deliveredAt"] = at
        extra["damageWindowEndsAt"] = money.damage_window_ends(at, s)
    elif to_status == "completed":
        ends = order.get("damageWindowEndsAt")
        if ends and ends > utcnow():
            raise conflict("The buyer's damage-report window is still open; the order completes when it closes.", code="damage_window_open")
        extra["completedAt"] = at
    updated = await _move(db, order, to_status, actor, note, at, extra)
    if to_status == "delivered":
        await ledger.start_hold(db, updated)
    return updated


async def advance_status(
    db: AsyncIOMotorDatabase,
    order_id: str,
    to_status: Optional[str],
    actor: Actor,
    note: Optional[str] = None,
    at: Optional[datetime] = None,
    expected_delivery_at: Optional[datetime] = None,
) -> dict:
    """Ops/admin logistics move. Moves to `to_status`, or to the next step when None. Forward only;
    skipped steps are applied in order (so delivered always starts the hold). `cancelled` is
    delegated to cancel_order (with refund); `damage_claim` only comes from the buyer."""
    order = await get_order_doc(db, order_id)
    if at and at > utcnow() + timedelta(minutes=5):
        raise bad_request("The event time can't be in the future.", code="invalid_time")
    if to_status == "cancelled":
        return await cancel_order(db, order_id, note or "Cancelled by KalaSetu", True, actor)
    if to_status == "damage_claim":
        raise bad_request("Damage claims are opened by the buyer from the order.", code="invalid_transition")
    if expected_delivery_at:
        await db.orders.update_one({"_id": order["_id"]}, {"$set": {"expectedDeliveryAt": expected_delivery_at}})
        order["expectedDeliveryAt"] = expected_delivery_at
    current = order["status"]
    if current not in ORDER_FLOW or current == "completed":
        if to_status is None and expected_delivery_at:
            return order
        raise conflict(f"Order {order['code']} is {current} and can't move.", code="invalid_transition")
    cur_i = ORDER_FLOW.index(current)
    target = to_status or ORDER_FLOW[cur_i + 1]
    if target not in ORDER_FLOW:
        raise bad_request(f"Unknown status {target}.", code="invalid_transition")
    t_i = ORDER_FLOW.index(target)
    if t_i == cur_i and expected_delivery_at:
        return order
    if t_i <= cur_i:
        raise conflict("Orders only move forward.", code="invalid_transition")
    for step in ORDER_FLOW[cur_i + 1 : t_i + 1]:
        order = await _apply_step(db, order, step, actor, note if step == target else "Step recorded", at)
    return order


async def schedule_pickup(
    db: AsyncIOMotorDatabase,
    order_id: str,
    window_start: datetime,
    window_end: datetime,
    actor: Actor,
    partner: Optional[str] = None,
    tracking_id: Optional[str] = None,
) -> dict:
    """placed -> pickup_scheduled with a window and a 4-digit Pickup Code. On an already scheduled
    (or ready) order it reschedules the window and keeps the code."""
    if window_end <= window_start:
        raise bad_request("The pickup window must end after it starts.", code="invalid_window")
    order = await get_order_doc(db, order_id)
    old = order.get("pickup") or {}
    pickup = {**old, "windowStart": window_start, "windowEnd": window_end, "code": old.get("code") or ids.pickup_code()}
    if partner is not None:
        pickup["partner"] = partner
    if tracking_id is not None:
        pickup["trackingId"] = tracking_id
    when = f"{window_start.astimezone(IST):%a %d %b, %I:%M %p}-{window_end.astimezone(IST):%I:%M %p}"
    if order["status"] == "placed":
        return await _move(db, order, "pickup_scheduled", actor, f"Pickup {when}", extra={"pickup": pickup}, action="order.pickup_scheduled")
    if order["status"] in ("pickup_scheduled", "ready_for_pickup"):
        updated = await db.orders.find_one_and_update(
            {"_id": order["_id"], "status": order["status"]},
            {"$set": {"pickup": pickup, "updatedAt": utcnow()}, "$push": {"timeline": _event(order["status"], actor, f"Pickup rescheduled to {when}")}},
            return_document=ReturnDocument.AFTER,
        )
        if not updated:
            raise conflict("The order changed. Refresh and try again.", code="order_changed")
        await audit(db, actor=actor, action="order.pickup_rescheduled", area="Orders", entity=("order", order["_id"]),
                    summary=f"{_by(actor)} rescheduled pickup for {order['code']} to {when}",
                    before={"windowStart": old.get("windowStart"), "windowEnd": old.get("windowEnd")}, after={"windowStart": window_start, "windowEnd": window_end})
        return updated
    raise conflict(f"Pickup can't be scheduled for a {order['status']} order.", code="invalid_transition")


def _packing_complete(packing: dict) -> bool:
    return bool(packing.get("dry") and packing.get("signedAndStickered") and packing.get("wrappedFlat") and packing.get("photosTaken"))


async def update_packing(db: AsyncIOMotorDatabase, order_id: str, artist: dict, payload: PackingUpdate) -> dict:
    """Artist ticks the packing checklist (A8). photosTaken needs at least 3 photos (front, back, signature)."""
    order = await get_artist_order(db, artist, order_id)
    if order["status"] not in ("placed", "pickup_scheduled"):
        raise conflict("The packing checklist is closed for this order.", code="packing_closed")
    packing = {**{"dry": False, "signedAndStickered": False, "wrappedFlat": False, "photoUrls": []}, **(order.get("packing") or {})}
    for key, value in payload.model_dump(exclude_unset=True, exclude_none=True).items():
        packing[key] = value
    packing["photosTaken"] = len(packing.get("photoUrls") or []) >= MIN_PACKING_PHOTOS
    packing["completedAt"] = (packing.get("completedAt") or utcnow()) if _packing_complete(packing) else None
    updated = await db.orders.find_one_and_update(
        {"_id": order["_id"], "status": {"$in": ["placed", "pickup_scheduled"]}},
        {"$set": {"packing": packing, "updatedAt": utcnow()}},
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        raise conflict("The order changed. Refresh and try again.", code="order_changed")
    await audit(db, actor=artist, action="order.packing", area="Orders", entity=("order", order["_id"]),
                summary=f"{artist.get('name')} updated the packing checklist for {order['code']}",
                after={k: packing.get(k) for k in ("dry", "signedAndStickered", "wrappedFlat", "photosTaken")})
    return updated


async def mark_ready_for_pickup(db: AsyncIOMotorDatabase, order_id: str, artist: dict) -> dict:
    """The artist's only status move: pickup_scheduled -> ready_for_pickup, checklist complete."""
    order = await get_artist_order(db, artist, order_id)
    if order["status"] != "pickup_scheduled":
        raise conflict("You can mark it ready once KalaSetu has scheduled the pickup.", code="invalid_transition")
    if not _packing_complete(order.get("packing") or {}):
        raise bad_request("Finish the packing checklist (including the 3 photos) first.", code="packing_incomplete")
    return await _move(db, order, "ready_for_pickup", artist, "Packed and ready", action="order.ready_for_pickup")


async def cancel_order(db: AsyncIOMotorDatabase, order_id: str, reason: str, refund: bool, actor: Actor) -> dict:
    """Before delivery only (after delivery, refunds go through damage claims). Refunds the buyer's
    full line total, cancels the ledger entry and puts the artwork back on sale."""
    order = await get_order_doc(db, order_id)
    if order["status"] not in PRE_DELIVERY:
        raise conflict(f"A {order['status']} order can't be cancelled. Delivered orders are handled through a damage claim.", code="invalid_transition")
    updated = await _move(db, order, "cancelled", actor, reason, extra={"cancelledAt": utcnow(), "cancelReason": reason},
                          action="order.cancel", from_statuses=PRE_DELIVERY)
    return await _after_cancel(db, updated, reason, refund, actor, relist=True)


async def _after_cancel(db: AsyncIOMotorDatabase, order: dict, reason: str, refund: bool, actor: Actor, relist: bool) -> dict:
    refunded = 0
    if refund and order.get("paymentId"):
        amount = money.line_total(order["pricing"])
        r = await payment_service.refund(db, order["paymentId"], amount, reason=reason, order_id=str(order["_id"]), actor=actor)
        refunded = int(r["amount"])
        await db.orders.update_one({"_id": order["_id"]}, {"$set": {"refundedAmount": refunded, "payment.status": "refunded", "refund": r}})
    await ledger.cancel_entry(db, str(order["_id"]), actor, reason, refunded=refunded > 0)
    if relist:
        res = await db.artworks.update_one(
            {"_id": to_object_id(order["artworkId"]), "status": "sold", "soldOrderId": str(order["_id"])},
            {"$set": {"status": "live", "updatedAt": utcnow()}, "$unset": {"soldAt": "", "soldPaymentId": "", "soldOrderId": ""}},
        )
        if res.modified_count:
            await catalog.bump_artist_stats(db, order["artistId"], sold=-1, liveWorks=1)
    return await db.orders.find_one({"_id": order["_id"]})


async def complete_due_orders(db: AsyncIOMotorDatabase, order_id: Optional[str] = None) -> int:
    """Job: delivered orders whose damage window closed without a claim -> completed.
    (An open claim moves the order to damage_claim, so `delivered` means no claim.)"""
    now = utcnow()
    query: dict[str, Any] = {"status": "delivered", "damageWindowEndsAt": {"$lte": now}}
    if order_id:
        query["_id"] = to_object_id(order_id)
    count = 0
    async for o in db.orders.find(query, {"_id": 1, "code": 1}):
        updated = await db.orders.find_one_and_update(
            {"_id": o["_id"], "status": "delivered"},
            {"$set": {"status": "completed", "completedAt": now, "updatedAt": now},
             "$push": {"timeline": _event("completed", None, "Damage window closed")}},
        )
        if updated:
            count += 1
            await audit(db, actor=None, action="order.complete", area="Orders", entity=("order", o["_id"]),
                        summary=f"{o['code']} completed: damage window closed", before={"status": "delivered"}, after={"status": "completed"})
    return count


# ---- Damage claims ---------------------------------------------------------------------------


def claim_view(doc: dict) -> DamageClaim:
    return DamageClaim(**{**{k: v for k, v in doc.items() if k != "_id"}, "id": str(doc["_id"])})


async def get_claim_doc(db: AsyncIOMotorDatabase, claim_id: str) -> dict:
    oid = to_object_id(claim_id)
    doc = await db.damage_claims.find_one({"_id": oid}) if oid else None
    if not doc:
        raise not_found("Damage claim")
    return doc


async def open_damage_claim(db: AsyncIOMotorDatabase, order_id: str, buyer: dict, description: str, photo_urls: list[str]) -> dict:
    """Buyer reports transit damage within damageWindowHours of delivery (1-3 photos). Opens an
    urgent support ticket, a claim, moves the order to damage_claim and freezes the ledger entry."""
    order = await get_buyer_order(db, buyer, order_id)
    now = utcnow()
    if order.get("claimId"):
        raise conflict("A damage report is already open for this order.", code="claim_exists")
    if order["status"] != "delivered" or not order.get("damageWindowEndsAt"):
        raise bad_request("Damage can be reported only after delivery.", code="not_delivered")
    if now >= order["damageWindowEndsAt"]:
        raise bad_request("The window to report damage has closed.", code="damage_window_closed")
    if not 1 <= len(photo_urls) <= 3:
        raise bad_request("Add 1 to 3 photos of the damage.", code="photos_required")

    claim_oid, ticket_oid = ObjectId(), ObjectId()
    # Lock: only one claim per order, only while delivered.
    locked = await _move(db, order, "damage_claim", buyer, "Damage reported", extra={"claimId": str(claim_oid)},
                         action="order.damage_claim", from_statuses=("delivered",))
    entry = await ledger.entry_for_order(db, str(order["_id"]))
    ticket_code = await ids.next_ticket_code(db)
    buyer_name = buyer.get("name") or order["buyerName"]
    subject = f"Damage claim on {order['code']}"
    await db.support_tickets.insert_one({
        "_id": ticket_oid,
        "code": ticket_code,
        "requesterType": "consumer",
        "requesterId": str(buyer["_id"]),
        "requesterName": buyer_name,
        "requesterCity": order.get("buyerCity"),
        "contactEmail": None,
        "category": "damage",
        "subject": subject,
        "orderId": str(order["_id"]),
        "orderCode": order["code"],
        "priority": "urgent",
        "status": "open",
        "assignedToId": None,
        "assignedToName": None,
        "claimId": str(claim_oid),
        "messages": [{"id": secrets.token_hex(8), "authorType": "requester", "authorName": buyer_name, "body": description,
                      "attachments": photo_urls, "internal": False, "at": now}],
        "lastMessageAt": now,
        "createdAt": now,
        "updatedAt": now,
    })
    delivered_at = order.get("deliveredAt")
    claim = {
        "_id": claim_oid,
        "orderId": str(order["_id"]),
        "orderCode": order["code"],
        "ticketId": str(ticket_oid),
        "ticketCode": ticket_code,
        "buyerId": str(buyer["_id"]),
        "buyerName": buyer_name,
        "artistId": order["artistId"],
        "artistName": order["artistName"],
        "artworkTitle": order["artwork"]["title"],
        "description": description,
        "photoUrls": photo_urls,
        "status": "open",
        "frozenAmount": int(entry["amount"]) if entry else 0,
        "openedAt": now,
        "hoursAfterDelivery": round((now - delivered_at).total_seconds() / 3600, 1) if delivered_at else None,
        "decidedAt": None,
        "decidedBy": None,
        "decisionNote": None,
        "refund": None,
    }
    await db.damage_claims.insert_one(claim)
    if entry:
        await ledger.freeze_entry(db, str(order["_id"]), str(claim_oid), buyer, f"Damage claim {ticket_code}")
    await audit(db, actor=buyer, action="claim.open", area="Claims", entity=("damage_claim", claim_oid),
                summary=f"{buyer_name} reported damage on {locked['code']} ({ticket_code}); froze {money.format_inr(claim['frozenAmount'])}",
                after={"status": "open", "ticket": ticket_code})
    return claim


async def decide_claim(db: AsyncIOMotorDatabase, claim_id: str, decision: Literal["approve", "reject"], note: str, actor: Mapping[str, Any]) -> dict:
    """approve: full refund to the buyer, ledger entry cancelled, order cancelled (artwork stays sold).
    reject: ledger entry unfrozen (on hold until holdUntil, or available), order completed."""
    claim = await get_claim_doc(db, claim_id)
    now = utcnow()
    new_status = "approved" if decision == "approve" else "rejected"
    locked = await db.damage_claims.find_one_and_update(
        {"_id": claim["_id"], "status": "open"},
        {"$set": {"status": new_status, "decidedAt": now, "decidedBy": _by(actor), "decisionNote": note}},
        return_document=ReturnDocument.AFTER,
    )
    if not locked:
        raise conflict(f"This claim is already {claim['status']}.", code="claim_already_decided")
    order = await get_order_doc(db, claim["orderId"])
    if decision == "approve":
        reason = f"Damage claim {claim['ticketCode']} approved"
        updated = await _move(db, order, "cancelled", actor, reason, extra={"cancelledAt": now, "cancelReason": reason},
                              action="order.cancel", from_statuses=("damage_claim",))
        updated = await _after_cancel(db, updated, reason, True, actor, relist=False)
        r = updated.get("refund") or {}
        await db.damage_claims.update_one({"_id": claim["_id"]}, {"$set": {"refund": {
            "amount": int(r.get("amount") or money.line_total(order["pricing"])),
            "status": r.get("status", "pending") if r.get("status") in ("pending", "processed", "failed") else "pending",
            "processedAt": now if r.get("status") == "processed" else None,
            "providerRefundId": r.get("providerRefundId"),
        }}})
        ticket_msg = "Your damage claim was approved. A full refund is on its way to your original payment method."
    else:
        await ledger.unfreeze_entry(db, claim["orderId"], actor, f"Damage claim {claim['ticketCode']} rejected")
        await _move(db, order, "completed", actor, "Damage claim reviewed", extra={"completedAt": now},
                    action="order.complete", from_statuses=("damage_claim",))
        ticket_msg = "We reviewed your damage report against the photos taken before pickup and could not approve it. Reply here if you have more to add."
    await db.support_tickets.update_one(
        {"_id": to_object_id(claim["ticketId"])},
        {"$set": {"status": "resolved", "updatedAt": now, "lastMessageAt": now},
         "$push": {"messages": {"id": secrets.token_hex(8), "authorType": "support", "authorName": "KalaSetu support",
                                "body": ticket_msg, "attachments": [], "internal": False, "at": now}}},
    )
    await audit(db, actor=actor, action=f"claim.{decision}", area="Claims", entity=("damage_claim", claim["_id"]),
                summary=f"{_by(actor)} {new_status} damage claim {claim['ticketCode']} on {claim['orderCode']}: {note}",
                before={"status": "open"}, after={"status": new_status})
    return await get_claim_doc(db, claim_id)


async def list_claims(db: AsyncIOMotorDatabase, status: Optional[str] = None) -> list[DamageClaim]:
    q = {"status": status} if status else {}
    return [claim_view(d) for d in await db.damage_claims.find(q).sort("openedAt", -1).to_list(500)]


# ---- Views ---------------------------------------------------------------------------------


def build_steps(order: dict, entry: Optional[dict], claim: Optional[dict] = None) -> list[OrderStep]:
    """The 7-step display timeline with a money chip on each step (C10, A8, D6)."""
    timeline = order.get("timeline") or []
    latest: dict[str, dict] = {}
    for ev in timeline:
        latest[ev["status"]] = ev
    status = order["status"]
    if status in ORDER_FLOW:
        reached = ORDER_FLOW.index(status)
    else:
        reached = max((ORDER_FLOW.index(ev["status"]) for ev in timeline if ev["status"] in ORDER_FLOW), default=0)
    state = (entry or {}).get("state")
    final_chip = {"available": "released", "requested": "requested", "paid": "paid", "frozen": "frozen"}.get(state or "", "held")
    steps: list[OrderStep] = []
    for i, st in enumerate(ORDER_FLOW):
        ev = latest.get(st) or {}
        steps.append(OrderStep(
            status=st, label=ORDER_STATUS_LABELS[st], at=ev.get("at"), note=ev.get("note"),
            done=i <= reached and status != st or (status == st and st == "completed"),
            current=status == st, moneyChip=final_chip if st == "completed" else "held",
        ))
        if st == "delivered" and "damage_claim" in latest:
            ev2 = latest["damage_claim"]
            chip = "frozen" if status == "damage_claim" else ("refunded" if (claim or {}).get("status") == "approved" else final_chip)
            steps.append(OrderStep(status="damage_claim", label=ORDER_STATUS_LABELS["damage_claim"], at=ev2.get("at"),
                                   note=ev2.get("note"), done=status != "damage_claim", current=status == "damage_claim", moneyChip=chip))
    if status == "cancelled":
        ev = latest.get("cancelled") or {}
        steps.append(OrderStep(status="cancelled", label=ORDER_STATUS_LABELS["cancelled"], at=ev.get("at"), note=ev.get("note"),
                               done=True, current=True, moneyChip="refunded" if order.get("refundedAmount") else "cancelled"))
    return steps


def order_money_chip(order: dict, entry: Optional[dict]) -> Optional[str]:
    if order["status"] == "cancelled":
        return "refunded" if order.get("refundedAmount") else "cancelled"
    return ledger.money_chip(entry)


async def _context(db: AsyncIOMotorDatabase, order: dict) -> tuple[Optional[dict], Optional[dict], list[dict]]:
    entry = await ledger.entry_for_order(db, str(order["_id"]))
    claim = await db.damage_claims.find_one({"_id": to_object_id(order["claimId"])}) if order.get("claimId") else None
    tickets = await db.support_tickets.find({"orderId": str(order["_id"])}, {"code": 1, "subject": 1, "status": 1, "requesterType": 1}).sort("createdAt", -1).to_list(20)
    return entry, claim, tickets


def _claim_ref(claim: Optional[dict]) -> Optional[ClaimRef]:
    if not claim:
        return None
    return ClaimRef(id=str(claim["_id"]), status=claim["status"], ticketCode=claim.get("ticketCode"), openedAt=claim.get("openedAt"))


def _ticket_refs(tickets: list[dict]) -> list[TicketRef]:
    return [TicketRef(id=str(t["_id"]), code=t["code"], subject=t.get("subject") or "", status=t.get("status") or "open") for t in tickets]


def _payment(order: dict) -> Optional[dict]:
    p = order.get("payment")
    if not p:
        return None
    return {**p, "status": "refunded" if order.get("refundedAmount") else p.get("status", "paid")}


async def order_view(db: AsyncIOMotorDatabase, order: dict) -> Order:
    """Full admin view (D5/D6). Contains buyer contact data: admin only."""
    entry, claim, tickets = await _context(db, order)
    return Order(
        id=str(order["_id"]),
        code=order["code"],
        status=order["status"],
        artwork=order["artwork"],
        artistId=str(order["artistId"]),
        artistName=order["artistName"],
        buyerId=str(order["buyerId"]),
        buyerName=order["buyerName"],
        buyerFirstName=order["buyerFirstName"],
        buyerCity=order["buyerCity"],
        buyerPhone=order.get("buyerPhone"),
        shippingAddress=order["shippingAddress"],
        pricing=order["pricing"],
        payment=_payment(order),
        pickup=order.get("pickup") or {},
        packing=order.get("packing") or {},
        timeline=order.get("timeline") or [],
        steps=build_steps(order, entry, claim),
        moneyChip=order_money_chip(order, entry),
        ledgerState=(entry or {}).get("state"),
        expectedDeliveryAt=order.get("expectedDeliveryAt"),
        deliveredAt=order.get("deliveredAt"),
        damageWindowEndsAt=order.get("damageWindowEndsAt"),
        holdUntil=(entry or {}).get("holdUntil"),
        completedAt=order.get("completedAt"),
        cancelledAt=order.get("cancelledAt"),
        cancelReason=order.get("cancelReason"),
        claim=_claim_ref(claim),
        tickets=_ticket_refs(tickets),
        certificateId=order.get("certificateId"),
        invoiceNumber=order.get("invoiceNumber"),
        createdAt=order["createdAt"],
    )


async def consumer_order_view(db: AsyncIOMotorDatabase, order: dict) -> ConsumerOrder:
    """Buyer view: no commission, no artist contact."""
    entry, claim, tickets = await _context(db, order)
    p = order["pricing"]
    now = utcnow()
    reviewed = bool(await db.reviews.find_one({"orderId": str(order["_id"])}, {"_id": 1}))
    ends = order.get("damageWindowEndsAt")
    return ConsumerOrder(
        id=str(order["_id"]),
        code=order["code"],
        status=order["status"],
        statusLabel=ORDER_STATUS_LABELS[order["status"]],
        artwork=order["artwork"],
        artistId=str(order["artistId"]),
        artistName=order["artistName"],
        artistPlace=order.get("artistPlace"),
        pricing=ConsumerOrderPricing(artworkPrice=p["buyerPrice"], gstIncluded=p["gst"], shippingMode=p["shippingMode"],
                                     shippingFee=p["shippingFee"], total=p["total"]),
        payment=_payment(order),
        shippingAddress=order["shippingAddress"],
        steps=build_steps(order, entry, claim),
        moneyChip=order_money_chip(order, entry),
        expectedDeliveryAt=order.get("expectedDeliveryAt"),
        deliveredAt=order.get("deliveredAt"),
        damageWindowEndsAt=ends,
        canReportDamage=order["status"] == "delivered" and not order.get("claimId") and bool(ends and now < ends),
        canReview=order["status"] in ("delivered", "completed") and not reviewed,
        reviewed=reviewed,
        claim=_claim_ref(claim),
        tickets=_ticket_refs([t for t in tickets if t.get("requesterType") in ("consumer", "guest", None)]),
        certificateId=order.get("certificateId"),
        invoiceNumber=order.get("invoiceNumber"),
        createdAt=order["createdAt"],
    )


def artist_order_view(order: dict, entry: Optional[dict]) -> ArtistOrder:
    """Artist view: buyer first name + city only. Never phone, email or address."""
    p = order["pricing"]
    packing = order.get("packing") or {}
    return ArtistOrder(
        id=str(order["_id"]),
        code=order["code"],
        status=order["status"],
        statusLabel=ORDER_STATUS_LABELS[order["status"]],
        artwork=order["artwork"],
        buyerFirstName=order["buyerFirstName"],
        buyerCity=order["buyerCity"],
        pricing=ArtistOrderPricing(price=p["price"], commissionPercent=p["commissionPercent"], commission=p["commission"],
                                   artistNet=p["artistNet"], shippingMode=p["shippingMode"], shippingFee=p["shippingFee"]),
        pickup=order.get("pickup") or {},
        packing=packing,
        canMarkReady=order["status"] == "pickup_scheduled" and _packing_complete(packing),
        steps=build_steps(order, entry),
        moneyChip=order_money_chip(order, entry),
        ledgerState=(entry or {}).get("state"),
        holdUntil=(entry or {}).get("holdUntil"),
        expectedDeliveryAt=order.get("expectedDeliveryAt"),
        deliveredAt=order.get("deliveredAt"),
        createdAt=order["createdAt"],
    )


async def artist_order_detail(db: AsyncIOMotorDatabase, order: dict) -> ArtistOrder:
    return artist_order_view(order, await ledger.entry_for_order(db, str(order["_id"])))


async def artist_order_list(db: AsyncIOMotorDatabase, artist: dict, tab: Optional[str] = None) -> ArtistOrderList:
    artist_id = str(artist["_id"])
    await ledger.release_due_entries(db, artist_id=artist_id)
    docs = await db.orders.find({"artistId": catalog.id_in(artist_id)}).sort("createdAt", -1).to_list(500)
    entries = {e["orderId"]: e async for e in db.ledger_entries.find({"artistId": catalog.id_in(artist_id)})}
    counts = ArtistOrderCounts()
    for d in docs:
        for name, statuses in ARTIST_TABS.items():
            if d["status"] in statuses:
                setattr(counts, name, getattr(counts, name) + 1)
    if tab:
        docs = [d for d in docs if d["status"] in ARTIST_TABS[tab]]
    return ArtistOrderList(items=[artist_order_view(d, entries.get(str(d["_id"]))) for d in docs], counts=counts)


async def consumer_order_page(db: AsyncIOMotorDatabase, buyer: dict, view: Optional[str], page: int, page_size: int) -> tuple[list[ConsumerOrder], int]:
    buyer_id = str(buyer["_id"])
    await complete_due_orders(db)
    q: dict[str, Any] = {"buyerId": catalog.id_in(buyer_id)}
    if view == "active":
        q["status"] = {"$nin": list(CONSUMER_PAST)}
    elif view == "past":
        q["status"] = {"$in": list(CONSUMER_PAST)}
    total = await db.orders.count_documents(q)
    docs = await db.orders.find(q).sort("createdAt", -1).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    for d in docs:
        await ledger.release_due_entries(db, order_id=str(d["_id"]))
    return [await consumer_order_view(db, d) for d in docs], total


# ---- Invoices ------------------------------------------------------------------------------


async def purchase_invoice(db: AsyncIOMotorDatabase, order: dict) -> Invoice:
    """Buyer's GST purchase invoice from the order's price snapshot. KalaSetu issues it as the
    marketplace operator; the artwork carries GST at the snapshot rate, shipping carries none."""
    s = await get_settings(db)
    p = order["pricing"]
    a = order["shippingAddress"]
    lines = [InvoiceLine(
        description=f"Original artwork: {order['artwork']['title']} ({order['artwork'].get('code')}) by {order['artistName']}",
        hsn="9701", taxable=p["price"], gstPercent=p["gstPercent"], gst=p["gst"], amount=p["buyerPrice"],
    )]
    if p.get("shippingFee"):
        lines.append(InvoiceLine(description=f"Shipping ({p.get('sizeClass')})", hsn="996812", taxable=p["shippingFee"],
                                 gstPercent=0, gst=0, amount=p["shippingFee"]))
    address = ", ".join(x for x in (a.get("line1"), a.get("line2"), a.get("area"), a.get("city"), a.get("state"), a.get("pincode")) if x)
    if not order.get("invoiceNumber"):
        number = await ids.next_invoice_number(db, "KSI")
        await db.orders.update_one({"_id": order["_id"], "invoiceNumber": None}, {"$set": {"invoiceNumber": number}})
        order = await db.orders.find_one({"_id": order["_id"]})
    return Invoice(
        invoiceNumber=order["invoiceNumber"],
        kind="purchase",
        issuedAt=(order.get("payment") or {}).get("paidAt") or order["createdAt"],
        seller=InvoiceParty(name=f"{s.legalName} (marketplace, for {order['artistName']})", address=s.registeredAddress, gstin=s.gstin),
        buyer=InvoiceParty(name=a.get("fullName") or order["buyerName"], address=address),
        orderCode=order["code"],
        lines=lines,
        taxableTotal=sum(line.taxable for line in lines),
        gstTotal=sum(line.gst for line in lines),
        total=sum(line.amount for line in lines),
    )


def ensure_artist_is_owner(order: dict, artist: dict) -> None:
    if str(order["artistId"]) != str(artist["_id"]):
        raise forbidden("This is not your order.")
