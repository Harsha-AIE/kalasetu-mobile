from typing import Optional, Literal
from pydantic import BaseModel, Field, ConfigDict


class SupportTicketBase(BaseModel):
    type: str
    description: str
    attachmentUri: Optional[str] = None


class SupportTicketCreate(SupportTicketBase):
    pass


class SupportTicket(SupportTicketBase):
    id: str = Field(default="tick-default")
    artistId: str
    status: Literal["open", "resolved"] = "open"
    createdAt: str

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        extra="ignore"
    )
