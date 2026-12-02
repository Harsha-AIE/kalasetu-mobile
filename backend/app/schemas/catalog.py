"""Public artist schemas. These never carry phone, email, address or bank details."""

from datetime import datetime
from typing import Optional

from app.schemas.common import APIModel
from app.schemas.user import ArtistStats


class ArtistCard(APIModel):
    """Artist list card (C2 "Newly verified artists", W1 spotlight, Discover "Artists" tab)."""

    id: str
    slug: str
    name: str
    avatarUrl: Optional[str] = None
    artForm: Optional[str] = None
    artFormStyle: Optional[str] = None
    village: Optional[str] = None
    state: Optional[str] = None
    practisingSince: Optional[int] = None
    verified: bool = True
    stats: ArtistStats = ArtistStats()
    featured: bool = False
    sponsored: bool = False


class ArtistPassport(ArtistCard):
    """Artist Passport (C4, C5, W4, W5)."""

    district: Optional[str] = None
    lineage: Optional[str] = None
    guruName: Optional[str] = None
    yearsPractising: Optional[int] = None
    languages: list[str] = []
    bio: Optional[str] = None
    quote: Optional[str] = None
    coverUrl: Optional[str] = None
    awards: list[str] = []
    verifiedAt: Optional[datetime] = None
