from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.deps import CurrentUser, DbSession
from app.models import Game, LibraryEntry, Platform, User
from app.schemas.library import LibraryCreate, LibraryOut, LibraryUpdate, Status

router = APIRouter(prefix="/library", tags=["library"])


def get_own_entry(db: DbSession, user: User, entry_id: int) -> LibraryEntry:
    """Devuelve la entrada SOLO si pertenece al usuario del token.

    Si es de otro usuario respondemos 404 (no 403) para no revelar que existe.
    """
    entry = db.get(LibraryEntry, entry_id)
    if entry is None or entry.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Entrada de biblioteca no encontrada")
    return entry


def check_platform(db: DbSession, platform_id: int | None) -> None:
    if platform_id is not None and db.get(Platform, platform_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plataforma no encontrada")


def apply_status_dates(entry: LibraryEntry, new_status: str, now: datetime) -> None:
    """Rellena las fechas automáticamente al cambiar de estado."""
    if new_status == "PLAYING" and entry.started_at is None:
        entry.started_at = now
    if new_status == "COMPLETED":
        entry.completed_at = now
        if entry.started_at is None:
            entry.started_at = now
    elif entry.completed_at is not None and new_status != "COMPLETED":
        entry.completed_at = None  # ya no está completado


@router.get("", response_model=list[LibraryOut])
def list_library(
    db: DbSession,
    user: CurrentUser,
    # En la URL se llama ?status= (alias); en Python status_filter para no pisar el módulo status
    status_filter: Annotated[Status | None, Query(alias="status")] = None,
    favourite: bool | None = None,
):
    query = select(LibraryEntry).where(LibraryEntry.user_id == user.id)
    if status_filter is not None:
        query = query.where(LibraryEntry.status == status_filter)
    if favourite is not None:
        query = query.where(LibraryEntry.favourite == favourite)
    query = query.order_by(LibraryEntry.updated_at.desc())
    return db.scalars(query).unique().all()


@router.post("", response_model=LibraryOut, status_code=status.HTTP_201_CREATED)
def add_to_library(payload: LibraryCreate, db: DbSession, user: CurrentUser):
    # El juego tiene que existir ya en la tabla games (lo importa el Game Service)
    if db.get(Game, payload.game_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Juego no encontrado")
    check_platform(db, payload.platform_id)

    now = datetime.now()
    entry = LibraryEntry(
        user_id=user.id,
        game_id=payload.game_id,
        status=payload.status,
        favourite=payload.favourite,
        platform_id=payload.platform_id,
    )
    apply_status_dates(entry, payload.status, now)
    db.add(entry)
    try:
        db.commit()
    except IntegrityError:  # UNIQUE (user_id, game_id)
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "El juego ya está en tu biblioteca")
    db.refresh(entry)
    return entry


@router.patch("/{entry_id}", response_model=LibraryOut)
def update_library_entry(entry_id: int, payload: LibraryUpdate, db: DbSession, user: CurrentUser):
    entry = get_own_entry(db, user, entry_id)
    changes = payload.model_dump(exclude_unset=True)  # solo lo que ha enviado el cliente

    # status y favourite no admiten null en la tabla
    for field in ("status", "favourite"):
        if field in changes and changes[field] is None:
            changes.pop(field)

    if "platform_id" in changes:
        check_platform(db, changes["platform_id"])

    now = datetime.now()
    if "status" in changes and changes["status"] != entry.status:
        apply_status_dates(entry, changes["status"], now)

    # Las fechas enviadas a mano tienen prioridad sobre las automáticas
    for field, value in changes.items():
        setattr(entry, field, value)
    entry.updated_at = now

    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_from_library(entry_id: int, db: DbSession, user: CurrentUser):
    entry = get_own_entry(db, user, entry_id)
    db.delete(entry)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
