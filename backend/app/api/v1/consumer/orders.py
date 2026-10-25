"""Buyer orders (C9, C10, C13), GST invoice and damage claims (C11). OWNER: BE-MONEY.

Responses use ConsumerOrder: no commission, no artist contact. Logic in app/services/orders.py.
"""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_consumer
from app.core.database import get_db
from app.core.errors import not_found
from app.schemas.common import Page
from app.schemas.order import ConsumerOrder, Invoice
from app.schemas.support import DamageClaim, DamageClaimInput
from app.services import documents
from app.services import orders as order_service

router = APIRouter()


@router.get("/orders", response_model=Page[ConsumerOrder])
async def list_orders(
    view: Optional[Literal["active", "past"]] = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=50),
    consumer: dict = Depends(get_current_consumer),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    items, total = await order_service.consumer_order_page(db, consumer, view, page, pageSize)
    return Page[ConsumerOrder](items=items, total=total, page=page, pageSize=pageSize)


@router.get("/orders/{order_id}", response_model=ConsumerOrder, summary="By id or code (KS-9823)")
async def get_order(order_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.get_buyer_order(db, consumer, order_id)
    order = await order_service.refresh_due(db, order)
    return await order_service.consumer_order_view(db, order)


@router.get("/orders/{order_id}/invoice", response_model=Invoice, summary="GST purchase invoice")
async def get_invoice(order_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.get_buyer_order(db, consumer, order_id)
    return await order_service.purchase_invoice(db, order)


@router.get("/orders/{order_id}/invoice/pdf", response_class=Response, summary="GST purchase invoice as PDF (501 pdf_unavailable without ReportLab)")
async def get_invoice_pdf(order_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.get_buyer_order(db, consumer, order_id)
    inv = await order_service.purchase_invoice(db, order)
    pdf = documents.invoice_pdf(inv)
    return Response(pdf, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{inv.invoiceNumber}.pdf"'})


@router.post("/orders/{order_id}/damage-claim", response_model=DamageClaim, status_code=status.HTTP_201_CREATED)
async def report_damage(order_id: str, payload: DamageClaimInput, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    claim = await order_service.open_damage_claim(db, order_id, consumer, payload.description, payload.photoUrls)
    return order_service.claim_view(claim)


@router.get("/claims/{claim_id}", response_model=DamageClaim)
async def get_claim(claim_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    claim = await order_service.get_claim_doc(db, claim_id)
    if str(claim["buyerId"]) != str(consumer["_id"]):
        raise not_found("Damage claim")
    return order_service.claim_view(claim)
