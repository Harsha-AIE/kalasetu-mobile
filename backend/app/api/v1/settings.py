"""Platform settings endpoints: public, artist and admin views of the `settings` document."""

from fastapi import APIRouter, Depends, Request
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import client_ip, get_current_artist, require_permission
from app.core.config import settings as env
from app.core.database import get_db
from app.core.permissions import Perm
from app.schemas.settings import ArtistSettings, PlatformSettings, PlatformSettingsUpdate, PublicSettings
from app.services.audit import audit
from app.services.settings import get_settings, update_settings

public_router = APIRouter()
artist_router = APIRouter()
admin_router = APIRouter()


def _public(s: PlatformSettings) -> dict:
    return {
        "gstPercent": s.gstPercent,
        "payoutHoldDays": s.payoutHoldDays,
        "damageWindowHours": s.damageWindowHours,
        "shippingSmall": s.shippingSmall,
        "shippingLarge": s.shippingLarge,
        "smallMaxInches": s.smallMaxInches,
        "supportEmail": s.supportEmail,
        "supportPhone": s.supportPhone,
        "otpMode": env.OTP_MODE,
        "paymentsMode": env.RAZORPAY_MODE,
    }


@public_router.get("/settings", response_model=PublicSettings)
async def public_settings(db: AsyncIOMotorDatabase = Depends(get_db)):
    return PublicSettings(**_public(await get_settings(db)))


@artist_router.get("/settings", response_model=ArtistSettings)
async def artist_settings(_: dict = Depends(get_current_artist), db: AsyncIOMotorDatabase = Depends(get_db)):
    s = await get_settings(db)
    return ArtistSettings(**_public(s), commissionPercent=s.commissionPercent, minPayoutAmount=s.minPayoutAmount)


@admin_router.get("/settings", response_model=PlatformSettings)
async def admin_get_settings(
    _: dict = Depends(require_permission(Perm.settings_view)), db: AsyncIOMotorDatabase = Depends(get_db)
):
    return await get_settings(db)


@admin_router.put("/settings", response_model=PlatformSettings)
async def admin_update_settings(
    payload: PlatformSettingsUpdate,
    request: Request,
    admin: dict = Depends(require_permission(Perm.settings_manage)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    new, before, after = await update_settings(db, payload, admin["name"])
    if after:
        changes = ", ".join(f"{k} {before[k]} -> {after[k]}" for k in after)
        await audit(
            db,
            actor=admin,
            action="settings.update",
            area="Settings",
            entity=("settings", "platform"),
            summary=f"{admin['name']} changed settings: {changes}",
            before=before,
            after=after,
            ip=client_ip(request),
        )
    return new
