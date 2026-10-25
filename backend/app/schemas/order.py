"""Orders, checkout and payments.

One order per artwork (originals: quantity is always 1). A cart with several artworks becomes
one payment covering several orders.

Status flow (only KalaSetu ops/admin move logistics; the artist only marks ready_for_pickup):
  placed -> pickup_scheduled -> ready_for_pickup -> in_transit -> out_for_delivery -> delivered -> completed
  side states: damage_claim, cancelled
"""

from datetime import datetime
from typing import Literal, Optional

from pydantic import Field, model_validator

from app.schemas.artwork import BuyerPricing, PriceBreakdown, ShippingMode
from app.schemas.common import AddressInput, APIModel, MoneyChip, Rupees

OrderStatus = Literal[
    "placed",
    "pickup_scheduled",
    "ready_for_pickup",
    "in_transit",
    "out_for_delivery",
    "delivered",
    "completed",
    "damage_claim",
    "cancelled",
]
ORDER_FLOW: tuple[str, ...] = (
    "placed",
    "pickup_scheduled",
    "ready_for_pickup",
    "in_transit",
    "out_for_delivery",
    "delivered",
    "completed",
)
ORDER_STATUS_LABELS: dict[str, str] = {
    "placed": "Placed",
    "pickup_scheduled": "Awaiting pickup",
    "ready_for_pickup": "Ready for pickup",
    "in_transit": "In transit",
    "out_for_delivery": "Out for delivery",
    "delivered": "Delivered",
    "completed": "Completed",
    "damage_claim": "Damage claim",
    "cancelled": "Cancelled",
}
PaymentMethod = Literal["upi", "card", "netbanking"]
PaymentStatus = Literal["created", "paid", "failed", "cancelled", "refunded", "partially_refunded"]


class ShippingAddress(APIModel):
    fullName: str
    phone: str
    line1: str
    line2: Optional[str] = None
    area: Optional[str] = None
    city: str
    state: str
    pincode: str


class OrderArtwork(APIModel):
    """Snapshot of the artwork taken when the order was placed."""

    id: str
    code: str
    slug: str
    title: str
    imageUrl: Optional[str] = None
    widthIn: Optional[float] = None
    heightIn: Optional[float] = None
    artForm: Optional[str] = None


class TimelineEvent(APIModel):
    """Raw history entry stored on the order."""

    status: OrderStatus
    at: datetime
    note: Optional[str] = None  # "Reached the Bengaluru hub"
    by: Optional[str] = None  # actor name, "System" or "KalaSetu"


class OrderStep(APIModel):
    """Display step for C10 / A8 / D6, computed from the timeline. Each carries a money chip."""

    status: OrderStatus
    label: str
    at: Optional[datetime] = None
    note: Optional[str] = None
    done: bool = False
    current: bool = False
    moneyChip: Optional[MoneyChip] = None


class PickupInfo(APIModel):
    windowStart: Optional[datetime] = None
    windowEnd: Optional[datetime] = None
    code: Optional[str] = None  # 4-digit Pickup Code the artist shows the partner
    partner: Optional[str] = None
    trackingId: Optional[str] = None
    collectedAt: Optional[datetime] = None


class PackingChecklist(APIModel):
    dry: bool = False
    signedAndStickered: bool = False
    wrappedFlat: bool = False
    photosTaken: bool = False  # true once photoUrls has front, back and signature
    photoUrls: list[str] = []
    completedAt: Optional[datetime] = None


class PackingUpdate(APIModel):
    dry: Optional[bool] = None
    signedAndStickered: Optional[bool] = None
    wrappedFlat: Optional[bool] = None
    photoUrls: Optional[list[str]] = Field(default=None, max_length=6)


class OrderPayment(APIModel):
    paymentId: str
    method: Optional[PaymentMethod] = None
    provider: Literal["razorpay", "mock"] = "mock"
    providerPaymentId: Optional[str] = None
    status: PaymentStatus = "paid"
    paidAt: Optional[datetime] = None


class TicketRef(APIModel):
    id: str
    code: str
    subject: str
    status: str


class ClaimRef(APIModel):
    id: str
    status: str
    ticketCode: Optional[str] = None
    openedAt: Optional[datetime] = None


class Order(APIModel):
    """Full order (admin D5/D6). Contains buyer contact data: admin only."""

    id: str
    code: str  # KS-9834
    status: OrderStatus
    artwork: OrderArtwork
    artistId: str
    artistName: str
    buyerId: str
    buyerName: str
    buyerFirstName: str
    buyerCity: str
    buyerPhone: Optional[str] = None
    shippingAddress: ShippingAddress
    pricing: PriceBreakdown
    payment: Optional[OrderPayment] = None
    pickup: PickupInfo = PickupInfo()
    packing: PackingChecklist = PackingChecklist()
    timeline: list[TimelineEvent] = []
    steps: list[OrderStep] = []
    moneyChip: Optional[MoneyChip] = None
    ledgerState: Optional[str] = None
    expectedDeliveryAt: Optional[datetime] = None
    deliveredAt: Optional[datetime] = None
    damageWindowEndsAt: Optional[datetime] = None
    holdUntil: Optional[datetime] = None
    completedAt: Optional[datetime] = None
    cancelledAt: Optional[datetime] = None
    cancelReason: Optional[str] = None
    claim: Optional[ClaimRef] = None
    tickets: list[TicketRef] = []
    certificateId: Optional[str] = None
    invoiceNumber: Optional[str] = None
    createdAt: datetime


class ConsumerOrderPricing(APIModel):
    artworkPrice: Rupees  # buyer price incl. GST
    gstIncluded: Rupees
    shippingMode: ShippingMode
    shippingFee: Rupees
    total: Rupees


class ConsumerOrder(APIModel):
    """Buyer view (C9, C10, C13, W8). No commission, no artist contact."""

    id: str
    code: str
    status: OrderStatus
    statusLabel: str
    artwork: OrderArtwork
    artistId: str
    artistName: str
    artistPlace: Optional[str] = None
    pricing: ConsumerOrderPricing
    payment: Optional[OrderPayment] = None
    shippingAddress: ShippingAddress
    steps: list[OrderStep] = []
    moneyChip: Optional[MoneyChip] = None
    expectedDeliveryAt: Optional[datetime] = None
    deliveredAt: Optional[datetime] = None
    damageWindowEndsAt: Optional[datetime] = None
    canReportDamage: bool = False
    canReview: bool = False
    reviewed: bool = False
    claim: Optional[ClaimRef] = None
    tickets: list[TicketRef] = []
    certificateId: Optional[str] = None
    invoiceNumber: Optional[str] = None
    createdAt: datetime


class ArtistOrderPricing(APIModel):
    price: Rupees  # "Sale ₹9,800"
    commissionPercent: float
    commission: Rupees
    artistNet: Rupees  # "you earn ₹8,820"
    shippingMode: ShippingMode
    shippingFee: Rupees


class ArtistOrder(APIModel):
    """Artist view (A7, A8). Buyer first name + city only; never phone, email or address."""

    id: str
    code: str
    status: OrderStatus
    statusLabel: str
    artwork: OrderArtwork
    buyerFirstName: str
    buyerCity: str
    pricing: ArtistOrderPricing
    pickup: PickupInfo = PickupInfo()
    packing: PackingChecklist = PackingChecklist()
    canMarkReady: bool = False
    steps: list[OrderStep] = []
    moneyChip: Optional[MoneyChip] = None
    ledgerState: Optional[str] = None
    holdUntil: Optional[datetime] = None
    expectedDeliveryAt: Optional[datetime] = None
    deliveredAt: Optional[datetime] = None
    createdAt: datetime


class ArtistOrderCounts(APIModel):
    pickup: int = 0  # placed, pickup_scheduled, ready_for_pickup
    in_transit: int = 0  # in_transit, out_for_delivery
    completed: int = 0  # delivered, completed
    other: int = 0  # damage_claim, cancelled


class ArtistOrderList(APIModel):
    items: list[ArtistOrder]
    counts: ArtistOrderCounts


# ---- Admin actions -------------------------------------------------------------------------


class OrderStatusUpdate(APIModel):
    status: OrderStatus
    note: Optional[str] = Field(default=None, max_length=300)
    at: Optional[datetime] = None  # defaults to now
    expectedDeliveryAt: Optional[datetime] = None


class PickupSchedule(APIModel):
    windowStart: datetime
    windowEnd: datetime
    partner: Optional[str] = Field(default=None, max_length=80)
    trackingId: Optional[str] = Field(default=None, max_length=80)

    @model_validator(mode="after")
    def _window(self) -> "PickupSchedule":
        if self.windowEnd <= self.windowStart:
            raise ValueError("windowEnd must be after windowStart")
        return self


class OrderCancel(APIModel):
    reason: str = Field(min_length=1, max_length=500)
    refund: bool = True


# ---- Checkout and payments ------------------------------------------------------------------


class CheckoutQuoteInput(APIModel):
    artworkIds: list[str] = Field(min_length=1, max_length=10)


class QuoteLine(APIModel):
    artworkId: str
    title: str
    artistName: str
    imageUrl: Optional[str] = None
    pricing: BuyerPricing
    available: bool = True
    unavailableReason: Optional[str] = None  # "sold", "not_live", "reserved"


class Quote(APIModel):
    lines: list[QuoteLine]
    artworkTotal: Rupees  # sum of buyer prices (incl. GST) of available lines
    gstIncluded: Rupees
    shippingTotal: Rupees
    total: Rupees


class CheckoutInput(APIModel):
    artworkIds: list[str] = Field(min_length=1, max_length=10)
    addressId: Optional[str] = None
    address: Optional[AddressInput] = None  # one-off address (website guest-style checkout)
    paymentMethod: PaymentMethod = "upi"

    @model_validator(mode="after")
    def _address(self) -> "CheckoutInput":
        if not self.addressId and not self.address:
            raise ValueError("addressId or address is required")
        return self


class PaymentPrefill(APIModel):
    name: Optional[str] = None
    contact: Optional[str] = None
    email: Optional[str] = None


class CheckoutSession(APIModel):
    """POST /consumer/checkout response. Open the Razorpay sheet (or the mock sheet) with these values."""

    paymentId: str
    provider: Literal["razorpay", "mock"]
    razorpayKeyId: Optional[str] = None
    razorpayOrderId: str  # "order_..." (real) or "mock_order_..." (mock)
    amount: Rupees
    amountPaise: int
    currency: str = "INR"
    expiresAt: datetime  # artworks are reserved until then
    quote: Quote
    prefill: PaymentPrefill = PaymentPrefill()


class PaymentVerifyInput(APIModel):
    paymentId: str
    razorpayOrderId: str
    razorpayPaymentId: str  # mock mode: any "mock_pay_..." value
    razorpaySignature: str  # mock mode: any non-empty value


class Payment(APIModel):
    id: str
    buyerId: str
    artworkIds: list[str]
    orderIds: list[str] = []
    amount: Rupees
    currency: str = "INR"
    provider: Literal["razorpay", "mock"]
    providerOrderId: Optional[str] = None
    providerPaymentId: Optional[str] = None
    method: Optional[PaymentMethod] = None
    status: PaymentStatus
    refundedAmount: Rupees = 0
    createdAt: datetime
    paidAt: Optional[datetime] = None


class PaymentResult(APIModel):
    payment: Payment
    orders: list[ConsumerOrder]


class InvoiceLine(APIModel):
    description: str
    hsn: Optional[str] = None  # 9701 for paintings
    quantity: int = 1
    taxable: Rupees
    gstPercent: float
    gst: Rupees
    amount: Rupees


class InvoiceParty(APIModel):
    name: str
    address: Optional[str] = None
    gstin: Optional[str] = None


class Invoice(APIModel):
    """GST invoice data (buyer purchase or commission). The frontend renders it; PDF later."""

    invoiceNumber: str
    kind: Literal["purchase", "commission"]
    issuedAt: datetime
    seller: InvoiceParty
    buyer: InvoiceParty
    orderCode: Optional[str] = None
    period: Optional[str] = None  # commission invoices: "2026-09"
    lines: list[InvoiceLine]
    taxableTotal: Rupees
    gstTotal: Rupees
    total: Rupees
