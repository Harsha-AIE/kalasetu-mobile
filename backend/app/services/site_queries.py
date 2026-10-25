"""Queries shared by the admin routers and the public site router (owner: BE-ADMIN). Read-only."""

from datetime import timedelta
from typing import Optional

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.base import utcnow
from app.schemas.content import WaitlistStats

# Artists who have started verification and are waiting on the desk.
QUEUE_FILTER = {"role": "artist", "artistProfile.verification.status": {"$in": ["in_progress", "info_requested"]}}


async def waitlist_stats(db: AsyncIOMotorDatabase) -> WaitlistStats:
    now = utcnow()
    artists = await db.waitlist.count_documents({"type": "artist"})
    buyers = await db.waitlist.count_documents({"type": "buyer"})
    this_week = await db.waitlist.count_documents({"createdAt": {"$gt": now - timedelta(days=7)}})
    last_week = await db.waitlist.count_documents({"createdAt": {"$gt": now - timedelta(days=14), "$lte": now - timedelta(days=7)}})
    growth: Optional[float] = round((this_week - last_week) * 100 / last_week) if last_week else None
    return WaitlistStats(total=artists + buyers, artists=artists, buyers=buyers, weekGrowthPercent=growth)


async def verification_queue_docs(db: AsyncIOMotorDatabase, limit: int = 200) -> list[dict]:
    """Oldest first, by when the artist first submitted (falls back to sign-up time)."""
    docs = await db.users.find(QUEUE_FILTER).to_list(limit if limit else None)
    docs.sort(key=lambda d: queue_since(d) or d.get("createdAt") or utcnow())
    return docs[:limit] if limit else docs


def queue_since(artist: dict):
    checks = (((artist.get("artistProfile") or {}).get("verification") or {}).get("checks") or {}).values()
    times = [c.get("submittedAt") for c in checks if c.get("submittedAt")]
    return min(times) if times else artist.get("createdAt")
