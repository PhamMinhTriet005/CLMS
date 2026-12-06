from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.security import create_access_token, hash_secret, verify_secret
from app.db.models import ParentAccount
from app.modules.auth.schemas import LoginRequest, RegisterRequest, TokenResponse


def register_parent(db: Session, payload: RegisterRequest) -> ParentAccount:
    existing = db.scalar(
        select(ParentAccount).where(func.lower(ParentAccount.username) == payload.username)
    )
    if existing is not None:
        raise ApiError(409, "USERNAME_ALREADY_EXISTS", "The username is already registered")

    parent = ParentAccount(
        username=payload.username,
        password_hash=hash_secret(payload.password),
        email=str(payload.email) if payload.email else None,
        full_name=payload.full_name,
        phone_number=payload.phone_number,
    )
    db.add(parent)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ApiError(
            409, "ACCOUNT_CONFLICT", "The parent account conflicts with existing data"
        ) from exc
    db.refresh(parent)
    return parent


def authenticate_parent(db: Session, payload: LoginRequest) -> TokenResponse:
    parent = db.scalar(
        select(ParentAccount).where(func.lower(ParentAccount.username) == payload.username)
    )
    if parent is None or not verify_secret(payload.password, parent.password_hash):
        raise ApiError(401, "INVALID_CREDENTIALS", "The username or password is incorrect")
    if parent.account_status != "ACTIVE":
        raise ApiError(403, "ACCOUNT_NOT_ACTIVE", "The parent account is not active")

    token, expires_in = create_access_token(parent.parent_id)
    return TokenResponse(
        accessToken=token,
        tokenType="bearer",
        expiresIn=expires_in,
        parent=parent,
    )
