"""Consumer and artist sign-in. Mounted twice: /consumer/auth and /artist/auth.

Primary flow (C1, A1, W7):
  POST /otp/request {phone}            -> code sent (test mode: always 123456, nothing sent)
  POST /otp/verify  {phone, code, name?} -> tokens; creates the account on first verify
  if needsName: PATCH /{role}/me {name}  (the name step)
Tokens: POST /refresh rotates the pair, POST /logout ends the session.
Fallback: POST /register and POST /login with phone + password.
"""

from typing import Literal

from fastapi import APIRouter, Depends, Request, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.core.config import settings
from app.core.database import get_db
from app.core.errors import conflict, forbidden, unauthorized
from app.core.security import hash_password, verify_password
from app.models.base import utcnow
from app.schemas.auth import (
    AuthResponse,
    OtpRequest,
    OtpRequestResponse,
    OtpVerify,
    PasswordLogin,
    PasswordRegister,
    RefreshRequest,
    TokenPair,
)
from app.services import otp
from app.services.sessions import issue_tokens, revoke_refresh_token, rotate_refresh_token
from app.services.users import me_view, new_user_doc, unique_artist_slug


async def _create_user(db: AsyncIOMotorDatabase, phone: str, role: str, name: str | None, language: str | None, password: str | None = None) -> dict:
    doc = new_user_doc(phone, role, name, language)
    if password:
        doc["passwordHash"] = hash_password(password)
    if role == "artist" and name:
        doc["artistProfile"]["slug"] = await unique_artist_slug(db, name)
    try:
        result = await db.users.insert_one(doc)
    except DuplicateKeyError:
        raise conflict("An account with this phone number already exists. Please sign in.", code="account_exists")
    doc["_id"] = result.inserted_id
    return doc


async def _auth_response(db: AsyncIOMotorDatabase, user: dict, request: Request, is_new: bool) -> AuthResponse:
    if user.get("status") == "suspended":
        raise forbidden("This account is suspended. Contact KalaSetu support.", code="account_suspended")
    tokens = await issue_tokens(db, str(user["_id"]), user["role"], request.headers.get("user-agent"))
    return AuthResponse(**tokens.model_dump(), user=me_view(user), isNewUser=is_new, needsName=not user.get("name"))


def build_auth_router(role: Literal["consumer", "artist"]) -> APIRouter:
    router = APIRouter()

    @router.post("/otp/request", response_model=OtpRequestResponse)
    async def request_code(payload: OtpRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
        phone = otp.normalize_phone(payload.phone)
        await otp.request_otp(db, phone, role)
        return OtpRequestResponse(
            phone=phone,
            mode=settings.OTP_MODE,
            expiresInSeconds=settings.OTP_EXPIRE_SECONDS,
            resendInSeconds=settings.OTP_RESEND_SECONDS,
        )

    @router.post("/otp/verify", response_model=AuthResponse)
    async def verify_code(payload: OtpVerify, request: Request, db: AsyncIOMotorDatabase = Depends(get_db)):
        phone = otp.normalize_phone(payload.phone)
        await otp.verify_otp(db, phone, role, payload.code)
        user = await db.users.find_one({"phone": phone, "role": role})
        if user:
            updates: dict = {"lastLoginAt": utcnow()}
            if payload.name and not user.get("name"):
                updates["name"] = payload.name.strip()
                if role == "artist" and not user["artistProfile"].get("slug"):
                    updates["artistProfile.slug"] = await unique_artist_slug(db, payload.name, user["_id"])
            if payload.appLanguage:
                updates["appLanguage"] = payload.appLanguage
            await db.users.update_one({"_id": user["_id"]}, {"$set": updates})
            user = await db.users.find_one({"_id": user["_id"]})
            return await _auth_response(db, user, request, is_new=False)
        name = payload.name.strip() if payload.name else None
        user = await _create_user(db, phone, role, name, payload.appLanguage)
        return await _auth_response(db, user, request, is_new=True)

    @router.post("/refresh", response_model=TokenPair)
    async def refresh(payload: RefreshRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
        return await rotate_refresh_token(db, payload.refreshToken, expected_roles=(role,))

    @router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
    async def logout(payload: RefreshRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
        await revoke_refresh_token(db, payload.refreshToken)

    @router.post("/register", response_model=AuthResponse, summary="Password sign-up (fallback)")
    async def register(payload: PasswordRegister, request: Request, db: AsyncIOMotorDatabase = Depends(get_db)):
        phone = otp.normalize_phone(payload.phone)
        user = await _create_user(db, phone, role, payload.name.strip(), None, payload.password)
        return await _auth_response(db, user, request, is_new=True)

    @router.post("/login", response_model=AuthResponse, summary="Password sign-in (fallback)")
    async def login(payload: PasswordLogin, request: Request, db: AsyncIOMotorDatabase = Depends(get_db)):
        phone = otp.normalize_phone(payload.phone)
        user = await db.users.find_one({"phone": phone, "role": role})
        if not user or not verify_password(payload.password, user.get("passwordHash")):
            raise unauthorized("Phone number or password is wrong.", code="invalid_credentials")
        await db.users.update_one({"_id": user["_id"]}, {"$set": {"lastLoginAt": utcnow()}})
        return await _auth_response(db, user, request, is_new=False)

    return router
