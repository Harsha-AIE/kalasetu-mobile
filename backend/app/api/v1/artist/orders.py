"""Artist orders (A7) and pickup (A8). OWNER: BE-MONEY.

Responses use ArtistOrder: buyer first name + city only. The artist never moves logistics
status; POST /{id}/ready is the one exception (pickup_scheduled -> ready_for_pickup, with the
packing checklist complete). Logic in app/services/orders.py.
"""

from typing import Literal, Optional

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_artist
from app.core.database import get_db
from app.schemas.order import ArtistOrder, ArtistOrderList, PackingUpdate
from app.services import orders as order_service

router = APIRouter()


@router.get("", response_model=ArtistOrderList)
async def list_orders(
    tab: Optional[Literal["pickup", "in_transit", "completed", "other"]] = None,
    artist: dict = Depends(get_current_artist),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    return await order_service.artist_order_list(db, artist, tab)


@router.get("/{order_id}", response_model=ArtistOrder)
async def get_order(order_id: str, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.get_artist_order(db, artist, order_id)
    order = await order_service.refresh_due(db, order)
    return await order_service.artist_order_detail(db, order)


@router.put("/{order_id}/packing", response_model=ArtistOrder, summary="Tick the packing checklist")
async def update_packing(order_id: str, payload: PackingUpdate, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.update_packing(db, order_id, artist, payload)
    return await order_service.artist_order_detail(db, order)


@router.post("/{order_id}/ready", response_model=ArtistOrder, summary="Ready for pickup")
async def mark_ready(order_id: str, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await order_service.mark_ready_for_pickup(db, order_id, artist)
    return await order_service.artist_order_detail(db, order)
