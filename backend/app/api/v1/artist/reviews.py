"""Reviews received (A12) and thanks back to buyers, relayed by KalaSetu.

Buyers appear as first name + city only. Hidden (moderated) reviews are left out.
Thanks can be sent once per review; KalaSetu relays it, so there is still no direct contact.
"""

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_artist
from app.core.database import get_db
from app.core.errors import conflict, not_found
from app.models.base import to_object_id, utcnow
from app.schemas.review import ArtistReviewsView, Review, ThanksInput
from app.services import catalog as cat

router = APIRouter()


@router.get("", response_model=ArtistReviewsView)
async def list_reviews(artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    rows = await db.reviews.find({"artistId": cat.id_in(artist["_id"]), "status": {"$ne": "hidden"}}).sort([("createdAt", -1)]).to_list(500)
    items = [cat.review_view(r) for r in rows]
    return ArtistReviewsView(
        summary=await cat.review_summary(db, artist["_id"], artist),
        items=items,
        thankYouNotes=[r for r in items if r.thankYouNote],
    )


@router.post("/{review_id}/thanks", response_model=Review, summary="Send thanks back through KalaSetu")
async def send_thanks(review_id: str, payload: ThanksInput, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    oid = to_object_id(review_id)
    doc = await db.reviews.find_one({"_id": oid, "artistId": cat.id_in(artist["_id"]), "status": {"$ne": "hidden"}}) if oid else None
    if not doc:
        raise not_found("Review")
    if doc.get("artistThanks"):
        raise conflict("You have already sent thanks for this review.", code="already_thanked")
    now = utcnow()
    res = await db.reviews.update_one(
        {"_id": doc["_id"], "artistThanks": {"$in": [None, ""]}},
        {"$set": {"artistThanks": payload.message.strip(), "artistThanksAt": now}},
    )
    if not res.modified_count:
        raise conflict("You have already sent thanks for this review.", code="already_thanked")
    return cat.review_view(await db.reviews.find_one({"_id": doc["_id"]}))
