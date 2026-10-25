"""Waitlist, banners and FAQ content."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import EmailStr, Field

from app.schemas.common import APIModel

WaitlistType = Literal["artist", "buyer"]
WaitlistStatus = Literal["new", "contacted", "verified"]
BannerPlacement = Literal["website_hero", "app_home", "today_story"]
BannerStatus = Literal["draft", "live", "ended"]
FaqAudience = Literal["buyer", "artist", "all"]


class WaitlistInput(APIModel):
    """POST /public/waitlist (W1/W2)."""

    type: WaitlistType
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=15)
    state: Optional[str] = Field(default=None, max_length=60)
    artForm: Optional[str] = Field(default=None, max_length=60)
    source: Optional[str] = Field(default=None, max_length=40)  # instagram, whatsapp, referral, search


class WaitlistJoined(APIModel):
    ok: bool = True
    alreadyJoined: bool = False


class WaitlistStats(APIModel):
    total: int
    artists: int
    buyers: int
    weekGrowthPercent: Optional[float] = None


class WaitlistEntry(APIModel):
    """Admin row (D2). Contact fields are masked unless revealed (audited)."""

    id: str
    type: WaitlistType
    name: str
    email: str  # masked: "priya.s••••@gmail.com"
    phone: Optional[str] = None  # masked: "98765 4••••"
    state: Optional[str] = None
    artForm: Optional[str] = None
    source: Optional[str] = None
    status: WaitlistStatus = "new"
    createdAt: datetime


class WaitlistCounts(APIModel):
    all: int = 0
    artists: int = 0
    buyers: int = 0


class WaitlistPage(APIModel):
    items: list[WaitlistEntry]
    total: int
    page: int
    pageSize: int
    counts: WaitlistCounts


class WaitlistStatusUpdate(APIModel):
    status: WaitlistStatus


class WaitlistBulkUpdate(APIModel):
    ids: list[str] = Field(min_length=1, max_length=500)
    status: WaitlistStatus


class RevealInput(APIModel):
    reason: str = Field(min_length=3, max_length=300)


class RevealedContact(APIModel):
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None


class Banner(APIModel):
    id: str
    placement: BannerPlacement
    title: str  # internal name: "Diwali Utsav"
    headline: str
    subtitle: Optional[str] = None
    buttonText: Optional[str] = None
    buttonUrl: Optional[str] = None
    imageUrl: Optional[str] = None
    artistId: Optional[str] = None  # today_story: whose Kala Katha
    status: BannerStatus = "draft"
    startsAt: Optional[datetime] = None
    endsAt: Optional[datetime] = None
    publishedBy: Optional[str] = None
    publishedAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None


class BannerInput(APIModel):
    placement: BannerPlacement
    title: str = Field(min_length=1, max_length=80)
    headline: str = Field(min_length=1, max_length=160)
    subtitle: Optional[str] = Field(default=None, max_length=300)
    buttonText: Optional[str] = Field(default=None, max_length=40)
    buttonUrl: Optional[str] = None
    imageUrl: Optional[str] = None
    artistId: Optional[str] = None
    startsAt: Optional[datetime] = None
    endsAt: Optional[datetime] = None


class BannerUpdate(APIModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=80)
    headline: Optional[str] = Field(default=None, min_length=1, max_length=160)
    subtitle: Optional[str] = Field(default=None, max_length=300)
    buttonText: Optional[str] = Field(default=None, max_length=40)
    buttonUrl: Optional[str] = None
    imageUrl: Optional[str] = None
    artistId: Optional[str] = None
    startsAt: Optional[datetime] = None
    endsAt: Optional[datetime] = None


class Faq(APIModel):
    id: str
    question: str
    answer: str
    category: str  # "Orders and delivery", "Payments and Kala Raksha", "Returns: damage only", "For artists"
    audience: FaqAudience = "all"
    order: int = 0
    visible: bool = True


class FaqInput(APIModel):
    question: str = Field(min_length=1, max_length=300)
    answer: str = Field(min_length=1, max_length=3000)
    category: str = Field(min_length=1, max_length=60)
    audience: FaqAudience = "all"
    order: int = 0
    visible: bool = True


class FaqUpdate(APIModel):
    question: Optional[str] = Field(default=None, min_length=1, max_length=300)
    answer: Optional[str] = Field(default=None, min_length=1, max_length=3000)
    category: Optional[str] = Field(default=None, min_length=1, max_length=60)
    audience: Optional[FaqAudience] = None
    order: Optional[int] = None
    visible: Optional[bool] = None


class PublicStats(APIModel):
    """GET /public/stats: landing page numbers."""

    liveArtworks: int
    verifiedArtists: int
    artForms: int
    waitlist: WaitlistStats
