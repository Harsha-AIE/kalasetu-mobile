from typing import Optional, Literal
from pydantic import BaseModel, Field, ConfigDict
from app.models.base import PyObjectId


class UserBase(BaseModel):
    name: str
    phone: str
    role: Literal["consumer", "artist"]
    avatar: Optional[str] = None


class UserCreate(UserBase):
    pass


class User(UserBase):
    id: str = Field(default="usr-default")

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        extra="ignore"
    )


class UserRegisterRequest(BaseModel):
    name: str
    phone: str
    password: str


class UserLoginRequest(BaseModel):
    phone: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserLoginResponse(BaseModel):
    user: User
    token: str
