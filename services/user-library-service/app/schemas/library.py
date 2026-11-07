from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.schemas.game import GameSummary, PlatformOut

# Los mismos valores que el CHECK de la tabla library
Status = Literal["WISHLIST", "PLAYING", "COMPLETED", "DROPPED"]


class LibraryCreate(BaseModel):
    game_id: int
    status: Status = "WISHLIST"
    favourite: bool = False
    platform_id: int | None = None


class LibraryUpdate(BaseModel):
    """Todos los campos son opcionales: PATCH solo cambia los que se envían."""

    status: Status | None = None
    favourite: bool | None = None
    platform_id: int | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None


class LibraryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: Status
    favourite: bool
    date_added: datetime
    started_at: datetime | None
    completed_at: datetime | None
    updated_at: datetime
    game: GameSummary
    platform: PlatformOut | None
