"""Conexión con PostgreSQL mediante SQLAlchemy 2.0.

IMPORTANTE: las tablas NO se crean desde aquí (no hay Base.metadata.create_all).
Las crean los scripts SQL de db/init/. Los modelos solo "mapean" esas tablas.
"""
from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings

# pool_pre_ping comprueba la conexión antes de usarla: así el servicio se
# recupera solo después de un reset_local (que corta las conexiones abiertas).
engine = create_engine(settings.database_url, echo=settings.sql_echo, pool_pre_ping=True)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    """Dependencia de FastAPI: abre una sesión por petición y la cierra al terminar."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
