"""Password hashing and JWT access/refresh tokens."""

import hashlib
import hmac
import secrets
from datetime import timedelta
from typing import Any, Literal, Optional

import bcrypt
import jwt
from jwt.exceptions import PyJWTError

from app.core.config import settings
from app.core.errors import unauthorized
from app.models.base import utcnow

Subject = Literal["consumer", "artist", "admin"]
TokenType = Literal["access", "refresh"]


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: Optional[str]) -> bool:
    if not hashed:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


def keyed_hash(value: str) -> str:
    """HMAC-SHA256 with the server secret. Used for OTP codes and refresh-token ids at rest."""
    return hmac.new(settings.JWT_SECRET_KEY.encode(), value.encode(), hashlib.sha256).hexdigest()


def new_token_id() -> str:
    return secrets.token_urlsafe(24)


def _encode(claims: dict[str, Any]) -> str:
    return jwt.encode(claims, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_access_token(subject_id: str, role: Subject, session_id: str) -> str:
    now = utcnow()
    return _encode(
        {
            "sub": subject_id,
            "role": role,
            "typ": "access",
            "sid": session_id,
            "iat": now,
            "exp": now + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES),
        }
    )


def create_refresh_token(subject_id: str, role: Subject, session_id: str, token_id: str) -> str:
    now = utcnow()
    return _encode(
        {
            "sub": subject_id,
            "role": role,
            "typ": "refresh",
            "sid": session_id,
            "jti": token_id,
            "iat": now,
            "exp": now + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS),
        }
    )


def decode_token(token: str, expected_type: TokenType = "access") -> dict[str, Any]:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise unauthorized("Your session has expired. Please sign in again.", code="token_expired")
    except PyJWTError:
        raise unauthorized("Invalid token.", code="invalid_token")
    if payload.get("typ") != expected_type or not payload.get("sub") or payload.get("role") not in ("consumer", "artist", "admin"):
        raise unauthorized("Invalid token.", code="invalid_token")
    return payload
