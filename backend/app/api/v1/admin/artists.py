"""Verification Desk (D3) and artist management (featured / sponsored / suspend).

Every decision is audited (area "Artist approvals").
- PUT /verification/{artistId}/checks/{check}: verified / rejected / pending / submitted with a note.
- POST /verification/{artistId}/approve: only when all 5 checks are verified; sets
  verification.status=verified, verifiedAt, and marks the bank payout methods verified.
- request-info sets status info_requested + infoRequest; reject sets rejected + rejectReason.
"""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, Request
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import client_ip, require_permission
from app.core.database import get_db
from app.core.errors import bad_request, forbidden, not_found
from app.core.permissions import Perm, has_permission
from app.models.base import safe_regex, utcnow
from app.schemas.common import OkResponse, Page, ReasonInput
from app.schemas.content import RevealedContact, RevealInput
from app.schemas.user import VERIFICATION_LABELS, VerificationCheckDecision, VerificationCheckKey, VerificationInfoRequest
from app.schemas.views import AdminArtistRow, AdminArtistUpdate, VerificationDesk, VerificationQueueItem
from app.services import admin_actions
from app.services.admin_views import artist_row, find_artist, initials, mask_any_phone
from app.services.audit import audit
from app.services.site_queries import queue_since, verification_queue_docs
from app.services.users import artist_passport, verification_view

router = APIRouter()


async def _artist(db: AsyncIOMotorDatabase, artist_id: str) -> dict:
    artist = await find_artist(db, artist_id)
    if not artist:
        raise not_found("Artist")
    return artist


async def desk_view(db: AsyncIOMotorDatabase, artist: dict) -> VerificationDesk:
    v = verification_view((artist.get("artistProfile") or {}).get("verification"))
    aid = str(artist["_id"])
    return VerificationDesk(
        artist=artist_passport(artist),
        phoneMasked=mask_any_phone(artist.get("phone")),
        drafts=await db.artworks.count_documents({"artistId": aid, "status": "draft"}),
        liveWorks=await db.artworks.count_documents({"artistId": aid, "status": "live"}),
        verification=v,
        checks=v.checks,
        canApprove=v.checksDone == v.checksTotal and v.status != "verified",
    )


@router.get("/verification/queue", response_model=list[VerificationQueueItem], summary="Oldest first")
async def verification_queue(admin: dict = Depends(require_permission(Perm.artists_verify)), db: AsyncIOMotorDatabase = Depends(get_db)):
    now = utcnow()
    items = []
    for doc in await verification_queue_docs(db, limit=0):
        p = doc.get("artistProfile") or {}
        v = verification_view(p.get("verification"))
        since = queue_since(doc) or now
        items.append(
            VerificationQueueItem(
                artistId=str(doc["_id"]),
                name=doc.get("name") or "(no name yet)",
                initials=initials(doc.get("name")),
                avatarUrl=doc.get("avatarUrl"),
                artForm=p.get("artForm"),
                place=", ".join(x for x in (p.get("district") or p.get("village"), p.get("state")) if x) or None,
                checksDone=v.checksDone,
                waitingDays=max(0, (now - since).days),
                status=v.status,
            )
        )
    return items


@router.get("/verification/{artist_id}", response_model=VerificationDesk)
async def verification_desk(artist_id: str, admin: dict = Depends(require_permission(Perm.artists_verify)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await desk_view(db, await _artist(db, artist_id))


@router.put("/verification/{artist_id}/checks/{check}", response_model=VerificationDesk)
async def decide_check(
    artist_id: str,
    check: VerificationCheckKey,
    payload: VerificationCheckDecision,
    admin: dict = Depends(require_permission(Perm.artists_verify)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    artist = await admin_actions.decide_check(db, await _artist(db, artist_id), check, payload.status, payload.note, admin)
    return await desk_view(db, artist)


@router.post("/verification/{artist_id}/approve", response_model=VerificationDesk, summary="Approve and issue Passport")
async def approve_artist(artist_id: str, admin: dict = Depends(require_permission(Perm.artists_verify)), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await admin_actions.approve_artist(db, await _artist(db, artist_id), admin)
    return await desk_view(db, artist)


@router.post("/verification/{artist_id}/request-info", response_model=VerificationDesk)
async def request_info(artist_id: str, payload: VerificationInfoRequest, admin: dict = Depends(require_permission(Perm.artists_verify)), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await _artist(db, artist_id)
    v = verification_view((artist.get("artistProfile") or {}).get("verification"))
    if v.status == "verified":
        raise bad_request("This artist is already verified.", code="already_verified")
    changes: dict = {
        "artistProfile.verification.status": "info_requested",
        "artistProfile.verification.infoRequest": payload.message,
        "artistProfile.verification.underReview": False,
        "updatedAt": utcnow(),
    }
    if payload.check:
        prefix = f"artistProfile.verification.checks.{payload.check}"
        changes[f"{prefix}.note"] = payload.message
        current = next((c.status for c in v.checks if c.key == payload.check), "pending")
        if current != "verified":
            changes[f"{prefix}.status"] = "pending"
    await db.users.update_one({"_id": artist["_id"]}, {"$set": changes})
    what = f" ({VERIFICATION_LABELS[payload.check]})" if payload.check else ""
    await audit(
        db,
        actor=admin,
        action="artist.request_info",
        area="Artist approvals",
        entity=("artist", artist["_id"]),
        summary=f"{admin['name']} asked {artist.get('name')} for more information{what}: {payload.message}",
        before={"status": v.status},
        after={"status": "info_requested", "check": payload.check},
    )
    return await desk_view(db, await db.users.find_one({"_id": artist["_id"]}))


@router.post("/verification/{artist_id}/lock", response_model=VerificationDesk, summary="Lock editing while the desk verifies")
async def lock_verification(artist_id: str, admin: dict = Depends(require_permission(Perm.artists_verify)), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await _artist(db, artist_id)
    await db.users.update_one(
        {"_id": artist["_id"]},
        {"$set": {"artistProfile.verification.underReview": True, "updatedAt": utcnow()}},
    )
    await audit(
        db,
        actor=admin,
        action="artist.lock_review",
        area="Artist approvals",
        entity=("artist", artist["_id"]),
        summary=f"{admin['name']} started verifying {artist.get('name')}; editing locked",
        after={"underReview": True},
    )
    return await desk_view(db, await db.users.find_one({"_id": artist["_id"]}))


@router.post("/verification/{artist_id}/unlock", response_model=VerificationDesk, summary="Allow editing again")
async def unlock_verification(artist_id: str, admin: dict = Depends(require_permission(Perm.artists_verify)), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await _artist(db, artist_id)
    await db.users.update_one(
        {"_id": artist["_id"]},
        {"$set": {"artistProfile.verification.underReview": False, "updatedAt": utcnow()}},
    )
    await audit(
        db,
        actor=admin,
        action="artist.unlock_review",
        area="Artist approvals",
        entity=("artist", artist["_id"]),
        summary=f"{admin['name']} finished the review round for {artist.get('name')}; editing allowed",
        after={"underReview": False},
    )
    return await desk_view(db, await db.users.find_one({"_id": artist["_id"]}))


@router.post("/verification/{artist_id}/reject", response_model=VerificationDesk)
async def reject_artist(artist_id: str, payload: ReasonInput, admin: dict = Depends(require_permission(Perm.artists_verify)), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await _artist(db, artist_id)
    v = verification_view((artist.get("artistProfile") or {}).get("verification"))
    await db.users.update_one(
        {"_id": artist["_id"]},
        {"$set": {
            "artistProfile.verification.status": "rejected",
            "artistProfile.verification.rejectReason": payload.reason,
            "artistProfile.verification.underReview": False,
            "updatedAt": utcnow(),
        }},
    )
    await audit(
        db,
        actor=admin,
        action="artist.reject",
        area="Artist approvals",
        entity=("artist", artist["_id"]),
        summary=f"{admin['name']} rejected the verification of {artist.get('name')}: {payload.reason}",
        before={"status": v.status},
        after={"status": "rejected", "reason": payload.reason},
    )
    return await desk_view(db, await db.users.find_one({"_id": artist["_id"]}))


@router.get("/artists", response_model=Page[AdminArtistRow])
async def list_artists(
    verification: Optional[Literal["not_started", "in_progress", "info_requested", "verified", "rejected"]] = None,
    status: Optional[Literal["active", "suspended"]] = None,
    q: Optional[str] = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    admin: dict = Depends(require_permission(Perm.artists_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: dict = {"role": "artist"}
    if verification:
        query["artistProfile.verification.status"] = verification
    if status:
        query["status"] = status
    if q:
        query["$or"] = [{"name": safe_regex(q)}, {"artistProfile.slug": safe_regex(q)}, {"artistProfile.artForm": safe_regex(q)}, {"artistProfile.state": safe_regex(q)}]
    total = await db.users.count_documents(query)
    docs = await db.users.find(query).sort([("name", 1), ("createdAt", -1)]).skip((page - 1) * pageSize).limit(pageSize).to_list(pageSize)
    return Page[AdminArtistRow](items=[artist_row(d) for d in docs], total=total, page=page, pageSize=pageSize)


@router.get("/artists/{artist_id}", response_model=VerificationDesk)
async def get_artist(artist_id: str, admin: dict = Depends(require_permission(Perm.artists_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await desk_view(db, await _artist(db, artist_id))


@router.patch("/artists/{artist_id}", response_model=AdminArtistRow, summary="featured / sponsored need artworks.feature; status needs artists.manage")
async def update_artist(artist_id: str, payload: AdminArtistUpdate, admin: dict = Depends(require_permission(Perm.artists_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await _artist(db, artist_id)
    changes = payload.model_dump(exclude_unset=True)
    role = admin.get("role", "")
    if {"featured", "sponsored", "sponsoredUntil"} & changes.keys() and not has_permission(role, Perm.artworks_feature):
        raise forbidden("Your role can't change featured or sponsored (needs artworks.feature).", code="permission_denied")
    if "status" in changes and not has_permission(role, Perm.artists_manage):
        raise forbidden("Your role can't suspend artists (needs artists.manage).", code="permission_denied")
    if not changes:
        return artist_row(artist)
    p = artist.get("artistProfile") or {}
    before = {k: (artist.get("status", "active") if k == "status" else p.get(k)) for k in changes}
    sets = {("status" if k == "status" else f"artistProfile.{k}"): v for k, v in changes.items()}
    await db.users.update_one({"_id": artist["_id"]}, {"$set": {**sets, "updatedAt": utcnow()}})
    words = ", ".join(f"{k} {v}" for k, v in changes.items())
    await audit(
        db,
        actor=admin,
        action="artist.update",
        area="Artist approvals" if "status" in changes else "Content",
        entity=("artist", artist["_id"]),
        summary=f"{admin['name']} set {words} on artist {artist.get('name')}",
        before=before,
        after=changes,
    )
    return artist_row(await db.users.find_one({"_id": artist["_id"]}))


@router.post("/artists/{artist_id}/reveal", response_model=RevealedContact, summary="Unmask phone / address (audited)")
async def reveal_artist_contact(artist_id: str, payload: RevealInput, request: Request, admin: dict = Depends(require_permission(Perm.contacts_reveal)), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await _artist(db, artist_id)
    p = artist.get("artistProfile") or {}
    address = artist.get("address") or ", ".join(x for x in (p.get("village"), p.get("district"), p.get("state")) if x) or None
    await audit(
        db,
        actor=admin,
        action="contact.reveal",
        area="Artist approvals",
        entity=("artist", artist["_id"]),
        summary=f"{admin['name']} revealed the contact of artist {artist.get('name')}: {payload.reason}",
        after={"reason": payload.reason},
        ip=client_ip(request),
    )
    return RevealedContact(email=artist.get("email"), phone=artist.get("phone"), address=address)


@router.post("/artists/{artist_id}/remind", response_model=OkResponse, summary="Send a reminder for a pending check")
async def remind_artist(artist_id: str, check: VerificationCheckKey, admin: dict = Depends(require_permission(Perm.artists_verify)), db: AsyncIOMotorDatabase = Depends(get_db)):
    artist = await _artist(db, artist_id)
    now = utcnow()
    # No push/SMS channel yet: the reminder is stored on the check so the artist app can show it.
    await db.users.update_one({"_id": artist["_id"]}, {"$set": {f"artistProfile.verification.checks.{check}.remindedAt": now}})
    await audit(
        db,
        actor=admin,
        action="artist.remind",
        area="Artist approvals",
        entity=("artist", artist["_id"]),
        summary=f"{admin['name']} sent {artist.get('name')} a reminder for {VERIFICATION_LABELS[check]}",
        after={"check": check},
    )
    return OkResponse()
