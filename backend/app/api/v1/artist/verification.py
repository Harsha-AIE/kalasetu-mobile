"""Artist verification (A2): five checks: ID proof, bank, art sample, address proof, video call.

Flow:
- Uploading a section (PUT /checks/{check}) saves it as "uploaded" with its documents/details.
  The artist keeps a "Modify" option on every section until the admin desk starts reviewing.
  A section's photo can be removed again (DELETE /checks/{check}/document): the section goes
  back to "pending" and it is excluded from the "filled" count.
- When every section is uploaded, the artist confirms (POST /confirm): every uploaded check
  becomes "submitted" and the profile moves to in_progress so the Verification Desk can review.
- The admin desk locks the profile while it verifies (underReview=true): the artist cannot
  edit until the review ends (verified / rejected / info requested).

What each check needs:
    id_proof       documents (upload kind=document); details.idType, details.last4 optional.
                   A full ID number is never stored: only its last 4 digits.
    bank           a payout method first (POST /artist/me/payout-methods) plus one document
                   (passbook page / cancelled cheque, kind=document). details.payoutMethodId
                   defaults to the default payout method.
    art_sample     documents (photos of a hand-made piece, kind=document or artwork).
    address_proof  documents.
    video_call     the video-call request: details.preferredSlots, 1-3 future ISO datetimes;
                   details.language optional.
- Only the admin Verification Desk sets "verified" / "rejected" (BE-ADMIN).
"""

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import get_current_artist
from app.core.database import get_db
from app.core.errors import AppError, bad_request, conflict
from app.models.base import utcnow
from app.schemas.user import VERIFICATION_CHECKS, VERIFICATION_LABELS, Verification, VerificationCheckKey, VerificationCheckSubmission
from app.services import catalog as cat
from app.services.users import empty_verification, payout_method_view, verification_view

router = APIRouter()

ID_TYPES = {"aadhaar", "pan", "voter_id", "passport", "driving_licence"}
# Every document-based section must have at least one uploaded photo before it can be confirmed.
NEEDS_DOCUMENTS = {"id_proof", "bank", "art_sample", "address_proof"}


def _require_unlocked(verification: dict) -> None:
    if verification.get("underReview"):
        raise AppError(
            409,
            "verification_locked",
            "KalaSetu is reviewing your details. You can edit them again when the review finishes.",
        )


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


async def _fresh(db: AsyncIOMotorDatabase, artist: dict) -> dict:
    fresh = await db.users.find_one({"_id": artist["_id"]}, {"artistProfile.verification": 1})
    return verification_view((fresh.get("artistProfile") or {}).get("verification"))


@router.get("", response_model=Verification)
async def get_verification(artist: dict = Depends(get_current_artist)):
    return verification_view((artist.get("artistProfile") or {}).get("verification"))


@router.put("/checks/{check}", response_model=Verification, summary="Upload one section (stays editable until review)")
async def upload_check(
    check: VerificationCheckKey,
    payload: VerificationCheckSubmission,
    artist: dict = Depends(get_current_artist),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    verification = (artist.get("artistProfile") or {}).get("verification") or empty_verification()
    if verification.get("status") == "verified":
        raise conflict("You are already verified.", code="already_verified")
    _require_unlocked(verification)
    current = (verification.get("checks") or {}).get(check) or {}
    if current.get("status") == "verified":
        raise conflict("This check is already verified.", code="check_already_verified")

    now = utcnow()
    # One photo per section: the artist replaces, never appends.
    documents = [
        {"url": cat.check_url(doc.url, "documents.url"), "name": (doc.name or "").strip()[:120] or None, "uploadedAt": doc.uploadedAt or now}
        for doc in payload.documents[:1]
    ]
    if check in NEEDS_DOCUMENTS and not documents:
        raise bad_request("Upload at least one document or photo for this check.", code="documents_required")

    updates: dict[str, Any] = {
        f"artistProfile.verification.checks.{check}": {
            "status": "uploaded",
            "documents": documents,
            "details": _details_for(check, payload, artist),
            "note": None,
            "uploadedAt": now,
            "submittedAt": None,
            "verifiedAt": None,
        },
        "updatedAt": now,
    }
    if not (artist.get("artistProfile") or {}).get("verification"):
        # Older accounts without the verification block: create the rest of it first.
        base = empty_verification()
        base["checks"].pop(check)
        updates["artistProfile.verification.verifiedAt"] = None
        updates["artistProfile.verification.underReview"] = False
        for key, value in base["checks"].items():
            updates[f"artistProfile.verification.checks.{key}"] = value
    await db.users.update_one({"_id": artist["_id"]}, {"$set": updates})
    return await _fresh(db, artist)


@router.delete("/checks/{check}/document", response_model=Verification, summary="Remove the photo from one section")
async def remove_check_document(
    check: VerificationCheckKey,
    artist: dict = Depends(get_current_artist),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Clears the section's single photo and puts it back to "pending" so it can be uploaded again."""
    verification = (artist.get("artistProfile") or {}).get("verification") or empty_verification()
    if verification.get("status") == "verified":
        raise conflict("You are already verified.", code="already_verified")
    _require_unlocked(verification)
    current = (verification.get("checks") or {}).get(check) or {}
    if current.get("status") == "verified":
        raise conflict("This check is already verified.", code="check_already_verified")
    if check not in NEEDS_DOCUMENTS:
        raise bad_request("This section has no photo to remove.", code="no_documents")
    if not current.get("documents"):
        # Nothing to remove: answer with the current state so a double tap is harmless.
        return await _fresh(db, artist)

    now = utcnow()
    prefix = f"artistProfile.verification.checks.{check}"
    await db.users.update_one(
        {"_id": artist["_id"]},
        {
            "$set": {
                f"{prefix}.status": "pending",
                f"{prefix}.documents": [],
                f"{prefix}.uploadedAt": None,
                f"{prefix}.submittedAt": None,
                f"{prefix}.verifiedAt": None,
                "updatedAt": now,
            }
        },
    )
    return await _fresh(db, artist)


@router.post("/confirm", response_model=Verification, summary="Send all uploaded sections for review")
async def confirm_verification(
    artist: dict = Depends(get_current_artist),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Requires every section to be uploaded, then marks them all submitted for the admin desk."""
    verification = (artist.get("artistProfile") or {}).get("verification") or empty_verification()
    if verification.get("status") == "verified":
        raise conflict("You are already verified.", code="already_verified")
    _require_unlocked(verification)

    checks = verification.get("checks") or {}
    problems: list[str] = []
    for key in VERIFICATION_CHECKS:
        c = checks.get(key) or {}
        if c.get("status") not in ("uploaded", "submitted", "verified"):
            problems.append(f"{VERIFICATION_LABELS[key]}: not uploaded yet")
            continue
        if key in NEEDS_DOCUMENTS and not (c.get("documents") or []):
            problems.append(f"{VERIFICATION_LABELS[key]}: upload at least one photo")
        if key == "bank" and not (c.get("details") or {}).get("payoutMethodId"):
            problems.append("Bank account: add a bank account or UPI ID first")
        if key == "video_call" and not (c.get("details") or {}).get("preferredSlots"):
            problems.append("Video call: pick a day and a time")
    if problems:
        raise AppError(
            400,
            "verification_incomplete",
            "Finish these sections before sending for review: " + "; ".join(problems) + ".",
            [{"field": "verification", "message": p} for p in problems],
        )

    now = utcnow()
    updates: dict[str, Any] = {
        "artistProfile.verification.status": "in_progress",
        "artistProfile.verification.infoRequest": None,
        "artistProfile.verification.rejectReason": None,
        "updatedAt": now,
    }
    for key in VERIFICATION_CHECKS:
        c = checks.get(key) or {}
        if c.get("status") != "verified":
            updates[f"artistProfile.verification.checks.{key}.status"] = "submitted"
            updates[f"artistProfile.verification.checks.{key}.submittedAt"] = now
    await db.users.update_one({"_id": artist["_id"]}, {"$set": updates})
    return await _fresh(db, artist)
