"""Saved artworks (C6) and followed artists (C5 "Follow").

Wishlist rows: {userId, artworkId, savedAt, priceAtSave}. A row shows a price drop when the
artwork's price is now below priceAtSave (C6 banner). Saving bumps artworks.saves.
"""

from typing import Optional

from fastapi import APIRouter, Depends, Response, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.api.deps import get_current_consumer
from app.core.database import get_db
from app.core.errors import not_found
from app.models.base import to_object_id, utcnow
from app.schemas.review import FollowItem, WishlistItem, WishlistView
from app.services import catalog as cat
from app.services.settings import get_settings
from app.services.users import artist_card

router = APIRouter()


async def _wishlist_view(db: AsyncIOMotorDatabase, consumer: dict) -> WishlistView:
    s = await get_settings(db)
    rows = await db.wishlist.find({"userId": cat.id_in(consumer["_id"])}).sort([("savedAt", -1)]).to_list(500)
    oids = [o for o in (to_object_id(r["artworkId"]) for r in rows) if o]
    artworks = {
        str(a["_id"]): a
        for a in await db.artworks.find({"_id": {"$in": oids}, "status": {"$in": list(cat.PUBLIC_ARTWORK_STATUSES)}}).to_list(None)
    }
    artists = await cat.load_artists(db, [a.get("artistId") for a in artworks.values()])
    items: list[WishlistItem] = []
    for r in rows:
        art = artworks.get(str(r["artworkId"]))
        if not art:
            continue  # unpublished since it was saved
        at_save: Optional[int] = r.get("priceAtSave")
        price = art.get("price")
        dropped = bool(at_save and price is not None and price < at_save) or (
            cat.price_dropped(art) and bool(art.get("priceDroppedAt")) and art["priceDroppedAt"] > r["savedAt"]
        )
        previous = max(at_save or 0, art.get("previousPrice") or 0) if dropped else None
        card = cat.artwork_card(art, artists.get(str(art.get("artistId"))), s, saved=True, previous_price=previous)
        items.append(WishlistItem(artwork=card, savedAt=r["savedAt"], priceAtSave=at_save, priceDropped=dropped and art.get("status") == "live"))
    return WishlistView(items=items, priceDrops=sum(1 for i in items if i.priceDropped))


@router.get("/wishlist", response_model=WishlistView)
async def get_wishlist(consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await _wishlist_view(db, consumer)


@router.put("/wishlist/{artwork_id}", response_model=WishlistView, summary="Save an artwork (idempotent)")
async def save_artwork(artwork_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    art = await cat.find_artwork(db, artwork_id, {"status": "live"})
    if not art:
        raise not_found("Artwork")
    try:
        res = await db.wishlist.update_one(
            {"userId": str(consumer["_id"]), "artworkId": str(art["_id"])},
            {"$setOnInsert": {"savedAt": utcnow(), "priceAtSave": art.get("price")}},
            upsert=True,
        )
        if res.upserted_id is not None:
            await db.artworks.update_one({"_id": art["_id"]}, {"$inc": {"saves": 1}})
    except DuplicateKeyError:
        pass  # saved concurrently
    return await _wishlist_view(db, consumer)


@router.delete("/wishlist/{artwork_id}", response_model=WishlistView)
async def unsave_artwork(artwork_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    art = await cat.find_artwork(db, artwork_id)
    target = art["_id"] if art else artwork_id
    res = await db.wishlist.delete_many({"userId": cat.id_in(consumer["_id"]), "artworkId": cat.id_in(target)})
    if res.deleted_count and art:
        await db.artworks.update_one({"_id": art["_id"], "saves": {"$gt": 0}}, {"$inc": {"saves": -1}})
    return await _wishlist_view(db, consumer)


@router.get("/follows", response_model=list[FollowItem])
async def list_follows(consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    rows = await db.follows.find({"userId": cat.id_in(consumer["_id"])}).sort([("followedAt", -1)]).to_list(500)
    artists = await cat.load_artists(db, [r["artistId"] for r in rows])
    out = []
    for r in rows:
        a = artists.get(str(r["artistId"]))
        if a and a.get("status") != "suspended":
            out.append(FollowItem(artist=artist_card(a), followedAt=r["followedAt"]))
    return out


@router.put("/follows/{artist_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Follow an artist (idempotent)")
async def follow_artist(artist_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await cat.find_public_artist(db, artist_id)
    if not artist:
        raise not_found("Artist")
    try:
        await db.follows.update_one(
            {"userId": str(consumer["_id"]), "artistId": str(artist["_id"])},
            {"$setOnInsert": {"followedAt": utcnow()}},
            upsert=True,
        )
    except DuplicateKeyError:
        pass
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/follows/{artist_id}", status_code=status.HTTP_204_NO_CONTENT)
async def unfollow_artist(artist_id: str, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await cat.find_public_artist(db, artist_id)
    target = artist["_id"] if artist else artist_id
    await db.follows.delete_many({"userId": cat.id_in(consumer["_id"]), "artistId": cat.id_in(target)})
    return Response(status_code=status.HTTP_204_NO_CONTENT)
