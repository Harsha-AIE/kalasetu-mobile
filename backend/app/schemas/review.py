"""Reviews (Ghar Mein Kala), Dhanyavaad notes, wishlist, follows and Kala Katha story chapters."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import Field

from app.schemas.artwork import ArtworkCard
from app.schemas.catalog import ArtistCard
from app.schemas.common import APIModel, Rupees

ReviewStatus = Literal["visible", "hidden"]


class Review(APIModel):
    """Buyers appear as first name + city only, everywhere outside the admin."""

    id: str
    orderId: Optional[str] = None  # omitted in public views
    artworkId: str
    artworkTitle: str
    artworkImageUrl: Optional[str] = None
    artistId: str
    artistName: str
    buyerFirstName: str
    buyerCity: str
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = None
    homePhotoUrl: Optional[str] = None  # Ghar Mein Kala photo
    thankYouNote: Optional[str] = None  # Dhanyavaad Note, relayed by KalaSetu
    artistThanks: Optional[str] = None  # artist's thanks back, relayed by KalaSetu
    verifiedPurchase: bool = True
    status: ReviewStatus = "visible"
    createdAt: datetime


class ReviewInput(APIModel):
    """POST /consumer/reviews (C12). Allowed once per delivered/completed order."""

    orderId: str
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=2000)
    homePhotoUrl: Optional[str] = None
    thankYouNote: Optional[str] = Field(default=None, max_length=1000)


class ThanksInput(APIModel):
    message: str = Field(min_length=1, max_length=1000)


class ReviewSummary(APIModel):
    average: float = 0
    count: int = 0
    distribution: dict[str, int] = {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0}


class ReviewList(APIModel):
    summary: ReviewSummary
    items: list[Review]


class ArtistReviewsView(ReviewList):
    """GET /artist/reviews (A12): reviews plus Dhanyavaad Notes received."""

    thankYouNotes: list[Review] = []


class ReviewModeration(APIModel):
    status: ReviewStatus


class WishlistItem(APIModel):
    artwork: ArtworkCard
    savedAt: datetime
    priceAtSave: Optional[Rupees] = None
    priceDropped: bool = False


class WishlistView(APIModel):
    """GET /consumer/wishlist (C6)."""

    items: list[WishlistItem]
    priceDrops: int = 0


class FollowItem(APIModel):
    artist: ArtistCard
    followedAt: datetime


# ---- Kala Katha story (A-SIG1): text only, four chapters ----------------------------------

StoryChapterKey = Literal["roots", "guru", "process", "signature"]
STORY_CHAPTERS: tuple[tuple[str, str, str], ...] = (
    ("roots", "Roots", "Where did your art begin?"),
    ("guru", "Guru", "Who taught you to paint?"),
    ("process", "Process", "How do you make a piece, step by step?"),
    ("signature", "Signature piece", "Which work are you proudest of, and why?"),
)


class StoryChapter(APIModel):
    key: StoryChapterKey
    order: int
    title: str
    prompt: str
    body: Optional[str] = None
    guruName: Optional[str] = None  # guru chapter
    artworkId: Optional[str] = None  # signature chapter
    photos: list[str] = []
    status: Literal["empty", "draft", "published"] = "empty"
    updatedAt: Optional[datetime] = None


class Story(APIModel):
    chapters: list[StoryChapter]
    chaptersDone: int = 0  # published chapters
    progressPercent: int = 0


class StoryChapterInput(APIModel):
    title: Optional[str] = Field(default=None, max_length=80)
    body: str = Field(min_length=1, max_length=4000)
    guruName: Optional[str] = Field(default=None, max_length=80)
    artworkId: Optional[str] = None
    photos: list[str] = Field(default=[], max_length=6)
    publish: bool = True
