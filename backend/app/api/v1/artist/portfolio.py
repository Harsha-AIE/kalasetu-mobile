from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.database import get_db
from app.api.deps import get_current_active_artist
from app.schemas.user import User
from app.schemas.artwork import Artwork, ArtworkCreate, SuggestedCategory, SuggestedCategoryCreate
from app.models.base import clean_doc
from bson import ObjectId

router = APIRouter()


@router.get("/artworks", response_model=List[Artwork])
async def get_artist_portfolio(
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Retrieve all artworks in the portfolio of the current artist (live, drafts, and edit_required).
    """
    cursor = db.artworks.find({"artistId": str(current_user.id)})
    artworks_list = await cursor.to_list(length=100)
    return [Artwork(**clean_doc(art)) for art in artworks_list]


@router.post("/artwork", response_model=Artwork)
async def add_artwork_to_portfolio(
    payload: ArtworkCreate,
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Add a new artwork to the artist's portfolio.
    Assigns the current user as the author.
    """
    artwork_data = payload.model_dump()
    if artwork_data.get("images") and not artwork_data.get("image"):
        artwork_data["image"] = artwork_data["images"][0]
    elif artwork_data.get("image") and not artwork_data.get("images"):
        artwork_data["images"] = [artwork_data["image"]]
        
    artwork_data["artistId"] = str(current_user.id)
    artwork_data["artistName"] = current_user.name
    artwork_data["viewsDaily"] = 0
    artwork_data["rating"] = 0.0
    artwork_data["sales"] = 0

    # Save to MongoDB
    result = await db.artworks.insert_one(artwork_data)
    artwork_doc = await db.artworks.find_one({"_id": result.inserted_id})

    return Artwork(**clean_doc(artwork_doc))


@router.delete("/artwork/{artwork_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_artwork_from_portfolio(
    artwork_id: str,
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Remove an artwork listing from the artist's portfolio.
    """
    try:
        query = {"_id": ObjectId(artwork_id), "artistId": str(current_user.id)}
    except Exception:
        query = {"id": artwork_id, "artistId": str(current_user.id)}

    # Attempt deletion
    result = await db.artworks.delete_one(query)
    
    if result.deleted_count == 0:
        # Retry with string id field
        result = await db.artworks.delete_one({"id": artwork_id, "artistId": str(current_user.id)})
        
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Artwork {artwork_id} not found or you are not authorized to delete it."
        )
        
    return None


@router.put("/artwork/{artwork_id}", response_model=Artwork)
async def update_artwork_in_portfolio(
    artwork_id: str,
    payload: ArtworkCreate,
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Update an existing artwork in the artist's portfolio.
    """
    try:
        query = {"_id": ObjectId(artwork_id), "artistId": str(current_user.id)}
    except Exception:
        query = {"id": artwork_id, "artistId": str(current_user.id)}

    # Find first to ensure existence and ownership
    artwork = await db.artworks.find_one(query)
    if not artwork:
        # Retry with string id field
        query_alt = {"id": artwork_id, "artistId": str(current_user.id)}
        artwork = await db.artworks.find_one(query_alt)
        if not artwork:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Artwork {artwork_id} not found or you are not authorized to edit it."
            )
        query = query_alt

    update_data = payload.model_dump()
    if update_data.get("images") and not update_data.get("image"):
        update_data["image"] = update_data["images"][0]
    elif update_data.get("image") and not update_data.get("images"):
        update_data["images"] = [update_data["image"]]

    # Keep read-only fields
    update_data["artistId"] = artwork.get("artistId")
    update_data["artistName"] = artwork.get("artistName")
    update_data["viewsDaily"] = artwork.get("viewsDaily", 0)
    update_data["rating"] = artwork.get("rating", 0.0)
    update_data["sales"] = artwork.get("sales", 0)

    # Perform update
    await db.artworks.update_one(query, {"$set": update_data})
    updated_doc = await db.artworks.find_one(query)
    return Artwork(**clean_doc(updated_doc))


@router.post("/categories/suggest", response_model=SuggestedCategory)
async def suggest_category(
    payload: SuggestedCategoryCreate,
    current_user: User = Depends(get_current_active_artist),
    db=Depends(get_db)
):
    """
    Submit a suggestion for a new artwork category.
    """
    suggestion_data = payload.model_dump()
    suggestion_data["artistId"] = str(current_user.id)
    suggestion_data["status"] = "pending"

    result = await db.suggested_categories.insert_one(suggestion_data)
    suggestion_doc = await db.suggested_categories.find_one({"_id": result.inserted_id})

    return SuggestedCategory(**suggestion_doc)
