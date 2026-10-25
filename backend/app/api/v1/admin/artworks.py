"""Artworks & pricing (D4): review queue, edits, featured / sponsored flags, price-sanity flag.

Every change is audited with old and new values (area "Artworks").
- approve: pending_review -> live, issues certificateId if missing, sets publishedAt.
- request-edit: -> edit_required with reviewNote; reject: -> rejected with reviewNote.
- priceSanity: price per square inch against live works of the same art form
  ("check_price" above 5x or below 20% of the median), explained in `message`.
"""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import require_permission
from app.core.database import get_db
from app.core.errors import bad_request, not_found
from app.core.permissions import Perm
from app.models.base import safe_regex, to_object_id, utcnow
from app.schemas.artwork import Artwork, ArtworkFlags, ArtworkInput, ArtworkStatus
from app.schemas.common import NoteInput, Page
from app.services import admin_actions
from app.services.admin_views import artwork_view, find_one_by, sanity_map
from app.services.audit import audit
from app.services.settings import get_settings

router = APIRouter()


async def _artwork(db: AsyncIOMotorDatabase, artwork_id: str) -> dict:
    doc = await find_one_by(db.artworks, artwork_id, "code", "slug")
    if not doc:
        raise not_found("Artwork")
    return doc


async def _view(db: AsyncIOMotorDatabase, doc: dict) -> Artwork:
    s = await get_settings(db)
    return artwork_view(doc, s, (await sanity_map(db, [doc], s)).get(doc["_id"]))


@router.get("", response_model=Page[Artwork])
async def list_artworks(
    status: Optional[ArtworkStatus] = None,
    artForm: Optional[str] = Query(None, description="Art form id or name"),
    artistId: Optional[str] = None,
    flagged: bool = False,
    q: Optional[str] = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    admin: dict = Depends(require_permission(Perm.artworks_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: dict = {}
    if status:
        query["status"] = status
    if artForm:
        query["$or"] = [{"artFormId": artForm}, {"artForm": safe_regex(artForm)}]
    if artistId:
        query["artistId"] = artistId
    if q:
        query.setdefault("$and", []).append({"$or": [{"title": safe_regex(q)}, {"code": safe_regex(q)}, {"artistName": safe_regex(q)}]})
    s = await get_settings(db)
    sort = [("submittedAt", -1), ("updatedAt", -1)] if status == "pending_review" else [("createdAt", -1)]
    if flagged:
        docs = await db.artworks.find({**query, "status": {"$in": ["live", "pending_review", "edit_required"]} if not status else status}).sort(sort).to_list(None)
        sanity = await sanity_map(db, docs, s)
        docs = [d for d in docs if sanity.get(d["_id"]) and sanity[d["_id"]].flag == "check_price"]
        total = len(docs)
        docs = docs[(page - 1) * pageSize : page * pageSize]
    else:
        total = await db.artworks.count_documents(query)
        docs = await db.artworks.find(query).sort(sort).skip((page - 1) * pageSize).limit(pageSize).to_list(pageSize)
        sanity = await sanity_map(db, docs, s)
    return Page[Artwork](items=[artwork_view(d, s, sanity.get(d["_id"])) for d in docs], total=total, page=page, pageSize=pageSize)


@router.get("/{artwork_id}", response_model=Artwork)
async def get_artwork(artwork_id: str, admin: dict = Depends(require_permission(Perm.artworks_view)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await _view(db, await _artwork(db, artwork_id))


@router.patch("/{artwork_id}", response_model=Artwork, summary="Edit details or price (audited)")
async def edit_artwork(artwork_id: str, payload: ArtworkInput, admin: dict = Depends(require_permission(Perm.artworks_edit)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _artwork(db, artwork_id)
    if doc.get("status") == "sold":
        raise bad_request("A sold artwork can't be edited.", code="invalid_status")
    changes = payload.model_dump(exclude_unset=True)
    if "photos" in changes:
        changes["photos"] = [p.model_dump() if hasattr(p, "model_dump") else p for p in payload.photos or []]
    if "makingOf" in changes:
        changes["makingOf"] = [m.model_dump() if hasattr(m, "model_dump") else m for m in payload.makingOf or []]
    for field, kind, name_field in (("artFormId", "art_form", "artForm"), ("styleCategoryId", "style", "styleCategory")):
        if changes.get(field):
            cat = await db.categories.find_one({"_id": to_object_id(changes[field]), "kind": kind})
            if not cat:
                raise bad_request(f"{field} is not a known {kind.replace('_', ' ')}.", code="invalid_category")
            changes[name_field] = cat["name"]
    changed = {k: v for k, v in changes.items() if doc.get(k) != v}
    if not changed:
        return await _view(db, doc)
    now = utcnow()
    sets = {**changed, "updatedAt": now}
    new_price, old_price = changed.get("price"), doc.get("price")
    if new_price is not None and old_price and new_price < old_price and doc.get("status") == "live":
        sets.update(previousPrice=old_price, priceDroppedAt=now)
    await db.artworks.update_one({"_id": doc["_id"]}, {"$set": sets})
    keys = [k for k in changed if k not in ("photos", "makingOf")]
    await audit(
        db,
        actor=admin,
        action="artwork.edit",
        area="Artworks",
        entity=("artwork", doc["_id"]),
        summary=f"{admin['name']} edited {doc.get('title')} ({doc.get('code')}): {', '.join(changed)}",
        before={k: doc.get(k) for k in keys},
        after={k: changed[k] for k in keys},
    )
    return await _view(db, await db.artworks.find_one({"_id": doc["_id"]}))


@router.post("/{artwork_id}/approve", response_model=Artwork, summary="pending_review -> live")
async def approve_artwork(artwork_id: str, admin: dict = Depends(require_permission(Perm.artworks_review)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await _view(db, await admin_actions.approve_artwork(db, await _artwork(db, artwork_id), admin))


@router.post("/{artwork_id}/request-edit", response_model=Artwork)
async def request_edit(artwork_id: str, payload: NoteInput, admin: dict = Depends(require_permission(Perm.artworks_review)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await admin_actions.set_artwork_status(db, await _artwork(db, artwork_id), "edit_required", payload.note, admin, ("pending_review", "live"), "requested edits on")
    return await _view(db, doc)


@router.post("/{artwork_id}/reject", response_model=Artwork)
async def reject_artwork(artwork_id: str, payload: NoteInput, admin: dict = Depends(require_permission(Perm.artworks_review)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await admin_actions.set_artwork_status(db, await _artwork(db, artwork_id), "rejected", payload.note, admin, ("pending_review", "edit_required", "live"), "rejected")
    return await _view(db, doc)


@router.post("/{artwork_id}/unpublish", response_model=Artwork, summary="live -> edit_required (takes it off the site)")
async def unpublish_artwork(artwork_id: str, payload: NoteInput, admin: dict = Depends(require_permission(Perm.artworks_review)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await admin_actions.set_artwork_status(db, await _artwork(db, artwork_id), "edit_required", payload.note, admin, ("live",), "unpublished")
    return await _view(db, doc)


@router.patch("/{artwork_id}/flags", response_model=Artwork, summary="Featured override / sponsored")
async def set_flags(artwork_id: str, payload: ArtworkFlags, admin: dict = Depends(require_permission(Perm.artworks_feature)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _artwork(db, artwork_id)
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        return await _view(db, doc)
    await db.artworks.update_one({"_id": doc["_id"]}, {"$set": {**changes, "updatedAt": utcnow()}})
    words = ", ".join(f"{k} {'on' if v is True else 'off' if v is False else v}" for k, v in changes.items())
    await audit(
        db,
        actor=admin,
        action="artwork.flags",
        area="Content",
        entity=("artwork", doc["_id"]),
        summary=f"{admin['name']} set {words} on {doc.get('title')} ({doc.get('code')})",
        before={k: doc.get(k) for k in changes},
        after=changes,
    )
    return await _view(db, await db.artworks.find_one({"_id": doc["_id"]}))
