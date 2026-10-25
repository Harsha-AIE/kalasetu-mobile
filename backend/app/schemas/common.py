"""Shared building blocks for every schema module.

Conventions:
- JSON fields are camelCase.
- Money is integer rupees (`int`).
- Datetimes are UTC and rendered as ISO 8601 strings.
- Every document exposes `id` (string), produced by app.models.base.serialize().
"""

from datetime import datetime
from typing import Any, Generic, Literal, Optional, TypeVar

from pydantic import BaseModel, ConfigDict, Field

Rupees = int
T = TypeVar("T")


class APIModel(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)


class Page(APIModel, Generic[T]):
    items: list[T]
    total: int
    page: int = 1
    pageSize: int = 20


class OkResponse(APIModel):
    ok: bool = True


class ErrorDetail(APIModel):
    field: str
    message: str


class ErrorBody(APIModel):
    code: str
    message: str
    details: Optional[list[ErrorDetail]] = None


class ErrorResponse(APIModel):
    error: ErrorBody


AppLanguage = Literal["en", "hi", "ta", "bn", "mr", "mai"]

# Kala Raksha money chip shown next to any amount. Derived from ledger state + order status.
MoneyChip = Literal["held", "released", "requested", "paid", "frozen", "refunded", "cancelled"]


class Address(APIModel):
    id: str
    label: Optional[str] = None
    fullName: str
    phone: str
    line1: str
    line2: Optional[str] = None
    area: Optional[str] = None
    city: str
    state: str
    pincode: str = Field(pattern=r"^\d{6}$")
    isDefault: bool = False


class AddressInput(APIModel):
    label: Optional[str] = Field(default=None, max_length=40)
    fullName: str = Field(min_length=1, max_length=80)
    phone: str = Field(min_length=10, max_length=15)
    line1: str = Field(min_length=1, max_length=200)
    line2: Optional[str] = Field(default=None, max_length=200)
    area: Optional[str] = Field(default=None, max_length=100)
    city: str = Field(min_length=1, max_length=80)
    state: str = Field(min_length=1, max_length=80)
    pincode: str = Field(pattern=r"^\d{6}$")
    isDefault: bool = False


class TimestampedModel(APIModel):
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None


class ReasonInput(APIModel):
    reason: str = Field(min_length=1, max_length=1000)


class NoteInput(APIModel):
    note: str = Field(min_length=1, max_length=2000)


JSONDict = dict[str, Any]
