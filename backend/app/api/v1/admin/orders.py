"""Orders (D5), order detail (D6) and damage-claim decisions.

All status and money changes go through services.orders / services.ledger (BE-MONEY), which
write the timeline, the ledger history and the audit log. This router only reads and delegates.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import require_permission
from app.core.database import get_db
from app.core.permissions import Perm
from app.models.base import safe_regex, serialize, utcnow
from app.schemas.admin import AuditEntry
from app.schemas.common import Page
from app.schemas.ledger import LedgerState
from app.schemas.order import ORDER_STATUS_LABELS, Invoice, Order, OrderCancel, OrderStatus, OrderStatusUpdate, PickupSchedule
from app.schemas.support import ClaimDecision, ClaimStatus, DamageClaim
from app.schemas.views import AdminOrderDetail
from app.services import ledger, orders as order_service
from app.services.admin_views import csv_response, date_range, oid_list

router = APIRouter()


def _query(status: Optional[str], q: Optional[str], from_date: Optional[datetime], to_date: Optional[datetime]) -> dict:
    query: dict = {**date_range("createdAt", from_date, to_date)}
    if status:
        query["status"] = status
    if q:
        rx = safe_regex(q)
        query["$or"] = [{"code": rx}, {"artwork.title": rx}, {"artwork.code": rx}, {"buyerName": rx}, {"artistName": rx}, {"buyerCity": rx}]
    return query


@router.get("/orders", response_model=Page[Order])
async def list_orders(
    status: Optional[OrderStatus] = None,
    money: Optional[LedgerState] = None,
    q: Optional[str] = Query(None, max_length=100, description="Order code, artwork or buyer"),
    fromDate: Optional[datetime] = Query(None, alias="from"),
    toDate: Optional[datetime] = Query(None, alias="to"),
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    admin: dict = Depends(require_permission(Perm.orders_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    await ledger.release_due_entries(db)
    query = _query(status, q, fromDate, toDate)
    if money:
        ids = [e["orderId"] async for e in db.ledger_entries.find({"state": money}, {"orderId": 1})]
        query["_id"] = {"$in": oid_list(ids)}
    total = await db.orders.count_documents(query)
    docs = await db.orders.find(query).sort("createdAt", -1).skip((page - 1) * pageSize).limit(pageSize).to_list(pageSize)
    return Page[Order](items=[await order_service.order_view(db, d) for d in docs], total=total, page=page, pageSize=pageSize)


@router.get("/orders/export.csv", response_class=Response)
async def export_orders(
    status: Optional[OrderStatus] = None,
    fromDate: Optional[datetime] = Query(None, alias="from"),
    toDate: Optional[datetime] = Query(None, alias="to"),
    admin: dict = Depends(require_permission(Perm.orders_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    docs = await db.orders.find(_query(status, None, fromDate, toDate)).sort("createdAt", -1).to_list(None)
    entries = {e["orderId"]: e async for e in db.ledger_entries.find({"orderId": {"$in": [str(d["_id"]) for d in docs]}})}
    rows = []
    for d in docs:
        p = d.get("pricing") or {}
        e = entries.get(str(d["_id"])) or {}
        rows.append([
            d.get("code"), (d.get("artwork") or {}).get("title"), d.get("artistName"), d.get("buyerName"), d.get("buyerCity"),
            p.get("price"), p.get("gst"), p.get("shippingFee"), p.get("total"), p.get("commission"), p.get("artistNet"),
            ORDER_STATUS_LABELS.get(d.get("status"), d.get("status")), e.get("state"), d.get("createdAt"),
        ])
    return csv_response(
        ["Order", "Artwork", "Artist", "Buyer", "City", "Price", "GST", "Shipping", "Buyer paid", "Commission", "Artist net", "Status", "Money", "Placed"],
        rows,
        f"kalasetu-orders-{utcnow():%Y%m%d}.csv",
    )


@router.get("/orders/{order_id}", response_model=AdminOrderDetail, summary="By id or code")
async def get_order(order_id: str, admin: dict = Depends(require_permission(Perm.orders_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.refresh_due(db, await order_service.get_order_doc(db, order_id))
    entry = await ledger.entry_for_order(db, str(order["_id"]))
    claim = await db.damage_claims.find_one({"orderId": str(order["_id"])}, sort=[("openedAt", -1)])
    entities = [{"entityType": "order", "entityId": {"$in": [str(order["_id"]), order.get("code")]}}]
    if entry:
        entities.append({"entityType": "ledger_entry", "entityId": str(entry["_id"])})
    if claim:
        entities.append({"entityType": {"$in": ["damage_claim", "claim"]}, "entityId": str(claim["_id"])})
        if claim.get("ticketId"):
            entities.append({"entityType": "ticket", "entityId": str(claim["ticketId"])})
    trail = await db.audit_log.find({"$or": entities}).sort("at", -1).to_list(100)
    return AdminOrderDetail(
        order=await order_service.order_view(db, order),
        ledger=ledger.entry_view(entry) if entry else None,
        claim=order_service.claim_view(claim) if claim else None,
        audit=[AuditEntry(**serialize(a)) for a in trail],
    )


@router.post("/orders/{order_id}/pickup", response_model=Order, summary="Schedule pickup (-> pickup_scheduled)")
async def schedule_pickup(order_id: str, payload: PickupSchedule, admin: dict = Depends(require_permission(Perm.orders_manage)), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.schedule_pickup(db, order_id, payload.windowStart, payload.windowEnd, admin, partner=payload.partner, tracking_id=payload.trackingId)
    return await order_service.order_view(db, order)


@router.post("/orders/{order_id}/status", response_model=Order, summary="Move logistics status")
async def update_status(order_id: str, payload: OrderStatusUpdate, admin: dict = Depends(require_permission(Perm.orders_manage)), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.advance_status(db, order_id, payload.status, admin, note=payload.note, at=payload.at, expected_delivery_at=payload.expectedDeliveryAt)
    return await order_service.order_view(db, order)


@router.post("/orders/{order_id}/cancel", response_model=Order)
async def cancel_order(order_id: str, payload: OrderCancel, admin: dict = Depends(require_permission(Perm.orders_manage)), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.cancel_order(db, order_id, payload.reason, payload.refund, admin)
    return await order_service.order_view(db, order)


@router.get("/orders/{order_id}/invoice", response_model=Invoice)
async def get_invoice(order_id: str, admin: dict = Depends(require_permission(Perm.orders_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await order_service.purchase_invoice(db, await order_service.get_order_doc(db, order_id))


@router.get("/claims", response_model=list[DamageClaim])
async def list_claims(status: Optional[ClaimStatus] = None, admin: dict = Depends(require_permission(Perm.orders_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await order_service.list_claims(db, status)


@router.get("/claims/{claim_id}", response_model=DamageClaim)
async def get_claim(claim_id: str, admin: dict = Depends(require_permission(Perm.orders_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return order_service.claim_view(await order_service.get_claim_doc(db, claim_id))


@router.post("/claims/{claim_id}/decide", response_model=DamageClaim)
async def decide_claim(claim_id: str, payload: ClaimDecision, admin: dict = Depends(require_permission(Perm.claims_decide)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return order_service.claim_view(await order_service.decide_claim(db, claim_id, payload.decision, payload.note, admin))
