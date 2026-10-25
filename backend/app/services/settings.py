"""Platform settings: the single `settings` document (_id "platform").

Read with `await get_settings(db)`; it always returns a complete PlatformSettings,
filling anything missing from the defaults in app/schemas/settings.py.
"""

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.base import utcnow
from app.schemas.settings import PlatformSettings, PlatformSettingsUpdate

SETTINGS_ID = "platform"


async def ensure_settings(db: AsyncIOMotorDatabase) -> None:
    """Insert the default document on first start. Existing values are never overwritten."""
    defaults = PlatformSettings().model_dump(exclude={"updatedAt", "updatedBy"})
    await db.settings.update_one(
        {"_id": SETTINGS_ID},
        {"$setOnInsert": {**defaults, "updatedAt": utcnow(), "updatedBy": "system"}},
        upsert=True,
    )


async def get_settings(db: AsyncIOMotorDatabase) -> PlatformSettings:
    doc = await db.settings.find_one({"_id": SETTINGS_ID}) or {}
    doc.pop("_id", None)
    return PlatformSettings(**doc)


async def update_settings(
    db: AsyncIOMotorDatabase, changes: PlatformSettingsUpdate, actor_name: str
) -> tuple[PlatformSettings, dict, dict]:
    """Apply a partial update. Returns (new settings, before, after) with only the changed keys,
    ready to pass to audit()."""
    current = await get_settings(db)
    requested = changes.model_dump(exclude_unset=True, exclude_none=True)
    before = {k: getattr(current, k) for k in requested if getattr(current, k) != requested[k]}
    after = {k: requested[k] for k in before}
    if after:
        await db.settings.update_one(
            {"_id": SETTINGS_ID},
            {"$set": {**after, "updatedAt": utcnow(), "updatedBy": actor_name}},
            upsert=True,
        )
    return await get_settings(db), before, after
