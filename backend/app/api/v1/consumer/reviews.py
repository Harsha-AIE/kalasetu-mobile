from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.database import get_db
from app.api.deps import get_current_active_consumer
from app.schemas.user import User
from app.schemas.review import Review, ReviewCreate
from bson import ObjectId

router = APIRouter()


@router.post("", response_model=Review)
async def create_artwork_review(
    payload: ReviewCreate,
    current_user: User = Depends(get_current_active_consumer),
    db=Depends(get_db)
):
    """
    Submit a review for an artwork.
    Re-calculates the average rating for the artwork and updates it.
    """
    artwork_id = payload.artworkId

    # Verify artwork exists
    try:
        art_query = {"_id": ObjectId(artwork_id)}
    except Exception:
        art_query = {"id": artwork_id}

    artwork_doc = await db.artworks.find_one(art_query)
    if not artwork_doc:
        artwork_doc = await db.artworks.find_one({"id": artwork_id})
        if not artwork_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Artwork {artwork_id} not found."
            )

    # Save the review
    new_review = payload.model_dump()
    new_review["createdAt"] = datetime.now().strftime("%b %d, %Y")
    
    result = await db.reviews.insert_one(new_review)
    review_doc = await db.reviews.find_one({"_id": result.inserted_id})

    # Recalculate artwork rating
    reviews_cursor = db.reviews.find({"artworkId": artwork_id})
    all_reviews = await reviews_cursor.to_list(length=100)
    
    if all_reviews:
        total_rating = sum([r.get("rating", 0) for r in all_reviews])
        avg_rating = round(total_rating / len(all_reviews), 1)
        
        # Update artwork
        await db.artworks.update_one(
            {"_id": artwork_doc["_id"]},
            {"$set": {"rating": avg_rating}}
        )

    return Review(**review_doc)


@router.get("/{artwork_id}", response_model=List[Review])
async def get_reviews_for_artwork(
    artwork_id: str,
    db=Depends(get_db)
):
    """
    Retrieve all reviews associated with a given artwork.
    """
    cursor = db.reviews.find({"artworkId": artwork_id})
    reviews = await cursor.to_list(length=100)
    return [Review(**rev) for rev in reviews]
