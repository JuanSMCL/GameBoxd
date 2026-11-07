"""Modelos SQLAlchemy: una clase por tabla.

Se importan todos aquí para que SQLAlchemy conozca todas las tablas antes de
resolver las relaciones entre ellas.
"""
from app.models.game import Game, Genre, Platform, game_genres, game_platforms
from app.models.library import LibraryEntry
from app.models.rating import Rating
from app.models.user import User

__all__ = [
    "Game", "Genre", "Platform", "game_genres", "game_platforms",
    "LibraryEntry", "Rating", "User",
]
