from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError

from app.core.security import create_access_token, hash_password, verify_password
from app.deps import DbSession
from app.models import User
from app.schemas.user import Token, UserCreate, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: DbSession):
    email = payload.email.lower()
    exists = db.scalar(
        select(User).where(or_(User.username == payload.username, User.email == email))
    )
    if exists:
        raise HTTPException(status.HTTP_409_CONFLICT, "El usuario o el email ya están registrados")

    user = User(username=payload.username, email=email, password=hash_password(payload.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # dos registros simultáneos con el mismo nombre
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "El usuario o el email ya están registrados")
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], db: DbSession):
    """Login con formulario (username + password). En 'username' vale el nombre o el email."""
    user = db.scalar(
        select(User).where(or_(User.username == form.username, User.email == form.username.lower()))
    )
    if user is None or not verify_password(form.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return Token(access_token=create_access_token(user.id))
