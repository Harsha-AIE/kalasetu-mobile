"""Catalog helpers shared by the public catalog, wishlist, shelf, reviews and artist artwork routers.

Storage conventions used here (and expected from seed / other writers):
- Foreign ids (artistId, userId, artworkId, buyerId, orderId) are stored as strings of the
  ObjectId. Lookups go through `id_in()` so ObjectId-typed values still match.
- Artworks store denormalised names beside ids: artistName, artForm, styleCategory.
- Artwork pricing is never stored: it is computed from `price` + current settings through
  app.services.money, so settings changes show up at once (orders snapshot their own breakdown).
"""

from datetime import datetime, timedelta
from math import ceil
from typing import Any, Iterable, Optional
from urllib.parse import urlparse

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.errors import bad_request
from app.models.base import id_or_code_filter, serialize, to_object_id, utcnow
from app.schemas.artwork import Artwork, ArtworkCard, ArtworkStatusCounts
from app.schemas.review import STORY_CHAPTERS, Review, ReviewSummary, Story, StoryChapter
from app.schemas.settings import PlatformSettings
from app.services import money
from app.services.users import artist_card, is_verified_artist

# Every photo role must be present before an artwork can be sent for review (BUILD_PLAN decision 8).
SUBMIT_PHOTO_ROLES: tuple[str, ...] = ("front", "detail", "signature", "making_of")
PHOTO_ROLE_LABELS = {"front": "front photo", "detail": "detail photo", "signature": "signature / back photo", "making_of": "making-of photo"}
PUBLIC_ARTWORK_STATUSES = ("live", "sold")

# User fields that must never leave the server on a public artist lookup.
ARTIST_PRIVATE_PROJECTION = {
    "phone": 0,
    "email": 0,
    "passwordHash": 0,
    "addresses": 0,
    "artistProfile.payoutMethods": 0,
    "artistProfile.verification.checks.bank.details": 0,
    "artistProfile.verification.checks.id_proof.details": 0,
    "artistProfile.verification.checks.address_proof.documents": 0,
}


# ---- ids ------------------------------------------------------------------------------------


def id_variants(value: Any) -> list:
    """[str, ObjectId] forms of an id, so a filter matches whichever type was stored."""
    if value is None:
        return []
    out: list[Any] = [str(value)]
    oid = to_object_id(value)
    if oid is not None:
        out.append(oid)
    return out


def id_in(value: Any) -> dict:
    return {"$in": id_variants(value)}


def ids_in(values: Iterable[Any]) -> dict:
    out: list[Any] = []
    for v in values:
        out.extend(id_variants(v))
    return {"$in": out}


def check_url(url: Optional[str], field: str) -> Optional[str]:
    """Accept only http(s) URLs (from POST /storage/upload). Returns the trimmed URL."""
    if url is None:
        return None
    url = url.strip()
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc or len(url) > 1000:
        raise bad_request(f"{field} must be an uploaded file URL.", code="invalid_url")
    return url


# ---- artists --------------------------------------------------------------------------------


def public_artist_filter() -> dict:
    return {
        "role": "artist",
        "status": {"$ne": "suspended"},
        "artistProfile.verification.status": "verified",
    }


async def find_public_artist(db: AsyncIOMotorDatabase, id_or_slug: str) -> Optional[dict]:
    """A verified, active artist by id or slug, without private fields."""
    clauses: list[dict] = [{"artistProfile.slug": id_or_slug}]
    oid = to_object_id(id_or_slug)
    if oid:
        clauses.insert(0, {"_id": oid})
    return await db.users.find_one({"$or": clauses, **public_artist_filter()}, ARTIST_PRIVATE_PROJECTION)


async def load_artists(db: AsyncIOMotorDatabase, ids: Iterable[Any]) -> dict[str, dict]:
    """Artist docs keyed by string id (private fields removed)."""
    oids = [o for o in (to_object_id(i) for i in set(map(str, ids))) if o]
    if not oids:
        return {}
    docs = await db.users.find({"_id": {"$in": oids}}, ARTIST_PRIVATE_PROJECTION).to_list(None)
    return {str(d["_id"]): d for d in docs}


def artist_place(artist: Optional[dict]) -> Optional[str]:
    """"Ranti, Bihar"."""
    if not artist:
        return None
    p = artist.get("artistProfile") or {}
    parts = [x for x in (p.get("village"), p.get("state")) if x]
    return ", ".join(parts) or None


def artist_stats(artist: Optional[dict]) -> dict:
    return ((artist or {}).get("artistProfile") or {}).get("stats") or {}


async def bump_artist_stats(db: AsyncIOMotorDatabase, artist_id: Any, **inc: int) -> None:
    """Incremental counter changes (works, liveWorks, sold). Never goes below zero."""
    oid = to_object_id(artist_id)
    if not oid or not inc:
        return
    await db.users.update_one({"_id": oid}, {"$inc": {f"artistProfile.stats.{k}": v for k, v in inc.items()}})
    negatives = {f"artistProfile.stats.{k}": 0 for k, v in inc.items() if v < 0}
    for field in negatives:
        await db.users.update_one({"_id": oid, field: {"$lt": 0}}, {"$set": {field: 0}})


async def add_rating_to_artist(db: AsyncIOMotorDatabase, artist_id: Any, rating: int) -> None:
    """Fold one new rating into artistProfile.stats.rating / reviewCount (running average,
    so seeded totals stay meaningful)."""
    oid = to_object_id(artist_id)
    if not oid:
        return
    artist = await db.users.find_one({"_id": oid}, {"artistProfile.stats": 1})
    stats = artist_stats(artist)
    count = int(stats.get("reviewCount") or 0)
    avg = float(stats.get("rating") or 0)
    new_count = count + 1
    new_avg = round((avg * count + rating) / new_count, 2)
    await db.users.update_one(
        {"_id": oid},
        {"$set": {"artistProfile.stats.rating": new_avg, "artistProfile.stats.reviewCount": new_count}},
    )


# ---- artworks -------------------------------------------------------------------------------


def photo_by_role(artwork: dict, role: str) -> Optional[str]:
    for p in artwork.get("photos") or []:
        if p.get("role") == role and p.get("url"):
            return p["url"]
    return None


def primary_image(artwork: dict) -> Optional[str]:
    url = photo_by_role(artwork, "front")
    if url:
        return url
    for p in artwork.get("photos") or []:
        if p.get("url"):
            return p["url"]
    return artwork.get("imageUrl")


def has_making_of(artwork: dict) -> bool:
    return bool(artwork.get("makingOf")) or photo_by_role(artwork, "making_of") is not None


def photo_roles_present(artwork: dict) -> list[str]:
    roles = {p.get("role") for p in artwork.get("photos") or [] if p.get("url")}
    return [r for r in SUBMIT_PHOTO_ROLES if r in roles]


def missing_fields(artwork: dict, style_required: bool = False) -> list[tuple[str, str]]:
    """(field, human hint) pairs still needed before submit."""
    gaps: list[tuple[str, str]] = []
    if not (artwork.get("title") or "").strip():
        gaps.append(("title", "title"))
    if not artwork.get("artFormId"):
        gaps.append(("artFormId", "art form"))
    if style_required and not artwork.get("styleCategoryId"):
        gaps.append(("styleCategoryId", "style category"))
    if not artwork.get("medium"):
        gaps.append(("medium", "medium"))
    if not artwork.get("widthIn") or not artwork.get("heightIn"):
        gaps.append(("size", "size"))
    if artwork.get("price") is None:
        gaps.append(("price", "price"))
    if not artwork.get("shippingMode"):
        gaps.append(("shippingMode", "shipping"))
    present = set(photo_roles_present(artwork))
    for role in SUBMIT_PHOTO_ROLES:
        if role not in present:
            gaps.append((f"photos.{role}", PHOTO_ROLE_LABELS[role]))
    return gaps


def completeness(artwork: dict) -> tuple[int, list[str]]:
    # title, art form, medium, size, price, shipping + 4 photo roles = 10 parts.
    gaps = missing_fields(artwork)
    total = 6 + len(SUBMIT_PHOTO_ROLES)
    return int(round((total - len(gaps)) * 100 / total)), [hint for _, hint in gaps]


def price_dropped(artwork: dict) -> bool:
    prev, price = artwork.get("previousPrice"), artwork.get("price")
    return bool(prev and price is not None and prev > price)


def artwork_view(doc: dict, s: PlatformSettings) -> Artwork:
    """The artist's own (and admin) full record, with pricing, completeness and missing hints."""
    data = serialize(doc)
    for key in ("artistId", "artFormId", "styleCategoryId"):
        if data.get(key) is not None:
            data[key] = str(data[key])
    breakdown = money.artwork_breakdown(doc, s)
    data["pricing"] = breakdown
    if doc.get("widthIn") or doc.get("heightIn"):
        data["sizeClass"] = money.size_class(doc.get("widthIn"), doc.get("heightIn"), s)
    data["completeness"], data["missing"] = completeness(doc)
    data.setdefault("slug", data.get("code", "").lower())
    data["title"] = data.get("title") or "Untitled draft"
    data["artistName"] = data.get("artistName") or ""
    data["shippingMode"] = data.get("shippingMode") or "included"
    return Artwork(**data)


def artwork_card(doc: dict, artist: Optional[dict], s: PlatformSettings, saved: bool = False, previous_price: Optional[int] = None) -> ArtworkCard:
    breakdown = money.artwork_breakdown(doc, s) or money.price_breakdown(0, "included", None, None, s)
    dropped = price_dropped(doc)
    prev = previous_price if previous_price is not None else (doc.get("previousPrice") if dropped else None)
    stats = artist_stats(artist)
    p = (artist or {}).get("artistProfile") or {}
    return ArtworkCard(
        id=str(doc["_id"]),
        code=doc.get("code") or "",
        slug=doc.get("slug") or str(doc["_id"]),
        title=doc.get("title") or "",
        tagline=doc.get("tagline"),
        artistId=str(doc.get("artistId") or ""),
        artistSlug=p.get("slug") or doc.get("artistSlug"),
        artistName=(artist or {}).get("name") or doc.get("artistName") or "",
        artistPlace=artist_place(artist) or doc.get("artistPlace"),
        artistVerified=is_verified_artist(artist) if artist else True,
        artForm=doc.get("artForm"),
        widthIn=doc.get("widthIn"),
        heightIn=doc.get("heightIn"),
        imageUrl=primary_image(doc),
        pricing=money.buyer_pricing(breakdown, prev, s),
        priceDropped=dropped or bool(previous_price and doc.get("price") is not None and previous_price > doc["price"]),
        status="sold" if doc.get("status") == "sold" else "live",
        hasMakingOf=has_making_of(doc),
        featured=bool(doc.get("featured")),
        sponsored=sponsored_now(doc),
        rating=float(stats["rating"]) if stats.get("rating") else None,
        saved=saved,
    )


def sponsored_now(doc: dict, now: Optional[datetime] = None) -> bool:
    if not doc.get("sponsored"):
        return False
    until = doc.get("sponsoredUntil")
    return until is None or until > (now or utcnow())


async def saved_ids(db: AsyncIOMotorDatabase, consumer: Optional[dict], artwork_ids: Iterable[Any]) -> set[str]:
    if not consumer:
        return set()
    ids = [str(i) for i in artwork_ids]
    if not ids:
        return set()
    rows = await db.wishlist.find({"userId": id_in(consumer["_id"]), "artworkId": ids_in(ids)}, {"artworkId": 1}).to_list(None)
    return {str(r["artworkId"]) for r in rows}


async def cards_for(
    db: AsyncIOMotorDatabase,
    artworks: list[dict],
    s: PlatformSettings,
    consumer: Optional[dict] = None,
    artists: Optional[dict[str, dict]] = None,
) -> list[ArtworkCard]:
    if artists is None:
        artists = await load_artists(db, [a.get("artistId") for a in artworks if a.get("artistId")])
    saved = await saved_ids(db, consumer, [a["_id"] for a in artworks])
    return [artwork_card(a, artists.get(str(a.get("artistId"))), s, str(a["_id"]) in saved) for a in artworks]


async def find_artwork(db: AsyncIOMotorDatabase, id_or_code_or_slug: str, extra: Optional[dict] = None) -> Optional[dict]:
    f = id_or_code_filter(id_or_code_or_slug, "code", "slug")
    if extra:
        f = {"$and": [f, extra]}
    return await db.artworks.find_one(f)


async def status_counts(db: AsyncIOMotorDatabase, artist_id: Any) -> ArtworkStatusCounts:
    rows = await db.artworks.aggregate(
        [{"$match": {"artistId": id_in(artist_id)}}, {"$group": {"_id": "$status", "n": {"$sum": 1}}}]
    ).to_list(None)
    return ArtworkStatusCounts(**{r["_id"]: r["n"] for r in rows if r["_id"]})


# ---- reviews --------------------------------------------------------------------------------


def review_view(doc: dict, public: bool = False) -> Review:
    data = serialize(doc)
    for key in ("artworkId", "artistId", "orderId"):
        if data.get(key) is not None:
            data[key] = str(data[key])
    data.setdefault("buyerFirstName", "Buyer")
    data["buyerCity"] = data.get("buyerCity") or ""
    data["artworkTitle"] = data.get("artworkTitle") or ""
    data["artistName"] = data.get("artistName") or ""
    if public:
        data["orderId"] = None
    return Review(**data)


async def review_summary(db: AsyncIOMotorDatabase, artist_id: Any, artist: Optional[dict] = None) -> ReviewSummary:
    rows = await db.reviews.aggregate(
        [
            {"$match": {"artistId": id_in(artist_id), "status": {"$ne": "hidden"}}},
            {"$group": {"_id": "$rating", "n": {"$sum": 1}}},
        ]
    ).to_list(None)
    dist = {str(k): 0 for k in (5, 4, 3, 2, 1)}
    count, total = 0, 0
    for r in rows:
        if r["_id"] in (1, 2, 3, 4, 5):
            dist[str(r["_id"])] = r["n"]
            count += r["n"]
            total += r["_id"] * r["n"]
    average = round(total / count, 1) if count else 0.0
    # Seeded / imported artists may carry more reviews than exist as documents: prefer their totals.
    stats = artist_stats(artist)
    if int(stats.get("reviewCount") or 0) > count:
        count = int(stats["reviewCount"])
        average = round(float(stats.get("rating") or 0), 1)
    return ReviewSummary(average=average, count=count, distribution=dist)


# ---- story ----------------------------------------------------------------------------------


async def story_view(db: AsyncIOMotorDatabase, artist_id: Any) -> Story:
    rows = await db.story_chapters.find({"artistId": id_in(artist_id)}).to_list(None)
    by_key = {r["key"]: r for r in rows}
    chapters = []
    for order, (key, title, prompt) in enumerate(STORY_CHAPTERS, start=1):
        r = by_key.get(key) or {}
        chapters.append(
            StoryChapter(
                key=key,
                order=order,
                title=r.get("title") or title,
                prompt=prompt,
                body=r.get("body"),
                guruName=r.get("guruName"),
                artworkId=str(r["artworkId"]) if r.get("artworkId") else None,
                photos=r.get("photos") or [],
                status=r.get("status") or "empty",
                updatedAt=r.get("updatedAt"),
            )
        )
    done = sum(1 for c in chapters if c.status == "published")
    return Story(chapters=chapters, chaptersDone=done, progressPercent=done * 25)


async def published_chapters(db: AsyncIOMotorDatabase, artist_id: Any) -> list[StoryChapter]:
    story = await story_view(db, artist_id)
    return [c for c in story.chapters if c.status == "published"]


def read_minutes(chapters: Iterable[StoryChapter]) -> int:
    words = sum(len((c.body or "").split()) for c in chapters)
    return max(1, ceil(words / 200))


def recent(dt: Optional[datetime], days: int) -> bool:
    return bool(dt and dt >= utcnow() - timedelta(days=days))


def new_object_id() -> str:
    return str(ObjectId())
