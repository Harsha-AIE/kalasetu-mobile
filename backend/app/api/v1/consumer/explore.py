from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.database import get_db
from app.schemas.artwork import Artwork
from app.models.base import clean_doc
from bson import ObjectId

router = APIRouter()


@router.get("/artworks", response_model=List[Artwork])
async def get_live_artworks(
    category: Optional[str] = None,
    search: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    db=Depends(get_db)
):
    """
    Retrieve all live artworks with optional filters for category, search terms, and price ranges.
    """
    query = {"status": "live"}

    if category:
        query["category"] = category

    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
            {"artistName": {"$regex": search, "$options": "i"}},
            {"medium": {"$regex": search, "$options": "i"}}
        ]

    price_query = {}
    if min_price is not None:
        price_query["$gte"] = min_price
    if max_price is not None:
        price_query["$lte"] = max_price
    
    if price_query:
        query["price"] = price_query

    cursor = db.artworks.find(query)
    artworks_list = await cursor.to_list(length=100)
    return [Artwork(**clean_doc(art)) for art in artworks_list]


@router.get("/artworks/{artwork_id}", response_model=Artwork)
async def get_artwork_by_id(
    artwork_id: str,
    db=Depends(get_db)
):
    """
    Retrieve a specific artwork by its ID and increment its views count.
    """
    try:
        query = {"_id": ObjectId(artwork_id)}
    except Exception:
        # Support raw string IDs in mock data
        query = {"id": artwork_id}

    artwork_doc = await db.artworks.find_one(query)
    if not artwork_doc:
        # Try finding by string ID just in case
        artwork_doc = await db.artworks.find_one({"id": artwork_id})
        if not artwork_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Artwork with ID {artwork_id} not found."
            )

    # Increment views count
    views = artwork_doc.get("viewsDaily", 0) + 1
    
    # Update in db
    await db.artworks.update_one(
        {"_id": artwork_doc["_id"]},
        {"$set": {"viewsDaily": views}}
    )
    artwork_doc["viewsDaily"] = views

    return Artwork(**clean_doc(artwork_doc))


@router.get("/categories", response_model=List[str])
async def get_unique_categories(db=Depends(get_db)):
    """
    Retrieve list of unique artwork categories currently active.
    """
    categories = await db.artworks.distinct("category", {"status": "live"})
    return [c for c in categories if c]
