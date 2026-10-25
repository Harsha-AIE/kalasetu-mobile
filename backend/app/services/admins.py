import logging

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.permissions import permissions_for
from app.core.security import hash_password
from app.models.base import serialize, utcnow
from app.schemas.admin import Admin, AdminMe
from app.services.audit import audit

logger = logging.getLogger(__name__)


def admin_view(doc: dict) -> Admin:
    return Admin(**serialize(doc, exclude=("passwordHash",)))


def admin_me_view(doc: dict) -> AdminMe:
    return AdminMe(**admin_view(doc).model_dump(), permissions=permissions_for(doc.get("role", "")))


async def ensure_bootstrap_admin(db: AsyncIOMotorDatabase) -> None:
    """Create the first super admin from ADMIN_BOOTSTRAP_* when the admins collection is empty."""
    if not (settings.ADMIN_BOOTSTRAP_EMAIL and settings.ADMIN_BOOTSTRAP_PASSWORD):
        return
    if await db.admins.estimated_document_count() > 0:
        return
    now = utcnow()
    result = await db.admins.insert_one(
        {
            "name": settings.ADMIN_BOOTSTRAP_NAME,
            "email": settings.ADMIN_BOOTSTRAP_EMAIL.lower(),
            "role": "super",
            "status": "active",
            "passwordHash": hash_password(settings.ADMIN_BOOTSTRAP_PASSWORD),
            "createdAt": now,
            "updatedAt": now,
            "lastLoginAt": None,
        }
    )
    await audit(
        db,
        actor=None,
        action="admin.bootstrap",
        area="Roles",
        entity=("admin", result.inserted_id),
        summary=f"System created super admin {settings.ADMIN_BOOTSTRAP_NAME}",
    )
    logger.info("Created bootstrap super admin %s.", settings.ADMIN_BOOTSTRAP_EMAIL)
