from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, String, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models.game import Game, Platform


class LibraryEntry(Base):
    __tablename__ = "library"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"))
    game_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("games.id", ondelete="CASCADE"))
    platform_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("platforms.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(String(20), server_default="WISHLIST")
    favourite: Mapped[bool] = mapped_column(server_default=text("false"))
    date_added: Mapped[datetime] = mapped_column(server_default=func.now())
    started_at: Mapped[datetime | None]
    completed_at: Mapped[datetime | None]
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())

    # lazy="joined": al cargar una entrada se trae el juego en la misma consulta
    game: Mapped[Game] = relationship(lazy="joined")
    platform: Mapped[Platform | None] = relationship(lazy="joined")
