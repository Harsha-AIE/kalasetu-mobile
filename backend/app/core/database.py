import logging

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING, TEXT, IndexModel

from app.core.config import settings

logger = logging.getLogger(__name__)


class DatabaseManager:
    def __init__(self) -> None:
        self.client: AsyncIOMotorClient | None = None
        self.db: AsyncIOMotorDatabase | None = None

    async def connect(self) -> None:
        logger.info("Connecting to MongoDB database %s", settings.MONGODB_DB_NAME)
        # tz_aware=True: datetimes come back as aware UTC values and serialize with +00:00.
        self.client = AsyncIOMotorClient(settings.MONGODB_URL, tz_aware=True, serverSelectionTimeoutMS=10000)
        self.db = self.client[settings.MONGODB_DB_NAME]
        await self.client.admin.command("ping")
        logger.info("MongoDB connection established.")

    async def close(self) -> None:
        if self.client:
            self.client.close()
            logger.info("MongoDB connection closed.")


db_manager = DatabaseManager()


async def get_db() -> AsyncIOMotorDatabase:
    """FastAPI dependency returning the database handle."""
    return db_manager.db


def _ix(*keys, **kwargs) -> IndexModel:
    return IndexModel(list(keys), **kwargs)


_STRING = {"$type": "string"}

# Every collection and its indexes, in one place. Created on startup; create_indexes is idempotent.
INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        _ix(("phone", ASCENDING), ("role", ASCENDING), unique=True),
        _ix(("artistProfile.slug", ASCENDING), unique=True, partialFilterExpression={"artistProfile.slug": _STRING}),
        _ix(("role", ASCENDING), ("artistProfile.verification.status", ASCENDING)),
        _ix(("createdAt", DESCENDING)),
    ],
    "sessions": [
        _ix(("expiresAt", ASCENDING), expireAfterSeconds=0),
        _ix(("subjectId", ASCENDING)),
    ],
    "otp_codes": [
        _ix(("phone", ASCENDING), ("role", ASCENDING), ("createdAt", DESCENDING)),
        _ix(("expiresAt", ASCENDING), expireAfterSeconds=3600),
    ],
    "admins": [_ix(("email", ASCENDING), unique=True)],
    "artworks": [
        _ix(("code", ASCENDING), unique=True),
        _ix(("slug", ASCENDING), unique=True),
        _ix(("artistId", ASCENDING), ("status", ASCENDING)),
        _ix(("status", ASCENDING), ("artFormId", ASCENDING), ("price", ASCENDING)),
        _ix(("status", ASCENDING), ("createdAt", DESCENDING)),
        _ix(("featured", DESCENDING), ("featuredScore", DESCENDING)),
        _ix(("sponsored", DESCENDING)),
        _ix(("certificateId", ASCENDING), unique=True, partialFilterExpression={"certificateId": _STRING}),
        _ix(
            ("title", TEXT),
            ("description", TEXT),
            ("artistName", TEXT),
            ("artForm", TEXT),
            ("medium", TEXT),
            name="artwork_text",
        ),
    ],
    "categories": [
        _ix(("kind", ASCENDING), ("slug", ASCENDING), unique=True),
        _ix(("kind", ASCENDING), ("order", ASCENDING)),
    ],
    "category_suggestions": [_ix(("status", ASCENDING), ("createdAt", DESCENDING))],
    "orders": [
        _ix(("code", ASCENDING), unique=True),
        _ix(("buyerId", ASCENDING), ("createdAt", DESCENDING)),
        _ix(("artistId", ASCENDING), ("status", ASCENDING)),
        _ix(("status", ASCENDING), ("createdAt", DESCENDING)),
        _ix(("artworkId", ASCENDING)),
        _ix(("paymentId", ASCENDING)),
    ],
    "payments": [
        _ix(("providerOrderId", ASCENDING), unique=True, partialFilterExpression={"providerOrderId": _STRING}),
        _ix(("buyerId", ASCENDING), ("createdAt", DESCENDING)),
    ],
    "ledger_entries": [
        _ix(("orderId", ASCENDING), unique=True),
        _ix(("artistId", ASCENDING), ("state", ASCENDING)),
        _ix(("state", ASCENDING), ("holdUntil", ASCENDING)),
        _ix(("payoutId", ASCENDING)),
    ],
    "payouts": [
        _ix(("artistId", ASCENDING), ("requestedAt", DESCENDING)),
        _ix(("status", ASCENDING), ("requestedAt", ASCENDING)),
    ],
    "damage_claims": [
        _ix(("orderId", ASCENDING)),
        _ix(("status", ASCENDING), ("openedAt", DESCENDING)),
    ],
    "support_tickets": [
        _ix(("code", ASCENDING), unique=True),
        _ix(("requesterId", ASCENDING), ("createdAt", DESCENDING)),
        _ix(("status", ASCENDING), ("priority", ASCENDING), ("createdAt", DESCENDING)),
        _ix(("orderId", ASCENDING)),
    ],
    "reviews": [
        _ix(("orderId", ASCENDING), unique=True),
        _ix(("artistId", ASCENDING), ("createdAt", DESCENDING)),
        _ix(("artworkId", ASCENDING)),
    ],
    "wishlist": [_ix(("userId", ASCENDING), ("artworkId", ASCENDING), unique=True)],
    "follows": [_ix(("userId", ASCENDING), ("artistId", ASCENDING), unique=True)],
    "story_chapters": [_ix(("artistId", ASCENDING), ("key", ASCENDING), unique=True)],
    "waitlist": [
        _ix(("email", ASCENDING), ("type", ASCENDING), unique=True),
        _ix(("status", ASCENDING), ("createdAt", DESCENDING)),
    ],
    "banners": [_ix(("placement", ASCENDING), ("status", ASCENDING))],
    "faqs": [_ix(("audience", ASCENDING), ("order", ASCENDING))],
    "audit_log": [
        _ix(("at", DESCENDING)),
        _ix(("actorId", ASCENDING), ("at", DESCENDING)),
        _ix(("entityType", ASCENDING), ("entityId", ASCENDING), ("at", DESCENDING)),
    ],
}


async def ensure_indexes(db: AsyncIOMotorDatabase) -> None:
    for collection, indexes in INDEXES.items():
        await db[collection].create_indexes(indexes)
    logger.info("Indexes ensured on %d collections.", len(INDEXES))
