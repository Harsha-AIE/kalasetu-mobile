"""Buyers (D9). Masked contacts; Kala Patron = bought from 2+ artists. Reveal is audited and needs a reason."""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, Request
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import client_ip, require_permission
from app.core.database import get_db
from app.core.errors import not_found
from app.core.permissions import Perm
from app.models.base import safe_regex, to_object_id
from app.schemas.common import Page
from app.schemas.content import RevealedContact, RevealInput
from app.schemas.views import AdminBuyerDetail, AdminBuyerRow
from app.services import orders as order_service
from app.services.admin_views import mask_any_phone, mask_email
from app.services.audit import audit

router = APIRouter()


def _default_address(buyer: dict) -> Optional[dict]:
    addresses = buyer.get("addresses") or []
    return next((a for a in addresses if a.get("isDefault")), addresses[0] if addresses else None)


async def _aggregates(db: AsyncIOMotorDatabase, buyer_ids: Optional[list[str]] = None) -> dict[str, dict]:
    match: dict = {"status": {"$ne": "cancelled"}}
    if buyer_ids is not None:
        match["buyerId"] = {"$in": buyer_ids}
    out: dict[str, dict] = {}
    async for row in db.orders.aggregate([
        {"$match": match},
        {"$group": {"_id": "$buyerId", "orders": {"$sum": 1}, "spend": {"$sum": "$pricing.total"}, "artists": {"$addToSet": "$artistId"}}},
    ]):
        out[str(row["_id"])] = {"orders": row["orders"], "spend": int(row["spend"] or 0), "artists": len(row["artists"])}
    async for c in db.damage_claims.find({"status": "open"}, {"buyerId": 1}):
        out.setdefault(str(c["buyerId"]), {"orders": 0, "spend": 0, "artists": 0})["claim"] = True
    return out


def _row(buyer: dict, agg: dict) -> AdminBuyerRow:
    addr = _default_address(buyer) or {}
    return AdminBuyerRow(
        id=str(buyer["_id"]),
        name=buyer.get("name") or "(no name yet)",
        city=buyer.get("city") or addr.get("city"),
        emailMasked=mask_email(buyer.get("email")),
        phoneMasked=mask_any_phone(buyer.get("phone")),
        orders=agg.get("orders", 0),
        spend=agg.get("spend", 0),
        isKalaPatron=agg.get("artists", 0) >= 2,
        hasOpenClaim=bool(agg.get("claim")),
        status=buyer.get("status", "active"),
    )


async def _buyer(db: AsyncIOMotorDatabase, buyer_id: str) -> dict:
    oid = to_object_id(buyer_id)
    doc = await db.users.find_one({"_id": oid, "role": "consumer"}) if oid else None
    if not doc:
        raise not_found("Buyer")
    return doc


@router.get("", response_model=Page[AdminBuyerRow])
async def list_buyers(
    q: Optional[str] = Query(None, max_length=100),
    status: Optional[Literal["active", "suspended", "claim_open", "patron"]] = None,
    withOrders: bool = True,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    admin: dict = Depends(require_permission(Perm.buyers_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: dict = {"role": "consumer"}
    if status in ("active", "suspended"):
        query["status"] = status
    if q:
        query["$or"] = [{"name": safe_regex(q)}, {"city": safe_regex(q)}, {"addresses.city": safe_regex(q)}]
    aggs = await _aggregates(db)
    rows = [_row(b, aggs.get(str(b["_id"]), {})) async for b in db.users.find(query).sort("createdAt", 1)]
    if withOrders:
        rows = [r for r in rows if r.orders]
    if status == "claim_open":
        rows = [r for r in rows if r.hasOpenClaim]
    elif status == "patron":
        rows = [r for r in rows if r.isKalaPatron]
    rows.sort(key=lambda r: -r.spend)
    return Page[AdminBuyerRow](items=rows[(page - 1) * pageSize : page * pageSize], total=len(rows), page=page, pageSize=pageSize)


@router.get("/{buyer_id}", response_model=AdminBuyerDetail)
async def get_buyer(buyer_id: str, admin: dict = Depends(require_permission(Perm.buyers_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    buyer = await _buyer(db, buyer_id)
    bid = str(buyer["_id"])
    agg = (await _aggregates(db, [bid])).get(bid, {})
    addr = _default_address(buyer)
    orders = await db.orders.find({"buyerId": bid}).sort("createdAt", -1).to_list(10)
    tickets = await db.support_tickets.find({"requesterId": bid, "status": {"$in": ["open", "replied"]}}, {"code": 1, "subject": 1, "status": 1, "orderCode": 1}).to_list(20)
    certificates = [o["certificateId"] for o in orders if o.get("certificateId") and o.get("status") != "cancelled"]
    return AdminBuyerDetail(
        **_row(buyer, agg).model_dump(),
        defaultAddress=", ".join(x for x in ((addr or {}).get("area"), (addr or {}).get("city")) if x) + (f" {addr.get('pincode')}" if addr and addr.get("pincode") else "") or None,
        recentOrders=[await order_service.consumer_order_view(db, o) for o in orders],
        openTickets=[{"id": str(t["_id"]), "code": t.get("code"), "subject": t.get("subject"), "status": t.get("status"), "orderCode": t.get("orderCode")} for t in tickets],
        certificates=certificates,
    )


@router.post("/{buyer_id}/reveal", response_model=RevealedContact, summary="Unmask contact (audited)")
async def reveal_buyer_contact(buyer_id: str, payload: RevealInput, request: Request, admin: dict = Depends(require_permission(Perm.contacts_reveal)), db: AsyncIOMotorDatabase = Depends(get_db)):
    buyer = await _buyer(db, buyer_id)
    a = _default_address(buyer) or {}
    address = ", ".join(x for x in (a.get("fullName"), a.get("line1"), a.get("line2"), a.get("area"), a.get("city"), a.get("state"), a.get("pincode")) if x) or None
    await audit(
        db,
        actor=admin,
        action="contact.reveal",
        area="Buyers",
        entity=("buyer", buyer["_id"]),
        summary=f"{admin['name']} revealed the contact of buyer {buyer.get('name')}: {payload.reason}",
        after={"reason": payload.reason},
        ip=client_ip(request),
    )
    return RevealedContact(email=buyer.get("email"), phone=buyer.get("phone"), address=address)
