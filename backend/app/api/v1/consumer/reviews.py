"""Rate and review (C12): rating, comment, Ghar Mein Kala home photo and Dhanyavaad Note.

- One review per order (unique index on reviews.orderId); only for the buyer's own
  delivered / completed orders. That makes every review a verified purchase.
- Buyers are stored and shown as first name + city only.
- The artist's artistProfile.stats.rating / reviewCount are updated as a running average.
"""

from fastapi import APIRouter, Depends, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.api.deps import get_current_consumer
from app.core.database import get_db
from app.core.errors import bad_request, conflict, not_found
from app.models.base import id_or_code_filter, to_object_id, utcnow
from app.schemas.review import Review, ReviewInput
from app.services import catalog as cat
from app.services.users import first_name

router = APIRouter()

REVIEWABLE_STATUSES = ("delivered", "completed")


@router.post("", response_model=Review, status_code=status.HTTP_201_CREATED)
async def create_review(payload: ReviewInput, consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    order = await db.orders.find_one({"$and": [id_or_code_filter(payload.orderId), {"buyerId": cat.id_in(consumer["_id"])}]})
    if not order:
        raise not_found("Order")
    if order.get("status") not in REVIEWABLE_STATUSES:
        raise bad_request("You can review a piece once it has been delivered.", code="order_not_delivered")
    if await db.reviews.find_one({"orderId": cat.id_in(order["_id"])}, {"_id": 1}):
        raise conflict("You have already reviewed this order.", code="already_reviewed")

    snap = order.get("artwork") or {}
    artwork_id = str(order.get("artworkId") or snap.get("id") or "")
    artwork = await db.artworks.find_one({"_id": to_object_id(artwork_id)}) if to_object_id(artwork_id) else None
    address = order.get("shippingAddress") or {}
    doc = {
        "orderId": str(order["_id"]),
        "orderCode": order.get("code"),
        "buyerId": str(consumer["_id"]),
        "artworkId": artwork_id,
        "artworkTitle": snap.get("title") or (artwork or {}).get("title") or "",
        "artworkImageUrl": snap.get("imageUrl") or (cat.primary_image(artwork) if artwork else None),
        "artistId": str(order.get("artistId") or (artwork or {}).get("artistId") or ""),
        "artistName": order.get("artistName") or (artwork or {}).get("artistName") or "",
        "buyerFirstName": order.get("buyerFirstName") or first_name(consumer.get("name")),
        "buyerCity": order.get("buyerCity") or address.get("city") or consumer.get("city") or "",
        "rating": payload.rating,
        "comment": (payload.comment or "").strip() or None,
        "homePhotoUrl": cat.check_url(payload.homePhotoUrl, "homePhotoUrl"),
        "thankYouNote": (payload.thankYouNote or "").strip() or None,
        "artistThanks": None,
        "verifiedPurchase": True,
        "status": "visible",
        "createdAt": utcnow(),
    }
    try:
        res = await db.reviews.insert_one(doc)
    except DuplicateKeyError:
        raise conflict("You have already reviewed this order.", code="already_reviewed")
    doc["_id"] = res.inserted_id
    await cat.add_rating_to_artist(db, doc["artistId"], payload.rating)
    return cat.review_view(doc)


@router.get("", response_model=list[Review], summary="My reviews")
async def list_my_reviews(consumer: dict = Depends(get_current_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    rows = await db.reviews.find({"buyerId": cat.id_in(consumer["_id"])}).sort([("createdAt", -1)]).to_list(200)
    return [cat.review_view(r) for r in rows]
