from typing import Literal
from pydantic import BaseModel, Field, ConfigDict


class PayoutTransaction(BaseModel):
    id: str = Field(default="pay-default")
    artistId: str
    amount: float
    date: str
    status: Literal["completed", "pending"]
    commissionDeducted: float

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        extra="ignore"
    )


class ArtistStats(BaseModel):
    earnings: float
    pendingCount: int
    listingsCount: int
