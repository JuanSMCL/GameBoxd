from pydantic import BaseModel


class NameCount(BaseModel):
    name: str
    count: int


class MonthCount(BaseModel):
    month: str  # formato YYYY-MM
    count: int


class StatsOut(BaseModel):
    total_games: int
    by_status: dict[str, int]
    favourites: int
    ratings_count: int
    average_score: float | None
    top_genres: list[NameCount]
    by_platform: list[NameCount]
    completed_per_month: list[MonthCount]
