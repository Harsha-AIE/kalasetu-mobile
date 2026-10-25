"""Raksha Ledger: one entry per order, holding the artist's net.

States: on_hold -> available -> requested -> paid, plus frozen (open damage claim) and cancelled.
An on_hold entry is in phase "awaiting_delivery" until the order is delivered, then in
phase "hold_period" until holdUntil (deliveredAt + payoutHoldDays).
"""

from datetime import datetime
from typing import Literal, Optional

from pydantic import Field

from app.schemas.common import APIModel, MoneyChip, Rupees
from app.schemas.user import PayoutMethod

LedgerState = Literal["on_hold", "available", "requested", "paid", "frozen", "cancelled"]
HoldPhase = Literal["awaiting_delivery", "hold_period"]
PayoutStatus = Literal["requested", "paid", "rejected"]


class LedgerEvent(APIModel):
    state: LedgerState
    at: datetime
    by: Optional[str] = None
    note: Optional[str] = None


class LedgerEntry(APIModel):
    id: str
    artistId: str
    artistName: Optional[str] = None
    orderId: str
    orderCode: str
    artworkTitle: str
    gross: Rupees  # artwork price (before GST)
    buyerPaid: Optional[Rupees] = None  # order total, for admin views
    shippingFee: Rupees = 0  # A9 breakdown: shipping never carries commission
    commissionPercent: float
    commission: Rupees
    amount: Rupees  # artist net
    state: LedgerState
    phase: Optional[HoldPhase] = None
    moneyChip: MoneyChip
    deliveredAt: Optional[datetime] = None
    holdUntil: Optional[datetime] = None
    availableAt: Optional[datetime] = None
    payoutId: Optional[str] = None
    paidAt: Optional[datetime] = None
    utr: Optional[str] = None
    frozenByClaimId: Optional[str] = None
    history: list[LedgerEvent] = []
    createdAt: datetime


class WalletBuckets(APIModel):
    """A9 "Paisa Kahan Hai" buckets, in the order money travels."""

    upcoming: Rupees = 0  # on_hold, awaiting delivery ("Coming")
    onHold: Rupees = 0  # on_hold, in the hold period
    available: Rupees = 0
    requested: Rupees = 0
    paidThisYear: Rupees = 0
    frozen: Rupees = 0


class Wallet(APIModel):
    """GET /artist/wallet."""

    buckets: WalletBuckets
    totalEarned: Rupees  # client figure: net of every non-cancelled sale
    remainingPayments: Rupees  # client figure: totalEarned minus everything paid
    lifetimePaid: Rupees
    lifetimeSales: int
    commissionPercent: float
    entries: list[LedgerEntry]
    defaultPayoutMethod: Optional[PayoutMethod] = None
    canRequestPayout: bool = False
    payoutBlockedReason: Optional[str] = None  # nothing_available | payout_already_requested | no_payout_method | below_min_payout
    minPayoutAmount: Rupees = 0
    nextReleaseAt: Optional[datetime] = None  # earliest holdUntil among on-hold entries
    nextReleaseAmount: Rupees = 0


class Payout(APIModel):
    id: str
    artistId: str
    artistName: Optional[str] = None
    amount: Rupees
    entryIds: list[str]
    orderCodes: list[str] = []
    method: PayoutMethod  # snapshot, masked
    status: PayoutStatus = "requested"
    utr: Optional[str] = None
    requestedAt: datetime
    decidedAt: Optional[datetime] = None
    decidedBy: Optional[str] = None
    rejectReason: Optional[str] = None


class PayoutRequestInput(APIModel):
    payoutMethodId: Optional[str] = None  # default method when omitted


class PayoutApprove(APIModel):
    utr: str = Field(min_length=6, max_length=40, description="Bank transfer reference. Required to mark Paid.")


class StatementLine(APIModel):
    orderCode: str
    artworkTitle: str
    date: datetime
    price: Rupees
    commission: Rupees
    net: Rupees


class StatementDownload(APIModel):
    label: str  # "Statement, Sep 2026"
    kind: Literal["statement", "commission_invoice", "payout_receipt"]
    url: str  # API path returning the document data


class Statement(APIModel):
    """GET /artist/statements/{month} (A10)."""

    month: str  # "2026-09"
    lines: list[StatementLine]
    salesTotal: Rupees
    commissionTotal: Rupees
    netTotal: Rupees
    paidTotal: Rupees
    payouts: list[Payout] = []
    downloads: list[StatementDownload] = []


class EscrowBucket(APIModel):
    amount: Rupees
    count: int


class EscrowSummary(APIModel):
    """GET /admin/escrow/summary (D7)."""

    heldInEscrow: Rupees  # heldBeforeDelivery + onHold + frozen
    heldBeforeDelivery: EscrowBucket
    onHold: EscrowBucket
    frozen: EscrowBucket
    available: EscrowBucket
    requested: EscrowBucket
    paidThisMonth: EscrowBucket
    asOf: datetime
