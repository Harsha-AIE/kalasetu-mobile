from typing import Literal, Optional

from pydantic import EmailStr, Field

from app.schemas.common import APIModel, AppLanguage
from app.schemas.user import Me


class OtpRequest(APIModel):
    phone: str = Field(min_length=10, max_length=16, description="Indian mobile number, with or without +91.")


class OtpRequestResponse(APIModel):
    sent: bool = True
    phone: str  # normalized, +91XXXXXXXXXX
    mode: Literal["test", "combirds"]
    expiresInSeconds: int
    resendInSeconds: int


class OtpVerify(APIModel):
    phone: str = Field(min_length=10, max_length=16)
    code: str = Field(pattern=r"^\d{4,6}$")
    name: Optional[str] = Field(default=None, min_length=1, max_length=80, description="Optional; can be sent later with PATCH /me.")
    appLanguage: Optional[AppLanguage] = None


class TokenPair(APIModel):
    accessToken: str
    refreshToken: str
    tokenType: str = "bearer"
    expiresIn: int  # access token lifetime in seconds


class AuthResponse(TokenPair):
    user: Me
    isNewUser: bool = False
    needsName: bool = False  # true until the user has a name: show the name step


class RefreshRequest(APIModel):
    refreshToken: str


class PasswordRegister(APIModel):
    name: str = Field(min_length=1, max_length=80)
    phone: str = Field(min_length=10, max_length=16)
    password: str = Field(min_length=6, max_length=128)


class PasswordLogin(APIModel):
    phone: str = Field(min_length=10, max_length=16)
    password: str = Field(min_length=1, max_length=128)


class AdminLogin(APIModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
