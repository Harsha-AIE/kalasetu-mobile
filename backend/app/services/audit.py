"""Append-only audit log. Call audit() on every admin or ops change (BUILD_PLAN conventions).

Example:
    await audit(db, actor=admin, action="payout.approve", area="Payouts",
                entity=("payout", payout_id),
                summary=f"{admin['name']} approved payout {format_inr(amount)} to {artist_name}",
                before={"status": "requested"}, after={"status": "paid", "utr": utr})
"""

from typing import Any, Mapping, Optional

from fastapi.encoders import jsonable_encoder
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.base import utcnow


def _actor_fields(actor: Optional[Mapping[str, Any]]) -> dict:
    if not actor:
        return {"actorType": "system", "actorId": None, "actorName": "System", "actorRole": None}
    # Admin documents carry an admin role; user documents carry role consumer/artist.
    is_admin = "email" in actor and actor.get("role") in {"super", "support", "sales", "marketing", "operations"}
    return {
        "actorType": "admin" if is_admin else actor.get("role", "system"),
        "actorId": str(actor.get("_id") or actor.get("id") or "") or None,
        "actorName": actor.get("name") or "Unknown",
        "actorRole": actor.get("role"),
    }


async def audit(
    db: AsyncIOMotorDatabase,
    *,
    actor: Optional[Mapping[str, Any]],
    action: str,
    area: str,
    summary: str,
    entity: Optional[tuple[str, Any]] = None,
    before: Optional[Mapping[str, Any]] = None,
    after: Optional[Mapping[str, Any]] = None,
    ip: Optional[str] = None,
) -> None:
    entry = {
        "at": utcnow(),
        **_actor_fields(actor),
        "action": action,
        "area": area,
        "entityType": entity[0] if entity else None,
        "entityId": str(entity[1]) if entity else None,
        "summary": summary,
        "before": jsonable_encoder(dict(before)) if before else None,
        "after": jsonable_encoder(dict(after)) if after else None,
        "ip": ip,
    }
    await db.audit_log.insert_one(entry)
