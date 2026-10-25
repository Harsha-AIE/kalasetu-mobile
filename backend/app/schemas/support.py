"""Support tickets and damage claims. Every conversation is requester <-> KalaSetu support only;
buyers and artists are never in the same thread."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import EmailStr, Field

from app.schemas.common import APIModel, Rupees

TicketCategory = Literal[
    "damage",
    "pickup_delay",
    "payout",
    "address_change",
    "certificate",
    "order",
    "find_request",  # C3 "Ask KalaSetu to find it"
    "artist_question",  # buyer question about a piece, relayed by support
    "other",
]
TicketPriority = Literal["low", "normal", "urgent"]
TicketStatus = Literal["open", "replied", "resolved", "closed"]
RequesterType = Literal["consumer", "artist", "guest"]
ClaimStatus = Literal["open", "approved", "rejected"]


class TicketMessage(APIModel):
    id: str
    authorType: Literal["requester", "support", "system"]
    authorName: str
    body: str
    attachments: list[str] = []
    internal: bool = False  # internal notes are never returned to the requester
    at: datetime


class SupportTicket(APIModel):
    id: str
    code: str  # SUP-2041
    requesterType: RequesterType
    requesterId: Optional[str] = None
    requesterName: str
    requesterCity: Optional[str] = None
    contactEmail: Optional[str] = None  # guests only; admin views only
    category: TicketCategory
    subject: str
    orderId: Optional[str] = None
    orderCode: Optional[str] = None
    priority: TicketPriority = "normal"
    status: TicketStatus = "open"
    assignedToId: Optional[str] = None
    assignedToName: Optional[str] = None
    claimId: Optional[str] = None
    messages: list[TicketMessage] = []
    lastMessageAt: Optional[datetime] = None
    createdAt: datetime
    updatedAt: Optional[datetime] = None


class TicketCreate(APIModel):
    category: TicketCategory
    orderId: Optional[str] = None
    subject: Optional[str] = Field(default=None, max_length=120)
    message: str = Field(min_length=1, max_length=4000)
    attachments: list[str] = Field(default=[], max_length=5)


class TicketMessageInput(APIModel):
    body: str = Field(min_length=1, max_length=4000)
    attachments: list[str] = Field(default=[], max_length=5)


class AdminTicketMessageInput(TicketMessageInput):
    internal: bool = False


class TicketUpdate(APIModel):
    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    assignedToId: Optional[str] = None


class GuestContactInput(APIModel):
    """POST /public/support/contact (W8 form)."""

    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=15)
    category: TicketCategory = "order"
    orderCode: Optional[str] = Field(default=None, max_length=20)
    message: str = Field(min_length=1, max_length=4000)


class TicketCounts(APIModel):
    open: int = 0
    urgent: int = 0
    damage: int = 0
    pickup_delay: int = 0
    payout: int = 0


class TicketList(APIModel):
    items: list[SupportTicket]
    total: int
    counts: TicketCounts


class DamageClaimInput(APIModel):
    """POST /consumer/orders/{id}/damage-claim (C11). Physical damage in transit is the only reason."""

    description: str = Field(min_length=5, max_length=2000)
    photoUrls: list[str] = Field(min_length=1, max_length=3)


class ClaimRefund(APIModel):
    amount: Rupees
    status: Literal["pending", "processed", "failed"] = "pending"
    processedAt: Optional[datetime] = None


class DamageClaim(APIModel):
    id: str
    orderId: str
    orderCode: str
    ticketId: str
    ticketCode: str
    buyerId: str
    buyerName: str
    artistId: str
    artistName: str
    artworkTitle: str
    description: str
    photoUrls: list[str]
    status: ClaimStatus = "open"
    frozenAmount: Rupees
    openedAt: datetime
    hoursAfterDelivery: Optional[float] = None
    decidedAt: Optional[datetime] = None
    decidedBy: Optional[str] = None
    decisionNote: Optional[str] = None
    refund: Optional[ClaimRefund] = None


class ClaimDecision(APIModel):
    decision: Literal["approve", "reject"]
    note: str = Field(min_length=1, max_length=2000, description="Internal note (required).")
