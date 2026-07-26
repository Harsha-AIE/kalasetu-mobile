from typing import Optional, Literal
from pydantic import BaseModel, Field, ConfigDict


class ArtworkBase(BaseModel):
    title: str
    medium: str
    dimensions: str
    price: float
    status: Literal["live", "draft", "edit_required"] = "draft"
    image: str
    images: Optional[list[str]] = Field(default_factory=list)
    description: str
    category: str
    authentic: bool = True
    inStock: bool = True


class ArtworkCreate(ArtworkBase):
    pass


class Artwork(ArtworkBase):
    id: str = Field(default="art-default")
    artistId: str
    artistName: str
    viewsDaily: int = 0
    rating: Optional[float] = 0
    sales: int = 0

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        extra="ignore"
    )


class SuggestedCategoryBase(BaseModel):
    name: str
    requirements: str


class SuggestedCategoryCreate(SuggestedCategoryBase):
    pass


class SuggestedCategory(SuggestedCategoryBase):
    id: str = Field(default="cat-default")
    artistId: str
    status: Literal["pending", "approved", "rejected"] = "pending"

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        extra="ignore"
    )
