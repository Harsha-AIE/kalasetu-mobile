"""Artist artworks (A4 photos, A5 details and price, A6 my artworks) and category suggestions.

- Create / edit / delete / submit need a verified artist (deps.get_verified_artist, 403
  artist_not_verified); listing and reading do not, so an unverified artist still sees drafts.
- Artists edit only draft / edit_required / rejected works and can never set status.
  POST /{id}/submit moves to pending_review after checking: title, art form, medium, size, price,
  shipping and all four photo roles (front, detail, signature, making_of); plus a style category
  when any visible style categories exist. Gaps come back as 400 artwork_incomplete with details.
- Live works: only `price` may change. A drop sets previousPrice + priceDroppedAt (C6 banner);
  a change above +/-30% sends the work back to pending_review. Other fields: 409 artwork_locked.
- Pricing in responses comes from services.money (price + GST, commission, artist net).
"""

from typing import Optional

from fastapi import APIRouter, Depends, Query, Response, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.api.deps import get_current_artist, get_verified_artist
from app.core.database import get_db
from app.core.errors import AppError, bad_request, conflict, not_found
from app.models.base import id_or_code_filter, safe_regex, slugify, to_object_id, utcnow
from app.schemas.artwork import (
    ARTIST_EDITABLE_STATUSES,
    ArtistArtworkList,
    Artwork,
    ArtworkInput,
    ArtworkStatus,
    PriceBreakdown,
    PricePreviewInput,
)
from app.schemas.category import CategorySuggestion, CategorySuggestionInput
from app.services import catalog as cat
from app.services import money
from app.services.audit import audit
from app.services.ids import next_artwork_code
from app.services.settings import get_settings

router = APIRouter()

PRICE_REVIEW_THRESHOLD = 0.30


@router.post("/pricing/preview", response_model=PriceBreakdown, summary="A5 live 'What you earn' preview")
async def pricing_preview(
    payload: PricePreviewInput,
    _: dict = Depends(get_current_artist),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    s = await get_settings(db)
    return money.price_breakdown(payload.price, payload.shippingMode, payload.widthIn, payload.heightIn, s)


# ---- helpers --------------------------------------------------------------------------------


async def _own(db: AsyncIOMotorDatabase, artwork_id: str, artist: dict) -> dict:
    doc = await db.artworks.find_one({"$and": [id_or_code_filter(artwork_id, "code"), {"artistId": cat.id_in(artist["_id"])}]})
    if not doc:
        raise not_found("Artwork")
    return doc


async def _unique_slug(db: AsyncIOMotorDatabase, base: str, own_id=None) -> str:
    base = slugify(base)[:60] or "artwork"
    slug, n = base, 1
    while await db.artworks.find_one({"slug": slug, "_id": {"$ne": own_id}}, {"_id": 1}):
        n += 1
        slug = f"{base}-{n}"
    return slug


async def _fields_from_input(db: AsyncIOMotorDatabase, payload: ArtworkInput) -> dict:
    """Validated $set fields from the request, with category names stored beside the ids."""
    data = payload.model_dump(exclude_unset=True)
    out: dict = {}
    for key, value in data.items():
        if key in ("title", "description", "tagline", "artFormStyle", "materials", "quote") and isinstance(value, str):
            value = value.strip() or None
        out[key] = value
    if "title" in out and out["title"] is None:
        raise bad_request("Title can't be empty.", code="invalid_title")

    if "artFormId" in out:
        if out["artFormId"]:
            c = await db.categories.find_one({"_id": to_object_id(out["artFormId"]), "kind": "art_form"}) if to_object_id(out["artFormId"]) else None
            if not c:
                raise bad_request("Unknown art form.", code="invalid_art_form")
            out["artFormId"], out["artForm"] = str(c["_id"]), c["name"]
        else:
            out["artFormId"], out["artForm"] = None, None
    if "styleCategoryId" in out:
        if out["styleCategoryId"]:
            c = await db.categories.find_one({"_id": to_object_id(out["styleCategoryId"]), "kind": "style"}) if to_object_id(out["styleCategoryId"]) else None
            if not c:
                raise bad_request("Unknown style category.", code="invalid_style_category")
            out["styleCategoryId"], out["styleCategory"] = str(c["_id"]), c["name"]
        else:
            out["styleCategoryId"], out["styleCategory"] = None, None

    if out.get("photos") is not None:
        photos = []
        for p in out["photos"]:
            p["url"] = cat.check_url(p["url"], "photos.url")
            photos.append(p)
        roles = [p["role"] for p in photos if p["role"] != "detail"]
        if len(roles) != len(set(roles)):
            raise bad_request("Add only one front, signature and making-of photo.", code="duplicate_photo_role")
        out["photos"] = photos
    elif "photos" in out:
        out["photos"] = []
    if out.get("makingOf") is not None:
        for step in out["makingOf"]:
            step["photoUrl"] = cat.check_url(step["photoUrl"], "makingOf.photoUrl")
    elif "makingOf" in out:
        out["makingOf"] = []
    if "shippingMode" in out and out["shippingMode"] is None:
        out["shippingMode"] = "included"
    return out


async def _style_required(db: AsyncIOMotorDatabase) -> bool:
    return bool(await db.categories.find_one({"kind": "style", "visible": {"$ne": False}}, {"_id": 1}))


async def _view(db: AsyncIOMotorDatabase, doc: dict) -> Artwork:
    return cat.artwork_view(doc, await get_settings(db))


# ---- artworks -------------------------------------------------------------------------------


@router.get("/artworks", response_model=ArtistArtworkList)
async def list_my_artworks(
    status_filter: Optional[ArtworkStatus] = Query(None, alias="status"),
    artist: dict = Depends(get_current_artist),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    s = await get_settings(db)
    q: dict = {"artistId": cat.id_in(artist["_id"])}
    if status_filter:
        q["status"] = status_filter
    rows = await db.artworks.find(q).sort([("updatedAt", -1), ("_id", -1)]).to_list(500)
    return ArtistArtworkList(items=[cat.artwork_view(r, s) for r in rows], counts=await cat.status_counts(db, artist["_id"]))


@router.post("/artworks", response_model=Artwork, status_code=status.HTTP_201_CREATED, summary="Create a draft")
async def create_artwork(payload: ArtworkInput, artist: dict = Depends(get_verified_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    fields = await _fields_from_input(db, payload)
    profile = artist.get("artistProfile") or {}
    if "artFormId" not in fields and profile.get("artFormId"):
        fields["artFormId"], fields["artForm"] = str(profile["artFormId"]), profile.get("artForm")
    now = utcnow()
    code = await next_artwork_code(db)
    doc = {
        "code": code,
        "title": None,
        "description": None,
        "tagline": None,
        "artistId": str(artist["_id"]),
        "artistName": artist.get("name") or "",
        "artistSlug": profile.get("slug"),
        "artFormId": None,
        "artForm": None,
        "artFormStyle": profile.get("artFormStyle"),
        "styleCategoryId": None,
        "styleCategory": None,
        "medium": None,
        "materials": None,
        "widthIn": None,
        "heightIn": None,
        "price": None,
        "previousPrice": None,
        "priceDroppedAt": None,
        "shippingMode": "included",
        "photos": [],
        "makingOf": [],
        "quote": None,
        "status": "draft",
        "reviewNote": None,
        "featured": False,
        "sponsored": False,
        "sponsoredUntil": None,
        "certificateId": None,
        "views": 0,
        "saves": 0,
        "createdAt": now,
        "updatedAt": now,
        "submittedAt": None,
        "publishedAt": None,
        "soldAt": None,
        **fields,
    }
    for _ in range(3):
        doc["slug"] = await _unique_slug(db, doc["title"] or code)
        try:
            res = await db.artworks.insert_one(doc)
            break
        except DuplicateKeyError:
            doc.pop("_id", None)
    else:
        raise conflict("Could not save the draft. Please try again.")
    doc["_id"] = res.inserted_id
    await cat.bump_artist_stats(db, artist["_id"], works=1)
    return await _view(db, doc)


@router.get("/artworks/{artwork_id}", response_model=Artwork)
async def get_my_artwork(artwork_id: str, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    return await _view(db, await _own(db, artwork_id, artist))


@router.patch("/artworks/{artwork_id}", response_model=Artwork)
async def update_artwork(
    artwork_id: str, payload: ArtworkInput, artist: dict = Depends(get_verified_artist), db: AsyncIOMotorDatabase = Depends(get_db)
):
    doc = await _own(db, artwork_id, artist)
    fields = await _fields_from_input(db, payload)
    now = utcnow()
    state = doc.get("status")

    if state == "live":
        other = set(fields) - {"price"}
        if other:
            raise conflict(
                "This work is live: only the price can change. Ask KalaSetu support to edit other details.",
                code="artwork_locked",
            )
        new_price, old_price = fields.get("price"), doc.get("price")
        if new_price is None or new_price == old_price:
            return await _view(db, doc)
        updates: dict = {"price": new_price, "updatedAt": now}
        if old_price and new_price < old_price:
            updates.update(previousPrice=max(old_price, doc.get("previousPrice") or 0), priceDroppedAt=now)
        else:
            updates.update(previousPrice=None, priceDroppedAt=None)
        sent_back = bool(old_price) and abs(new_price - old_price) / old_price > PRICE_REVIEW_THRESHOLD
        if sent_back:
            updates.update(status="pending_review", submittedAt=now, reviewNote="Price changed by more than 30%: back in review.")
        await db.artworks.update_one({"_id": doc["_id"]}, {"$set": updates})
        if sent_back:
            await cat.bump_artist_stats(db, artist["_id"], liveWorks=-1)
        await audit(
            db,
            actor=artist,
            action="artwork.price_change",
            area="Artworks",
            entity=("artwork", doc["_id"]),
            summary=f"{artist.get('name') or 'Artist'} changed the price of {doc.get('title')} ({doc.get('code')}) "
            f"from {money.format_inr(old_price or 0)} to {money.format_inr(new_price)}"
            + (" and it went back to review" if sent_back else ""),
            before={"price": old_price, "status": state},
            after={"price": new_price, "status": updates.get("status", state)},
        )
        return await _view(db, await db.artworks.find_one({"_id": doc["_id"]}))

    if state not in ARTIST_EDITABLE_STATUSES:
        raise conflict(
            "This work is in review or sold, so it can't be edited now." if state != "sold" else "Sold works can't be edited.",
            code="artwork_locked",
        )
    if not fields:
        return await _view(db, doc)
    # Drafts created before a title was set get a real slug on their first title.
    if fields.get("title") and doc.get("slug", "").startswith(slugify(doc.get("code") or "")):
        fields["slug"] = await _unique_slug(db, fields["title"], doc["_id"])
    fields["updatedAt"] = now
    await db.artworks.update_one({"_id": doc["_id"]}, {"$set": fields})
    return await _view(db, await db.artworks.find_one({"_id": doc["_id"]}))


@router.delete("/artworks/{artwork_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a draft or rejected work")
async def delete_artwork(artwork_id: str, artist: dict = Depends(get_verified_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _own(db, artwork_id, artist)
    if doc.get("status") not in ("draft", "rejected"):
        raise conflict("Only drafts and rejected works can be deleted.", code="artwork_locked")
    res = await db.artworks.delete_one({"_id": doc["_id"], "status": {"$in": ["draft", "rejected"]}})
    if res.deleted_count:
        await db.wishlist.delete_many({"artworkId": cat.id_in(doc["_id"])})
        await cat.bump_artist_stats(db, artist["_id"], works=-1)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/artworks/{artwork_id}/submit", response_model=Artwork, summary="Send for review")
async def submit_artwork(artwork_id: str, artist: dict = Depends(get_verified_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _own(db, artwork_id, artist)
    if doc.get("status") == "pending_review":
        return await _view(db, doc)
    if doc.get("status") not in ARTIST_EDITABLE_STATUSES:
        raise conflict("Only drafts and works needing edits can be sent for review.", code="artwork_locked")
    gaps = cat.missing_fields(doc, style_required=await _style_required(db))
    if gaps:
        hints = ", ".join(h for _, h in gaps)
        raise AppError(
            400,
            "artwork_incomplete",
            f"Add these before sending for review: {hints}.",
            [{"field": f, "message": f"Add the {h}."} for f, h in gaps],
        )
    now = utcnow()
    await db.artworks.update_one(
        {"_id": doc["_id"], "status": {"$in": list(ARTIST_EDITABLE_STATUSES)}},
        {"$set": {"status": "pending_review", "submittedAt": now, "updatedAt": now}},
    )
    return await _view(db, await db.artworks.find_one({"_id": doc["_id"]}))


# ---- category suggestions -------------------------------------------------------------------


def _suggestion_view(doc: dict) -> CategorySuggestion:
    return CategorySuggestion(
        id=str(doc["_id"]),
        kind=doc["kind"],
        name=doc["name"],
        note=doc.get("note"),
        artistId=str(doc.get("artistId") or ""),
        artistName=doc.get("artistName"),
        status=doc.get("status") or "pending",
        decisionNote=doc.get("decisionNote"),
        decidedBy=doc.get("decidedBy"),
        decidedAt=doc.get("decidedAt"),
        createdAt=doc.get("createdAt"),
    )


@router.post("/categories/suggest", response_model=CategorySuggestion, status_code=status.HTTP_201_CREATED)
async def suggest_category(payload: CategorySuggestionInput, artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    name = " ".join(payload.name.split())
    exact = {"$regex": f"^{safe_regex(name)['$regex']}$", "$options": "i"}
    if await db.categories.find_one({"kind": payload.kind, "name": exact}, {"_id": 1}):
        raise conflict(f"'{name}' is already a category. Pick it from the list.", code="category_exists")
    existing = await db.category_suggestions.find_one(
        {"kind": payload.kind, "name": exact, "artistId": cat.id_in(artist["_id"]), "status": "pending"}
    )
    if existing:
        return _suggestion_view(existing)
    doc = {
        "kind": payload.kind,
        "name": name,
        "note": (payload.note or "").strip() or None,
        "artistId": str(artist["_id"]),
        "artistName": artist.get("name"),
        "status": "pending",
        "decisionNote": None,
        "decidedBy": None,
        "decidedAt": None,
        "createdAt": utcnow(),
    }
    res = await db.category_suggestions.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _suggestion_view(doc)


@router.get("/categories/suggestions", response_model=list[CategorySuggestion], summary="My suggestions")
async def list_my_suggestions(artist: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    rows = await db.category_suggestions.find({"artistId": cat.id_in(artist["_id"])}).sort([("createdAt", -1)]).to_list(200)
    return [_suggestion_view(r) for r in rows]
