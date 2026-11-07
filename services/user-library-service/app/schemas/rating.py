from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.game import GameSummary

# De 0.5 a 5.0 en saltos de 0.5 (estilo Letterboxd), igual que el CHECK de la tabla
Score = Annotated[float, Field(ge=0.5, le=5.0, multiple_of=0.5)]


class RatingCreate(BaseModel):
    game_id: int
    score: Score
    review: str | None = Field(default=None, max_length=5000)


class RatingUpdate(BaseModel):
    score: Score | None = None
    review: str | None = Field(default=None, max_length=5000)


class RatingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    score: float
    review: str | None
    created_at: datetime
    updated_at: datetime
    game: GameSummary


class GameRatingItem(BaseModel):
    id: int
    username: str
    score: float
    review: str | None
    created_at: datetime


class GameRatingsOut(BaseModel):
    game_id: int
    average: float | None
    count: int
    ratings: list[GameRatingItem]
