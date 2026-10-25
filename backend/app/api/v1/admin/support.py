"""Support centre (D8). Threads are requester <-> KalaSetu only.

Replies are sent "as KalaSetu support" (authorType support, authorName = admin name). Internal
notes (internal=true) are visible to admins only. Replies, notes and status / priority /
assignment changes are audited.
"""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import require_permission
from app.core.database import get_db
from app.core.errors import bad_request, not_found
from app.core.permissions import Perm
from app.models.base import safe_regex, to_object_id, utcnow
from app.schemas.support import (
    AdminTicketMessageInput,
    SupportTicket,
    TicketCategory,
    TicketCounts,
    TicketList,
    TicketPriority,
    TicketStatus,
    TicketUpdate,
)
from app.services import admin_actions
from app.services.admin_views import find_one_by, ticket_view
from app.services.audit import audit

router = APIRouter()
OPEN = ["open", "replied"]
PRIORITY_RANK = {"urgent": 0, "normal": 1, "low": 2}


async def _ticket(db: AsyncIOMotorDatabase, ticket_id: str) -> dict:
    doc = await find_one_by(db.support_tickets, ticket_id, "code")
    if not doc:
        raise not_found("Ticket")
    return doc


@router.get("/tickets", response_model=TicketList)
async def list_tickets(
    status: Optional[TicketStatus] = None,
    priority: Optional[TicketPriority] = None,
    category: Optional[TicketCategory] = None,
    q: Optional[str] = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    admin: dict = Depends(require_permission(Perm.support_manage)),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: dict = {}
    if status:
        query["status"] = status
    if priority:
        query["priority"] = priority
    if category:
        query["category"] = category
    if q:
        rx = safe_regex(q)
        query["$or"] = [{"code": rx}, {"subject": rx}, {"requesterName": rx}, {"orderCode": rx}]
    docs = await db.support_tickets.find(query).sort("createdAt", -1).to_list(None)
    # Open work first, urgent first, then newest.
    docs.sort(key=lambda d: (d.get("status") not in OPEN, PRIORITY_RANK.get(d.get("priority"), 1)))
    open_q = {"status": {"$in": OPEN}}
    counts = TicketCounts(
        open=await db.support_tickets.count_documents(open_q),
        urgent=await db.support_tickets.count_documents({**open_q, "priority": "urgent"}),
        damage=await db.support_tickets.count_documents({**open_q, "category": "damage"}),
        pickup_delay=await db.support_tickets.count_documents({**open_q, "category": "pickup_delay"}),
        payout=await db.support_tickets.count_documents({**open_q, "category": "payout"}),
    )
    page_docs = docs[(page - 1) * pageSize : page * pageSize]
    return TicketList(items=[ticket_view(d) for d in page_docs], total=len(docs), counts=counts)


@router.get("/tickets/{ticket_id}", response_model=SupportTicket, summary="By id or code (SUP-2041)")
async def get_ticket(ticket_id: str, admin: dict = Depends(require_permission(Perm.support_manage)), db: AsyncIOMotorDatabase = Depends(get_db)):
    return ticket_view(await _ticket(db, ticket_id))


@router.post("/tickets/{ticket_id}/messages", response_model=SupportTicket, summary="Reply or internal note")
async def reply(ticket_id: str, payload: AdminTicketMessageInput, admin: dict = Depends(require_permission(Perm.support_manage)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await admin_actions.add_ticket_message(db, await _ticket(db, ticket_id), payload.body, admin, payload.internal, payload.attachments)
    return ticket_view(doc)


@router.patch("/tickets/{ticket_id}", response_model=SupportTicket)
async def update_ticket(ticket_id: str, payload: TicketUpdate, admin: dict = Depends(require_permission(Perm.support_manage)), db: AsyncIOMotorDatabase = Depends(get_db)):
    doc = await _ticket(db, ticket_id)
    changes = payload.model_dump(exclude_unset=True)
    if "assignedToId" in changes:
        if changes["assignedToId"]:
            owner = await db.admins.find_one({"_id": to_object_id(changes["assignedToId"]), "status": "active"}) if to_object_id(changes["assignedToId"]) else None
            if not owner:
                raise bad_request("That admin was not found.", code="invalid_assignee")
            changes["assignedToName"] = owner["name"]
        else:
            changes["assignedToName"] = None
    changed = {k: v for k, v in changes.items() if doc.get(k) != v}
    if not changed:
        return ticket_view(doc)
    await db.support_tickets.update_one({"_id": doc["_id"]}, {"$set": {**changed, "updatedAt": utcnow()}})
    words = ", ".join(f"{k.replace('assignedToName', 'owner')} {v}" for k, v in changed.items() if k != "assignedToId")
    await audit(
        db,
        actor=admin,
        action="ticket.update",
        area="Support",
        entity=("ticket", doc["_id"]),
        summary=f"{admin['name']} set {words} on {doc.get('code')}",
        before={k: doc.get(k) for k in changed},
        after=changed,
    )
    return ticket_view(await db.support_tickets.find_one({"_id": doc["_id"]}))
