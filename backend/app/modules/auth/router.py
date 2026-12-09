"""Authentication, profile management, and TOTP MFA endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent
from app.db.models import ParentAccount
from app.db.session import get_db
from app.modules.auth.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    MfaRevokeRequest,
    MfaStatusResponse,
    MfaTokenResponse,
    MfaVerifyRequest,
    ParentResponse,
    ParentUpdateRequest,
    RegisterRequest,
    TokenResponse,
    TotpActivateRequest,
    TotpEnrollRequest,
    TotpEnrollResponse,
)
from app.modules.auth.service import (
    activate_totp_factor,
    authenticate_parent,
    change_parent_password,
    enroll_totp_factor,
    get_mfa_status,
    register_parent,
    revoke_mfa_factor,
    update_parent_profile,
    verify_mfa_code,
)
from app.shared.schemas import DataResponse, MessageResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=DataResponse[ParentResponse],
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest, db: Session = Depends(get_db)
) -> DataResponse[ParentResponse]:
    """Register a new parent account."""
    return DataResponse(data=register_parent(db, payload))


@router.post("/login", response_model=DataResponse[TokenResponse])
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> DataResponse[TokenResponse]:
    """Authenticate a parent account and return a Bearer JWT."""
    return DataResponse(data=authenticate_parent(db, payload))


@router.get("/me", response_model=DataResponse[ParentResponse])
def me(parent: ParentAccount = Depends(get_current_parent)) -> DataResponse[ParentResponse]:
    """Return the authenticated parent's profile."""
    return DataResponse(data=parent)


@router.patch("/me", response_model=DataResponse[ParentResponse])
def update_me(
    payload: ParentUpdateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[ParentResponse]:
    """Update editable fields on the authenticated parent's profile."""
    return DataResponse(data=update_parent_profile(db, parent, payload))


@router.post("/change-password", response_model=DataResponse[MessageResponse])
def change_password(
    payload: ChangePasswordRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MessageResponse]:
    """Change the authenticated parent's password."""
    change_parent_password(db, parent, payload)
    return DataResponse(data=MessageResponse(message="Password updated"))


@router.get("/mfa/status", response_model=DataResponse[MfaStatusResponse])
def mfa_status(
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MfaStatusResponse]:
    """Return the parent's MFA enrollment status and zone-enforcement flag."""
    return DataResponse(data=get_mfa_status(db, parent))


@router.post(
    "/mfa/totp/enroll",
    response_model=DataResponse[TotpEnrollResponse],
    status_code=status.HTTP_201_CREATED,
)
def enroll_totp(
    payload: TotpEnrollRequest | None = None,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[TotpEnrollResponse]:
    """Start TOTP authenticator enrollment and return provisioning secret + URI."""
    label = payload.label if payload else "Authenticator App"
    return DataResponse(data=enroll_totp_factor(db, parent, label))


@router.post("/mfa/totp/activate", response_model=DataResponse[MfaTokenResponse])
def activate_totp(
    payload: TotpActivateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MfaTokenResponse]:
    """Verify the first 6-digit TOTP code and activate the factor."""
    return DataResponse(data=activate_totp_factor(db, parent, payload))


@router.post("/mfa/verify", response_model=DataResponse[MfaTokenResponse])
def verify_mfa(
    payload: MfaVerifyRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MfaTokenResponse]:
    """Verify a 6-digit TOTP code and issue a step-up `X-MFA-Token`."""
    return DataResponse(data=verify_mfa_code(db, parent, payload.code))


@router.delete("/mfa/{factor_id}", response_model=DataResponse[MessageResponse])
def delete_mfa_factor(
    factor_id: str,
    payload: MfaRevokeRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MessageResponse]:
    """Revoke an enrolled TOTP factor."""
    revoke_mfa_factor(db, parent, factor_id, payload)
    return DataResponse(data=MessageResponse(message="MFA factor revoked"))
