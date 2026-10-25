from datetime import datetime
from typing import Optional

from pydantic import Field

from app.schemas.common import APIModel


class PlatformSettings(APIModel):
    """The single `settings` document (_id "platform"). Admin-editable business rules."""

    commissionPercent: float = Field(default=10, ge=0, le=50)
    gstPercent: float = Field(default=5, ge=0, le=28)
    commissionGstPercent: float = Field(default=18, ge=0, le=28, description="GST on KalaSetu's commission invoices to artists.")
    payoutHoldDays: int = Field(default=7, ge=0, le=60)
    damageWindowHours: int = Field(default=48, ge=1, le=720)
    shippingSmall: int = Field(default=450, ge=0)
    shippingLarge: int = Field(default=600, ge=0)
    smallMaxInches: float = Field(default=24, gt=0, description="Longest side up to this is 'small'.")
    gstin: str = "29AABCK0000X1Z5"
    legalName: str = "KalaSetu"
    registeredAddress: str = "Bengaluru, Karnataka"
    supportEmail: str = "support@kalasetuco.com"
    supportPhone: Optional[str] = None
    minPayoutAmount: int = Field(default=0, ge=0)
    updatedAt: Optional[datetime] = None
    updatedBy: Optional[str] = None


class PlatformSettingsUpdate(APIModel):
    """PUT /admin/settings. Every field optional; only sent fields change."""

    commissionPercent: Optional[float] = Field(default=None, ge=0, le=50)
    gstPercent: Optional[float] = Field(default=None, ge=0, le=28)
    commissionGstPercent: Optional[float] = Field(default=None, ge=0, le=28)
    payoutHoldDays: Optional[int] = Field(default=None, ge=0, le=60)
    damageWindowHours: Optional[int] = Field(default=None, ge=1, le=720)
    shippingSmall: Optional[int] = Field(default=None, ge=0)
    shippingLarge: Optional[int] = Field(default=None, ge=0)
    smallMaxInches: Optional[float] = Field(default=None, gt=0)
    gstin: Optional[str] = Field(default=None, min_length=15, max_length=15)
    legalName: Optional[str] = Field(default=None, min_length=1, max_length=120)
    registeredAddress: Optional[str] = Field(default=None, max_length=300)
    supportEmail: Optional[str] = Field(default=None, max_length=120)
    supportPhone: Optional[str] = Field(default=None, max_length=20)
    minPayoutAmount: Optional[int] = Field(default=None, ge=0)


class PublicSettings(APIModel):
    """GET /public/settings. Never includes the commission rate (the website must not show it)."""

    gstPercent: float
    payoutHoldDays: int
    damageWindowHours: int
    shippingSmall: int
    shippingLarge: int
    smallMaxInches: float
    supportEmail: str
    supportPhone: Optional[str] = None
    otpMode: str
    paymentsMode: str


class ArtistSettings(PublicSettings):
    """GET /artist/settings. Adds the commission rate for the upload price preview and wallet."""

    commissionPercent: float
    minPayoutAmount: int
