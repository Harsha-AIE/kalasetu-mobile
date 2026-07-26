from typing import Optional, List, Literal
from pydantic import BaseModel, Field, ConfigDict


class ShippingAddress(BaseModel):
    fullName: str
    address: str
    city: str
    pincode: str


class TrackingStep(BaseModel):
    status: Literal["placed", "collected", "transit", "out_for_delivery", "delivered"]
    label: str
    timestamp: str
    completed: bool = False


class OrderBase(BaseModel):
    artworkId: str
    shippingAddress: ShippingAddress
    paymentMethod: Literal["UPI", "Card", "NetBanking"]


class OrderCreate(OrderBase):
    pass


class Order(BaseModel):
    id: str = Field(default="ord-default")
    orderNumber: str
    artworkId: str
    artworkTitle: str
    artworkImage: str
    artistName: str
    price: float
    date: str
    artistId: str
    consumerId: str
    status: Literal["placed", "collected", "transit", "out_for_delivery", "delivered"] = "placed"
    shippingAddress: ShippingAddress
    paymentMethod: Literal["UPI", "Card", "NetBanking"]
    trackingTimeline: List[TrackingStep]

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        extra="ignore"
    )


class OrderStatusUpdate(BaseModel):
    status: Literal["placed", "collected", "transit", "out_for_delivery", "delivered"]
    timelineText: Optional[str] = None
