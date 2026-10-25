"""Support tickets for buyers and artists. Mounted at /consumer/support and /artist/support.

- Codes from services.ids.next_ticket_code(); subject defaults from the category (+ order code).
- orderId (id or code) must belong to the requester (buyerId for buyers, artistId for artists).
- Messages with internal=true (admin notes) are never returned here.
- Buyers report transit damage through POST /consumer/orders/{id}/damage-claim, not a plain
  ticket: category "damage" from a buyer returns 400 use_damage_claim.
- A requester reply re-opens a "replied" or "resolved" ticket; "closed" tickets take no replies.
"""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import role_dependency
from app.core.database import get_db
from app.core.errors import bad_request, conflict, not_found
from app.models.base import id_or_code_filter, serialize, utcnow
from app.schemas.support import SupportTicket, TicketCreate, TicketMessageInput, TicketStatus
from app.services import catalog as cat
from app.services.ids import next_ticket_code
from app.services.users import first_name

CATEGORY_SUBJECTS = {
    "damage": "Damage in transit",
    "pickup_delay": "Pickup delay",
    "payout": "Payout question",
    "address_change": "Change delivery address",
    "certificate": "Certificate question",
    "order": "Question about my order",
    "find_request": "Help me find an artwork",
    "artist_question": "Question for the artist",
    "other": "Need help",
}


def ticket_view(doc: dict) -> SupportTicket:
    data = serialize(doc)
    for key in ("requesterId", "orderId", "assignedToId", "claimId"):
        if data.get(key) is not None:
            data[key] = str(data[key])
    data["messages"] = [m for m in data.get("messages") or [] if not m.get("internal")]
    data.pop("contactEmail", None)  # admin-only
    data["requesterName"] = data.get("requesterName") or ""
    return SupportTicket(**data)


def _owner_filter(role: str, user: dict) -> dict:
    return {"requesterType": role, "requesterId": cat.id_in(user["_id"])}


def build_support_router(role: Literal["consumer", "artist"]) -> APIRouter:
    router = APIRouter()
    current = role_dependency(role)

    async def _load(db: AsyncIOMotorDatabase, ticket_id: str, user: dict) -> dict:
        doc = await db.support_tickets.find_one({"$and": [id_or_code_filter(ticket_id), _owner_filter(role, user)]})
        if not doc:
            raise not_found("Ticket")
        return doc

    @router.get("/tickets", response_model=list[SupportTicket])
    async def list_tickets(
        status_filter: Optional[TicketStatus] = Query(None, alias="status"),
        user: dict = Depends(current),
        db: AsyncIOMotorDatabase = Depends(get_db),
    ):
        q = _owner_filter(role, user)
        if status_filter:
            q["status"] = status_filter
        rows = await db.support_tickets.find(q).sort([("lastMessageAt", -1), ("createdAt", -1)]).to_list(200)
        return [ticket_view(r) for r in rows]

    @router.post("/tickets", response_model=SupportTicket, status_code=status.HTTP_201_CREATED)
    async def create_ticket(payload: TicketCreate, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        if role == "consumer" and payload.category == "damage":
            raise bad_request(
                "To report damage, open the order and tap 'Report damage' within the claim window.",
                code="use_damage_claim",
            )
        order = None
        if payload.orderId:
            owner_field = "buyerId" if role == "consumer" else "artistId"
            order = await db.orders.find_one({"$and": [id_or_code_filter(payload.orderId), {owner_field: cat.id_in(user["_id"])}]})
            if not order:
                raise not_found("Order")
        attachments = [cat.check_url(u, "attachments") for u in payload.attachments]
        subject = (payload.subject or "").strip() or CATEGORY_SUBJECTS[payload.category]
        if order and not payload.subject:
            subject = f"{subject} · {order.get('code')}"
        now = utcnow()
        name = user.get("name") or ("Buyer" if role == "consumer" else "Artist")
        city = user.get("city") or ((user.get("artistProfile") or {}).get("state") if role == "artist" else None)
        doc = {
            "code": await next_ticket_code(db),
            "requesterType": role,
            "requesterId": str(user["_id"]),
            "requesterName": name,
            "requesterCity": city,
            "category": payload.category,
            "subject": subject,
            "orderId": str(order["_id"]) if order else None,
            "orderCode": order.get("code") if order else None,
            "priority": "urgent" if payload.category == "damage" else "normal",
            "status": "open",
            "assignedToId": None,
            "assignedToName": None,
            "claimId": None,
            "messages": [
                {
                    "id": cat.new_object_id(),
                    "authorType": "requester",
                    "authorName": first_name(name) if role == "consumer" else name,
                    "body": payload.message.strip(),
                    "attachments": attachments,
                    "internal": False,
                    "at": now,
                }
            ],
            "lastMessageAt": now,
            "createdAt": now,
            "updatedAt": now,
        }
        res = await db.support_tickets.insert_one(doc)
        doc["_id"] = res.inserted_id
        return ticket_view(doc)

    @router.get("/tickets/{ticket_id}", response_model=SupportTicket)
    async def get_ticket(ticket_id: str, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)):
        return ticket_view(await _load(db, ticket_id, user))

    @router.post("/tickets/{ticket_id}/messages", response_model=SupportTicket)
    async def reply_to_ticket(
        ticket_id: str, payload: TicketMessageInput, user: dict = Depends(current), db: AsyncIOMotorDatabase = Depends(get_db)
    ):
        doc = await _load(db, ticket_id, user)
        if doc.get("status") == "closed":
            raise conflict("This ticket is closed. Open a new one if you still need help.", code="ticket_closed")
        now = utcnow()
        name = user.get("name") or doc.get("requesterName") or ""
        message = {
            "id": cat.new_object_id(),
            "authorType": "requester",
            "authorName": first_name(name) if role == "consumer" else name,
            "body": payload.body.strip(),
            "attachments": [cat.check_url(u, "attachments") for u in payload.attachments],
            "internal": False,
            "at": now,
        }
        await db.support_tickets.update_one(
            {"_id": doc["_id"]},
            {"$push": {"messages": message}, "$set": {"status": "open", "lastMessageAt": now, "updatedAt": now}},
        )
        return ticket_view(await db.support_tickets.find_one({"_id": doc["_id"]}))

    return router
