"""Categories & content (D10): art forms / styles, category suggestions, banners, FAQs, review moderation.

All changes audited (area "Content"). Approving a suggestion creates the category (kind from the
suggestion). Publishing a banner sets status live, publishedBy/At, and ends any other live banner
in the same placement. Hiding a review takes its rating out of the artist's running average;
showing it again puts it back.
"""

from typing import Optional

from fastapi import APIRouter, Depends, Response, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.api.deps import require_permission
from app.core.database import get_db
from app.core.errors import bad_request, conflict, not_found
from app.core.permissions import Perm
from app.models.base import slugify, to_object_id, utcnow
from app.schemas.category import (
    Category,
    CategoryInput,
    CategoryKind,
    CategoryReorder,
    CategorySuggestion,
    CategoryUpdate,
    SuggestionStatus,
)
from app.schemas.common import NoteInput
from app.schemas.content import Banner, BannerInput, BannerPlacement, BannerUpdate, Faq, FaqInput, FaqUpdate
from app.schemas.review import Review, ReviewModeration
from app.models.base import serialize
from app.services import catalog
from app.services.admin_views import banner_view, category_view, faq_view
from app.services.audit import audit

router = APIRouter()
_categories = require_permission(Perm.categories_manage)
_content = require_permission(Perm.content_manage)


async def _get(db: AsyncIOMotorDatabase, coll: str, doc_id: str, label: str) -> dict:
    oid = to_object_id(doc_id)
    doc = await db[coll].find_one({"_id": oid}) if oid else None
    if not doc:
        raise not_found(label)
    return doc


async def _work_counts(db: AsyncIOMotorDatabase) -> dict[str, int]:
    counts: dict[str, int] = {}
    for field in ("artFormId", "styleCategoryId"):
        async for row in db.artworks.aggregate([{"$match": {"status": "live", field: {"$ne": None}}}, {"$group": {"_id": f"${field}", "n": {"$sum": 1}}}]):
            counts[str(row["_id"])] = counts.get(str(row["_id"]), 0) + row["n"]
    return counts


async def _category_out(db: AsyncIOMotorDatabase, doc: dict) -> Category:
    return category_view(doc, (await _work_counts(db)).get(str(doc["_id"]), 0))


# ---- categories ----------------------------------------------------------------------------


@router.get("/categories", response_model=list[Category], summary="Includes hidden ones")
async def list_categories(kind: Optional[CategoryKind] = None, admin: dict = Depends(_categories), db: AsyncIOMotorDatabase = Depends(get_db)):
    counts = await _work_counts(db)
    docs = await db.categories.find({"kind": kind} if kind else {}).sort([("kind", 1), ("order", 1)]).to_list(None)
    return [category_view(d, counts.get(str(d["_id"]), 0)) for d in docs]


async def _insert_category(db: AsyncIOMotorDatabase, kind: str, name: str, extra: dict) -> dict:
    last = await db.categories.find_one({"kind": kind}, sort=[("order", -1)])
    now = utcnow()
    doc = {"kind": kind, "name": name.strip(), "slug": slugify(name), "order": (last or {}).get("order", -1) + 1, "visible": True, **extra, "createdAt": now, "updatedAt": now}
    try:
        await db.categories.insert_one(doc)
    except DuplicateKeyError:
        raise conflict(f"A {kind.replace('_', ' ')} called {name} already exists.", code="category_exists")
    return doc


@router.post("/categories", response_model=Category, status_code=status.HTTP_201_CREATED)
async def create_category(payload: CategoryInput, admin: dict = Depends(_categories), db: AsyncIOMotorDatabase = Depends(get_db)):
    extra = payload.model_dump(exclude={"kind", "name"})
    doc = await _insert_category(db, payload.kind, payload.name, extra)
    await audit(db, actor=admin, action="category.create", area="Content", entity=("category", doc["_id"]),
                summary=f"{admin['name']} added {payload.kind.replace('_', ' ')} {payload.name}", after={"name": payload.name, "kind": payload.kind})
    return category_view(doc)


@router.post("/categories/reorder", response_model=list[Category], summary="Drag to set the order")
async def reorder_categories(payload: CategoryReorder, admin: dict = Depends(_categories), db: AsyncIOMotorDatabase = Depends(get_db)):
    oids = [to_object_id(i) for i in payload.ids]
    if None in oids or await db.categories.count_documents({"_id": {"$in": oids}, "kind": payload.kind}) != len(set(oids)):
        raise bad_request(f"Every id must be a {payload.kind.replace('_', ' ')}.", code="invalid_ids")
    now = utcnow()
    for i, oid in enumerate(oids):
        await db.categories.update_one({"_id": oid}, {"$set": {"order": i, "updatedAt": now}})
    # Anything not listed keeps its relative order after the listed ones.
    rest = await db.categories.find({"kind": payload.kind, "_id": {"$nin": oids}}).sort("order", 1).to_list(None)
    for j, d in enumerate(rest):
        await db.categories.update_one({"_id": d["_id"]}, {"$set": {"order": len(oids) + j}})
    names = [d["name"] for d in await db.categories.find({"kind": payload.kind}).sort("order", 1).to_list(None)]
    await audit(db, actor=admin, action="category.reorder", area="Content", summary=f"{admin['name']} reordered {payload.kind.replace('_', ' ')}s: {', '.join(names)}", after={"order": names})
    return await list_categories(payload.kind, admin, db)


@router.patch("/categories/{category_id}", response_model=Category, summary="Rename, region, show/hide")
async def update_category(category_id: str, payload: CategoryUpdate, admin: dict = Depends(_categories), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "categories", category_id, "Category")
    changes = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if doc.get(k) != v}
    if not changes:
        return await _category_out(db, doc)
    sets = {**changes, "updatedAt": utcnow()}
    if "name" in changes:
        sets["slug"] = slugify(changes["name"])
    try:
        await db.categories.update_one({"_id": doc["_id"]}, {"$set": sets})
    except DuplicateKeyError:
        raise conflict(f"A category called {changes['name']} already exists.", code="category_exists")
    if "name" in changes:  # keep denormalised names in step
        field, name_field = ("artFormId", "artForm") if doc["kind"] == "art_form" else ("styleCategoryId", "styleCategory")
        await db.artworks.update_many({field: str(doc["_id"])}, {"$set": {name_field: changes["name"]}})
        if doc["kind"] == "art_form":
            await db.users.update_many({"artistProfile.artFormId": str(doc["_id"])}, {"$set": {"artistProfile.artForm": changes["name"]}})
    what = "hid" if changes.get("visible") is False else "showed" if changes.get("visible") is True else "edited"
    await audit(db, actor=admin, action="category.update", area="Content", entity=("category", doc["_id"]),
                summary=f"{admin['name']} {what} {doc['kind'].replace('_', ' ')} {doc['name']}", before={k: doc.get(k) for k in changes}, after=changes)
    return await _category_out(db, await db.categories.find_one({"_id": doc["_id"]}))


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Only when no artwork uses it")
async def delete_category(category_id: str, admin: dict = Depends(_categories), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "categories", category_id, "Category")
    cid = str(doc["_id"])
    used = await db.artworks.count_documents({"$or": [{"artFormId": cid}, {"styleCategoryId": cid}]})
    used += await db.users.count_documents({"$or": [{"artistProfile.artFormId": cid}, {"artistProfile.styleCategoryIds": cid}]})
    if used:
        raise conflict(f"{doc['name']} is used by {used} artworks or artists. Hide it instead.", code="category_in_use")
    await db.categories.delete_one({"_id": doc["_id"]})
    await audit(db, actor=admin, action="category.delete", area="Content", entity=("category", doc["_id"]),
                summary=f"{admin['name']} deleted {doc['kind'].replace('_', ' ')} {doc['name']}", before={"name": doc["name"]})
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---- category suggestions ------------------------------------------------------------------


def _suggestion(doc: dict) -> CategorySuggestion:
    data = serialize(doc)
    data["artistId"] = str(doc.get("artistId") or "")
    return CategorySuggestion(**data)


@router.get("/category-suggestions", response_model=list[CategorySuggestion])
async def list_suggestions(status: Optional[SuggestionStatus] = "pending", admin: dict = Depends(_categories), db: AsyncIOMotorDatabase = Depends(get_db)):
    docs = await db.category_suggestions.find({"status": status} if status else {}).sort("createdAt", -1).to_list(500)
    return [_suggestion(d) for d in docs]


async def _decide_suggestion(db: AsyncIOMotorDatabase, doc: dict, new_status: str, note: Optional[str], admin: dict) -> dict:
    if doc.get("status") != "pending":
        raise conflict(f"This suggestion was already {doc.get('status')}.", code="already_decided")
    res = await db.category_suggestions.update_one(
        {"_id": doc["_id"], "status": "pending"},
        {"$set": {"status": new_status, "decisionNote": note, "decidedBy": admin["name"], "decidedAt": utcnow()}},
    )
    if not res.modified_count:
        raise conflict("This suggestion was just decided by someone else.", code="already_decided")
    return await db.category_suggestions.find_one({"_id": doc["_id"]})


@router.post("/category-suggestions/{suggestion_id}/approve", response_model=CategorySuggestion)
async def approve_suggestion(suggestion_id: str, admin: dict = Depends(_categories), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "category_suggestions", suggestion_id, "Suggestion")
    existing = await db.categories.find_one({"kind": doc["kind"], "slug": slugify(doc["name"])})
    if doc.get("status") == "pending" and not existing:
        category = await _insert_category(db, doc["kind"], doc["name"], {})
    else:
        category = existing
    updated = await _decide_suggestion(db, doc, "approved", None, admin)
    if category:
        await db.category_suggestions.update_one({"_id": doc["_id"]}, {"$set": {"categoryId": str(category["_id"])}})
    await audit(db, actor=admin, action="category_suggestion.approve", area="Content", entity=("category_suggestion", doc["_id"]),
                summary=f"{admin['name']} approved the category suggestion {doc['name']} from {doc.get('artistName') or 'an artist'}",
                after={"status": "approved", "categoryId": str(category["_id"]) if category else None})
    return _suggestion(updated)


@router.post("/category-suggestions/{suggestion_id}/reject", response_model=CategorySuggestion)
async def reject_suggestion(suggestion_id: str, payload: NoteInput, admin: dict = Depends(_categories), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "category_suggestions", suggestion_id, "Suggestion")
    updated = await _decide_suggestion(db, doc, "rejected", payload.note, admin)
    await audit(db, actor=admin, action="category_suggestion.reject", area="Content", entity=("category_suggestion", doc["_id"]),
                summary=f"{admin['name']} declined the category suggestion {doc['name']}: {payload.note}", after={"status": "rejected"})
    return _suggestion(updated)


# ---- banners -------------------------------------------------------------------------------


@router.get("/banners", response_model=list[Banner])
async def list_banners(placement: Optional[BannerPlacement] = None, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    docs = await db.banners.find({"placement": placement} if placement else {}).sort([("placement", 1), ("updatedAt", -1)]).to_list(200)
    return [banner_view(d) for d in docs]


@router.post("/banners", response_model=Banner, status_code=status.HTTP_201_CREATED, summary="Save draft")
async def create_banner(payload: BannerInput, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    now = utcnow()
    doc = {**payload.model_dump(), "status": "draft", "publishedBy": None, "publishedAt": None, "createdAt": now, "updatedAt": now, "updatedBy": admin["name"]}
    await db.banners.insert_one(doc)
    await audit(db, actor=admin, action="banner.create", area="Content", entity=("banner", doc["_id"]),
                summary=f"{admin['name']} saved banner draft '{payload.title}'", after={"placement": payload.placement, "headline": payload.headline})
    return banner_view(doc)


@router.patch("/banners/{banner_id}", response_model=Banner)
async def update_banner(banner_id: str, payload: BannerUpdate, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "banners", banner_id, "Banner")
    changes = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if doc.get(k) != v}
    if changes:
        await db.banners.update_one({"_id": doc["_id"]}, {"$set": {**changes, "updatedAt": utcnow(), "updatedBy": admin["name"]}})
        await audit(db, actor=admin, action="banner.update", area="Content", entity=("banner", doc["_id"]),
                    summary=f"{admin['name']} edited banner '{doc.get('title')}'", before={k: doc.get(k) for k in changes}, after=changes)
    return banner_view(await db.banners.find_one({"_id": doc["_id"]}))


@router.post("/banners/{banner_id}/publish", response_model=Banner)
async def publish_banner(banner_id: str, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "banners", banner_id, "Banner")
    now = utcnow()
    await db.banners.update_many({"placement": doc["placement"], "status": "live", "_id": {"$ne": doc["_id"]}}, {"$set": {"status": "ended", "updatedAt": now}})
    await db.banners.update_one({"_id": doc["_id"]}, {"$set": {"status": "live", "publishedBy": admin["name"], "publishedAt": now, "updatedAt": now}})
    await audit(db, actor=admin, action="banner.publish", area="Content", entity=("banner", doc["_id"]),
                summary=f"{admin['name']} published {doc['placement'].replace('_', ' ')} banner '{doc.get('title')}'", before={"status": doc.get("status")}, after={"status": "live"})
    return banner_view(await db.banners.find_one({"_id": doc["_id"]}))


@router.post("/banners/{banner_id}/unpublish", response_model=Banner)
async def unpublish_banner(banner_id: str, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "banners", banner_id, "Banner")
    await db.banners.update_one({"_id": doc["_id"]}, {"$set": {"status": "ended", "updatedAt": utcnow()}})
    await audit(db, actor=admin, action="banner.unpublish", area="Content", entity=("banner", doc["_id"]),
                summary=f"{admin['name']} took down banner '{doc.get('title')}'", before={"status": doc.get("status")}, after={"status": "ended"})
    return banner_view(await db.banners.find_one({"_id": doc["_id"]}))


@router.delete("/banners/{banner_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_banner(banner_id: str, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "banners", banner_id, "Banner")
    await db.banners.delete_one({"_id": doc["_id"]})
    await audit(db, actor=admin, action="banner.delete", area="Content", entity=("banner", doc["_id"]),
                summary=f"{admin['name']} deleted banner '{doc.get('title')}'", before={"title": doc.get("title"), "status": doc.get("status")})
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---- FAQs ----------------------------------------------------------------------------------


@router.get("/faqs", response_model=list[Faq])
async def list_faqs(admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    return [faq_view(d) for d in await db.faqs.find().sort([("category", 1), ("order", 1)]).to_list(500)]


@router.post("/faqs", response_model=Faq, status_code=status.HTTP_201_CREATED)
async def create_faq(payload: FaqInput, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    now = utcnow()
    doc = {**payload.model_dump(), "createdAt": now, "updatedAt": now}
    await db.faqs.insert_one(doc)
    await audit(db, actor=admin, action="faq.create", area="Content", entity=("faq", doc["_id"]), summary=f"{admin['name']} added FAQ '{payload.question}'")
    return faq_view(doc)


@router.patch("/faqs/{faq_id}", response_model=Faq)
async def update_faq(faq_id: str, payload: FaqUpdate, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "faqs", faq_id, "FAQ")
    changes = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if doc.get(k) != v}
    if changes:
        await db.faqs.update_one({"_id": doc["_id"]}, {"$set": {**changes, "updatedAt": utcnow()}})
        await audit(db, actor=admin, action="faq.update", area="Content", entity=("faq", doc["_id"]),
                    summary=f"{admin['name']} edited FAQ '{doc.get('question')}'", before={k: doc.get(k) for k in changes}, after=changes)
    return faq_view(await db.faqs.find_one({"_id": doc["_id"]}))


@router.delete("/faqs/{faq_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_faq(faq_id: str, admin: dict = Depends(_content), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "faqs", faq_id, "FAQ")
    await db.faqs.delete_one({"_id": doc["_id"]})
    await audit(db, actor=admin, action="faq.delete", area="Content", entity=("faq", doc["_id"]), summary=f"{admin['name']} deleted FAQ '{doc.get('question')}'")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---- reviews -------------------------------------------------------------------------------


async def _remove_rating(db: AsyncIOMotorDatabase, artist_id: str, rating: int) -> None:
    """Inverse of catalog.add_rating_to_artist: take one rating out of the running average."""
    oid = to_object_id(artist_id)
    artist = await db.users.find_one({"_id": oid}, {"artistProfile.stats": 1}) if oid else None
    if not artist:
        return
    stats = (artist.get("artistProfile") or {}).get("stats") or {}
    count, avg = int(stats.get("reviewCount") or 0), float(stats.get("rating") or 0)
    new_count = max(0, count - 1)
    new_avg = round((avg * count - rating) / new_count, 2) if new_count else 0
    await db.users.update_one({"_id": oid}, {"$set": {"artistProfile.stats.rating": max(0, new_avg), "artistProfile.stats.reviewCount": new_count}})


@router.get("/reviews", response_model=list[Review])
async def list_reviews(status: Optional[str] = None, admin: dict = Depends(require_permission(Perm.reviews_moderate)), db: AsyncIOMotorDatabase = Depends(get_db)):
    docs = await db.reviews.find({"status": status} if status else {}).sort("createdAt", -1).to_list(500)
    return [catalog.review_view(d) for d in docs]


@router.patch("/reviews/{review_id}", response_model=Review, summary="Hide or show a review")
async def moderate_review(review_id: str, payload: ReviewModeration, admin: dict = Depends(require_permission(Perm.reviews_moderate)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _get(db, "reviews", review_id, "Review")
    before = doc.get("status", "visible")
    if before != payload.status:
        res = await db.reviews.update_one({"_id": doc["_id"], "status": {"$ne": payload.status}}, {"$set": {"status": payload.status, "updatedAt": utcnow()}})
        if res.modified_count:
            if payload.status == "hidden":
                await _remove_rating(db, str(doc["artistId"]), int(doc["rating"]))
            else:
                await catalog.add_rating_to_artist(db, doc["artistId"], int(doc["rating"]))
            await audit(db, actor=admin, action="review.moderate", area="Content", entity=("review", doc["_id"]),
                        summary=f"{admin['name']} {'hid' if payload.status == 'hidden' else 'restored'} a {doc.get('rating')}-star review of {doc.get('artworkTitle')}",
                        before={"status": before}, after={"status": payload.status})
    return catalog.review_view(await db.reviews.find_one({"_id": doc["_id"]}))
