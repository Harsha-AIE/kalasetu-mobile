from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict
from app.models.base import PyObjectId


class ReviewBase(BaseModel):
    artworkId: str
    artworkTitle: str
    artistName: str
    rating: int = Field(..., ge=1, le=5)
    comment: str
    imageUris: Optional[List[str]] = None


class ReviewCreate(ReviewBase):
    pass


class Review(ReviewBase):
    id: PyObjectId = Field(alias="_id", default=None)
    createdAt: str

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True
    )
