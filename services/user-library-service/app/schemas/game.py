from datetime import date

from pydantic import BaseModel, ConfigDict


class GameSummary(BaseModel):
    """Datos básicos del juego que se devuelven junto a la biblioteca y las valoraciones."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    igdb_id: int
    title: str
    cover_url: str | None
    release_date: date | None


class PlatformOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
