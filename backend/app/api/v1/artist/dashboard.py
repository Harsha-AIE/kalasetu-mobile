from fastapi import APIRouter, Depends
from app.core.database import get_db
from app.api.deps import get_current_active_artist
from app.schemas.user import User
from app.schemas.finance import ArtistStats

router = APIRouter()


@router.get("/stats", response_model=ArtistStats)
async def get_artist_dashboard_stats(
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Retrieve real-time stats for the artist dashboard.
    Calculates completed earnings, pending order count, and total live/draft listings.
    """
    artist_id = str(current_user.id)

    # 1. Listings Count
    listings_count = await db.artworks.count_documents({"artistId": artist_id})

    # 2. Pending Orders Count (orders not marked as delivered)
    pending_count = await db.orders.count_documents({
        "artistId": artist_id,
        "status": {"$ne": "delivered"}
    })

    # 3. Completed Earnings (sum of completed payouts)
    earnings = 0.0
    payout_cursor = db.payouts.find({
        "artistId": artist_id,
        "status": "completed"
    })
    payouts = await payout_cursor.to_list(length=None)
    for p in payouts:
        earnings += p.get("amount", 0.0)



    return ArtistStats(
        earnings=earnings,
        pendingCount=pending_count,
        listingsCount=listings_count
    )
