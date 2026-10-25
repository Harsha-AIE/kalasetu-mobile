"""Composite screen views: one response per screen where a screen needs data from many collections."""

from datetime import datetime
from typing import Literal, Optional

from app.schemas.admin import AuditEntry
from app.schemas.artwork import Artwork, ArtworkCard
from app.schemas.catalog import ArtistCard, ArtistPassport
from app.schemas.category import Category
from app.schemas.common import APIModel, MoneyChip, Rupees
from app.schemas.content import Banner
from app.schemas.ledger import LedgerEntry, WalletBuckets
from app.schemas.order import ArtistOrder, ConsumerOrder, Order, OrderStatus
from app.schemas.review import Review, ReviewSummary, StoryChapter
from app.schemas.support import DamageClaim
from app.schemas.user import Verification, VerificationCheck

# ---- Public / consumer ---------------------------------------------------------------------


class TodayStory(APIModel):
    artist: ArtistCard
    headline: str  # "Rajesh paints the tree his mother drew"
    readMinutes: int = 4
    imageUrl: Optional[str] = None


class HomeFeed(APIModel):
    """GET /public/home (C2, W1)."""

    todayStory: Optional[TodayStory] = None
    banners: list[Banner] = []
    artForms: list[Category] = []
    newlyVerifiedArtists: list[ArtistCard] = []
    featured: list[ArtworkCard] = []  # auto score from rating + sales, plus admin override
    sponsored: list[ArtworkCard] = []  # shown with a small "Sponsored" label
    sponsoredArtists: list[ArtistCard] = []
    newArrivals: list[ArtworkCard] = []
    liveArtworkCount: int = 0


class ArtistPublicProfile(APIModel):
    """GET /public/artists/{idOrSlug} (C5, W5)."""

    artist: ArtistPassport
    chapters: list[StoryChapter] = []  # published chapters only
    works: list[ArtworkCard] = []  # live and sold
    reviewSummary: ReviewSummary = ReviewSummary()
    reviews: list[Review] = []  # latest few
    following: bool = False  # with a consumer token


class CertificateView(APIModel):
    """GET /public/certificates/{certificateId}: Pramaan Patra QR check."""

    certificateId: str
    status: Literal["valid", "pending_delivery"]
    artworkTitle: str
    artworkCode: str
    imageUrl: Optional[str] = None
    signaturePhotoUrl: Optional[str] = None
    artistName: str
    artistSlug: Optional[str] = None
    artForm: Optional[str] = None
    widthIn: Optional[float] = None
    heightIn: Optional[float] = None
    issuedAt: Optional[datetime] = None


class OrderLookup(APIModel):
    """GET /public/orders/lookup (W8 "Where is my money?")."""

    code: str
    artworkTitle: str
    status: OrderStatus
    statusLabel: str
    moneyChip: Optional[MoneyChip] = None
    amount: Rupees
    placedAt: datetime
    expectedDeliveryAt: Optional[datetime] = None
    deliveredAt: Optional[datetime] = None
    message: str  # "Your money stays with KalaSetu until then."


class ShelfCertificate(APIModel):
    certificateId: str
    orderId: str
    orderCode: str
    artwork: ArtworkCard
    status: Literal["valid", "pending_delivery"]
    moneyChip: Optional[MoneyChip] = None
    expectedDeliveryAt: Optional[datetime] = None


class ShelfStory(APIModel):
    artistId: str
    artistName: str
    chapter: StoryChapter
    isNew: bool = False


class ShelfView(APIModel):
    """GET /consumer/shelf (C-SIG1 My Kala Shelf)."""

    certificates: list[ShelfCertificate] = []
    stories: list[ShelfStory] = []
    homePhotos: list[Review] = []  # Ghar Mein Kala, community
    myWall: list[Review] = []  # the buyer's own home photos
    artistsSupported: int = 0
    isKalaPatron: bool = False  # supports 2+ artists


# ---- Artist ---------------------------------------------------------------------------------


class DashboardTiles(APIModel):
    verified: bool
    listings: int
    rating: float
    reviewCount: int


class ArtistDashboard(APIModel):
    """GET /artist/dashboard (A3)."""

    greetingName: str
    tiles: DashboardTiles
    verification: Verification
    todayTask: Optional[ArtistOrder] = None  # next pickup
    wallet: WalletBuckets
    totalEarned: Rupees
    remainingPayments: Rupees
    storyProgressPercent: int
    nextStoryChapter: Optional[str] = None
    recentOrders: list[ArtistOrder] = []
    artworks: list[Artwork] = []  # slider


# ---- Admin ----------------------------------------------------------------------------------


class Kpi(APIModel):
    key: str
    label: str
    value: float
    display: str  # "₹1,92,300"
    hint: Optional[str] = None  # "Includes ₹11,250 frozen"


class AttentionItem(APIModel):
    kind: Literal["claim", "payouts", "verification", "pickup", "artwork_review", "ticket"]
    severity: Literal["urgent", "normal"]
    title: str
    detail: str
    actionLabel: str
    link: str  # admin route, e.g. "/admin/orders/KS-9744"


class SeriesPoint(APIModel):
    label: str
    value: float
    secondary: Optional[float] = None


class AdminDashboard(APIModel):
    """GET /admin/dashboard (D1)."""

    kpis: list[Kpi]
    attention: list[AttentionItem]
    pipeline: dict[str, int]  # order status -> count, this month
    waitlistWeekly: list[SeriesPoint]  # value = artists, secondary = buyers
    salesDaily: list[SeriesPoint]  # value = orders, secondary = cumulative gross
    waitlistSources: list[SeriesPoint]
    navCounts: dict[str, int]  # sidebar badges: verification, payouts, support


class VerificationQueueItem(APIModel):
    artistId: str
    name: str
    initials: str
    avatarUrl: Optional[str] = None
    artForm: Optional[str] = None
    place: Optional[str] = None
    checksDone: int
    waitingDays: int
    status: str


class VerificationDesk(APIModel):
    """GET /admin/verification/{artistId} (D3)."""

    artist: ArtistPassport
    phoneMasked: str
    drafts: int
    liveWorks: int
    verification: Verification
    checks: list[VerificationCheck]
    canApprove: bool


class AdminArtistRow(APIModel):
    id: str
    name: str
    slug: Optional[str] = None
    artForm: Optional[str] = None
    place: Optional[str] = None
    phoneMasked: str
    verificationStatus: str
    checksDone: int
    stats: dict[str, float] = {}
    featured: bool = False
    sponsored: bool = False
    status: str = "active"
    createdAt: Optional[datetime] = None


class AdminArtistUpdate(APIModel):
    featured: Optional[bool] = None
    sponsored: Optional[bool] = None
    sponsoredUntil: Optional[datetime] = None
    status: Optional[Literal["active", "suspended"]] = None


class AdminBuyerRow(APIModel):
    """D9 row. Contacts masked."""

    id: str
    name: str
    city: Optional[str] = None
    emailMasked: Optional[str] = None
    phoneMasked: str
    orders: int
    spend: Rupees
    isKalaPatron: bool = False
    hasOpenClaim: bool = False
    status: str = "active"


class AdminBuyerDetail(AdminBuyerRow):
    defaultAddress: Optional[str] = None  # area + city + pincode only, until revealed
    recentOrders: list[ConsumerOrder] = []
    openTickets: list[dict] = []
    certificates: list[str] = []


class SalesReport(APIModel):
    """GET /admin/reports/sales."""

    fromDate: datetime
    toDate: datetime
    orders: int
    gross: Rupees
    commission: Rupees
    gstCollected: Rupees
    shippingCollected: Rupees
    averageOrder: Rupees
    daily: list[SeriesPoint]
    byArtForm: list[SeriesPoint]


class AdminOrderDetail(APIModel):
    """GET /admin/orders/{id} (D6)."""

    order: Order
    ledger: Optional[LedgerEntry] = None
    claim: Optional[DamageClaim] = None
    audit: list[AuditEntry] = []
