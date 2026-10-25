"""Artist verification (A2): five checks: ID proof, bank, art sample, address proof, video call.

- Submitting a check sets it to "submitted" with documents/details and submittedAt, and moves the
  overall status from not_started / info_requested / rejected to in_progress.
- What each check needs:
    id_proof       documents (upload kind=document); details.idType, details.last4 optional.
                   A full ID number is never stored: only its last 4 digits.
    bank           details.payoutMethodId (defaults to the default payout method). Add one first
                   with POST /artist/me/payout-methods.
    art_sample     documents (photos of a hand-made piece, kind=document or artwork).
    address_proof  documents.
    video_call     the video-call request: details.preferredSlots, 1-3 future ISO datetimes;
                   details.language optional.
- Only the admin Verification Desk sets "verified" / "rejected" (BE-ADMIN).
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_artist
from app.core.database import get_db
from app.core.errors import bad_request, conflict
from app.models.base import utcnow
from app.schemas.user import Verification, VerificationCheckKey, VerificationCheckSubmission
from app.services import catalog as cat
from app.services.users import empty_verification, payout_method_view, verification_view

router = APIRouter()

ID_TYPES = {"aadhaar", "pan", "voter_id", "passport", "driving_licence"}
NEEDS_DOCUMENTS = {"id_proof", "art_sample", "address_proof"}


def _details_for(check: str, payload: VerificationCheckSubmission, artist: dict) -> dict:
    d = payload.details or {}
    if check == "id_proof":
        out: dict = {}
        id_type = str(d.get("idType") or "").strip().lower()
        if id_type:
            if id_type not in ID_TYPES:
                raise bad_request(f"idType must be one of: {', '.join(sorted(ID_TYPES))}.", code="invalid_id_type")
            out["idType"] = id_type
        raw = str(d.get("last4") or d.get("number") or "").replace(" ", "")
        if raw:
            if len(raw) < 4 or not raw[-4:].isalnum():
                raise bad_request("Give the last 4 characters of the ID.", code="invalid_id_number")
            out["last4"] = raw[-4:].upper()
        return out
    if check == "bank":
        methods = (artist.get("artistProfile") or {}).get("payoutMethods") or []
        wanted = d.get("payoutMethodId")
        method = next((m for m in methods if str(m.get("id")) == str(wanted)), None) if wanted else None
        if wanted and not method:
            raise bad_request("That payout method was not found.", code="payout_method_not_found")
        method = method or next((m for m in methods if m.get("isDefault")), None) or (methods[0] if methods else None)
        if not method:
            raise bad_request("Add your bank account or UPI ID first.", code="payout_method_required")
        return {"payoutMethodId": str(method.get("id")), "label": payout_method_view(method).label, "type": method.get("type")}
    if check == "video_call":
        slots_in = d.get("preferredSlots") or []
        if not isinstance(slots_in, list) or not 1 <= len(slots_in) <= 3:
            raise bad_request("Pick 1 to 3 times that suit you for the video call.", code="invalid_slots")
        now = utcnow()
        slots = []
        for raw in slots_in:
            try:
                dt = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
            except ValueError:
                raise bad_request("Each preferred time must be an ISO date and time.", code="invalid_slots")
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            if dt <= now:
                raise bad_request("Pick times in the future.", code="invalid_slots")
            slots.append(dt.astimezone(timezone.utc))
        out = {"preferredSlots": sorted(slots), "scheduledAt": None}
        lang = str(d.get("language") or "").strip()[:40]
        if lang:
            out["language"] = lang
        return out
    return {}


@router.get("", response_model=Verification)
async def get_verification(artist: dict = Depends(get_current_artist)):
    return verification_view((artist.get("artistProfile") or {}).get("verification"))


@router.put("/checks/{check}", response_model=Verification)
async def submit_check(
    check: VerificationCheckKey,
    payload: VerificationCheckSubmission,
    artist: dict = Depends(get_current_artist),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    verification = (artist.get("artistProfile") or {}).get("verification") or empty_verification()
    if verification.get("status") == "verified":
        raise conflict("You are already verified.", code="already_verified")
    current = (verification.get("checks") or {}).get(check) or {}
    if current.get("status") == "verified":
        raise conflict("This check is already verified.", code="check_already_verified")

    now = utcnow()
    documents = [
        {"url": cat.check_url(doc.url, "documents.url"), "name": (doc.name or "").strip()[:120] or None, "uploadedAt": doc.uploadedAt or now}
        for doc in payload.documents[:5]
    ]
    if check in NEEDS_DOCUMENTS and not documents:
        raise bad_request("Upload at least one document or photo for this check.", code="documents_required")

    updates = {
        f"artistProfile.verification.checks.{check}": {
            "status": "submitted",
            "documents": documents,
            "details": _details_for(check, payload, artist),
            "note": (payload.note or "").strip() or None,
            "submittedAt": now,
            "verifiedAt": None,
        },
        "updatedAt": now,
    }
    if not (artist.get("artistProfile") or {}).get("verification"):
        # Older accounts without the verification block: create the rest of it first.
        base = empty_verification()
        base["checks"].pop(check)
        updates["artistProfile.verification.verifiedAt"] = None
        for key, value in base["checks"].items():
            updates[f"artistProfile.verification.checks.{key}"] = value
    if verification.get("status") in (None, "not_started", "info_requested", "rejected"):
        updates["artistProfile.verification.status"] = "in_progress"
    await db.users.update_one({"_id": artist["_id"]}, {"$set": updates})
    fresh = await db.users.find_one({"_id": artist["_id"]}, {"artistProfile.verification": 1})
    return verification_view((fresh.get("artistProfile") or {}).get("verification"))
