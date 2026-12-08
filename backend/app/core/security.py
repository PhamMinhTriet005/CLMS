from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

from app.core.config import settings

_password_hasher = PasswordHasher()
_algorithm = "HS256"


def hash_secret(secret: str) -> str:
    return _password_hasher.hash(secret)


def verify_secret(secret: str, encoded_hash: str) -> bool:
    try:
        return _password_hasher.verify(encoded_hash, secret)
    except (InvalidHashError, VerifyMismatchError):
        return False


def create_access_token(subject: str) -> tuple[str, int]:
    now = datetime.now(UTC)
    expires_at = now + timedelta(minutes=settings.access_token_minutes)
    payload = {
        "sub": subject,
        "type": "access",
        "iat": now,
        "exp": expires_at,
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm=_algorithm)
    return token, settings.access_token_minutes * 60


def decode_access_token(token: str) -> dict[str, Any]:
    payload = jwt.decode(token, settings.jwt_secret, algorithms=[_algorithm])
    if payload.get("type") != "access" or not payload.get("sub"):
        raise jwt.InvalidTokenError("Invalid token type or subject")
    return payload
