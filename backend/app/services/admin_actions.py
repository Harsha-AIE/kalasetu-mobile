"""Write-side helpers shared by the admin routers and the /dev ops shortcuts (owner: BE-ADMIN).

Order status and money changes are NOT done here: routes call services.orders and
services.ledger (owner: BE-MONEY) directly.
Everything here calls audit(). `actor` is an admin document, or None for "System" (dev routes).
"""

import uuid
from typing import Any, Mapping, Optional

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.errors import bad_request, conflict
from app.models.base import utcnow
from app.schemas.user import VERIFICATION_CHECKS, VERIFICATION_LABELS
from app.services import catalog
from app.services.audit import audit
from app.services.ids import next_certificate_id
from app.services.users import unique_artist_slug, verification_view

Actor = Optional[Mapping[str, Any]]


def actor_name(actor: Actor) -> str:
    return (actor or {}).get("name") or "System"


# ---- artworks ------------------------------------------------------------------------------


async def approve_artwork(db: AsyncIOMotorDatabase, artwork: dict, actor: Actor) -> dict:
    """pending_review (or edit_required) -> live; issues the certificate id if missing."""
    if artwork.get("status") not in ("pending_review", "edit_required"):
        raise bad_request(f"Only artworks waiting for review can be approved (this one is {artwork.get('status')}).", code="invalid_status")
    now = utcnow()
    changes: dict[str, Any] = {"status": "live", "reviewNote": None, "updatedAt": now}
    if not artwork.get("publishedAt"):
        changes["publishedAt"] = now
    if not artwork.get("certificateId"):
        changes["certificateId"] = await next_certificate_id(db)
    await db.artworks.update_one({"_id": artwork["_id"]}, {"$set": changes})
    await catalog.bump_artist_stats(db, artwork.get("artistId"), liveWorks=1)
    await audit(
        db,
        actor=actor,
        action="artwork.approve",
        area="Artworks",
        entity=("artwork", artwork["_id"]),
        summary=f"{actor_name(actor)} approved artwork {artwork.get('title')} ({artwork.get('code')})",
        before={"status": artwork.get("status")},
        after={"status": "live", "certificateId": changes.get("certificateId", artwork.get("certificateId"))},
    )
    return await db.artworks.find_one({"_id": artwork["_id"]})


async def set_artwork_status(db: AsyncIOMotorDatabase, artwork: dict, to_status: str, note: str, actor: Actor, allowed_from: tuple[str, ...], verb: str) -> dict:
    if artwork.get("status") not in allowed_from:
        raise bad_request(f"Can't {verb} an artwork that is {artwork.get('status')}.", code="invalid_status")
    await db.artworks.update_one({"_id": artwork["_id"]}, {"$set": {"status": to_status, "reviewNote": note, "updatedAt": utcnow()}})
    if artwork.get("status") == "live" and to_status != "live":
        await catalog.bump_artist_stats(db, artwork.get("artistId"), liveWorks=-1)
    await audit(
        db,
        actor=actor,
        action=f"artwork.{verb.replace(' ', '_')}",
        area="Artworks",
        entity=("artwork", artwork["_id"]),
        summary=f"{actor_name(actor)} {verb} {artwork.get('title')} ({artwork.get('code')}): {note}",
        before={"status": artwork.get("status")},
        after={"status": to_status, "reviewNote": note},
    )
    return await db.artworks.find_one({"_id": artwork["_id"]})


# ---- artist verification -------------------------------------------------------------------


async def decide_check(db: AsyncIOMotorDatabase, artist: dict, check: str, status: str, note: Optional[str], actor: Actor) -> dict:
    if check not in VERIFICATION_CHECKS:
        raise bad_request("Unknown verification check.", code="invalid_check")
    profile = artist.get("artistProfile") or {}
    verification = profile.get("verification") or {}
    before = ((verification.get("checks") or {}).get(check) or {}).get("status", "pending")
    now = utcnow()
    prefix = f"artistProfile.verification.checks.{check}"
    changes: dict[str, Any] = {f"{prefix}.status": status, f"{prefix}.note": note, "updatedAt": now}
    changes[f"{prefix}.verifiedAt"] = now if status == "verified" else None
    if verification.get("status") in (None, "not_started"):
        changes["artistProfile.verification.status"] = "in_progress"
    if verification.get("status") == "verified" and status != "verified":
        # A verified artist losing a check goes back to the desk.
        changes["artistProfile.verification.status"] = "in_progress"
    await db.users.update_one({"_id": artist["_id"]}, {"$set": changes})
    await audit(
        db,
        actor=actor,
        action="artist.check",
        area="Artist approvals",
        entity=("artist", artist["_id"]),
        summary=f"{actor_name(actor)} marked {VERIFICATION_LABELS[check]} as {status} for {artist.get('name')}" + (f": {note}" if note else ""),
        before={"check": check, "status": before},
        after={"check": check, "status": status, "note": note},
    )
    return await db.users.find_one({"_id": artist["_id"]})


async def approve_artist(db: AsyncIOMotorDatabase, artist: dict, actor: Actor) -> dict:
    profile = artist.get("artistProfile") or {}
    v = verification_view(profile.get("verification"))
    if v.checksDone < v.checksTotal:
        raise bad_request(f"All 5 checks must be verified first ({v.checksDone} of 5 done).", code="checks_incomplete")
    if v.status == "verified":
        raise conflict("This artist is already verified.", code="already_verified")
    now = utcnow()
    changes: dict[str, Any] = {
        "artistProfile.verification.status": "verified",
        "artistProfile.verification.verifiedAt": now,
        "artistProfile.verification.infoRequest": None,
        "artistProfile.verification.rejectReason": None,
        "artistProfile.verification.underReview": False,
        "updatedAt": now,
    }
    methods = profile.get("payoutMethods") or []
    if methods:
        changes["artistProfile.payoutMethods"] = [m | {"verified": True} if m.get("type") == "bank" else m for m in methods]
    if not profile.get("slug") and artist.get("name"):
        changes["artistProfile.slug"] = await unique_artist_slug(db, artist["name"], artist["_id"])
    await db.users.update_one({"_id": artist["_id"]}, {"$set": changes})
    await audit(
        db,
        actor=actor,
        action="artist.verify",
        area="Artist approvals",
        entity=("artist", artist["_id"]),
        summary=f"{actor_name(actor)} verified artist {artist.get('name')} and issued the Artist Passport",
        before={"status": v.status},
        after={"status": "verified"},
    )
    return await db.users.find_one({"_id": artist["_id"]})


async def verify_all_checks(db: AsyncIOMotorDatabase, artist: dict, actor: Actor) -> dict:
    """Dev shortcut: every check verified, then approve."""
    for key in VERIFICATION_CHECKS:
        status = (((artist.get("artistProfile") or {}).get("verification") or {}).get("checks") or {}).get(key, {}).get("status")
        if status != "verified":
            artist = await decide_check(db, artist, key, "verified", "Verified (dev shortcut)", actor)
    if verification_view((artist.get("artistProfile") or {}).get("verification")).status != "verified":
        artist = await approve_artist(db, artist, actor)
    return artist


# ---- support -------------------------------------------------------------------------------


async def add_ticket_message(
    db: AsyncIOMotorDatabase,
    ticket: dict,
    body: str,
    actor: Actor,
    internal: bool = False,
    attachments: Optional[list[str]] = None,
) -> dict:
    """Reply as KalaSetu support (or add an internal note). Replies move an open ticket to replied."""
    now = utcnow()
    message = {
        "id": uuid.uuid4().hex,
        "authorType": "support",
        "authorName": actor_name(actor) if actor else "KalaSetu support",
        "body": body,
        "attachments": attachments or [],
        "internal": internal,
        "at": now,
    }
    changes: dict[str, Any] = {"updatedAt": now}
    if not internal:
        changes["lastMessageAt"] = now
        if ticket.get("status") in ("open", "resolved", "closed"):
            changes["status"] = "replied"
    await db.support_tickets.update_one({"_id": ticket["_id"]}, {"$push": {"messages": message}, "$set": changes})
    await audit(
        db,
        actor=actor,
        action="ticket.note" if internal else "ticket.reply",
        area="Support",
        entity=("ticket", ticket["_id"]),
        summary=f"{actor_name(actor)} {'added an internal note to' if internal else 'replied on'} {ticket.get('code')}",
        after={"status": changes.get("status", ticket.get("status"))},
    )
    return await db.support_tickets.find_one({"_id": ticket["_id"]})
