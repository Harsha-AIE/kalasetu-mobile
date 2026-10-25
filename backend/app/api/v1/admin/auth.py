"""Admin sign-in (email + password) and the signed-in admin's profile.

router     -> /admin/auth  (login, refresh, logout)
me_router  -> /admin       (GET /me, POST /me/password)
"""

from datetime import timedelta

from fastapi import APIRouter, Depends, Request, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import client_ip, get_current_admin
from app.core.database import get_db
from app.core.errors import forbidden, rate_limited, unauthorized
from app.core.security import hash_password, verify_password
from app.models.base import utcnow
from app.schemas.admin import AdminAuthResponse, AdminMe, AdminPasswordChange
from app.schemas.auth import AdminLogin, RefreshRequest, TokenPair
from app.services.admins import admin_me_view
from app.services.audit import audit
from app.services.sessions import issue_tokens, revoke_all_sessions, revoke_refresh_token, rotate_refresh_token

router = APIRouter()
me_router = APIRouter()

MAX_FAILED_LOGINS = 10
LOCK_MINUTES = 15
# Compared against when the email is unknown, so response time doesn't reveal which emails exist.
_DUMMY_HASH = hash_password("not-a-real-password")


@router.post("/login", response_model=AdminAuthResponse)
async def admin_login(payload: AdminLogin, request: Request, db: AsyncIOMotorDatabase = Depends(get_db)):
    admin = await db.admins.find_one({"email": payload.email.lower()})
    now = utcnow()
    if admin and admin.get("lockedUntil") and admin["lockedUntil"] > now:
        raise rate_limited("Too many failed sign-ins. Try again in a few minutes.", code="account_locked")
    if not verify_password(payload.password, admin.get("passwordHash") if admin else _DUMMY_HASH) or not admin:
        if admin:
            failed = admin.get("failedLogins", 0) + 1
            updates: dict = {"failedLogins": failed}
            if failed >= MAX_FAILED_LOGINS:
                updates.update({"failedLogins": 0, "lockedUntil": now + timedelta(minutes=LOCK_MINUTES)})
            await db.admins.update_one({"_id": admin["_id"]}, {"$set": updates})
        raise unauthorized("Email or password is wrong.", code="invalid_credentials")
    if admin.get("status") != "active":
        raise forbidden("This admin account is disabled.", code="account_disabled")

    await db.admins.update_one(
        {"_id": admin["_id"]}, {"$set": {"lastLoginAt": now, "failedLogins": 0, "lockedUntil": None}}
    )
    admin["lastLoginAt"] = now
    tokens = await issue_tokens(db, str(admin["_id"]), "admin", request.headers.get("user-agent"))
    await audit(
        db,
        actor=admin,
        action="admin.login",
        area="Roles",
        entity=("admin", admin["_id"]),
        summary=f"{admin['name']} signed in",
        ip=client_ip(request),
    )
    return AdminAuthResponse(**tokens.model_dump(), admin=admin_me_view(admin))


@router.post("/refresh", response_model=TokenPair)
async def admin_refresh(payload: RefreshRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    return await rotate_refresh_token(db, payload.refreshToken, expected_roles=("admin",))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def admin_logout(payload: RefreshRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    await revoke_refresh_token(db, payload.refreshToken)


@me_router.get("/me", response_model=AdminMe)
async def admin_me(admin: dict = Depends(get_current_admin)):
    return admin_me_view(admin)


@me_router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
async def admin_change_password(
    payload: AdminPasswordChange,
    request: Request,
    admin: dict = Depends(get_current_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    if not verify_password(payload.currentPassword, admin.get("passwordHash")):
        raise unauthorized("Current password is wrong.", code="invalid_credentials")
    await db.admins.update_one(
        {"_id": admin["_id"]}, {"$set": {"passwordHash": hash_password(payload.newPassword), "updatedAt": utcnow()}}
    )
    await revoke_all_sessions(db, str(admin["_id"]))
    await audit(
        db,
        actor=admin,
        action="admin.password_change",
        area="Roles",
        entity=("admin", admin["_id"]),
        summary=f"{admin['name']} changed their password",
        ip=client_ip(request),
    )
