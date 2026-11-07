"""Estadísticas del usuario.

Se escriben en SQL "a mano" (text) porque son agregaciones: así se leen igual
que las consultas que pruebas en la consola de PyCharm/DBeaver.
Los parámetros van siempre como :uid (nunca concatenados) para evitar inyección SQL.
"""
from fastapi import APIRouter
from sqlalchemy import text

from app.deps import CurrentUser, DbSession
from app.schemas.stats import MonthCount, NameCount, StatsOut

router = APIRouter(prefix="/stats", tags=["stats"])

SQL_BY_STATUS = text("""
    SELECT status, COUNT(*) AS count
    FROM library
    WHERE user_id = :uid
    GROUP BY status
""")

SQL_FAVOURITES = text("""
    SELECT COUNT(*) FILTER (WHERE favourite) AS favourites
    FROM library
    WHERE user_id = :uid
""")

SQL_RATINGS = text("""
    SELECT ROUND(AVG(score), 2) AS average, COUNT(*) AS count
    FROM ratings
    WHERE user_id = :uid
""")

# "Jugados" = cualquier estado menos WISHLIST
SQL_TOP_GENRES = text("""
    SELECT g.name, COUNT(*) AS count
    FROM library l
    JOIN game_genres gg ON gg.game_id = l.game_id
    JOIN genres g       ON g.id = gg.genre_id
    WHERE l.user_id = :uid AND l.status <> 'WISHLIST'
    GROUP BY g.name
    ORDER BY count DESC, g.name
    LIMIT 5
""")

# Plataforma en la que juega el usuario (library.platform_id)
SQL_BY_PLATFORM = text("""
    SELECT COALESCE(p.name, 'Sin especificar') AS name, COUNT(*) AS count
    FROM library l
    LEFT JOIN platforms p ON p.id = l.platform_id
    WHERE l.user_id = :uid
    GROUP BY 1
    ORDER BY count DESC, name
""")

SQL_COMPLETED_PER_MONTH = text("""
    SELECT to_char(date_trunc('month', completed_at), 'YYYY-MM') AS month, COUNT(*) AS count
    FROM library
    WHERE user_id = :uid AND status = 'COMPLETED' AND completed_at IS NOT NULL
    GROUP BY 1
    ORDER BY 1
""")


@router.get("/me", response_model=StatsOut)
def my_stats(db: DbSession, user: CurrentUser):
    params = {"uid": user.id}

    by_status = {s: 0 for s in ("WISHLIST", "PLAYING", "COMPLETED", "DROPPED")}
    for row in db.execute(SQL_BY_STATUS, params):
        by_status[row.status] = row.count

    favourites = db.execute(SQL_FAVOURITES, params).scalar_one()
    ratings = db.execute(SQL_RATINGS, params).one()

    return StatsOut(
        total_games=sum(by_status.values()),
        by_status=by_status,
        favourites=favourites,
        ratings_count=ratings.count,
        average_score=float(ratings.average) if ratings.average is not None else None,
        top_genres=[NameCount(name=r.name, count=r.count) for r in db.execute(SQL_TOP_GENRES, params)],
        by_platform=[NameCount(name=r.name, count=r.count) for r in db.execute(SQL_BY_PLATFORM, params)],
        completed_per_month=[
            MonthCount(month=r.month, count=r.count) for r in db.execute(SQL_COMPLETED_PER_MONTH, params)
        ],
    )
