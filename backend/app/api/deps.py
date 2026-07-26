from typing import Generator
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_token
from app.schemas.user import User
from app.models.base import clean_doc

reusable_oauth2 = HTTPBearer()


async def get_current_user(
    http_creds: HTTPAuthorizationCredentials = Depends(reusable_oauth2),
    db=Depends(get_db)
) -> User:
    """
    Decodes JWT token and retrieves the authenticated user details from the database.
    """
    token = http_creds.credentials
    payload = decode_token(token)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token payload is missing subject.",
        )
    
    # Query database for user
    from bson import ObjectId
    try:
        user_doc = await db.users.find_one({"_id": ObjectId(user_id)})
    except Exception:
        # Fallback to query by phone if it was seeded with string ID
        user_doc = await db.users.find_one({"id": user_id}) or await db.users.find_one({"phone": user_id})

    if not user_doc:
        user_doc = await db.users.find_one({"phone": user_id})
        
    if not user_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )
        
    return User(**clean_doc(user_doc))


def get_current_active_artist(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Restricts access to users authenticated with the 'artist' role.
    """
    if current_user.role != "artist":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The user does not have enough privileges. Role must be 'artist'."
        )
    return current_user


def get_current_active_consumer(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Restricts access to users authenticated with the 'consumer' role.
    """
    if current_user.role != "consumer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The user does not have enough privileges. Role must be 'consumer'."
        )
    return current_user
