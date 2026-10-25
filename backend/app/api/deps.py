"""Auth dependencies.

User routes:   get_current_user, get_current_consumer, get_current_artist, get_verified_artist,
               get_optional_consumer (public routes that personalise when a token is sent)
Admin routes:  get_current_admin, require_permission(Perm.x)
Either:        get_current_principal (uploads)

Handlers receive raw Mongo documents (dicts). Use app.services.users.me_view() etc. to shape output.
"""

from dataclasses import dataclass
from typing import Callable, Literal, Optional

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_db
from app.core.errors import forbidden, unauthorized
from app.core.permissions import Perm, has_permission
from app.core.security import decode_token
from app.models.base import to_object_id
from app.services.sessions import session_is_active
from app.services.users import is_verified_artist

bearer = HTTPBearer(auto_error=False)


async def _payload(creds: Optional[HTTPAuthorizationCredentials], db: AsyncIOMotorDatabase) -> dict:
    if not creds or creds.scheme.lower() != "bearer":
        raise unauthorized("Please sign in.", code="not_authenticated")
    payload = decode_token(creds.credentials, expected_type="access")
    if not await session_is_active(db, payload.get("sid")):
        raise unauthorized("Your session has ended. Please sign in again.", code="session_revoked")
    return payload


async def _load_user(payload: dict, db: AsyncIOMotorDatabase) -> dict:
    if payload["role"] not in ("consumer", "artist"):
        raise forbidden("This is an admin token.", code="wrong_token_type")
    oid = to_object_id(payload["sub"])
    user = await db.users.find_one({"_id": oid}) if oid else None
    if not user or user.get("role") != payload["role"]:
        raise unauthorized("Account not found. Please sign in again.", code="account_not_found")
    if user.get("status") == "suspended":
        raise forbidden("This account is suspended. Contact KalaSetu support.", code="account_suspended")
    return user


async def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> dict:
    return await _load_user(await _payload(creds, db), db)


async def get_current_consumer(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "consumer":
        raise forbidden("This needs a buyer account.", code="consumer_only")
    return user


async def get_current_artist(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "artist":
        raise forbidden("This needs an artist account.", code="artist_only")
    return user


async def get_verified_artist(artist: dict = Depends(get_current_artist)) -> dict:
    """Artists can't upload or list artwork until all 5 verification checks pass (decision 7)."""
    if not is_verified_artist(artist):
        raise forbidden("Finish all 5 verification checks before adding artwork.", code="artist_not_verified")
    return artist


async def get_optional_consumer(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> Optional[dict]:
    """Public routes: returns the consumer when a valid consumer token is sent, else None. Never raises."""
    if not creds:
        return None
    try:
        user = await _load_user(await _payload(creds, db), db)
    except Exception:
        return None
    return user if user["role"] == "consumer" else None


def role_dependency(role: Literal["consumer", "artist"]) -> Callable:
    return get_current_consumer if role == "consumer" else get_current_artist


async def get_current_admin(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> dict:
    payload = await _payload(creds, db)
    if payload["role"] != "admin":
        raise forbidden("This needs an admin account.", code="admin_only")
    oid = to_object_id(payload["sub"])
    admin = await db.admins.find_one({"_id": oid}) if oid else None
    if not admin:
        raise unauthorized("Admin account not found.", code="account_not_found")
    if admin.get("status") != "active":
        raise forbidden("This admin account is disabled.", code="account_disabled")
    return admin


def require_permission(*perms: Perm) -> Callable:
    """Dependency factory: the admin must hold every permission listed. Returns the admin document."""

    async def checker(admin: dict = Depends(get_current_admin)) -> dict:
        missing = [p.value for p in perms if not has_permission(admin.get("role", ""), p)]
        if missing:
            raise forbidden(f"Your role can't do this (needs {', '.join(missing)}).", code="permission_denied")
        return admin

    return checker


@dataclass
class Principal:
    kind: Literal["consumer", "artist", "admin"]
    id: str
    doc: dict


async def get_current_principal(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> Principal:
    payload = await _payload(creds, db)
    if payload["role"] == "admin":
        admin = await get_current_admin(creds, db)
        return Principal("admin", str(admin["_id"]), admin)
    user = await _load_user(payload, db)
    return Principal(user["role"], str(user["_id"]), user)


def client_ip(request: Request) -> Optional[str]:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None
