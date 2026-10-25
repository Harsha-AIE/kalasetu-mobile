"""Raksha Ledger transitions, wallet, payouts and statements. OWNER: BE-MONEY.

Admin routers (BE-ADMIN) and /dev shortcuts call these functions instead of writing ledger
documents themselves, so every state change goes through one place. Every transition appends
to entry.history and is audited (actor None = "System").

States: on_hold -> available -> requested -> paid, plus frozen (open claim / manual) and cancelled.
  on_hold.phase: awaiting_delivery (wallet "Coming") -> hold_period (wallet "On hold") until holdUntil.
  holdUntil = deliveredAt + payoutHoldDays (setting at delivery time).

Functions that take `ref` accept a ledger entry id, an order id or an order code (KS-9834).

Double-withdrawal safety: request_payout() moves entries with a per-document atomic
update_many({state: "available"}) tagged with a fresh payoutId, so an entry can only ever land in
one payout, however many requests race. approve/reject use conditional updates on status.
"""

from datetime import datetime, timedelta, timezone
from typing import Any, Mapping, Optional

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.core.errors import AppError, bad_request, conflict, not_found
from app.models.base import to_object_id, utcnow
from app.schemas.ledger import (
    EscrowBucket,
    EscrowSummary,
    LedgerEntry,
    Payout,
    Statement,
    StatementDownload,
    StatementLine,
    Wallet,
    WalletBuckets,
)
from app.schemas.order import Invoice, InvoiceLine, InvoiceParty
from app.services import ids, money
from app.services.audit import audit
from app.services.settings import get_settings
from app.services.catalog import id_in
from app.services.users import payout_method_view

Actor = Optional[Mapping[str, Any]]
IST = timezone(timedelta(hours=5, minutes=30))

_CHIPS = {"on_hold": "held", "available": "released", "requested": "requested", "paid": "paid", "frozen": "frozen", "cancelled": "cancelled"}


# ---- Helpers -------------------------------------------------------------------------------


def _by(actor: Actor) -> str:
    return (actor or {}).get("name") or "System"


def _event(state: str, actor: Actor, note: Optional[str] = None) -> dict:
    return {"state": state, "at": utcnow(), "by": _by(actor), "note": note}


def month_key(dt: Optional[datetime]) -> Optional[str]:
    """YYYY-MM in India time (statements follow the Indian calendar month)."""
    if not dt:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST).strftime("%Y-%m")


def money_chip(entry: Optional[dict], refunded: bool = False) -> Optional[str]:
    if not entry:
        return None
    if entry["state"] == "cancelled":
        return "refunded" if refunded or entry.get("refunded") else "cancelled"
    return _CHIPS.get(entry["state"])


def entry_view(doc: dict) -> LedgerEntry:
    return LedgerEntry(
        id=str(doc["_id"]),
        artistId=str(doc["artistId"]),
        artistName=doc.get("artistName"),
        orderId=doc["orderId"],
        orderCode=doc["orderCode"],
        artworkTitle=doc.get("artworkTitle") or "",
        gross=doc["gross"],
        buyerPaid=doc.get("buyerPaid"),
        shippingFee=int(doc.get("shippingFee") or 0),
        commissionPercent=doc["commissionPercent"],
        commission=doc["commission"],
        amount=doc["amount"],
        state=doc["state"],
        phase=doc.get("phase") if doc["state"] == "on_hold" else None,
        moneyChip=money_chip(doc) or "held",
        deliveredAt=doc.get("deliveredAt"),
        holdUntil=doc.get("holdUntil"),
        availableAt=doc.get("availableAt"),
        payoutId=doc.get("payoutId"),
        paidAt=doc.get("paidAt"),
        utr=doc.get("utr"),
        frozenByClaimId=doc.get("frozenByClaimId"),
        history=doc.get("history") or [],
        createdAt=doc["createdAt"],
    )


def payout_view(doc: dict) -> Payout:
    return Payout(
        id=str(doc["_id"]),
        artistId=str(doc["artistId"]),
        artistName=doc.get("artistName"),
        amount=doc["amount"],
        entryIds=doc.get("entryIds") or [],
        orderCodes=doc.get("orderCodes") or [],
        method=doc["method"],
        status=doc["status"],
        utr=doc.get("utr"),
        requestedAt=doc["requestedAt"],
        decidedAt=doc.get("decidedAt"),
        decidedBy=doc.get("decidedBy"),
        rejectReason=doc.get("rejectReason"),
    )


async def find_entry(db: AsyncIOMotorDatabase, ref: str) -> dict:
    """By ledger entry id, order id or order code."""
    oid = to_object_id(ref)
    doc = None
    if oid:
        doc = await db.ledger_entries.find_one({"_id": oid})
    if not doc:
        doc = await db.ledger_entries.find_one({"$or": [{"orderId": ref}, {"orderCode": ref}]})
    if not doc:
        raise not_found("Ledger entry")
    return doc


async def entry_for_order(db: AsyncIOMotorDatabase, order_id: str) -> Optional[dict]:
    return await db.ledger_entries.find_one({"orderId": str(order_id)})


async def _transition(
    db: AsyncIOMotorDatabase,
    entry: dict,
    from_states: tuple[str, ...],
    to_state: str,
    actor: Actor,
    note: Optional[str],
    set_fields: Optional[dict] = None,
    unset_fields: Optional[dict] = None,
    action: str = "ledger.transition",
    area: str = "Escrow",
) -> dict:
    update: dict[str, Any] = {
        "$set": {"state": to_state, "updatedAt": utcnow(), **(set_fields or {})},
        "$push": {"history": _event(to_state, actor, note)},
    }
    if unset_fields:
        update["$unset"] = unset_fields
    updated = await db.ledger_entries.find_one_and_update(
        {"_id": entry["_id"], "state": {"$in": list(from_states)}}, update, return_document=ReturnDocument.AFTER
    )
    if not updated:
        current = await db.ledger_entries.find_one({"_id": entry["_id"]})
        state = current["state"] if current else "missing"
        raise conflict(f"This ledger entry is {state}, so it can't move to {to_state}.", code="invalid_ledger_transition")
    await audit(
        db, actor=actor, action=action, area=area, entity=("ledger_entry", entry["_id"]),
        summary=f"{_by(actor)}: {entry['orderCode']} {money.format_inr(entry['amount'])} {entry['state']} -> {to_state}" + (f" ({note})" if note else ""),
        before={"state": entry["state"]}, after={"state": to_state, **({k: v for k, v in (set_fields or {}).items() if k != "history"})},
    )
    return updated


async def _detach_from_payout(db: AsyncIOMotorDatabase, entry: dict, actor: Actor, why: str) -> None:
    """A requested entry that gets frozen or cancelled leaves its (still open) payout."""
    pid = entry.get("payoutId")
    if not pid or entry["state"] != "requested":
        return
    oid = to_object_id(pid)
    res = await db.payouts.find_one_and_update(
        {"_id": oid, "status": "requested", "entryIds": str(entry["_id"])},
        {"$pull": {"entryIds": str(entry["_id"]), "orderCodes": entry["orderCode"]}, "$inc": {"amount": -int(entry["amount"])}},
        return_document=ReturnDocument.AFTER,
    )
    if res is None:
        raise conflict("This entry's payout was already decided.", code="payout_already_decided")
    if not res.get("entryIds"):
        await db.payouts.update_one(
            {"_id": oid, "status": "requested"},
            {"$set": {"status": "rejected", "rejectReason": why, "decidedAt": utcnow(), "decidedBy": _by(actor)}},
        )
    await audit(db, actor=actor, action="payout.entry_removed", area="Payouts", entity=("payout", pid),
                summary=f"{entry['orderCode']} removed from payout ({why})", after={"amount": res.get("amount")})


# ---- Lifecycle -----------------------------------------------------------------------------


async def create_entry_for_order(db: AsyncIOMotorDatabase, order: dict) -> dict:
    """On payment success: one on_hold entry per order, amount = order.pricing.artistNet. Idempotent."""
    p = order["pricing"]
    now = utcnow()
    doc = {
        "artistId": order["artistId"],
        "artistName": order.get("artistName"),
        "orderId": str(order["_id"]),
        "orderCode": order["code"],
        "artworkTitle": (order.get("artwork") or {}).get("title"),
        "gross": int(p["price"]),
        "buyerPaid": int(p["total"]),
        "shippingFee": int(p.get("shippingFee") or 0),
        "commissionPercent": p["commissionPercent"],
        "commission": int(p["commission"]),
        "amount": int(p["artistNet"]),
        "state": "on_hold",
        "phase": "awaiting_delivery",
        "deliveredAt": None,
        "holdUntil": None,
        "availableAt": None,
        "payoutId": None,
        "paidAt": None,
        "utr": None,
        "frozenByClaimId": None,
        "history": [_event("on_hold", None, "Payment received; held until delivery")],
        "createdAt": now,
        "updatedAt": now,
    }
    try:
        res = await db.ledger_entries.insert_one(doc)
    except DuplicateKeyError:
        return await db.ledger_entries.find_one({"orderId": str(order["_id"])})
    doc["_id"] = res.inserted_id
    await audit(db, actor=None, action="ledger.create", area="Escrow", entity=("ledger_entry", res.inserted_id),
                summary=f"Held {money.format_inr(doc['amount'])} for {order['code']} (artist net)", after={"state": "on_hold", "amount": doc["amount"]})
    return doc


async def start_hold(db: AsyncIOMotorDatabase, order: dict) -> None:
    """On delivery: holdUntil = deliveredAt + payoutHoldDays; phase becomes hold_period."""
    s = await get_settings(db)
    delivered_at = order.get("deliveredAt") or utcnow()
    hold_until = money.hold_until(delivered_at, s)
    entry = await entry_for_order(db, str(order["_id"]))
    if not entry:
        return
    await db.ledger_entries.update_one({"_id": entry["_id"]}, {"$set": {"deliveredAt": delivered_at, "holdUntil": hold_until, "updatedAt": utcnow()}})
    if entry["state"] == "on_hold":
        await db.ledger_entries.update_one(
            {"_id": entry["_id"], "state": "on_hold"},
            {"$set": {"phase": "hold_period"}, "$push": {"history": _event("on_hold", None, f"Delivered; {s.payoutHoldDays}-day hold")}},
        )
        await audit(db, actor=None, action="ledger.hold_started", area="Escrow", entity=("ledger_entry", entry["_id"]),
                    summary=f"{entry['orderCode']} delivered; {money.format_inr(entry['amount'])} on hold until {hold_until:%d %b %Y}",
                    after={"holdUntil": hold_until})


async def release_due_entries(db: AsyncIOMotorDatabase, artist_id: Optional[str] = None, order_id: Optional[str] = None) -> int:
    """Job (and release-on-read): on_hold entries in the hold period with holdUntil <= now -> available.
    Frozen entries (open claim) are never on_hold, so they are never released. Returns the count."""
    now = utcnow()
    query: dict[str, Any] = {"state": "on_hold", "phase": "hold_period", "holdUntil": {"$lte": now}}
    if artist_id:
        query["artistId"] = id_in(artist_id)
    if order_id:
        query["orderId"] = order_id
    count = 0
    async for entry in db.ledger_entries.find(query, {"_id": 1}):
        updated = await db.ledger_entries.find_one_and_update(
            {"_id": entry["_id"], **query},
            {"$set": {"state": "available", "phase": None, "availableAt": now, "updatedAt": now},
             "$push": {"history": _event("available", None, "Hold period over")}},
            return_document=ReturnDocument.AFTER,
        )
        if updated:
            count += 1
            await audit(db, actor=None, action="ledger.release", area="Escrow", entity=("ledger_entry", updated["_id"]),
                        summary=f"{updated['orderCode']}: {money.format_inr(updated['amount'])} released to Available",
                        before={"state": "on_hold"}, after={"state": "available"})
    return count


async def release_entry_now(db: AsyncIOMotorDatabase, ref: str, actor: Actor = None, reason: str = "Hold skipped") -> dict:
    """/dev shortcut: skip the hold. Only for a delivered on_hold entry (never before delivery)."""
    entry = await find_entry(db, ref)
    if entry["state"] != "on_hold" or entry.get("phase") != "hold_period":
        raise conflict("Only a delivered entry in its hold period can be released.", code="invalid_ledger_transition")
    return await _transition(db, entry, ("on_hold",), "available", actor, reason,
                             set_fields={"phase": None, "availableAt": utcnow()}, action="ledger.release")


async def freeze_entry(db: AsyncIOMotorDatabase, order_id: str, claim_id: Optional[str], actor: Actor, reason: str) -> dict:
    """on_hold / available / requested -> frozen. A requested entry leaves its open payout."""
    entry = await find_entry(db, order_id)
    if entry["state"] == "frozen":
        return entry
    if entry["state"] not in ("on_hold", "available", "requested"):
        raise conflict(f"A {entry['state']} entry can't be frozen.", code="invalid_ledger_transition")
    await _detach_from_payout(db, entry, actor, "Entry frozen")
    return await _transition(
        db, entry, ("on_hold", "available", "requested"), "frozen", actor, reason,
        set_fields={"frozenByClaimId": claim_id, "frozenFrom": entry["state"], "frozenAt": utcnow(), "payoutId": None},
        action="ledger.freeze",
    )


async def unfreeze_entry(db: AsyncIOMotorDatabase, order_id: str, actor: Actor, reason: str) -> dict:
    """frozen -> on_hold (awaiting delivery, or hold period while holdUntil is ahead) or available."""
    entry = await find_entry(db, order_id)
    if entry["state"] != "frozen":
        raise conflict(f"This entry is {entry['state']}, not frozen.", code="invalid_ledger_transition")
    order = await db.orders.find_one({"_id": to_object_id(entry["orderId"])})
    if order and order.get("status") == "cancelled":
        raise conflict("The order is cancelled; its entry can't be released.", code="order_cancelled")
    now = utcnow()
    if not entry.get("deliveredAt"):
        to, fields = "on_hold", {"phase": "awaiting_delivery"}
    elif entry.get("holdUntil") and entry["holdUntil"] > now:
        to, fields = "on_hold", {"phase": "hold_period"}
    else:
        to, fields = "available", {"phase": None, "availableAt": now}
    fields["frozenByClaimId"] = None
    return await _transition(db, entry, ("frozen",), to, actor, reason, set_fields=fields, action="ledger.unfreeze")


async def cancel_entry(db: AsyncIOMotorDatabase, order_id: str, actor: Actor, reason: str, refunded: bool = True) -> dict:
    """Order cancelled or claim approved: the artist is not paid for it. Paid entries can't be cancelled."""
    entry = await find_entry(db, order_id)
    if entry["state"] == "cancelled":
        return entry
    if entry["state"] == "paid":
        raise conflict("This entry was already paid to the artist.", code="entry_already_paid")
    await _detach_from_payout(db, entry, actor, "Entry cancelled")
    return await _transition(
        db, entry, ("on_hold", "available", "requested", "frozen"), "cancelled", actor, reason,
        set_fields={"phase": None, "payoutId": None, "cancelledAt": utcnow(), "refunded": refunded}, action="ledger.cancel",
    )


# ---- Payouts -------------------------------------------------------------------------------


def _payout_method(artist: dict, method_id: Optional[str]) -> dict:
    methods = (artist.get("artistProfile") or {}).get("payoutMethods") or []
    if method_id:
        m = next((m for m in methods if str(m.get("id")) == method_id), None)
        if not m:
            raise bad_request("That payout method was not found.", code="payout_method_not_found")
        return m
    m = next((m for m in methods if m.get("isDefault")), None) or (methods[0] if methods else None)
    if not m:
        raise bad_request("Add a bank account or UPI ID before requesting a payout.", code="no_payout_method")
    return m


async def request_payout(db: AsyncIOMotorDatabase, artist: dict, payout_method_id: Optional[str]) -> dict:
    """All available entries -> requested, grouped into one payouts document. Atomic per entry, so
    no entry can be withdrawn twice. One open request at a time; respects minPayoutAmount."""
    artist_id = str(artist["_id"])
    await release_due_entries(db, artist_id=artist_id)
    method = _payout_method(artist, payout_method_id)
    s = await get_settings(db)
    if await db.payouts.find_one({"artistId": id_in(artist_id), "status": "requested"}, {"_id": 1}):
        raise conflict("You already have a payout waiting for approval.", code="payout_already_requested")

    payout_oid = ObjectId()
    pid = str(payout_oid)
    now = utcnow()
    await db.ledger_entries.update_many(
        {"artistId": id_in(artist_id), "state": "available"},
        {"$set": {"state": "requested", "payoutId": pid, "requestedAt": now, "updatedAt": now},
         "$push": {"history": _event("requested", artist, "Payout requested")}},
    )
    entries = await db.ledger_entries.find({"payoutId": pid, "state": "requested"}).to_list(None)
    amount = money.sum_amounts(entries)

    async def _revert(note: str) -> None:
        await db.ledger_entries.update_many(
            {"payoutId": pid, "state": "requested"},
            {"$set": {"state": "available", "payoutId": None, "updatedAt": utcnow()}, "$push": {"history": _event("available", artist, note)}},
        )

    if not entries:
        raise bad_request("Nothing is available to withdraw yet.", code="nothing_available")
    if amount < s.minPayoutAmount:
        await _revert("Below minimum payout")
        raise bad_request(f"The minimum payout is {money.format_inr(s.minPayoutAmount)}.", code="below_min_payout")
    doc = {
        "_id": payout_oid,
        "artistId": artist_id,
        "artistName": artist.get("name"),
        "amount": amount,
        "entryIds": [str(e["_id"]) for e in entries],
        "orderCodes": [e["orderCode"] for e in entries],
        "methodId": str(method.get("id")),
        "method": payout_method_view(method).model_dump(),
        "status": "requested",
        "utr": None,
        "requestedAt": now,
        "decidedAt": None,
        "decidedBy": None,
        "rejectReason": None,
    }
    try:
        await db.payouts.insert_one(doc)
    except Exception:
        await _revert("Payout could not be saved")
        raise
    await audit(db, actor=artist, action="payout.request", area="Payouts", entity=("payout", pid),
                summary=f"{artist.get('name')} requested payout {money.format_inr(amount)} ({len(entries)} sales)",
                after={"amount": amount, "entryIds": doc["entryIds"]})
    return doc


async def get_payout_doc(db: AsyncIOMotorDatabase, payout_id: str) -> dict:
    oid = to_object_id(payout_id)
    doc = await db.payouts.find_one({"_id": oid}) if oid else None
    if not doc:
        raise not_found("Payout")
    return doc


async def approve_payout(db: AsyncIOMotorDatabase, payout_id: str, utr: str, actor: Mapping[str, Any]) -> dict:
    """requested -> paid, store UTR on the payout and its entries. Audited."""
    payout = await get_payout_doc(db, payout_id)
    utr = utr.strip()
    now = utcnow()
    updated = await db.payouts.find_one_and_update(
        {"_id": payout["_id"], "status": "requested"},
        {"$set": {"status": "paid", "utr": utr, "decidedAt": now, "decidedBy": _by(actor)}},
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        raise conflict(f"This payout is already {payout['status']}.", code="payout_already_decided")
    await db.ledger_entries.update_many(
        {"payoutId": str(payout["_id"]), "state": "requested"},
        {"$set": {"state": "paid", "paidAt": now, "utr": utr, "updatedAt": now}, "$push": {"history": _event("paid", actor, f"UTR {utr}")}},
    )
    # The payout records exactly the entries that were paid (an entry frozen mid-approval is not).
    paid_entries = await db.ledger_entries.find({"payoutId": str(payout["_id"]), "state": "paid"}).to_list(None)
    updated = await db.payouts.find_one_and_update(
        {"_id": payout["_id"]},
        {"$set": {"amount": money.sum_amounts(paid_entries), "entryIds": [str(e["_id"]) for e in paid_entries],
                  "orderCodes": [e["orderCode"] for e in paid_entries]}},
        return_document=ReturnDocument.AFTER,
    )
    await audit(db, actor=actor, action="payout.approve", area="Payouts", entity=("payout", payout["_id"]),
                summary=f"{_by(actor)} approved payout {money.format_inr(updated['amount'])} to {updated.get('artistName')}",
                before={"status": "requested"}, after={"status": "paid", "utr": utr})
    return updated


async def reject_payout(db: AsyncIOMotorDatabase, payout_id: str, reason: str, actor: Mapping[str, Any]) -> dict:
    """requested -> rejected; its entries go back to available. Audited."""
    payout = await get_payout_doc(db, payout_id)
    updated = await db.payouts.find_one_and_update(
        {"_id": payout["_id"], "status": "requested"},
        {"$set": {"status": "rejected", "rejectReason": reason, "decidedAt": utcnow(), "decidedBy": _by(actor)}},
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        raise conflict(f"This payout is already {payout['status']}.", code="payout_already_decided")
    await db.ledger_entries.update_many(
        {"payoutId": str(payout["_id"]), "state": "requested"},
        {"$set": {"state": "available", "payoutId": None, "updatedAt": utcnow()}, "$push": {"history": _event("available", actor, f"Payout rejected: {reason}")}},
    )
    await audit(db, actor=actor, action="payout.reject", area="Payouts", entity=("payout", payout["_id"]),
                summary=f"{_by(actor)} rejected payout {money.format_inr(updated['amount'])} to {updated.get('artistName')}: {reason}",
                before={"status": "requested"}, after={"status": "rejected", "reason": reason})
    return updated


async def list_payouts(db: AsyncIOMotorDatabase, artist_id: Optional[str] = None, status: Optional[str] = None) -> list[Payout]:
    q: dict[str, Any] = {}
    if artist_id:
        q["artistId"] = id_in(artist_id)
    if status:
        q["status"] = status
    docs = await db.payouts.find(q).sort("requestedAt", -1).to_list(500)
    return [payout_view(d) for d in docs]


# ---- Wallet --------------------------------------------------------------------------------


async def list_entries(db: AsyncIOMotorDatabase, artist_id: Optional[str] = None, state: Optional[str] = None) -> list[LedgerEntry]:
    if artist_id:
        await release_due_entries(db, artist_id=artist_id)
    q: dict[str, Any] = {}
    if artist_id:
        q["artistId"] = id_in(artist_id)
    if state:
        q["state"] = state
    docs = await db.ledger_entries.find(q).sort("createdAt", -1).to_list(1000)
    return [entry_view(d) for d in docs]


def buckets_and_totals(entries: list[dict]) -> tuple[WalletBuckets, int, int, int, int]:
    """(buckets, totalEarned, remainingPayments, lifetimePaid, lifetimeSales) from raw entries."""
    year = utcnow().astimezone(IST).year
    b = WalletBuckets()
    paid_total = earned = sales = 0
    for e in entries:
        amt, state = int(e["amount"]), e["state"]
        if state == "cancelled":
            continue
        earned += amt
        sales += 1
        if state == "on_hold":
            if e.get("phase") == "hold_period":
                b.onHold += amt
            else:
                b.upcoming += amt
        elif state == "available":
            b.available += amt
        elif state == "requested":
            b.requested += amt
        elif state == "frozen":
            b.frozen += amt
        elif state == "paid":
            paid_total += amt
            paid_at = e.get("paidAt")
            if paid_at and paid_at.astimezone(IST).year == year:
                b.paidThisYear += amt
    return b, earned, money.remaining_payable(earned, paid_total), paid_total, sales


async def wallet_view(db: AsyncIOMotorDatabase, artist: dict) -> Wallet:
    artist_id = str(artist["_id"])
    await release_due_entries(db, artist_id=artist_id)
    s = await get_settings(db)
    raw = await db.ledger_entries.find({"artistId": id_in(artist_id)}).sort("createdAt", -1).to_list(1000)
    buckets, earned, remaining, paid, sales = buckets_and_totals(raw)
    methods = (artist.get("artistProfile") or {}).get("payoutMethods") or []
    default = next((m for m in methods if m.get("isDefault")), None) or (methods[0] if methods else None)
    upcoming_holds = sorted((e for e in raw if e["state"] == "on_hold" and e.get("holdUntil")), key=lambda e: e["holdUntil"])
    next_release_at = upcoming_holds[0]["holdUntil"] if upcoming_holds else None
    next_release_amount = sum(int(e["amount"]) for e in upcoming_holds if e["holdUntil"] == next_release_at) if next_release_at else 0
    open_payout = await db.payouts.find_one({"artistId": id_in(artist_id), "status": "requested"}, {"_id": 1})
    blocked: Optional[str] = None
    if buckets.available <= 0:
        blocked = "nothing_available"
    elif open_payout:
        blocked = "payout_already_requested"
    elif not default:
        blocked = "no_payout_method"
    elif buckets.available < s.minPayoutAmount:
        blocked = "below_min_payout"
    return Wallet(
        buckets=buckets,
        totalEarned=earned,
        remainingPayments=remaining,
        lifetimePaid=paid,
        lifetimeSales=sales,
        commissionPercent=s.commissionPercent,
        entries=[entry_view(e) for e in raw],
        defaultPayoutMethod=payout_method_view(default) if default else None,
        canRequestPayout=blocked is None,
        payoutBlockedReason=blocked,
        minPayoutAmount=s.minPayoutAmount,
        nextReleaseAt=next_release_at,
        nextReleaseAmount=next_release_amount,
    )


# ---- Statements and commission invoices ----------------------------------------------------


async def statement_months(db: AsyncIOMotorDatabase, artist_id: str) -> list[str]:
    months: set[str] = set()
    async for e in db.ledger_entries.find({"artistId": id_in(artist_id), "state": {"$ne": "cancelled"}, "deliveredAt": {"$ne": None}}, {"deliveredAt": 1}):
        months.add(month_key(e["deliveredAt"]))
    async for p in db.payouts.find({"artistId": id_in(artist_id), "status": "paid"}, {"decidedAt": 1}):
        months.add(month_key(p.get("decidedAt")))
    months.discard(None)
    return sorted(months, reverse=True)  # type: ignore[arg-type]


async def _month_entries(db: AsyncIOMotorDatabase, artist_id: str, month: str) -> list[dict]:
    docs = await db.ledger_entries.find({"artistId": id_in(artist_id), "state": {"$ne": "cancelled"}, "deliveredAt": {"$ne": None}}).to_list(2000)
    return sorted((d for d in docs if month_key(d["deliveredAt"]) == month), key=lambda d: d["deliveredAt"])


def _month_label(month: str) -> str:
    return datetime.strptime(month, "%Y-%m").strftime("%b %Y")


async def statement_view(db: AsyncIOMotorDatabase, artist_id: str, month: str, pdf_available: bool = False) -> Statement:
    """Sales = orders delivered in the month (India time). Paid = payouts approved in the month."""
    entries = await _month_entries(db, artist_id, month)
    lines = [
        StatementLine(orderCode=e["orderCode"], artworkTitle=e.get("artworkTitle") or "", date=e["deliveredAt"],
                      price=e["gross"], commission=e["commission"], net=e["amount"])
        for e in entries
    ]
    payouts = [p for p in await db.payouts.find({"artistId": id_in(artist_id), "status": "paid"}).sort("decidedAt", 1).to_list(500)
               if month_key(p.get("decidedAt")) == month]
    label = _month_label(month)
    base = f"/artist/statements/{month}"
    downloads = [
        StatementDownload(label=f"Statement, {label}", kind="statement", url=f"{base}/pdf" if pdf_available else base),
    ]
    if lines:
        downloads.append(StatementDownload(label=f"GST invoice for commission, {label}", kind="commission_invoice",
                                           url=f"{base}/commission-invoice/pdf" if pdf_available else f"{base}/commission-invoice"))
    for p in payouts:
        codes = ", ".join(p.get("orderCodes") or [])
        downloads.append(StatementDownload(label=f"Payout receipt, {codes} · UTR {p.get('utr')}", kind="payout_receipt",
                                           url=f"/artist/payouts/{p['_id']}/receipt.pdf" if pdf_available else f"/artist/payouts/{p['_id']}"))
    return Statement(
        month=month,
        lines=lines,
        salesTotal=sum(line.price for line in lines),
        commissionTotal=sum(line.commission for line in lines),
        netTotal=sum(line.net for line in lines),
        paidTotal=sum(int(p["amount"]) for p in payouts),
        payouts=[payout_view(p) for p in payouts],
        downloads=downloads,
    )


async def _stable_invoice_number(db: AsyncIOMotorDatabase, key: str, prefix: str) -> tuple[str, datetime]:
    existing = await db.invoices.find_one({"_id": key})
    if existing:
        return existing["number"], existing["issuedAt"]
    number, issued = await ids.next_invoice_number(db, prefix), utcnow()
    try:
        await db.invoices.insert_one({"_id": key, "number": number, "issuedAt": issued})
    except DuplicateKeyError:
        existing = await db.invoices.find_one({"_id": key})
        return existing["number"], existing["issuedAt"]
    return number, issued


async def commission_invoice(db: AsyncIOMotorDatabase, artist: dict, month: str) -> Invoice:
    """KalaSetu's GST invoice to the artist for the month's commission (taxable = commission,
    GST at commissionGstPercent). Uses each order's snapshot commission."""
    artist_id = str(artist["_id"])
    entries = await _month_entries(db, artist_id, month)
    if not entries:
        raise not_found("Commission for that month")
    s = await get_settings(db)
    number, issued = await _stable_invoice_number(db, f"commission:{artist_id}:{month}", "KSC")
    lines = []
    for e in entries:
        gst = money.commission_invoice_gst(int(e["commission"]), s)
        lines.append(InvoiceLine(
            description=f"Marketplace commission {e['commissionPercent']:g}% on {e['orderCode']} · {e.get('artworkTitle') or ''}",
            hsn="998599", taxable=e["commission"], gstPercent=s.commissionGstPercent, gst=gst, amount=int(e["commission"]) + gst,
        ))
    p = artist.get("artistProfile") or {}
    place = ", ".join(x for x in (p.get("village"), p.get("district"), p.get("state")) if x)
    return Invoice(
        invoiceNumber=number, kind="commission", issuedAt=issued,
        seller=InvoiceParty(name=s.legalName, address=s.registeredAddress, gstin=s.gstin),
        buyer=InvoiceParty(name=artist.get("name") or "Artist", address=place or None),
        period=month, lines=lines,
        taxableTotal=sum(line.taxable for line in lines),
        gstTotal=sum(line.gst for line in lines),
        total=sum(line.amount for line in lines),
    )


# ---- Admin summary -------------------------------------------------------------------------


async def escrow_summary(db: AsyncIOMotorDatabase) -> EscrowSummary:
    """D7 / D1 totals across all artists."""
    await release_due_entries(db)
    buckets = {k: EscrowBucket(amount=0, count=0) for k in ("before", "hold", "frozen", "available", "requested", "paid")}
    this_month = month_key(utcnow())
    async for e in db.ledger_entries.find({"state": {"$ne": "cancelled"}}, {"state": 1, "phase": 1, "amount": 1, "paidAt": 1}):
        state = e["state"]
        key = None
        if state == "on_hold":
            key = "hold" if e.get("phase") == "hold_period" else "before"
        elif state in ("frozen", "available", "requested"):
            key = state
        elif state == "paid" and month_key(e.get("paidAt")) == this_month:
            key = "paid"
        if key:
            buckets[key].amount += int(e["amount"])
            buckets[key].count += 1
    return EscrowSummary(
        heldInEscrow=buckets["before"].amount + buckets["hold"].amount + buckets["frozen"].amount,
        heldBeforeDelivery=buckets["before"],
        onHold=buckets["hold"],
        frozen=buckets["frozen"],
        available=buckets["available"],
        requested=buckets["requested"],
        paidThisMonth=buckets["paid"],
        asOf=utcnow(),
    )


async def list_entries_page(
    db: AsyncIOMotorDatabase, state: Optional[str] = None, artist_id: Optional[str] = None, page: int = 1, page_size: int = 20
) -> tuple[list[LedgerEntry], int]:
    """For GET /admin/escrow/entries: (items, total), newest first."""
    await release_due_entries(db)
    q: dict[str, Any] = {}
    if state:
        q["state"] = state
    if artist_id:
        q["artistId"] = id_in(artist_id)
    total = await db.ledger_entries.count_documents(q)
    docs = await db.ledger_entries.find(q).sort("createdAt", -1).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    return [entry_view(d) for d in docs], total


__all__ = [
    "AppError",
    "approve_payout", "cancel_entry", "commission_invoice", "create_entry_for_order", "entry_for_order", "entry_view",
    "escrow_summary", "find_entry", "freeze_entry", "get_payout_doc", "list_entries", "list_entries_page", "list_payouts",
    "money_chip", "payout_view", "reject_payout", "release_due_entries", "release_entry_now", "request_payout",
    "start_hold", "statement_months", "statement_view", "unfreeze_entry", "wallet_view",
]
