from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, status
from app.core.database import get_db
from app.api.deps import get_current_active_artist
from app.schemas.user import User
from app.schemas.support import SupportTicket, SupportTicketCreate

router = APIRouter()


@router.post("/tickets", response_model=SupportTicket)
async def create_support_ticket(
    payload: SupportTicketCreate,
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    File a new support ticket for help or queries.
    """
    ticket_data = payload.model_dump()
    ticket_data["artistId"] = str(current_user.id)
    ticket_data["status"] = "open"
    ticket_data["createdAt"] = datetime.now().strftime("%b %d, %Y")

    result = await db.support_tickets.insert_one(ticket_data)
    ticket_doc = await db.support_tickets.find_one({"_id": result.inserted_id})

    return SupportTicket(**ticket_doc)


@router.get("/tickets", response_model=List[SupportTicket])
async def get_artist_support_tickets(
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Retrieve all support tickets filed by the logged-in artist.
    """
    cursor = db.support_tickets.find({"artistId": str(current_user.id)})
    tickets = await cursor.to_list(length=100)
    return [SupportTicket(**t) for t in tickets]
