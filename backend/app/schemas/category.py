from datetime import datetime
from typing import Literal, Optional

from pydantic import Field

from app.schemas.common import APIModel

CategoryKind = Literal["art_form", "style"]
SuggestionStatus = Literal["pending", "approved", "rejected"]


class Category(APIModel):
    """`categories`: art forms (Madhubani, Warli...) and style categories (Abstract, Portraits...)."""

    id: str
    kind: CategoryKind
    name: str
    slug: str
    region: Optional[str] = None  # art forms: "Bihar"
    description: Optional[str] = None
    imageUrl: Optional[str] = None
    order: int = 0
    visible: bool = True
    workCount: int = 0  # live artworks, computed


class CategoryInput(APIModel):
    kind: CategoryKind
    name: str = Field(min_length=1, max_length=60)
    region: Optional[str] = Field(default=None, max_length=80)
    description: Optional[str] = Field(default=None, max_length=400)
    imageUrl: Optional[str] = None
    visible: bool = True


class CategoryUpdate(APIModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=60)
    region: Optional[str] = Field(default=None, max_length=80)
    description: Optional[str] = Field(default=None, max_length=400)
    imageUrl: Optional[str] = None
    visible: Optional[bool] = None


class CategoryReorder(APIModel):
    kind: CategoryKind
    ids: list[str] = Field(min_length=1)


MEDIUMS: list[dict[str, str]] = [
    {"value": "acrylic", "label": "Acrylic"},
    {"value": "oils", "label": "Oils"},
    {"value": "watercolour", "label": "Watercolour"},
    {"value": "charcoal", "label": "Charcoal"},
    {"value": "natural_pigments", "label": "Natural pigments"},
    {"value": "other", "label": "Other"},
]


class MediumOption(APIModel):
    value: str
    label: str


class CategoryList(APIModel):
    """GET /public/categories."""

    artForms: list[Category]
    styles: list[Category]
    mediums: list[MediumOption]


class CategorySuggestionInput(APIModel):
    kind: CategoryKind
    name: str = Field(min_length=1, max_length=60)
    note: Optional[str] = Field(default=None, max_length=400)


class CategorySuggestion(APIModel):
    id: str
    kind: CategoryKind
    name: str
    note: Optional[str] = None
    artistId: str
    artistName: Optional[str] = None
    status: SuggestionStatus = "pending"
    decisionNote: Optional[str] = None
    decidedBy: Optional[str] = None
    decidedAt: Optional[datetime] = None
    createdAt: Optional[datetime] = None
