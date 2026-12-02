"""Users: one `users` collection for consumers and artists, unique per (phone, role).

Artist-only data lives under `artistProfile`. Contact data (phone, email, addresses, bank)
is private: public schemas in app/schemas/catalog.py never include it.
"""

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import EmailStr, Field

from app.schemas.common import Address, APIModel, AppLanguage

UserRole = Literal["consumer", "artist"]
UserStatus = Literal["active", "suspended"]

VerificationCheckKey = Literal["id_proof", "bank", "art_sample", "address_proof", "video_call"]
VERIFICATION_CHECKS: tuple[str, ...] = ("id_proof", "bank", "art_sample", "address_proof", "video_call")
VERIFICATION_LABELS: dict[str, str] = {
    "id_proof": "ID proof",
    "bank": "Bank account",
    "art_sample": "Art sample",
    "address_proof": "Address proof",
    "video_call": "Video call",
}
CheckStatus = Literal["pending", "uploaded", "submitted", "verified", "rejected"]
VerificationStatus = Literal["not_started", "in_progress", "info_requested", "verified", "rejected"]


class DocumentRef(APIModel):
    url: str
    name: Optional[str] = None
    uploadedAt: Optional[datetime] = None


class VerificationCheck(APIModel):
    key: VerificationCheckKey
    label: str
    status: CheckStatus = "pending"
    documents: list[DocumentRef] = []
    details: dict[str, Any] = {}  # e.g. {"idType": "aadhaar", "last4": "6120"} or {"preferredSlots": [...]}
    note: Optional[str] = None  # reviewer note shown to the artist
    uploadedAt: Optional[datetime] = None  # set when the artist uploads the section
    submittedAt: Optional[datetime] = None  # set when the artist confirms everything
    verifiedAt: Optional[datetime] = None


class Verification(APIModel):
    status: VerificationStatus = "not_started"
    checksDone: int = 0  # admin-verified checks
    checksTotal: int = 5
    uploadedChecks: int = 0  # sections the artist has uploaded
    submittedChecks: int = 0  # sections confirmed for review
    checks: list[VerificationCheck] = []
    verifiedAt: Optional[datetime] = None
    infoRequest: Optional[str] = None
    rejectReason: Optional[str] = None
    # True while the admin desk is reviewing: the artist cannot edit sections.
    underReview: bool = False


class PayoutMethod(APIModel):
    id: str
    type: Literal["bank", "upi"]
    label: str  # masked, e.g. "SBI ····4417" or "rajesh.jha@okaxis"
    bankName: Optional[str] = None
    accountLast4: Optional[str] = None
    ifsc: Optional[str] = None
    accountHolder: Optional[str] = None
    upiId: Optional[str] = None
    verified: bool = False
    isDefault: bool = False


class PayoutMethodInput(APIModel):
    type: Literal["bank", "upi"]
    bankName: Optional[str] = Field(default=None, max_length=80)
    accountNumber: Optional[str] = Field(default=None, pattern=r"^\d{6,20}$")
    ifsc: Optional[str] = Field(default=None, pattern=r"^[A-Z]{4}0[A-Z0-9]{6}$")
    accountHolder: Optional[str] = Field(default=None, max_length=80)
    upiId: Optional[str] = Field(default=None, pattern=r"^[\w.\-]{2,}@[a-zA-Z]{2,}$")
    isDefault: bool = False


class ArtistStats(APIModel):
    works: int = 0
    liveWorks: int = 0
    sold: int = 0
    rating: float = 0
    reviewCount: int = 0


class ArtistProfile(APIModel):
    """The artist's own profile (A13). Public fields are a subset: see catalog.ArtistPassport."""

    slug: Optional[str] = None
    artFormId: Optional[str] = None
    artForm: Optional[str] = None  # "Madhubani"
    artFormStyle: Optional[str] = None  # "Bharni style"
    styleCategoryIds: list[str] = []
    village: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    lineage: Optional[str] = None  # "Dulari Devi tradition"
    guruName: Optional[str] = None
    practisingSince: Optional[int] = Field(default=None, ge=1940, le=2100)
    languages: list[str] = []
    bio: Optional[str] = None
    quote: Optional[str] = None
    coverUrl: Optional[str] = None
    awards: list[str] = []  # e.g. "National Handicraft Award 2018"
    gstin: Optional[str] = None  # shown only to the artist and the admin, never public
    verification: Verification = Verification()
    payoutMethods: list[PayoutMethod] = []
    stats: ArtistStats = ArtistStats()
    featured: bool = False
    sponsored: bool = False
    sponsoredUntil: Optional[datetime] = None


class ArtistProfileUpdate(APIModel):
    artFormId: Optional[str] = None
    artFormStyle: Optional[str] = Field(default=None, max_length=60)
    styleCategoryIds: Optional[list[str]] = None
    village: Optional[str] = Field(default=None, max_length=80)
    district: Optional[str] = Field(default=None, max_length=80)
    state: Optional[str] = Field(default=None, max_length=80)
    lineage: Optional[str] = Field(default=None, max_length=120)
    guruName: Optional[str] = Field(default=None, max_length=80)
    practisingSince: Optional[int] = Field(default=None, ge=1940, le=2100)
    languages: Optional[list[str]] = None
    bio: Optional[str] = Field(default=None, max_length=600)
    quote: Optional[str] = Field(default=None, max_length=200)
    coverUrl: Optional[str] = None
    awards: Optional[list[str]] = None
    gstin: Optional[str] = Field(default=None, max_length=15)


class Me(APIModel):
    """GET /consumer/me and GET /artist/me. The signed-in user's own full record."""

    id: str
    role: UserRole
    phone: str
    name: Optional[str] = None
    email: Optional[str] = None
    avatarUrl: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    appLanguage: AppLanguage = "en"
    status: UserStatus = "active"
    profileComplete: bool = False
    hasPassword: bool = False
    addresses: list[Address] = []  # consumers
    artistProfile: Optional[ArtistProfile] = None  # artists
    createdAt: Optional[datetime] = None


class MeUpdate(APIModel):
    """PATCH /{role}/me. Also the "name step" after first OTP sign-in."""

    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    email: Optional[EmailStr] = None
    avatarUrl: Optional[str] = None
    city: Optional[str] = Field(default=None, max_length=80)
    state: Optional[str] = Field(default=None, max_length=80)
    appLanguage: Optional[AppLanguage] = None
    artistProfile: Optional[ArtistProfileUpdate] = None  # ignored for consumers


class SetPasswordInput(APIModel):
    password: str = Field(min_length=6, max_length=128)
    currentPassword: Optional[str] = None


class VerificationCheckSubmission(APIModel):
    """PUT /artist/verification/checks/{check}."""

    documents: list[DocumentRef] = []  # upload first: POST /storage/upload kind=document
    # id_proof: {"idType", "last4"}; bank: {"payoutMethodId"}; video_call: {"preferredSlots": [ISO datetimes]}
    details: dict[str, Any] = {}
    note: Optional[str] = Field(default=None, max_length=500)


class VerificationCheckDecision(APIModel):
    """PUT /admin/verification/{artistId}/checks/{check}."""

    status: CheckStatus
    note: Optional[str] = Field(default=None, max_length=500)


class VerificationInfoRequest(APIModel):
    """POST /admin/verification/{artistId}/request-info."""

    message: str = Field(min_length=1, max_length=1000)
    check: Optional[VerificationCheckKey] = None
