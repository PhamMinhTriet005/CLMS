import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.security import decode_access_token
from app.db.models import ParentAccount
from app.db.session import get_db

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_parent(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> ParentAccount:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise ApiError(401, "AUTHENTICATION_REQUIRED", "A Bearer access token is required")

    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.PyJWTError as exc:
        raise ApiError(
            401, "INVALID_ACCESS_TOKEN", "The access token is invalid or expired"
        ) from exc

    parent = db.get(ParentAccount, payload["sub"])
    if parent is None or parent.account_status != "ACTIVE":
        raise ApiError(401, "ACCOUNT_UNAVAILABLE", "The parent account is not active")
    return parent
