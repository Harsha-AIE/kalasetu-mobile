"""Waitlist submissions (D2).

Contacts are masked in every list response ("priya.s••••@gmail.com", "98765 4••••"). Reveal and
CSV export are audited. The export carries full contacts only for roles that may reveal
contacts (contacts.reveal); everyone else gets the masked values.
"""

from datetime import datetime
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import client_ip, require_permission
from app.core.database import get_db
from app.core.errors import not_found
from app.core.permissions import Perm, has_permission
from app.models.base import safe_regex, to_object_id, utcnow
from app.schemas.common import OkResponse
from app.schemas.content import (
    RevealedContact,
    RevealInput,
    WaitlistBulkUpdate,
    WaitlistCounts,
    WaitlistEntry,
    WaitlistPage,
    WaitlistStatus,
    WaitlistStatusUpdate,
)
from app.services.admin_views import csv_response, date_range, mask_any_phone, mask_email, oid_list, waitlist_view
from app.services.audit import audit

router = APIRouter()


def _filter(type_: Optional[str], status: Optional[str], state: Optional[str], q: Optional[str], from_date: Optional[datetime], to_date: Optional[datetime]) -> dict:
    f: dict = {**date_range("createdAt", from_date, to_date)}
    if type_:
        f["type"] = type_
    if status:
        f["status"] = status
    if state:
        f["state"] = safe_regex(state)
    if q:
        f["$or"] = [{"name": safe_regex(q)}, {"email": safe_regex(q)}, {"state": safe_regex(q)}]
    return f


async def _entry(db: AsyncIOMotorDatabase, entry_id: str) -> dict:
    doc = await db.waitlist.find_one({"_id": to_object_id(entry_id)}) if to_object_id(entry_id) else None
    if not doc:
        raise not_found("Waitlist entry")
    return doc


@router.get("", response_model=WaitlistPage)
async def list_waitlist(
    type: Optional[Literal["artist", "buyer"]] = None,
    status: Optional[WaitlistStatus] = None,
    state: Optional[str] = None,
    q: Optional[str] = Query(None, max_length=100),
    fromDate: Optional[datetime] = Query(None, alias="from"),
    toDate: Optional[datetime] = Query(None, alias="to"),
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    admin: dict = Depends(require_permission(Perm.waitlist_view)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = _filter(type, status, state, q, fromDate, toDate)
    base = _filter(None, status, state, q, fromDate, toDate)  # tab counts ignore the type filter
    total = await db.waitlist.count_documents(query)
    docs = await db.waitlist.find(query).sort("createdAt", -1).skip((page - 1) * pageSize).limit(pageSize).to_list(pageSize)
    counts = WaitlistCounts(
        all=await db.waitlist.count_documents(base),
        artists=await db.waitlist.count_documents({**base, "type": "artist"}),
        buyers=await db.waitlist.count_documents({**base, "type": "buyer"}),
    )
    return WaitlistPage(items=[waitlist_view(d) for d in docs], total=total, page=page, pageSize=pageSize, counts=counts)


@router.get("/export.csv", response_class=Response, summary="CSV download (audited)")
async def export_waitlist(
    request: Request,
    type: Optional[Literal["artist", "buyer"]] = None,
    status: Optional[WaitlistStatus] = None,
    ids: Optional[str] = Query(None, description="Comma-separated ids for 'Export selected'"),
    admin: dict = Depends(require_permission(Perm.waitlist_export)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = _filter(type, status, None, None, None, None)
    if ids:
        query["_id"] = {"$in": oid_list(i.strip() for i in ids.split(","))}
    full = has_permission(admin.get("role", ""), Perm.contacts_reveal)
    docs = await db.waitlist.find(query).sort("createdAt", -1).to_list(None)
    rows = [
        [
            d.get("name"),
            d.get("type"),
            d.get("email") if full else mask_email(d.get("email")),
            (d.get("phone") if full else mask_any_phone(d.get("phone"))) if d.get("phone") else "",
            d.get("state"),
            d.get("artForm"),
            d.get("source"),
            d.get("status"),
            d.get("createdAt"),
        ]
        for d in docs
    ]
    await audit(
        db,
        actor=admin,
        action="waitlist.export",
        area="Waitlist",
        summary=f"{admin['name']} exported waitlist CSV ({len(rows)} rows{', contacts masked' if not full else ''})",
        after={"rows": len(rows), "type": type, "status": status, "selected": bool(ids)},
        ip=client_ip(request),
    )
    return csv_response(
        ["Name", "Type", "Email", "Phone", "State", "Art form", "Source", "Status", "Joined"],
        rows,
        f"kalasetu-waitlist-{utcnow():%Y%m%d}.csv",
    )


@router.post("/bulk", response_model=OkResponse, summary="'Mark as contacted' for selected rows")
async def bulk_update(payload: WaitlistBulkUpdate, admin: dict = Depends(require_permission(Perm.waitlist_manage)), db: AsyncIOMotorDatabase = Depends(get_db)):
    ids = oid_list(payload.ids)
    result = await db.waitlist.update_many({"_id": {"$in": ids}}, {"$set": {"status": payload.status, "updatedAt": utcnow()}})
    await audit(
        db,
        actor=admin,
        action="waitlist.bulk_status",
        area="Waitlist",
        summary=f"{admin['name']} marked {result.modified_count} waitlist entr{'y' if result.modified_count == 1 else 'ies'} as {payload.status}",
        after={"status": payload.status, "ids": [str(i) for i in ids]},
    )
    return OkResponse()


@router.patch("/{entry_id}", response_model=WaitlistEntry)
async def update_entry(entry_id: str, payload: WaitlistStatusUpdate, admin: dict = Depends(require_permission(Perm.waitlist_manage)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _entry(db, entry_id)
    await db.waitlist.update_one({"_id": doc["_id"]}, {"$set": {"status": payload.status, "updatedAt": utcnow()}})
    await audit(
        db,
        actor=admin,
        action="waitlist.status",
        area="Waitlist",
        entity=("waitlist", doc["_id"]),
        summary=f"{admin['name']} marked {doc.get('name')} ({doc.get('type')}) as {payload.status}",
        before={"status": doc.get("status")},
        after={"status": payload.status},
    )
    return waitlist_view(await db.waitlist.find_one({"_id": doc["_id"]}))


@router.post("/{entry_id}/reveal", response_model=RevealedContact, summary="Unmask contact (audited)")
async def reveal_contact(entry_id: str, payload: RevealInput, request: Request, admin: dict = Depends(require_permission(Perm.contacts_reveal)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _entry(db, entry_id)
    await audit(
        db,
        actor=admin,
        action="contact.reveal",
        area="Waitlist",
        entity=("waitlist", doc["_id"]),
        summary=f"{admin['name']} revealed the contact of {doc.get('name')}: {payload.reason}",
        after={"reason": payload.reason},
        ip=client_ip(request),
    )
    return RevealedContact(email=doc.get("email"), phone=doc.get("phone"))
