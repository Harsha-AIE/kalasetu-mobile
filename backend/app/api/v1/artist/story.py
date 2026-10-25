"""Kala Katha builder (A-SIG1). Text only (no voice), four chapters: roots, guru, process, signature.

Always returns all four chapters (empty ones with their prompt, from schemas.review.STORY_CHAPTERS).
progressPercent = published chapters x 25. `publish: false` saves a draft that buyers don't see.
Saving the guru chapter with guruName also sets artistProfile.guruName. The signature chapter's
artworkId must be one of the artist's own works.
"""

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_artist
from app.core.database import get_db
from app.core.errors import bad_request
from app.models.base import id_or_code_filter, utcnow
from app.schemas.review import STORY_CHAPTERS, Story, StoryChapterInput, StoryChapterKey
from app.services import catalog as cat

router = APIRouter()

_TITLES = {key: title for key, title, _ in STORY_CHAPTERS}


@router.get("", response_model=Story)
async def get_story(artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await cat.story_view(db, artist["_id"])


@router.put("/{key}", response_model=Story)
async def save_chapter(
    key: StoryChapterKey,
    payload: StoryChapterInput,
    artist: dict = Depends(get_current_artist),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    artwork_id = None
    if key == "signature" and payload.artworkId:
        art = await db.artworks.find_one(
            {"$and": [id_or_code_filter(payload.artworkId, "code", "slug"), {"artistId": cat.id_in(artist["_id"])}]}, {"_id": 1}
        )
        if not art:
            raise bad_request("Pick one of your own artworks.", code="invalid_artwork")
        artwork_id = str(art["_id"])
    guru = (payload.guruName or "").strip() or None if key == "guru" else None
    now = utcnow()
    await db.story_chapters.update_one(
        {"artistId": str(artist["_id"]), "key": key},
        {
            "$set": {
                "title": (payload.title or "").strip() or _TITLES[key],
                "body": payload.body.strip(),
                "guruName": guru,
                "artworkId": artwork_id,
                "photos": [cat.check_url(u, "photos") for u in payload.photos],
                "status": "published" if payload.publish else "draft",
                "updatedAt": now,
            },
            "$setOnInsert": {"createdAt": now},
        },
        upsert=True,
    )
    if guru:
        await db.users.update_one({"_id": artist["_id"]}, {"$set": {"artistProfile.guruName": guru, "updatedAt": now}})
    return await cat.story_view(db, artist["_id"])
