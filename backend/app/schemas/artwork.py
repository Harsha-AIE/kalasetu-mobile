"""Artworks. Every artwork is a one-of-a-kind original: quantity is always 1."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import Field

from app.schemas.catalog import ArtistPassport
from app.schemas.common import APIModel, Rupees

ArtworkStatus = Literal["draft", "pending_review", "live", "edit_required", "rejected", "sold"]
ARTIST_EDITABLE_STATUSES: tuple[str, ...] = ("draft", "edit_required", "rejected")
Medium = Literal["acrylic", "oils", "watercolour", "charcoal", "natural_pigments", "other"]
ShippingMode = Literal["included", "at_checkout"]
SizeClass = Literal["small", "large"]
PhotoRole = Literal["front", "detail", "signature", "making_of"]
REQUIRED_PHOTO_ROLES: tuple[str, ...] = ("front", "detail", "signature")


class ArtworkPhoto(APIModel):
    url: str
    role: PhotoRole
    width: Optional[int] = None
    height: Optional[int] = None
    caption: Optional[str] = None


class MakingOfStep(APIModel):
    """Banane Ki Kahani: "Day 1 · Sketch", "Day 9 · Colour"..."""

    day: Optional[int] = Field(default=None, ge=0, le=999)
    label: str = Field(max_length=40)
    photoUrl: str
    caption: Optional[str] = Field(default=None, max_length=200)


class PriceBreakdown(APIModel):
    """Full breakdown from app/services/money.py. Artist, order and admin views only.

    buyerPrice = price + gst; total = buyerPrice + shippingFee;
    commission = commissionPercent of price (never GST, never shipping); artistNet = price - commission.
    """

    price: Rupees  # artist's price, before GST
    gstPercent: float
    gst: Rupees
    buyerPrice: Rupees
    shippingMode: ShippingMode
    sizeClass: SizeClass
    shippingFee: Rupees  # 0 when shipping is included
    total: Rupees  # what the buyer pays
    commissionPercent: float
    commission: Rupees
    artistNet: Rupees


class BuyerPricing(APIModel):
    """Buyer-facing price. Never contains the commission."""

    buyerPrice: Rupees
    gstIncluded: Rupees
    shippingMode: ShippingMode
    shippingFee: Rupees
    total: Rupees
    previousBuyerPrice: Optional[Rupees] = None  # set while a price drop is shown


class PriceSanity(APIModel):
    """D4 price-sanity flag."""

    flag: Literal["sane", "check_price"]
    message: str


class Artwork(APIModel):
    """Full artwork record: the artist's own view (A4–A6) and the admin view (D4)."""

    id: str
    code: str  # KS-A101
    slug: str
    title: str
    description: Optional[str] = None
    tagline: Optional[str] = None  # one-line story: "Painted over 3 weeks in Ranti"
    artistId: str
    artistName: str
    artFormId: Optional[str] = None
    artForm: Optional[str] = None
    artFormStyle: Optional[str] = None
    styleCategoryId: Optional[str] = None
    styleCategory: Optional[str] = None
    medium: Optional[Medium] = None
    materials: Optional[str] = None  # "Natural pigments on handmade paper"
    widthIn: Optional[float] = None
    heightIn: Optional[float] = None
    sizeClass: Optional[SizeClass] = None
    price: Optional[Rupees] = None
    previousPrice: Optional[Rupees] = None
    priceDroppedAt: Optional[datetime] = None
    shippingMode: ShippingMode = "included"
    pricing: Optional[PriceBreakdown] = None  # present once price and size are set
    photos: list[ArtworkPhoto] = []
    makingOf: list[MakingOfStep] = []
    quote: Optional[str] = None
    status: ArtworkStatus = "draft"
    reviewNote: Optional[str] = None  # admin note for edit_required / rejected
    featured: bool = False
    featuredScore: float = 0
    sponsored: bool = False
    sponsoredUntil: Optional[datetime] = None
    certificateId: Optional[str] = None  # KS-AC-2026-04417, issued when it goes live
    views: int = 0
    saves: int = 0
    completeness: int = 0  # 0..100, for draft cards ("Draft · 60%")
    missing: list[str] = []  # human hints: "price", "signature photo"
    priceSanity: Optional[PriceSanity] = None  # admin views only
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None
    submittedAt: Optional[datetime] = None
    publishedAt: Optional[datetime] = None
    soldAt: Optional[datetime] = None


class ArtworkInput(APIModel):
    """POST /artist/artworks and PATCH /artist/artworks/{id}. All optional so drafts can be saved early.
    POST /artist/artworks/{id}/submit enforces the required fields."""

    title: Optional[str] = Field(default=None, min_length=1, max_length=100)
    description: Optional[str] = Field(default=None, max_length=2000)
    tagline: Optional[str] = Field(default=None, max_length=120)
    artFormId: Optional[str] = None
    artFormStyle: Optional[str] = Field(default=None, max_length=60)
    styleCategoryId: Optional[str] = None
    medium: Optional[Medium] = None
    materials: Optional[str] = Field(default=None, max_length=200)
    widthIn: Optional[float] = Field(default=None, gt=0, le=240)
    heightIn: Optional[float] = Field(default=None, gt=0, le=240)
    price: Optional[Rupees] = Field(default=None, ge=100, le=10_000_000)
    shippingMode: Optional[ShippingMode] = None
    photos: Optional[list[ArtworkPhoto]] = Field(default=None, max_length=8)
    makingOf: Optional[list[MakingOfStep]] = Field(default=None, max_length=8)
    quote: Optional[str] = Field(default=None, max_length=200)


class ArtworkStatusCounts(APIModel):
    live: int = 0
    pending_review: int = 0
    draft: int = 0
    edit_required: int = 0
    rejected: int = 0
    sold: int = 0


class ArtistArtworkList(APIModel):
    """GET /artist/artworks (A6 tabs)."""

    items: list[Artwork]
    counts: ArtworkStatusCounts


class PricePreviewInput(APIModel):
    price: Rupees = Field(ge=0, le=10_000_000)
    shippingMode: ShippingMode = "included"
    widthIn: Optional[float] = Field(default=None, gt=0)
    heightIn: Optional[float] = Field(default=None, gt=0)


class ArtworkCard(APIModel):
    """Public list card (C2, C3, C6, W1, W3)."""

    id: str
    code: str
    slug: str
    title: str
    tagline: Optional[str] = None
    artistId: str
    artistSlug: Optional[str] = None
    artistName: str
    artistPlace: Optional[str] = None  # "Ranti, Bihar"
    artistVerified: bool = True
    artForm: Optional[str] = None
    widthIn: Optional[float] = None
    heightIn: Optional[float] = None
    imageUrl: Optional[str] = None
    pricing: BuyerPricing
    priceDropped: bool = False
    status: Literal["live", "sold"] = "live"
    hasMakingOf: bool = False
    featured: bool = False
    sponsored: bool = False
    rating: Optional[float] = None
    saved: bool = False  # only meaningful with a consumer token


class TrustCheck(APIModel):
    label: str  # "Artist identity checked", "Making photos matched, 4 of 4"
    done: bool = True


class ArtworkDetail(ArtworkCard):
    """GET /public/artworks/{idOrSlug} (C4, W4)."""

    description: Optional[str] = None
    medium: Optional[Medium] = None
    materials: Optional[str] = None
    artFormStyle: Optional[str] = None
    styleCategory: Optional[str] = None
    photos: list[ArtworkPhoto] = []
    makingOf: list[MakingOfStep] = []
    quote: Optional[str] = None
    certificateId: Optional[str] = None
    trustChecks: list[TrustCheck] = []
    damageWindowHours: int = 48
    artist: ArtistPassport
    moreByArtist: list[ArtworkCard] = []



class ArtworkFlags(APIModel):
    """PATCH /admin/artworks/{id}/flags."""

    featured: Optional[bool] = None
    sponsored: Optional[bool] = None
    sponsoredUntil: Optional[datetime] = None
