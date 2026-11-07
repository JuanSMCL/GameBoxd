"""Tablas del catálogo.

Son PROPIEDAD del Game Service: este servicio solo las LEE (para devolver
los datos del juego junto a la biblioteca y para las estadísticas).
Nunca insertes ni modifiques juegos desde aquí.
"""
from datetime import date, datetime

from sqlalchemy import BigInteger, Column, ForeignKey, String, Table, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

game_genres = Table(
    "game_genres",
    Base.metadata,
    Column("game_id", BigInteger, ForeignKey("games.id", ondelete="CASCADE"), primary_key=True),
    Column("genre_id", BigInteger, ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True),
)

game_platforms = Table(
    "game_platforms",
    Base.metadata,
    Column("game_id", BigInteger, ForeignKey("games.id", ondelete="CASCADE"), primary_key=True),
    Column("platform_id", BigInteger, ForeignKey("platforms.id", ondelete="CASCADE"), primary_key=True),
)


class Genre(Base):
    __tablename__ = "genres"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    igdb_id: Mapped[int] = mapped_column(BigInteger, unique=True)
    name: Mapped[str] = mapped_column(String(100))


class Platform(Base):
    __tablename__ = "platforms"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    igdb_id: Mapped[int] = mapped_column(BigInteger, unique=True)
    name: Mapped[str] = mapped_column(String(100))


class Game(Base):
    __tablename__ = "games"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    igdb_id: Mapped[int] = mapped_column(BigInteger, unique=True)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    release_date: Mapped[date | None]
    cover_url: Mapped[str | None] = mapped_column(String(500))
    last_synced_at: Mapped[datetime | None]

    genres: Mapped[list[Genre]] = relationship(secondary=game_genres)
    platforms: Mapped[list[Platform]] = relationship(secondary=game_platforms)
