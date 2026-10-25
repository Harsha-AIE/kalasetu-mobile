"""The signed-in user's own record. Mounted at /consumer/me and /artist/me.

Consumers also manage delivery addresses here; artists manage payout methods (bank / UPI).
"""

from typing import Literal

from bson import ObjectId
from fastapi import APIRouter, Depends, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import role_dependency
from app.core.database import get_db
from app.core.errors import bad_request, not_found, unauthorized
from app.core.security import hash_password, verify_password
from app.models.base import to_object_id, utcnow
from app.schemas.common import Address, AddressInput
from app.schemas.user import Me, MeUpdate, PayoutMethod, PayoutMethodInput, SetPasswordInput
from app.services.users import me_view, payout_method_view, unique_artist_slug

MAX_ADDRESSES = 10
MAX_PAYOUT_METHODS = 4


async def _reload(db: AsyncIOMotorDatabase, user: dict) -> dict:
    return await db.users.find_one({"_id": user["_id"]})


def build_me_router(role: Literal["consumer", "artist"]) -> APIRouter:
    router = APIRouter()
    current = role_dependency(role)

    @router.get("", response_model=Me)
    async def get_me(user: dict = Depends(current)):
        return me_view(user)

    @router.patch("", response_model=Me)
    async def update_me(payload: MeUpdate, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        data = payload.model_dump(exclude_unset=True, exclude={"artistProfile"})
        updates = {k: (v.strip() if isinstance(v, str) else v) for k, v in data.items()}
        if role == "artist":
            if payload.name and not (user.get("artistProfile") or {}).get("slug"):
                updates["artistProfile.slug"] = await unique_artist_slug(db, payload.name, user["_id"])
            if payload.artistProfile:
                profile = payload.artistProfile.model_dump(exclude_unset=True)
                if "artFormId" in profile and profile["artFormId"]:
                    category = await db.categories.find_one({"_id": to_object_id(profile["artFormId"]), "kind": "art_form"})
                    if not category:
                        raise bad_request("Unknown art form.", code="invalid_art_form")
                    updates["artistProfile.artForm"] = category["name"]
                for key, value in profile.items():
                    updates[f"artistProfile.{key}"] = value
        if updates:
            updates["updatedAt"] = utcnow()
            await db.users.update_one({"_id": user["_id"]}, {"$set": updates})
        return me_view(await _reload(db, user))

    @router.post("/password", status_code=status.HTTP_204_NO_CONTENT, summary="Set or change the fallback password")
    async def set_password(payload: SetPasswordInput, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        if user.get("passwordHash") and not verify_password(payload.currentPassword or "", user["passwordHash"]):
            raise unauthorized("Current password is wrong.", code="invalid_credentials")
        await db.users.update_one({"_id": user["_id"]}, {"$set": {"passwordHash": hash_password(payload.password), "updatedAt": utcnow()}})

    if role == "consumer":
        _add_address_routes(router, current)
    else:
        _add_payout_method_routes(router, current)
    return router


def _add_address_routes(router: APIRouter, current) -> None:
    def _with_single_default(addresses: list[dict], default_id: str | None) -> list[dict]:
        if not addresses:
            return addresses
        if default_id is None and not any(a.get("isDefault") for a in addresses):
            default_id = addresses[0]["id"]
        if default_id is not None:
            for a in addresses:
                a["isDefault"] = a["id"] == default_id
        return addresses

    async def _save(db: AsyncIOMotorDatabase, user: dict, addresses: list[dict]) -> list[Address]:
        await db.users.update_one({"_id": user["_id"]}, {"$set": {"addresses": addresses, "updatedAt": utcnow()}})
        return [Address(**a) for a in addresses]

    @router.get("/addresses", response_model=list[Address])
    async def list_addresses(user: dict = Depends(current)):
        return [Address(**a) for a in user.get("addresses") or []]

    @router.post("/addresses", response_model=list[Address], status_code=status.HTTP_201_CREATED)
    async def add_address(payload: AddressInput, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        addresses = list(user.get("addresses") or [])
        if len(addresses) >= MAX_ADDRESSES:
            raise bad_request(f"You can save up to {MAX_ADDRESSES} addresses.", code="too_many_addresses")
        new = {**payload.model_dump(), "id": str(ObjectId())}
        addresses.append(new)
        addresses = _with_single_default(addresses, new["id"] if payload.isDefault else None)
        return await _save(db, user, addresses)

    @router.patch("/addresses/{address_id}", response_model=list[Address])
    async def update_address(address_id: str, payload: AddressInput, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        addresses = list(user.get("addresses") or [])
        index = next((i for i, a in enumerate(addresses) if a["id"] == address_id), None)
        if index is None:
            raise not_found("Address")
        addresses[index] = {**payload.model_dump(), "id": address_id}
        addresses = _with_single_default(addresses, address_id if payload.isDefault else None)
        return await _save(db, user, addresses)

    @router.delete("/addresses/{address_id}", response_model=list[Address])
    async def delete_address(address_id: str, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        addresses = [a for a in user.get("addresses") or [] if a["id"] != address_id]
        if len(addresses) == len(user.get("addresses") or []):
            raise not_found("Address")
        return await _save(db, user, _with_single_default(addresses, None))

    @router.post("/addresses/{address_id}/default", response_model=list[Address])
    async def make_default_address(address_id: str, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        addresses = list(user.get("addresses") or [])
        if not any(a["id"] == address_id for a in addresses):
            raise not_found("Address")
        return await _save(db, user, _with_single_default(addresses, address_id))


def _add_payout_method_routes(router: APIRouter, current) -> None:
    def _views(methods: list[dict]) -> list[PayoutMethod]:
        return [payout_method_view(m) for m in methods]

    def _with_single_default(methods: list[dict], default_id: str | None) -> list[dict]:
        if methods and default_id is None and not any(m.get("isDefault") for m in methods):
            default_id = methods[0]["id"]
        if default_id is not None:
            for m in methods:
                m["isDefault"] = m["id"] == default_id
        return methods

    async def _save(db: AsyncIOMotorDatabase, user: dict, methods: list[dict]) -> list[PayoutMethod]:
        await db.users.update_one({"_id": user["_id"]}, {"$set": {"artistProfile.payoutMethods": methods, "updatedAt": utcnow()}})
        return _views(methods)

    @router.get("/payout-methods", response_model=list[PayoutMethod])
    async def list_payout_methods(user: dict = Depends(current)):
        return _views(user["artistProfile"].get("payoutMethods") or [])

    @router.post("/payout-methods", response_model=list[PayoutMethod], status_code=status.HTTP_201_CREATED)
    async def add_payout_method(payload: PayoutMethodInput, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        if payload.type == "bank" and not (payload.accountNumber and payload.ifsc and payload.accountHolder):
            raise bad_request("Bank accounts need account number, IFSC and account holder name.", code="incomplete_bank")
        if payload.type == "upi" and not payload.upiId:
            raise bad_request("Enter a UPI ID.", code="incomplete_upi")
        methods = list(user["artistProfile"].get("payoutMethods") or [])
        if len(methods) >= MAX_PAYOUT_METHODS:
            raise bad_request(f"You can save up to {MAX_PAYOUT_METHODS} payout methods.", code="too_many_methods")
        fields = ("type", "bankName", "accountNumber", "ifsc", "accountHolder") if payload.type == "bank" else ("type", "upiId")
        new = {k: getattr(payload, k) for k in fields}
        # New methods start unverified; the Verification Desk confirms them.
        new.update({"id": str(ObjectId()), "verified": False, "isDefault": payload.isDefault, "createdAt": utcnow()})
        methods.append(new)
        return await _save(db, user, _with_single_default(methods, new["id"] if payload.isDefault else None))

    @router.delete("/payout-methods/{method_id}", response_model=list[PayoutMethod])
    async def delete_payout_method(method_id: str, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        current_methods = user["artistProfile"].get("payoutMethods") or []
        methods = [m for m in current_methods if m["id"] != method_id]
        if len(methods) == len(current_methods):
            raise not_found("Payout method")
        return await _save(db, user, _with_single_default(methods, None))

    @router.post("/payout-methods/{method_id}/default", response_model=list[PayoutMethod])
    async def make_default_payout_method(method_id: str, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        methods = list(user["artistProfile"].get("payoutMethods") or [])
        if not any(m["id"] == method_id for m in methods):
            raise not_found("Payout method")
        return await _save(db, user, _with_single_default(methods, method_id))
