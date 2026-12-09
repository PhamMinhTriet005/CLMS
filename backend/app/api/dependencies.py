"""FastAPI authentication and step-up MFA dependencies."""

import jwt
from fastapi import Depends, Header
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import ApiError
from app.core.security import decode_access_token, decode_mfa_token
from app.db.models import ParentAccount, ParentMfaFactor
from app.db.session import get_db

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_parent(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> ParentAccount:
    """Authenticate and return the active `ParentAccount` from the Bearer JWT."""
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


def require_mfa_for_sensitive_action(
    parent: ParentAccount = Depends(get_current_parent),
    x_mfa_token: str | None = Header(default=None, alias="X-MFA-Token"),
    db: Session = Depends(get_db),
) -> None:
    """Enforce step-up TOTP MFA on sensitive safe-zone mutations when enabled.

    When `settings.enforce_mfa_for_zones` is `False` (the default for local
    demo/development workflows), this check is a no-op unless explicitly enabled.
    """
    if not settings.enforce_mfa_for_zones:
        return

    active_factor = db.scalar(
        select(ParentMfaFactor).where(
            ParentMfaFactor.parent_id == parent.parent_id,
            ParentMfaFactor.factor_status == "ACTIVE",
        )
    )
    if active_factor is None:
        raise ApiError(
            403,
            "MFA_ENROLLMENT_REQUIRED",
            "Enroll and activate an authenticator app before modifying safe zones",
        )

    if not x_mfa_token:
        raise ApiError(
            403,
            "MFA_REQUIRED",
            "Step-up MFA verification is required for safe-zone changes",
            details={"factorType": active_factor.factor_type},
        )

    try:
        payload = decode_mfa_token(x_mfa_token)
    except jwt.PyJWTError as exc:
        raise ApiError(
            403,
            "MFA_REQUIRED",
            "The MFA verification token is invalid or expired",
            details={"factorType": active_factor.factor_type},
        ) from exc

    if payload.get("sub") != parent.parent_id:
        raise ApiError(403, "MFA_REQUIRED", "The MFA token does not match the active parent")
