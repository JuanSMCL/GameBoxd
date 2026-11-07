from datetime import datetime

from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.deps import CurrentUser, DbSession
from app.models import Game, Rating, User
from app.schemas.rating import (
    GameRatingItem, GameRatingsOut, RatingCreate, RatingOut, RatingUpdate,
)

router = APIRouter(tags=["ratings"])


def get_own_rating(db: DbSession, user: User, rating_id: int) -> Rating:
    rating = db.get(Rating, rating_id)
    if rating is None or rating.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Valoración no encontrada")
    return rating


@router.get("/ratings/me", response_model=list[RatingOut])
def my_ratings(db: DbSession, user: CurrentUser):
    query = select(Rating).where(Rating.user_id == user.id).order_by(Rating.updated_at.desc())
    return db.scalars(query).unique().all()


@router.get("/games/{game_id}/ratings", response_model=GameRatingsOut)
def game_ratings(game_id: int, db: DbSession):
    """Reseñas públicas de un juego y su media. No necesita estar autenticado."""
    if db.get(Game, game_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Juego no encontrado")

    average, count = db.execute(
        select(func.avg(Rating.score), func.count(Rating.id)).where(Rating.game_id == game_id)
    ).one()
    ratings = db.scalars(
        select(Rating).where(Rating.game_id == game_id).order_by(Rating.created_at.desc())
    ).unique().all()

    return GameRatingsOut(
        game_id=game_id,
        average=round(float(average), 2) if average is not None else None,
        count=count,
        ratings=[
            GameRatingItem(
                id=r.id, username=r.user.username, score=float(r.score),
                review=r.review, created_at=r.created_at,
            )
            for r in ratings
        ],
    )


@router.post("/ratings", response_model=RatingOut, status_code=status.HTTP_201_CREATED)
def create_rating(payload: RatingCreate, db: DbSession, user: CurrentUser):
    if db.get(Game, payload.game_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Juego no encontrado")

    rating = Rating(user_id=user.id, game_id=payload.game_id, score=payload.score, review=payload.review)
    db.add(rating)
    try:
        db.commit()
    except IntegrityError:  # UNIQUE (user_id, game_id)
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Ya has valorado este juego; edita tu valoración"
        )
    db.refresh(rating)
    return rating


@router.patch("/ratings/{rating_id}", response_model=RatingOut)
def update_rating(rating_id: int, payload: RatingUpdate, db: DbSession, user: CurrentUser):
    rating = get_own_rating(db, user, rating_id)
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("score", 0) is None:  # score no admite null; review sí (borra la reseña)
        changes.pop("score")

    for field, value in changes.items():
        setattr(rating, field, value)
    rating.updated_at = datetime.now()

    db.commit()
    db.refresh(rating)
    return rating


@router.delete("/ratings/{rating_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rating(rating_id: int, db: DbSession, user: CurrentUser):
    rating = get_own_rating(db, user, rating_id)
    db.delete(rating)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
