"""User document helpers: creation, the private Me view and the public artist views.

Storage shape notes:
- artistProfile.verification.checks is stored as a dict keyed by check key
  ({"id_proof": {...}, "bank": {...}, ...}) so single checks can be $set directly.
  verification_view() turns it into the ordered list the API returns.
- artistProfile.payoutMethods store the full account number (needed for transfers);
  payout_method_view() masks it. Never return the raw list.
"""

from typing import Any, Optional

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.base import serialize, slugify, utcnow
from app.schemas.catalog import ArtistCard, ArtistPassport
from app.schemas.user import (
    VERIFICATION_CHECKS,
    VERIFICATION_LABELS,
    ArtistProfile,
    Me,
    PayoutMethod,
    Verification,
    VerificationCheck,
)

PRIVATE_USER_FIELDS = ("passwordHash",)


def empty_verification() -> dict:
    return {
        "status": "not_started",
        "checks": {key: {"status": "pending", "documents": [], "details": {}} for key in VERIFICATION_CHECKS},
        "verifiedAt": None,
        "infoRequest": None,
        "rejectReason": None,
        "underReview": False,
    }


def new_user_doc(phone: str, role: str, name: Optional[str] = None, app_language: Optional[str] = None) -> dict:
    now = utcnow()
    doc: dict[str, Any] = {
        "phone": phone,
        "role": role,
        "name": name,
        "email": None,
        "avatarUrl": None,
        "city": None,
        "state": None,
        "appLanguage": app_language or "en",
        "status": "active",
        "passwordHash": None,
        "createdAt": now,
        "updatedAt": now,
        "lastLoginAt": now,
    }
    if role == "consumer":
        doc["addresses"] = []
    else:
        doc["artistProfile"] = {
            "slug": None,
            "languages": [],
            "styleCategoryIds": [],
            "verification": empty_verification(),
            "payoutMethods": [],
            "stats": {"works": 0, "liveWorks": 0, "sold": 0, "rating": 0, "reviewCount": 0},
            "featured": False,
            "sponsored": False,
        }
    return doc


async def unique_artist_slug(db: AsyncIOMotorDatabase, name: str, user_id: Any = None) -> str:
    base = slugify(name)
    slug, n = base, 1
    while True:
        clash = await db.users.find_one({"artistProfile.slug": slug, "_id": {"$ne": user_id}}, {"_id": 1})
        if not clash:
            return slug
        n += 1
        slug = f"{base}-{n}"


def verification_view(raw: Optional[dict]) -> Verification:
    raw = raw or empty_verification()
    stored_checks = raw.get("checks") or {}
    checks = []
    for key in VERIFICATION_CHECKS:
        c = stored_checks.get(key) or {}
        checks.append(VerificationCheck(key=key, label=VERIFICATION_LABELS[key], **{k: v for k, v in c.items() if k not in ("key", "label")}))
    done = sum(1 for c in checks if c.status == "verified")
    uploaded = sum(1 for c in checks if c.status == "uploaded")
    submitted = sum(1 for c in checks if c.status in ("submitted", "verified"))
    return Verification(
        status=raw.get("status") or "not_started",
        checksDone=done,
        checksTotal=len(VERIFICATION_CHECKS),
        uploadedChecks=uploaded,
        submittedChecks=submitted,
        checks=checks,
        verifiedAt=raw.get("verifiedAt"),
        infoRequest=raw.get("infoRequest"),
        rejectReason=raw.get("rejectReason"),
        underReview=bool(raw.get("underReview")),
    )


def is_verified_artist(user: dict) -> bool:
    return (user.get("artistProfile") or {}).get("verification", {}).get("status") == "verified"


def payout_method_view(m: dict) -> PayoutMethod:
    if m.get("type") == "upi":
        label = m.get("upiId") or "UPI"
    else:
        last4 = (m.get("accountNumber") or "")[-4:] or m.get("accountLast4") or ""
        label = f"{m.get('bankName') or 'Bank'} ····{last4}"
    return PayoutMethod(
        id=str(m.get("id")),
        type=m.get("type", "bank"),
        label=label,
        bankName=m.get("bankName"),
        accountLast4=((m.get("accountNumber") or "")[-4:] or m.get("accountLast4")),
        ifsc=m.get("ifsc"),
        accountHolder=m.get("accountHolder"),
        upiId=m.get("upiId"),
        verified=bool(m.get("verified")),
        isDefault=bool(m.get("isDefault")),
    )


def me_view(doc: dict) -> Me:
    data = serialize(doc, exclude=PRIVATE_USER_FIELDS)
    data["hasPassword"] = bool(doc.get("passwordHash"))
    data["profileComplete"] = bool(doc.get("name"))
    profile = doc.get("artistProfile")
    if doc.get("role") == "artist" and profile is not None:
        p = dict(data.get("artistProfile") or {})
        p["verification"] = verification_view(profile.get("verification"))
        p["payoutMethods"] = [payout_method_view(m) for m in profile.get("payoutMethods") or []]
        data["artistProfile"] = ArtistProfile(**p)
    else:
        data["artistProfile"] = None
    return Me(**data)


def _years(since: Optional[int]) -> Optional[int]:
    return utcnow().year - since if since else None


def artist_card(doc: dict) -> ArtistCard:
    p = doc.get("artistProfile") or {}
    return ArtistCard(
        id=str(doc["_id"]),
        slug=p.get("slug") or str(doc["_id"]),
        name=doc.get("name") or "",
        avatarUrl=doc.get("avatarUrl"),
        artForm=p.get("artForm"),
        artFormStyle=p.get("artFormStyle"),
        village=p.get("village"),
        state=p.get("state"),
        practisingSince=p.get("practisingSince"),
        verified=is_verified_artist(doc),
        stats=p.get("stats") or {},
        featured=bool(p.get("featured")),
        sponsored=bool(p.get("sponsored")),
    )


def artist_passport(doc: dict) -> ArtistPassport:
    """Public Artist Passport. Phone, email, address and bank never appear here."""
    p = doc.get("artistProfile") or {}
    return ArtistPassport(
        **artist_card(doc).model_dump(),
        district=p.get("district"),
        lineage=p.get("lineage"),
        guruName=p.get("guruName"),
        yearsPractising=_years(p.get("practisingSince")),
        languages=p.get("languages") or [],
        bio=p.get("bio"),
        quote=p.get("quote"),
        coverUrl=p.get("coverUrl"),
        awards=p.get("awards") or [],
        verifiedAt=(p.get("verification") or {}).get("verifiedAt"),
    )


def first_name(name: Optional[str]) -> str:
    return (name or "").strip().split(" ")[0] or "Buyer"
