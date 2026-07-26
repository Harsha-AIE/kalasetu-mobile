from fastapi import APIRouter, Depends, HTTPException, status
import bcrypt
from app.core.database import get_db
from app.core.security import create_access_token
from app.schemas.user import UserRegisterRequest, UserLoginRequest, UserLoginResponse, User
from app.models.base import clean_doc

router = APIRouter()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))


@router.post("/register", response_model=UserLoginResponse)
async def register_consumer(
    payload: UserRegisterRequest,
    db=Depends(get_db)
):
    """
    Register a new consumer account. Rejects if the phone number is already registered.
    """
    phone = payload.phone.strip()
    clean_phone = phone.replace("+91", "").strip()
    name = payload.name.strip()

    # Check if consumer already exists
    existing = await db.users.find_one({
        "$or": [
            {"phone": phone},
            {"phone": clean_phone},
            {"phone": f"+91{clean_phone}"}
        ],
        "role": "consumer"
    })

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this phone number already exists. Please sign in."
        )

    # Create new consumer user with hashed password
    hashed_password = hash_password(payload.password)
    new_user = {
        "name": name,
        "phone": phone,
        "role": "consumer",
        "password": hashed_password,
        "avatar": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100"
    }
    result = await db.users.insert_one(new_user)
    user_doc = await db.users.find_one({"_id": result.inserted_id})

    user_dict = clean_doc(user_doc)
    user = User(**user_dict)
    token = create_access_token(subject=str(user.id), role="consumer")

    return UserLoginResponse(user=user, token=token)


@router.post("/login", response_model=UserLoginResponse)
async def login_consumer(
    payload: UserLoginRequest,
    db=Depends(get_db)
):
    """
    Login an existing consumer via phone and password.
    """
    phone = payload.phone.strip()
    clean_phone = phone.replace("+91", "").strip()

    user_doc = await db.users.find_one({
        "$or": [
            {"phone": phone},
            {"phone": clean_phone},
            {"phone": f"+91{clean_phone}"}
        ],
        "role": "consumer"
    })

    if not user_doc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No account found with this phone number. Please sign up first."
        )

    # Verify password
    stored_password = user_doc.get("password")
    if not stored_password or not verify_password(payload.password, stored_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password. Please try again."
        )

    user_dict = clean_doc(user_doc)
    user = User(**user_dict)
    token = create_access_token(subject=str(user.id), role="consumer")

    return UserLoginResponse(user=user, token=token)
