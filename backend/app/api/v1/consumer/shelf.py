"""My Kala Shelf (C-SIG1): certificates, the stories behind each piece, Ghar Mein Kala photos.

Certificates come from the buyer's non-cancelled orders (status pending_delivery until the order
is delivered). Stories are the published chapters of the artists the buyer bought from.
"""

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_consumer
from app.core.database import get_db
from app.models.base import to_object_id
from app.schemas.views import ShelfCertificate, ShelfStory, ShelfView
from app.services import catalog as cat
from app.services.settings import get_settings

router = APIRouter()


@router.get("", response_model=ShelfView)
async def get_shelf(consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    s = await get_settings(db)
    orders = (
        await db.orders.find({"buyerId": cat.id_in(consumer["_id"]), "status": {"$ne": "cancelled"}})
        .sort([("createdAt", -1)])
        .to_list(500)
    )
    art_ids = [str(o.get("artworkId") or (o.get("artwork") or {}).get("id") or "") for o in orders]
    oids = [x for x in (to_object_id(a) for a in art_ids) if x]
    artworks = {str(a["_id"]): a for a in await db.artworks.find({"_id": {"$in": oids}}).to_list(None)}
    artists = await cat.load_artists(db, [o.get("artistId") for o in orders if o.get("artistId")])
    saved = await cat.saved_ids(db, consumer, artworks.keys())

    certificates: list[ShelfCertificate] = []
    for order, art_id in zip(orders, art_ids):
        art = artworks.get(art_id)
        cert = order.get("certificateId") or (art or {}).get("certificateId")
        if not art or not cert:
            continue
        card = cat.artwork_card(art, artists.get(str(order.get("artistId") or art.get("artistId"))), s, art_id in saved)
        certificates.append(
            ShelfCertificate(
                certificateId=cert,
                orderId=str(order["_id"]),
                orderCode=order.get("code") or "",
                artwork=card,
                status="valid" if order.get("status") in ("delivered", "completed") else "pending_delivery",
                moneyChip=order.get("moneyChip"),
                expectedDeliveryAt=order.get("expectedDeliveryAt"),
            )
        )

    artist_ids = list(dict.fromkeys(str(o.get("artistId")) for o in orders if o.get("artistId")))
    stories: list[ShelfStory] = []
    for aid in artist_ids:
        artist = artists.get(aid)
        if not artist:
            continue
        for chapter in await cat.published_chapters(db, aid):
            stories.append(
                ShelfStory(artistId=aid, artistName=artist.get("name") or "", chapter=chapter, isNew=cat.recent(chapter.updatedAt, 14))
            )

    community = (
        await db.reviews.find({"status": {"$ne": "hidden"}, "homePhotoUrl": {"$nin": [None, ""]}})
        .sort([("createdAt", -1)])
        .limit(12)
        .to_list(12)
    )
    mine = (
        await db.reviews.find({"buyerId": cat.id_in(consumer["_id"]), "homePhotoUrl": {"$nin": [None, ""]}})
        .sort([("createdAt", -1)])
        .to_list(100)
    )
    return ShelfView(
        certificates=certificates,
        stories=stories,
        homePhotos=[cat.review_view(r, public=True) for r in community],
        myWall=[cat.review_view(r) for r in mine],
        artistsSupported=len(artist_ids),
        isKalaPatron=len(artist_ids) >= 2,
    )
