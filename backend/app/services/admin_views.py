"""Read-side helpers for the admin, public-site and dev routers (owner: BE-ADMIN).

They turn raw Mongo documents into the response schemas and never write anything.
Storage notes (shared with the seed, app/services/seed_data.py):
- References between documents (artistId, buyerId, orderId, artworkId, entryIds...) are stored
  as strings of the ObjectId. Lookups below also accept ObjectIds, to be tolerant.
- Orders keep a `pricing` PriceBreakdown snapshot, a `timeline` of {status, at, note, by}
  and an `artwork` snapshot. Ledger entries hold the artist net in `amount`.
"""

import csv
import io
import statistics
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable, Optional

from bson import ObjectId
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorCollection, AsyncIOMotorDatabase

from app.models.base import id_or_code_filter, serialize, to_object_id, utcnow
from app.schemas.artwork import Artwork, PriceSanity
from app.schemas.category import Category
from app.schemas.content import Banner, Faq, WaitlistEntry
from app.schemas.review import Review
from app.schemas.settings import PlatformSettings
from app.schemas.support import SupportTicket
from app.schemas.views import AdminArtistRow
from app.services import catalog
from app.services.money import format_inr, shipping_fee
from app.services.otp import mask_phone
from app.services.users import verification_view

IST = timezone(timedelta(hours=5, minutes=30))

# ---- ids, lookups, formatting ----------------------------------------------------------------


def sid(value: Any) -> Optional[str]:
    return str(value) if value is not None else None


def ref_in(values: Iterable[Any]) -> dict:
    """{"$in": [...]} matching each id stored either as a string or as an ObjectId."""
    out: list[Any] = []
    for v in values:
        if v is None:
            continue
        out.append(str(v))
        oid = to_object_id(v)
        if oid:
            out.append(oid)
    return {"$in": out}


async def find_one_by(coll: AsyncIOMotorCollection, value: str, code_field: str = "code", slug_field: Optional[str] = None, extra: Optional[dict] = None) -> Optional[dict]:
    query = id_or_code_filter(value.strip(), code_field, slug_field)
    if code_field == "code" and value.strip().upper() != value.strip():
        query = {"$or": [query, {code_field: value.strip().upper()}]}
    if extra:
        query = {"$and": [query, extra]}
    return await coll.find_one(query)


async def find_artist(db: AsyncIOMotorDatabase, value: str) -> Optional[dict]:
    """Artist by id, slug or phone (dev shortcuts use slugs and phones)."""
    clauses: list[dict] = [{"artistProfile.slug": value}]
    oid = to_object_id(value)
    if oid:
        clauses.insert(0, {"_id": oid})
    digits = "".join(ch for ch in value if ch.isdigit())
    if len(digits) >= 10:
        clauses.append({"phone": f"+91{digits[-10:]}"})
    return await db.users.find_one({"role": "artist", "$or": clauses})


def mask_email(email: Optional[str]) -> Optional[str]:
    """'priya.sharma@gmail.com' -> 'priya.s••••@gmail.com'; 'meera@x.com' -> 'mee••••@x.com'."""
    if not email or "@" not in email:
        return email
    local, domain = email.split("@", 1)
    if "." in local and local.index(".") < len(local) - 1:
        keep = local[: local.index(".") + 2]
    else:
        keep = local[:3]
    return f"{keep}••••@{domain}"


def mask_any_phone(phone: Optional[str]) -> str:
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    if len(digits) < 10:
        return "•••••"
    return mask_phone(digits)


def initials(name: Optional[str]) -> str:
    parts = [p for p in (name or "").split() if p]
    if not parts:
        return "?"
    return (parts[0][0] + (parts[-1][0] if len(parts) > 1 else "")).upper()


def to_ist(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST)


def fmt_day(dt: Optional[datetime]) -> str:
    """'16 Oct'."""
    return f"{to_ist(dt).day} {to_ist(dt):%b}" if dt else ""


def _hour(dt: datetime) -> str:
    h = dt.hour % 12 or 12
    suffix = "am" if dt.hour < 12 else "pm"
    return f"{h}{':%02d' % dt.minute if dt.minute else ''} {suffix}"


def fmt_slot(start: Optional[datetime], end: Optional[datetime]) -> str:
    """'Sat 17 Oct, 10 am to 1 pm'."""
    if not start:
        return "not scheduled"
    s = to_ist(start)
    text = f"{s:%a} {s.day} {s:%b}, {_hour(s)}"
    return f"{text} to {_hour(to_ist(end))}" if end else text


def fmt_num(value: Optional[float]) -> str:
    if value is None:
        return "?"
    return str(int(value)) if float(value).is_integer() else f"{value:g}"


def month_start(now: Optional[datetime] = None) -> datetime:
    """Start of the current month in IST, as UTC."""
    local = to_ist(now or utcnow())
    return local.replace(day=1, hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)


def csv_response(header: list[str], rows: Iterable[list[Any]], filename: str) -> Response:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(header)
    for row in rows:
        writer.writerow(["" if v is None else (v.isoformat() if isinstance(v, datetime) else v) for v in row])
    return Response(
        content="﻿" + buf.getvalue(),  # BOM so Excel opens UTF-8 (₹, •) correctly
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def date_range(field: str, from_date: Optional[datetime], to_date: Optional[datetime]) -> dict:
    rng: dict = {}
    if from_date:
        rng["$gte"] = from_date
    if to_date:
        rng["$lte"] = to_date
    return {field: rng} if rng else {}


# ---- views ---------------------------------------------------------------------------------


def ticket_view(ticket: dict, include_internal: bool = True) -> SupportTicket:
    data = serialize(ticket)
    messages = ticket.get("messages") or []
    if not include_internal:
        messages = [m for m in messages if not m.get("internal")]
        data.pop("contactEmail", None) if ticket.get("requesterType") != "guest" else None
    data["messages"] = [serialize(m) | {"id": str(m.get("id") or m.get("_id") or "")} for m in messages]
    return SupportTicket(**data)


def review_view(review: dict) -> Review:
    return Review(**serialize(review))


def banner_view(doc: dict) -> Banner:
    return Banner(**serialize(doc))


def faq_view(doc: dict) -> Faq:
    return Faq(**serialize(doc))


def category_view(doc: dict, work_count: int = 0) -> Category:
    return Category(**serialize(doc), workCount=work_count)


def waitlist_view(doc: dict) -> WaitlistEntry:
    data = serialize(doc)
    data["email"] = mask_email(doc.get("email")) or ""
    data["phone"] = mask_any_phone(doc.get("phone")) if doc.get("phone") else None
    return WaitlistEntry(**data)


def artist_row(doc: dict) -> AdminArtistRow:
    p = doc.get("artistProfile") or {}
    v = verification_view(p.get("verification"))
    stats = {k: float(val) for k, val in (p.get("stats") or {}).items() if isinstance(val, (int, float))}
    place = ", ".join(x for x in (p.get("village"), p.get("state")) if x) or None
    return AdminArtistRow(
        id=str(doc["_id"]),
        name=doc.get("name") or "(no name yet)",
        slug=p.get("slug"),
        artForm=p.get("artForm"),
        place=place,
        phoneMasked=mask_any_phone(doc.get("phone")),
        verificationStatus=v.status,
        checksDone=v.checksDone,
        stats=stats,
        featured=bool(p.get("featured")),
        sponsored=bool(p.get("sponsored")),
        status=doc.get("status", "active"),
        createdAt=doc.get("createdAt"),
    )


# ---- artworks ------------------------------------------------------------------------------


def _area(doc: dict) -> Optional[float]:
    w, h = doc.get("widthIn"), doc.get("heightIn")
    return float(w) * float(h) if w and h else None


def price_sanity(doc: dict, peers: list[dict], s: PlatformSettings) -> Optional[PriceSanity]:
    """Compare price per square inch with live works of the same art form (D4)."""
    price, area = doc.get("price"), _area(doc)
    if price is None:
        return None
    rates = [p["price"] / _area(p) for p in peers if p.get("price") and _area(p) and p["_id"] != doc["_id"]]
    if area and rates:
        ratio = (price / area) / statistics.median(rates)
        if ratio > 5:
            return PriceSanity(flag="check_price", message=f"About {round(ratio)}× the typical price for this size")
        if ratio < 0.2:
            return PriceSanity(flag="check_price", message="Under 20% of typical. Check for a typo")
    prev = doc.get("previousPrice")
    if prev and prev > price:
        return PriceSanity(flag="sane", message=f"Price drop from {format_inr(prev)} (-{round((prev - price) * 100 / prev)}%)")
    if doc.get("shippingMode") == "at_checkout":
        fee = shipping_fee("at_checkout", doc.get("widthIn"), doc.get("heightIn"), s)
        return PriceSanity(flag="sane", message=f"In range. Shipping {format_inr(fee)} at checkout")
    if not rates:
        return PriceSanity(flag="sane", message="No live works of this art form to compare yet")
    if area:
        return PriceSanity(flag="sane", message=f"In range for {fmt_num(doc.get('widthIn'))} × {fmt_num(doc.get('heightIn'))} in")
    return PriceSanity(flag="sane", message="In range")


async def sanity_map(db: AsyncIOMotorDatabase, docs: list[dict], s: PlatformSettings) -> dict[Any, Optional[PriceSanity]]:
    forms = {d.get("artFormId") or d.get("artForm") for d in docs}
    peers_by_form: dict[Any, list[dict]] = {}
    if forms:
        query = {"status": "live", "$or": [{"artFormId": {"$in": list(forms)}}, {"artForm": {"$in": list(forms)}}]}
        async for p in db.artworks.find(query, {"price": 1, "widthIn": 1, "heightIn": 1, "artFormId": 1, "artForm": 1}):
            peers_by_form.setdefault(p.get("artFormId") or p.get("artForm"), []).append(p)
    return {d["_id"]: price_sanity(d, peers_by_form.get(d.get("artFormId") or d.get("artForm"), []), s) for d in docs}


def artwork_view(doc: dict, s: PlatformSettings, sanity: Optional[PriceSanity] = None) -> Artwork:
    """BE-CATALOG's full artwork view plus the admin-only price-sanity flag."""
    view = catalog.artwork_view(doc, s)
    view.priceSanity = sanity
    return view


# ---- dashboard baseline ----------------------------------------------------------------------


async def demo_baseline(db: AsyncIOMotorDatabase) -> dict:
    """Seeded platform activity outside the sample rows (the other 60 verified artists, 123 live
    works, October history) so the demo dashboard matches DATA.md. Written only by the seed;
    absent in a real deployment, where every figure comes straight from the data."""
    return await db.demo_baseline.find_one({"_id": "dashboard"}) or {}


def oid_list(values: Iterable[Any]) -> list[ObjectId]:
    return [o for o in (to_object_id(v) for v in values) if o]
