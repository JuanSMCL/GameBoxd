"""Punto de entrada del User & Library Service.

Arrancar en desarrollo (desde services/user-library-service/):
    uvicorn app.main:app --reload --port 8000
Documentación interactiva (OpenAPI 3): http://localhost:8000/docs
"""
from fastapi import FastAPI, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from app.deps import DbSession
from app.routers import auth, library, ratings, stats, users

app = FastAPI(
    title="GameBoxd - User & Library Service",
    description="Usuarios, autenticación, biblioteca personal, valoraciones y estadísticas.",
    version="0.1.0",
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(library.router)
app.include_router(ratings.router)
app.include_router(stats.router)


@app.get("/health", tags=["health"])
def health(db: DbSession):
    """Comprueba que el servicio está vivo y que llega a la base de datos."""
    try:
        db.execute(text("SELECT 1"))
    except OperationalError:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Base de datos no disponible")
    return {"status": "ok", "database": "ok"}
