"""Login sessions: access + refresh token pairs with refresh rotation.

Each sign-in creates a `sessions` document. The refresh token carries the session id (sid)
and a one-time token id (jti) stored hashed. /refresh rotates the jti; presenting an old
jti again revokes the whole session (refresh-token reuse means it was copied).
"""

import secrets
from datetime import timedelta
from typing import Optional

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.errors import unauthorized
from app.core.security import (
    Subject,
    create_access_token,
    create_refresh_token,
    decode_token,
    keyed_hash,
    new_token_id,
)
from app.models.base import utcnow
from app.schemas.auth import TokenPair


async def issue_tokens(db: AsyncIOMotorDatabase, subject_id: str, role: Subject, user_agent: Optional[str] = None) -> TokenPair:
    now = utcnow()
    session_id = new_token_id()
    token_id = new_token_id()
    await db.sessions.insert_one(
        {
            "_id": session_id,
            "subjectId": subject_id,
            "role": role,
            "refreshHash": keyed_hash(token_id),
            "revoked": False,
            "userAgent": (user_agent or "")[:200],
            "createdAt": now,
            "lastUsedAt": now,
            "expiresAt": now + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS),
        }
    )
    return _pair(subject_id, role, session_id, token_id)


def _pair(subject_id: str, role: Subject, session_id: str, token_id: str) -> TokenPair:
    return TokenPair(
        accessToken=create_access_token(subject_id, role, session_id),
        refreshToken=create_refresh_token(subject_id, role, session_id, token_id),
        expiresIn=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


async def rotate_refresh_token(db: AsyncIOMotorDatabase, refresh_token: str, expected_roles: tuple[str, ...]) -> TokenPair:
    payload = decode_token(refresh_token, expected_type="refresh")
    if payload["role"] not in expected_roles:
        raise unauthorized("Invalid token.", code="invalid_token")
    session = await db.sessions.find_one({"_id": payload.get("sid")})
    if not session or session.get("revoked"):
        raise unauthorized("Your session has ended. Please sign in again.", code="session_revoked")
    if not secrets.compare_digest(session["refreshHash"], keyed_hash(payload.get("jti", ""))):
        await db.sessions.update_one({"_id": session["_id"]}, {"$set": {"revoked": True}})
        raise unauthorized("Your session has ended. Please sign in again.", code="session_revoked")

    token_id = new_token_id()
    await db.sessions.update_one(
        {"_id": session["_id"]},
        {"$set": {"refreshHash": keyed_hash(token_id), "lastUsedAt": utcnow()}},
    )
    return _pair(payload["sub"], payload["role"], session["_id"], token_id)


async def revoke_refresh_token(db: AsyncIOMotorDatabase, refresh_token: str) -> None:
    try:
        payload = decode_token(refresh_token, expected_type="refresh")
    except Exception:
        return  # logging out with a bad token is not an error
    await db.sessions.update_one({"_id": payload.get("sid")}, {"$set": {"revoked": True}})


async def session_is_active(db: AsyncIOMotorDatabase, session_id: Optional[str]) -> bool:
    if not session_id:
        return False
    session = await db.sessions.find_one({"_id": session_id}, {"revoked": 1})
    return bool(session and not session.get("revoked"))


async def revoke_all_sessions(db: AsyncIOMotorDatabase, subject_id: str) -> None:
    await db.sessions.update_many({"subjectId": subject_id}, {"$set": {"revoked": True}})
