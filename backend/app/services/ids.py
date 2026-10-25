"""Human-readable codes from atomic counters in the `counters` collection.

    KS-9835         order        (next_order_code)
    KS-A134         artwork      (next_artwork_code)
    SUP-2042        ticket       (next_ticket_code)
    KS-AC-2026-04418 certificate (next_certificate_id)
    KSI-2026-000001 invoice      (next_invoice_number)
"""

import secrets

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument

from app.models.base import utcnow

# Starting points chosen to sit after the DATA.md sample codes.
_START = {"order": 9900, "artwork": 200, "ticket": 2100, "certificate": 4500, "invoice": 0}


async def next_sequence(db: AsyncIOMotorDatabase, name: str) -> int:
    start = _START.get(name.split(":")[0], 0)
    # Two-step so the first value is start + 1 without a race: $setOnInsert cannot share a field with $inc.
    await db.counters.update_one({"_id": name}, {"$setOnInsert": {"value": start}}, upsert=True)
    doc = await db.counters.find_one_and_update(
        {"_id": name}, {"$inc": {"value": 1}}, return_document=ReturnDocument.AFTER
    )
    return int(doc["value"])


async def next_order_code(db: AsyncIOMotorDatabase) -> str:
    return f"KS-{await next_sequence(db, 'order')}"


async def next_artwork_code(db: AsyncIOMotorDatabase) -> str:
    return f"KS-A{await next_sequence(db, 'artwork')}"


async def next_ticket_code(db: AsyncIOMotorDatabase) -> str:
    return f"SUP-{await next_sequence(db, 'ticket')}"


async def next_certificate_id(db: AsyncIOMotorDatabase) -> str:
    year = utcnow().year
    return f"KS-AC-{year}-{await next_sequence(db, f'certificate:{year}'):05d}"


async def next_invoice_number(db: AsyncIOMotorDatabase, prefix: str = "KSI") -> str:
    year = utcnow().year
    return f"{prefix}-{year}-{await next_sequence(db, f'invoice:{prefix}:{year}'):06d}"


def pickup_code() -> str:
    """4-digit code the artist shows the logistics partner."""
    return f"{secrets.randbelow(10000):04d}"
