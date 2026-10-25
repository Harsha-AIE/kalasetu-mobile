"""Dev-only ops shortcuts, mounted only when ENV=dev. No auth: never enable outside dev.

They let testers play KalaSetu ops without the admin UI: approve an artwork, verify an artist,
schedule pickup, advance an order, mark it delivered, skip the hold, approve a payout, reply to
a ticket, re-seed. Each one calls the same services the admin routes use (orders / ledger from
BE-MONEY, admin_actions from BE-ADMIN) with actor None, so the audit log shows "System".

Ids: orders take an id or code (KS-9834); artworks an id, code (KS-A131) or slug; artists an id,
slug or phone; tickets an id or code (SUP-2035); ledger entries an entry id, order id or code.
GET /dev/overview lists what can be acted on.
"""

import secrets
from datetime import datetime, time, timedelta
from typing import Optional

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_db
from app.core.errors import bad_request, not_found
from app.schemas.common import APIModel, OkResponse
from app.schemas.order import ORDER_FLOW
from app.services import admin_actions, ledger
from app.services import orders as order_service
from app.services import payments as payment_service
from app.services.admin_views import IST, find_artist, find_one_by
from app.services.jobs import run_jobs_once
from app.services.users import verification_view

router = APIRouter()


class AdvanceInput(APIModel):
    to: Optional[str] = None  # target OrderStatus; next step when omitted
    note: Optional[str] = None


class PickupInput(APIModel):
    windowStart: Optional[datetime] = None  # default: tomorrow 10 am India time
    windowEnd: Optional[datetime] = None  # default: start + 3 h
    partner: Optional[str] = "Delhivery"


class UtrInput(APIModel):
    utr: Optional[str] = None  # generated when omitted


class ReplyInput(APIModel):
    body: str = "Thank you for writing to KalaSetu. We have looked into this and will update you shortly."
    internal: bool = False


class SeedInput(APIModel):
    reset: bool = True


class DevResult(OkResponse):
    message: str = ""
    status: Optional[str] = None


@router.get("/overview", summary="What testers can act on right now")
async def overview(db: AsyncIOMotorDatabase = Depends(get_db)):
    orders = await db.orders.find({}, {"code": 1, "status": 1, "artwork.title": 1, "buyerName": 1}).sort("createdAt", -1).to_list(50)
    entries = {e["orderId"]: e async for e in db.ledger_entries.find({}, {"orderId": 1, "state": 1, "phase": 1, "holdUntil": 1})}
    return {
        "orders": [
            {"code": o["code"], "status": o["status"], "artwork": (o.get("artwork") or {}).get("title"), "buyer": o.get("buyerName"),
             "ledger": (entries.get(str(o["_id"])) or {}).get("state"), "holdUntil": (entries.get(str(o["_id"])) or {}).get("holdUntil")}
            for o in orders
        ],
        "artworksInReview": [{"code": a.get("code"), "title": a.get("title"), "artist": a.get("artistName")} async for a in db.artworks.find({"status": "pending_review"})],
        "artistsAwaitingVerification": [
            {"id": str(u["_id"]), "name": u.get("name"), "slug": (u.get("artistProfile") or {}).get("slug"), "checksDone": verification_view((u.get("artistProfile") or {}).get("verification")).checksDone}
            async for u in db.users.find({"role": "artist", "artistProfile.verification.status": {"$ne": "verified"}})
        ],
        "payoutRequests": [{"id": str(p["_id"]), "artist": p.get("artistName"), "amount": p.get("amount")} async for p in db.payouts.find({"status": "requested"})],
        "openTickets": [{"code": t.get("code"), "subject": t.get("subject"), "requester": t.get("requesterName")} async for t in db.support_tickets.find({"status": {"$in": ["open", "replied"]}})],
        "pendingPayments": [{"id": str(p["_id"]), "buyer": p.get("buyerName"), "amount": p.get("amount")} async for p in db.payments.find({"status": "created"}).sort("createdAt", -1).limit(10)],
    }


@router.post("/jobs/run", response_model=dict[str, int], summary="Run hold-release and order-completion jobs now")
async def run_jobs(db: AsyncIOMotorDatabase = Depends(get_db)):
    return await run_jobs_once(db)


@router.post("/orders/{order_id}/pickup", response_model=DevResult, summary="Schedule pickup (default tomorrow 10 am to 1 pm)")
async def schedule_pickup(order_id: str, payload: Optional[PickupInput] = None, db: AsyncIOMotorDatabase = Depends(get_db)):
    payload = payload or PickupInput()
    start = payload.windowStart
    if not start:
        day = (datetime.now(IST) + timedelta(days=1)).date()
        start = datetime.combine(day, time(10, 0), tzinfo=IST)
    end = payload.windowEnd or start + timedelta(hours=3)
    order = await order_service.schedule_pickup(db, order_id, start, end, None, partner=payload.partner)
    return DevResult(message=f"{order['code']} pickup scheduled, code {order.get('pickup', {}).get('code')}", status=order["status"])


@router.post("/orders/{order_id}/advance", response_model=DevResult, summary="Move an order one step (or to `to`)")
async def advance_order(order_id: str, payload: Optional[AdvanceInput] = None, db: AsyncIOMotorDatabase = Depends(get_db)):
    payload = payload or AdvanceInput()
    order = await order_service.advance_status(db, order_id, payload.to, None, note=payload.note or "Dev shortcut")
    return DevResult(message=f"{order['code']} is now {order['status']}", status=order["status"])


@router.post("/orders/{order_id}/deliver", response_model=DevResult, summary="Mark delivered (applies every step before it; starts the hold)")
async def deliver_order(order_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.get_order_doc(db, order_id)
    if order["status"] not in ORDER_FLOW or ORDER_FLOW.index(order["status"]) >= ORDER_FLOW.index("delivered"):
        raise bad_request(f"{order['code']} is already {order['status']}.", code="invalid_transition")
    order = await order_service.advance_status(db, order_id, "delivered", None, note="Delivered (dev shortcut)")
    return DevResult(message=f"{order['code']} delivered; damage window and hold started", status=order["status"])


@router.post("/ledger/{entry_id}/release", response_model=DevResult, summary="Fast-forward the hold: entry -> available")
async def release_entry(entry_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    entry = await ledger.release_entry_now(db, entry_id, None, "Hold skipped (dev shortcut)")
    await order_service.complete_due_orders(db, order_id=entry["orderId"])  # completes it too if the damage window has closed
    return DevResult(message=f"{entry['orderCode']}: {entry['amount']} is now available", status=entry["state"])


@router.post("/artists/{artist_id}/verify", response_model=DevResult, summary="Mark all 5 checks verified and approve")
async def verify_artist(artist_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await find_artist(db, artist_id)
    if not artist:
        raise not_found("Artist")
    artist = await admin_actions.verify_all_checks(db, artist, None)
    return DevResult(message=f"{artist.get('name')} is verified", status="verified")


@router.post("/artworks/{artwork_id}/approve", response_model=DevResult, summary="pending_review -> live")
async def approve_artwork(artwork_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    artwork = await find_one_by(db.artworks, artwork_id, "code", "slug")
    if not artwork:
        raise not_found("Artwork")
    artwork = await admin_actions.approve_artwork(db, artwork, None)
    return DevResult(message=f"{artwork.get('title')} is live (certificate {artwork.get('certificateId')})", status="live")


@router.post("/payouts/{payout_id}/approve", response_model=DevResult, summary="Approve a payout (UTR generated when omitted)")
async def approve_payout(payout_id: str, payload: Optional[UtrInput] = None, db: AsyncIOMotorDatabase = Depends(get_db)):
    utr = (payload.utr if payload and payload.utr else None) or f"DEV{secrets.randbelow(10**9):09d}"
    payout = await ledger.approve_payout(db, payout_id, utr, None)
    return DevResult(message=f"Paid {payout['amount']} to {payout.get('artistName')} (UTR {utr})", status=payout["status"])


@router.post("/tickets/{ticket_id}/reply", response_model=DevResult, summary="Reply as KalaSetu support")
async def reply_ticket(ticket_id: str, payload: Optional[ReplyInput] = None, db: AsyncIOMotorDatabase = Depends(get_db)):
    payload = payload or ReplyInput()
    ticket = await find_one_by(db.support_tickets, ticket_id, "code")
    if not ticket:
        raise not_found("Ticket")
    ticket = await admin_actions.add_ticket_message(db, ticket, payload.body, None, payload.internal)
    return DevResult(message=f"Replied on {ticket['code']}", status=ticket["status"])


@router.post("/payments/{payment_id}/succeed", response_model=DevResult, summary="Complete a mock payment (creates its orders)")
async def succeed_payment(payment_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    pay, orders = await payment_service.finalize_payment(db, payment_id, source="dev", actor=None)
    return DevResult(message=f"Payment {pay['status']}; orders {', '.join(o['code'] for o in orders) or 'none'}", status=pay["status"])


@router.post("/seed", response_model=DevResult, summary="Load DATA.md sample data (same as seed.py)")
async def seed(payload: Optional[SeedInput] = None, db: AsyncIOMotorDatabase = Depends(get_db)):
    from app.services.seed_data import run_seed

    summary = await run_seed(db, reset=(payload or SeedInput()).reset)
    return DevResult(message=summary)
