"""Public catalog: browsing for the website and the consumer app. No login needed;
a consumer token, when sent, fills `saved` / `following`.

- Only "live" artworks (plus "sold" on artist pages, detail and certificates) of verified,
  active artists are public.
- Search text goes through app.models.base.safe_regex().
- Prices: app.services.money.artwork_breakdown() + buyer_pricing(); commission never leaves here.
- Artists: app.services.users.artist_card() / artist_passport(); never any contact data.

Featured score (home "Featured", sort=popular tie-break):
    artist rating x 20 + min(artist sold, 100) x 1.5 + saves x 0.5 + views x 0.02
Admin `featured: true` always sorts first.
"""

import re
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_optional_consumer
from app.core.database import get_db
from app.core.errors import not_found
from app.models.base import id_or_code_filter, safe_regex, serialize, to_object_id, utcnow
from app.schemas.artwork import ArtworkCard, ArtworkDetail, TrustCheck
from app.schemas.catalog import ArtistCard
from app.schemas.category import MEDIUMS, Category, CategoryList, MediumOption
from app.schemas.common import Page
from app.schemas.content import Banner
from app.schemas.review import ReviewList
from app.schemas.views import ArtistPublicProfile, CertificateView, HomeFeed, TodayStory
from app.services import catalog as cat
from app.services import money
from app.services.settings import get_settings
from app.services.users import artist_card, artist_passport, first_name

router = APIRouter()

ArtworkSort = Literal["newest", "price_asc", "price_desc", "popular", "top_rated"]
ArtistSort = Literal["newest_verified", "top_rated", "most_sold", "satisfaction"]

_ARTIST_LOOKUP = {
    "$lookup": {
        "from": "users",
        "let": {"aid": "$artistId"},
        "pipeline": [
            {"$match": {"$expr": {"$eq": ["$_id", {"$convert": {"input": "$$aid", "to": "objectId", "onError": None, "onNull": None}}]}}},
            {"$project": cat.ARTIST_PRIVATE_PROJECTION},
        ],
        "as": "_artist",
    }
}

_SORTS: dict[str, dict] = {
    "newest": {"_published": -1, "_id": -1},
    "price_asc": {"price": 1, "_id": -1},
    "price_desc": {"price": -1, "_id": -1},
    "popular": {"saves": -1, "views": -1, "_score": -1, "_id": -1},
    "top_rated": {"_rating": -1, "_reviewCount": -1, "_score": -1, "_id": -1},
    "featured": {"featured": -1, "_score": -1, "_id": -1},
}


def _sponsored_clause(now) -> dict:
    return {"sponsored": True, "$or": [{"sponsoredUntil": None}, {"sponsoredUntil": {"$gt": now}}]}


async def _category_by_ref(db: AsyncIOMotorDatabase, ref: str, kind: str) -> Optional[dict]:
    f = id_or_code_filter(ref, code_field="slug")
    return await db.categories.find_one({"$and": [f, {"kind": kind}]})


async def _category_clause(db: AsyncIOMotorDatabase, ref: str, kind: str, id_field: str, name_field: str) -> dict:
    category = await _category_by_ref(db, ref, kind)
    if not category:
        # Unknown slug: match nothing rather than everything.
        return {"_id": None}
    return {"$or": [{id_field: cat.id_in(category["_id"])}, {name_field: {"$regex": f"^{_re_escape(category['name'])}$", "$options": "i"}}]}


def _re_escape(text: str) -> str:
    return re.escape(text)


async def _query_cards(
    db: AsyncIOMotorDatabase,
    s,
    *,
    match: dict,
    post_match: Optional[dict] = None,
    artist_match: Optional[dict] = None,
    sort: str = "newest",
    skip: int = 0,
    limit: int = 20,
    consumer: Optional[dict] = None,
) -> tuple[list[ArtworkCard], int]:
    gst = s.gstPercent
    pipeline: list[dict] = [
        {"$match": match},
        _ARTIST_LOOKUP,
        {"$unwind": "$_artist"},
        {
            "$match": {
                "_artist.role": "artist",
                "_artist.status": {"$ne": "suspended"},
                "_artist.artistProfile.verification.status": "verified",
                **(artist_match or {}),
            }
        },
        {
            "$addFields": {
                "_buyerPrice": {"$add": ["$price", {"$floor": {"$add": [{"$divide": [{"$multiply": ["$price", gst]}, 100]}, 0.5]}}]},
                "_longest": {"$max": [{"$ifNull": ["$widthIn", 0]}, {"$ifNull": ["$heightIn", 0]}]},
                "_rating": {"$ifNull": ["$_artist.artistProfile.stats.rating", 0]},
                "_reviewCount": {"$ifNull": ["$_artist.artistProfile.stats.reviewCount", 0]},
                "_published": {"$ifNull": ["$publishedAt", "$createdAt"]},
                "_score": {
                    "$add": [
                        {"$multiply": [{"$ifNull": ["$_artist.artistProfile.stats.rating", 0]}, 20]},
                        {"$multiply": [{"$min": [{"$ifNull": ["$_artist.artistProfile.stats.sold", 0]}, 100]}, 1.5]},
                        {"$multiply": [{"$ifNull": ["$saves", 0]}, 0.5]},
                        {"$multiply": [{"$ifNull": ["$views", 0]}, 0.02]},
                    ]
                },
            }
        },
    ]
    if post_match:
        pipeline.append({"$match": post_match})
    pipeline += [
        {"$sort": _SORTS[sort]},
        {"$facet": {"items": [{"$skip": skip}, {"$limit": limit}], "total": [{"$count": "n"}]}},
    ]
    result = (await db.artworks.aggregate(pipeline).to_list(1)) or [{"items": [], "total": []}]
    rows = result[0]["items"]
    total = result[0]["total"][0]["n"] if result[0]["total"] else 0
    artists = {str(r["_artist"]["_id"]): r["_artist"] for r in rows}
    cards = await cat.cards_for(db, rows, s, consumer, artists)
    return cards, total


async def _artist_cards(
    db: AsyncIOMotorDatabase, *, match: dict, sort: str, skip: int, limit: int
) -> tuple[list[ArtistCard], int]:
    sorts = {
        "newest_verified": {"artistProfile.verification.verifiedAt": -1, "_id": -1},
        "top_rated": {"_rating": -1, "_reviewCount": -1, "_id": -1},
        "most_sold": {"_sold": -1, "_rating": -1, "_id": -1},
        # Bayesian average: a 4.9 from 40 reviews beats a 5.0 from 1.
        "satisfaction": {"_satisfaction": -1, "_reviewCount": -1, "_id": -1},
    }
    pipeline = [
        {"$match": {**cat.public_artist_filter(), **match}},
        {"$project": cat.ARTIST_PRIVATE_PROJECTION},
        {
            "$addFields": {
                "_rating": {"$ifNull": ["$artistProfile.stats.rating", 0]},
                "_reviewCount": {"$ifNull": ["$artistProfile.stats.reviewCount", 0]},
                "_sold": {"$ifNull": ["$artistProfile.stats.sold", 0]},
            }
        },
        {
            "$addFields": {
                "_satisfaction": {
                    "$divide": [{"$add": [{"$multiply": ["$_rating", "$_reviewCount"]}, 20]}, {"$add": ["$_reviewCount", 5]}]
                }
            }
        },
        {"$sort": sorts[sort]},
        {"$facet": {"items": [{"$skip": skip}, {"$limit": limit}], "total": [{"$count": "n"}]}},
    ]
    result = (await db.users.aggregate(pipeline).to_list(1)) or [{"items": [], "total": []}]
    total = result[0]["total"][0]["n"] if result[0]["total"] else 0
    return [artist_card(d) for d in result[0]["items"]], total


async def _work_counts(db: AsyncIOMotorDatabase) -> tuple[dict[str, int], dict[str, int]]:
    """Live artwork counts per art-form id/name and style id/name (lowercased names)."""
    by_form: dict[str, int] = {}
    by_style: dict[str, int] = {}
    rows = await db.artworks.aggregate(
        [
            {"$match": {"status": "live"}},
            {"$group": {"_id": {"f": "$artFormId", "fn": "$artForm", "s": "$styleCategoryId", "sn": "$styleCategory"}, "n": {"$sum": 1}}},
        ]
    ).to_list(None)
    for r in rows:
        k = r["_id"]
        form_key = str(k["f"]) if k.get("f") else (f"name:{k['fn'].lower()}" if k.get("fn") else None)
        style_key = str(k["s"]) if k.get("s") else (f"name:{k['sn'].lower()}" if k.get("sn") else None)
        if form_key:
            by_form[form_key] = by_form.get(form_key, 0) + r["n"]
        if style_key:
            by_style[style_key] = by_style.get(style_key, 0) + r["n"]
    return by_form, by_style


async def _visible_categories(db: AsyncIOMotorDatabase, kind: Optional[str] = None) -> tuple[list[Category], list[Category]]:
    by_form, by_style = await _work_counts(db)
    q: dict = {"visible": {"$ne": False}}
    if kind:
        q["kind"] = kind
    docs = await db.categories.find(q).sort([("order", 1), ("name", 1)]).to_list(None)
    forms, styles = [], []
    for d in docs:
        counts = by_form if d["kind"] == "art_form" else by_style
        n = counts.get(str(d["_id"]), 0) + counts.get(f"name:{(d.get('name') or '').lower()}", 0)
        c = Category(
            id=str(d["_id"]),
            kind=d["kind"],
            name=d.get("name") or "",
            slug=d.get("slug") or "",
            region=d.get("region"),
            description=d.get("description"),
            imageUrl=d.get("imageUrl"),
            order=d.get("order") or 0,
            visible=True,
            workCount=n,
        )
        (forms if d["kind"] == "art_form" else styles).append(c)
    return forms, styles


async def _live_banners(db: AsyncIOMotorDatabase, placements: list[str]) -> list[dict]:
    now = utcnow()
    return await db.banners.find(
        {
            "placement": {"$in": placements},
            "status": "live",
            "$and": [
                {"$or": [{"startsAt": None}, {"startsAt": {"$lte": now}}]},
                {"$or": [{"endsAt": None}, {"endsAt": {"$gt": now}}]},
            ],
        }
    ).sort([("publishedAt", -1)]).to_list(20)


def _banner(doc: dict) -> Banner:
    data = serialize(doc)
    if data.get("artistId") is not None:
        data["artistId"] = str(data["artistId"])
    return Banner(**data)


async def _today_story(db: AsyncIOMotorDatabase, story_banners: list[dict]) -> Optional[TodayStory]:
    # 1. An admin-published "today_story" banner pointing at an artist.
    for b in story_banners:
        artist = await cat.find_public_artist(db, str(b.get("artistId") or "")) if b.get("artistId") else None
        if artist:
            chapters = await cat.published_chapters(db, artist["_id"])
            return TodayStory(
                artist=artist_card(artist),
                headline=b.get("headline") or b.get("title") or "",
                readMinutes=cat.read_minutes(chapters),
                imageUrl=b.get("imageUrl") or (artist.get("artistProfile") or {}).get("coverUrl") or artist.get("avatarUrl"),
            )
    # 2. Otherwise rotate daily through verified artists with a published chapter.
    rows = await db.story_chapters.aggregate(
        [{"$match": {"status": "published"}}, {"$group": {"_id": "$artistId"}}, {"$sort": {"_id": 1}}]
    ).to_list(200)
    if not rows:
        return None
    artists = await cat.load_artists(db, [r["_id"] for r in rows])
    candidates = [a for a in (artists.get(str(r["_id"])) for r in rows) if a and _is_public(a)]
    if not candidates:
        return None
    artist = candidates[utcnow().toordinal() % len(candidates)]
    chapters = await cat.published_chapters(db, artist["_id"])
    first = next((c for c in chapters if c.body), None)
    sentence = ((first.body or "").split(". ")[0].strip().rstrip(".") if first else "") or "Read the story behind the art"
    if len(sentence) > 90:
        sentence = sentence[:87].rstrip() + "..."
    return TodayStory(
        artist=artist_card(artist),
        headline=f"{first_name(artist.get('name'))}: {sentence}",
        readMinutes=cat.read_minutes(chapters),
        imageUrl=(artist.get("artistProfile") or {}).get("coverUrl") or artist.get("avatarUrl"),
    )


def _is_public(artist: dict) -> bool:
    return (
        artist.get("role") == "artist"
        and artist.get("status") != "suspended"
        and ((artist.get("artistProfile") or {}).get("verification") or {}).get("status") == "verified"
    )


# ---- routes ---------------------------------------------------------------------------------


@router.get("/home", response_model=HomeFeed, summary="C2 / W1 home feed")
async def home_feed(consumer: Optional[dict] = Depends(get_optional_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    s = await get_settings(db)
    now = utcnow()
    banners = await _live_banners(db, ["app_home", "website_hero", "today_story"])
    story_banners = [b for b in banners if b.get("placement") == "today_story"]
    forms, _ = await _visible_categories(db, "art_form")
    live = {"status": "live"}

    new_arrivals, live_count = await _query_cards(db, s, match=live, sort="newest", limit=8, consumer=consumer)
    featured, _ = await _query_cards(db, s, match=live, sort="featured", limit=8, consumer=consumer)
    sponsored, _ = await _query_cards(db, s, match={**live, **_sponsored_clause(now)}, sort="featured", limit=6, consumer=consumer)
    newly_verified, _ = await _artist_cards(db, match={}, sort="newest_verified", skip=0, limit=8)
    sponsored_artists, _ = await _artist_cards(
        db,
        match={
            "artistProfile.sponsored": True,
            "$or": [{"artistProfile.sponsoredUntil": None}, {"artistProfile.sponsoredUntil": {"$gt": now}}],
        },
        sort="top_rated",
        skip=0,
        limit=6,
    )
    return HomeFeed(
        todayStory=await _today_story(db, story_banners),
        banners=[_banner(b) for b in banners if b.get("placement") != "today_story"],
        artForms=forms,
        newlyVerifiedArtists=newly_verified,
        featured=featured,
        sponsored=sponsored,
        sponsoredArtists=sponsored_artists,
        newArrivals=new_arrivals,
        liveArtworkCount=live_count,
    )


@router.get("/categories", response_model=CategoryList, summary="Art forms, styles and mediums (visible only)")
async def list_categories(db: AsyncIOMotorDatabase = Depends(get_db)):
    forms, styles = await _visible_categories(db)
    return CategoryList(artForms=forms, styles=styles, mediums=[MediumOption(**m) for m in MEDIUMS])


@router.get("/artworks", response_model=Page[ArtworkCard], summary="C3 / W3 search and filters")
async def list_artworks(
    q: Optional[str] = Query(None, max_length=100),
    artForm: Optional[str] = Query(None, description="Category id or slug"),
    style: Optional[str] = Query(None, description="Style category id or slug"),
    medium: Optional[str] = None,
    minPrice: Optional[int] = Query(None, ge=0, description="Buyer price, rupees"),
    maxPrice: Optional[int] = Query(None, ge=0),
    size: Optional[Literal["upto_18", "18_24", "over_24"]] = Query(None, description="Longest side band"),
    region: Optional[str] = Query(None, max_length=80, description="Artist state"),
    shippingIncluded: Optional[bool] = None,
    hasMakingOf: Optional[bool] = None,
    artistId: Optional[str] = Query(None, description="Artist id or slug"),
    featured: Optional[bool] = None,
    sponsored: Optional[bool] = None,
    sort: ArtworkSort = "newest",
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=60),
    consumer: Optional[dict] = Depends(get_optional_consumer),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    s = await get_settings(db)
    now = utcnow()
    clauses: list[dict] = [{"status": "live"}]
    if q and q.strip():
        rx = safe_regex(q)
        clauses.append(
            {
                "$or": [
                    {f: rx}
                    for f in ("title", "artistName", "artForm", "artFormStyle", "styleCategory", "materials", "tagline", "description", "code")
                ]
            }
        )
    if artForm:
        clauses.append(await _category_clause(db, artForm, "art_form", "artFormId", "artForm"))
    if style:
        clauses.append(await _category_clause(db, style, "style", "styleCategoryId", "styleCategory"))
    if medium:
        clauses.append({"medium": medium})
    if shippingIncluded is not None:
        clauses.append({"shippingMode": "included"} if shippingIncluded else {"shippingMode": "at_checkout"})
    if hasMakingOf is not None:
        has = {"$or": [{"makingOf.0": {"$exists": True}}, {"photos.role": "making_of"}]}
        clauses.append(has if hasMakingOf else {"$nor": [has]})
    if artistId:
        artist = await cat.find_public_artist(db, artistId)
        clauses.append({"artistId": cat.id_in(artist["_id"])} if artist else {"_id": None})
    if featured is not None:
        clauses.append({"featured": True} if featured else {"featured": {"$ne": True}})
    if sponsored is not None:
        sc = _sponsored_clause(now)
        clauses.append(sc if sponsored else {"$nor": [sc]})

    post: dict = {}
    if minPrice is not None or maxPrice is not None:
        post["_buyerPrice"] = {k: v for k, v in (("$gte", minPrice), ("$lte", maxPrice)) if v is not None}
    if size == "upto_18":
        post["_longest"] = {"$lte": 18}
    elif size == "18_24":
        post["_longest"] = {"$gt": 18, "$lte": 24}
    elif size == "over_24":
        post["_longest"] = {"$gt": 24}

    artist_match = {"_artist.artistProfile.state": safe_regex(region)} if region and region.strip() else None
    cards, total = await _query_cards(
        db,
        s,
        match={"$and": clauses},
        post_match=post or None,
        artist_match=artist_match,
        sort=sort,
        skip=(page - 1) * pageSize,
        limit=pageSize,
        consumer=consumer,
    )
    return Page[ArtworkCard](items=cards, total=total, page=page, pageSize=pageSize)


@router.get("/artworks/{id_or_slug}", response_model=ArtworkDetail, summary="C4 / W4 artwork detail")
async def get_artwork(id_or_slug: str, consumer: Optional[dict] = Depends(get_optional_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    s = await get_settings(db)
    doc = await cat.find_artwork(db, id_or_slug, {"status": {"$in": list(cat.PUBLIC_ARTWORK_STATUSES)}})
    if not doc:
        raise not_found("Artwork")
    artist = await cat.find_public_artist(db, str(doc.get("artistId") or ""))
    if not artist:
        raise not_found("Artwork")
    await db.artworks.update_one({"_id": doc["_id"]}, {"$inc": {"views": 1}})

    saved = await cat.saved_ids(db, consumer, [doc["_id"]])
    card = cat.artwork_card(doc, artist, s, str(doc["_id"]) in saved)
    checks = ((artist.get("artistProfile") or {}).get("verification") or {}).get("checks") or {}
    roles = cat.photo_roles_present(doc)
    trust = [
        TrustCheck(label="Artist identity checked", done=(checks.get("id_proof") or {}).get("status") == "verified"),
        TrustCheck(label="Art sample verified as hand-made", done=(checks.get("art_sample") or {}).get("status") == "verified"),
        TrustCheck(label=f"Making photos matched, {len(roles)} of {len(cat.SUBMIT_PHOTO_ROLES)}", done=len(roles) == len(cat.SUBMIT_PHOTO_ROLES)),
        TrustCheck(label="Certificate of authenticity issued", done=bool(doc.get("certificateId"))),
        TrustCheck(label="Payment held by KalaSetu until delivery", done=True),
    ]
    more_docs = (
        await db.artworks.find({"artistId": cat.id_in(artist["_id"]), "status": "live", "_id": {"$ne": doc["_id"]}})
        .sort([("publishedAt", -1), ("_id", -1)])
        .limit(6)
        .to_list(6)
    )
    more = await cat.cards_for(db, more_docs, s, consumer, {str(artist["_id"]): artist})
    return ArtworkDetail(
        **card.model_dump(),
        description=doc.get("description"),
        medium=doc.get("medium"),
        materials=doc.get("materials"),
        artFormStyle=doc.get("artFormStyle"),
        styleCategory=doc.get("styleCategory"),
        photos=doc.get("photos") or [],
        makingOf=doc.get("makingOf") or [],
        quote=doc.get("quote"),
        certificateId=doc.get("certificateId"),
        trustChecks=trust,
        damageWindowHours=s.damageWindowHours,
        artist=artist_passport(artist),
        moreByArtist=more,
    )


@router.get("/artists", response_model=Page[ArtistCard], summary="Discover 'Artists', 'Top rated', 'Customer satisfaction'")
async def list_artists(
    q: Optional[str] = Query(None, max_length=100),
    artForm: Optional[str] = Query(None, description="Art form id or slug"),
    state: Optional[str] = Query(None, max_length=80),
    featured: Optional[bool] = None,
    sponsored: Optional[bool] = None,
    sort: ArtistSort = "newest_verified",
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=60),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    clauses: list[dict] = []
    if q and q.strip():
        rx = safe_regex(q)
        clauses.append({"$or": [{"name": rx}, {"artistProfile.artForm": rx}, {"artistProfile.village": rx}, {"artistProfile.state": rx}]})
    if artForm:
        category = await _category_by_ref(db, artForm, "art_form")
        if category:
            clauses.append(
                {
                    "$or": [
                        {"artistProfile.artFormId": cat.id_in(category["_id"])},
                        {"artistProfile.artForm": {"$regex": f"^{_re_escape(category['name'])}$", "$options": "i"}},
                    ]
                }
            )
        else:
            clauses.append({"_id": None})
    if state and state.strip():
        clauses.append({"artistProfile.state": safe_regex(state)})
    if featured is not None:
        clauses.append({"artistProfile.featured": True} if featured else {"artistProfile.featured": {"$ne": True}})
    if sponsored is not None:
        clauses.append({"artistProfile.sponsored": True} if sponsored else {"artistProfile.sponsored": {"$ne": True}})
    cards, total = await _artist_cards(
        db, match={"$and": clauses} if clauses else {}, sort=sort, skip=(page - 1) * pageSize, limit=pageSize
    )
    return Page[ArtistCard](items=cards, total=total, page=page, pageSize=pageSize)


@router.get("/artists/{id_or_slug}", response_model=ArtistPublicProfile, summary="C5 / W5 artist profile")
async def get_artist(id_or_slug: str, consumer: Optional[dict] = Depends(get_optional_consumer), db: AsyncIOMotorDatabase = Depends(get_db)):
    s = await get_settings(db)
    artist = await cat.find_public_artist(db, id_or_slug)
    if not artist:
        raise not_found("Artist")
    aid = artist["_id"]
    works_docs = (
        await db.artworks.find({"artistId": cat.id_in(aid), "status": {"$in": list(cat.PUBLIC_ARTWORK_STATUSES)}})
        .sort([("status", 1), ("publishedAt", -1), ("_id", -1)])  # "live" sorts before "sold"
        .limit(48)
        .to_list(48)
    )
    works = await cat.cards_for(db, works_docs, s, consumer, {str(aid): artist})
    reviews = (
        await db.reviews.find({"artistId": cat.id_in(aid), "status": {"$ne": "hidden"}}).sort([("createdAt", -1)]).limit(5).to_list(5)
    )
    following = False
    if consumer:
        following = bool(await db.follows.find_one({"userId": cat.id_in(consumer["_id"]), "artistId": cat.id_in(aid)}, {"_id": 1}))
    return ArtistPublicProfile(
        artist=artist_passport(artist),
        chapters=await cat.published_chapters(db, aid),
        works=works,
        reviewSummary=await cat.review_summary(db, aid, artist),
        reviews=[cat.review_view(r, public=True) for r in reviews],
        following=following,
    )


@router.get("/artists/{id_or_slug}/reviews", response_model=ReviewList)
async def list_artist_reviews(
    id_or_slug: str,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=60),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    artist = await cat.find_public_artist(db, id_or_slug)
    if not artist:
        raise not_found("Artist")
    rows = (
        await db.reviews.find({"artistId": cat.id_in(artist["_id"]), "status": {"$ne": "hidden"}})
        .sort([("createdAt", -1)])
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .to_list(pageSize)
    )
    return ReviewList(summary=await cat.review_summary(db, artist["_id"], artist), items=[cat.review_view(r, public=True) for r in rows])


@router.get("/certificates/{certificate_id}", response_model=CertificateView, summary="Pramaan Patra QR check")
async def get_certificate(certificate_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    cid = certificate_id.strip()[:40]
    doc = await db.artworks.find_one({"certificateId": cid})
    if not doc:
        # Orders may carry the certificate id even if the artwork was re-listed.
        order = await db.orders.find_one({"certificateId": cid, "status": {"$ne": "cancelled"}})
        art_id = (order or {}).get("artworkId") or ((order or {}).get("artwork") or {}).get("id")
        oid = to_object_id(art_id) if art_id else None
        doc = await db.artworks.find_one({"_id": oid}) if oid else None
        if not doc:
            raise not_found("Certificate")
    order = await db.orders.find_one(
        {"$or": [{"artworkId": cat.id_in(doc["_id"])}, {"artwork.id": cat.id_in(doc["_id"])}], "status": {"$ne": "cancelled"}},
        sort=[("createdAt", -1)],
    )
    status = "pending_delivery" if order and order.get("status") not in ("delivered", "completed") else "valid"
    artist = (await cat.load_artists(db, [doc.get("artistId")])).get(str(doc.get("artistId")))
    return CertificateView(
        certificateId=cid,
        status=status,
        artworkTitle=doc.get("title") or "",
        artworkCode=doc.get("code") or "",
        imageUrl=cat.primary_image(doc),
        signaturePhotoUrl=cat.photo_by_role(doc, "signature"),
        artistName=(artist or {}).get("name") or doc.get("artistName") or "",
        artistSlug=((artist or {}).get("artistProfile") or {}).get("slug"),
        artForm=doc.get("artForm"),
        widthIn=doc.get("widthIn"),
        heightIn=doc.get("heightIn"),
        issuedAt=doc.get("certificateIssuedAt") or doc.get("publishedAt"),
    )
