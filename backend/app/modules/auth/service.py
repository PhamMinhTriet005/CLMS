"""Authentication, profile management, and TOTP MFA service logic."""

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_security_audit
from app.core.config import settings
from app.core.errors import ApiError
from app.core.security import (
    build_totp_uri,
    create_access_token,
    create_mfa_token,
    decrypt_mfa_secret,
    encrypt_mfa_secret,
    generate_totp_secret,
    hash_secret,
    verify_secret,
    verify_totp_code,
)
from app.db.models import ParentAccount, ParentMfaFactor
from app.modules.auth.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    MfaFactorSummary,
    MfaRevokeRequest,
    MfaStatusResponse,
    MfaTokenResponse,
    ParentUpdateRequest,
    RegisterRequest,
    TokenResponse,
    TotpActivateRequest,
    TotpEnrollResponse,
)
from app.shared.time import utc_now_for_db


def register_parent(db: Session, payload: RegisterRequest) -> ParentAccount:
    """Create a new active parent account with an Argon2id password hash."""
    existing = db.scalar(select(ParentAccount).where(ParentAccount.username == payload.username))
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
    """Verify parent credentials and issue an access JWT."""
    parent = db.scalar(select(ParentAccount).where(ParentAccount.username == payload.username))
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


def update_parent_profile(
    db: Session, parent: ParentAccount, payload: ParentUpdateRequest
) -> ParentAccount:
    """Update editable fields on the authenticated parent profile."""
    changes = payload.model_dump(exclude_unset=True)
    if "email" in changes:
        parent.email = str(changes["email"]) if changes["email"] else None
    if "full_name" in changes and changes["full_name"] is not None:
        parent.full_name = changes["full_name"]
    if "phone_number" in changes:
        parent.phone_number = changes["phone_number"]
    db.commit()
    db.refresh(parent)
    return parent


def change_parent_password(
    db: Session, parent: ParentAccount, payload: ChangePasswordRequest
) -> None:
    """Rotate the parent's password after verifying their current password."""
    if not verify_secret(payload.current_password, parent.password_hash):
        raise ApiError(401, "INVALID_CREDENTIALS", "Current password is incorrect")
    parent.password_hash = hash_secret(payload.new_password)
    record_security_audit(
        db,
        "PASSWORD_CHANGED",
        "PARENT_ACCOUNT",
        parent_id=parent.parent_id,
        resource_id=parent.parent_id,
    )
    db.commit()


def get_mfa_status(db: Session, parent: ParentAccount) -> MfaStatusResponse:
    """Return the parent's MFA factors and zone-enforcement policy flag."""
    factors = list(
        db.scalars(
            select(ParentMfaFactor)
            .where(
                ParentMfaFactor.parent_id == parent.parent_id,
                ParentMfaFactor.factor_status != "REVOKED",
            )
            .order_by(ParentMfaFactor.created_at.desc())
        )
    )
    mfa_enabled = any(factor.factor_status == "ACTIVE" for factor in factors)
    return MfaStatusResponse(
        mfaEnabled=mfa_enabled,
        enforceForZones=settings.enforce_mfa_for_zones,
        factors=[MfaFactorSummary.model_validate(item) for item in factors],
    )


def enroll_totp_factor(db: Session, parent: ParentAccount, label: str) -> TotpEnrollResponse:
    """Create a pending TOTP factor with an encrypted secret and provisioning URI."""
    existing_active = db.scalar(
        select(ParentMfaFactor).where(
            ParentMfaFactor.parent_id == parent.parent_id,
            ParentMfaFactor.factor_type == "TOTP",
            ParentMfaFactor.factor_status == "ACTIVE",
        )
    )
    if existing_active is not None:
        raise ApiError(409, "MFA_ALREADY_ACTIVE", "An active TOTP factor is already enrolled")

    now = utc_now_for_db()
    pending_factors = db.scalars(
        select(ParentMfaFactor).where(
            ParentMfaFactor.parent_id == parent.parent_id,
            ParentMfaFactor.factor_type == "TOTP",
            ParentMfaFactor.factor_status == "PENDING",
        )
    )
    for stale in pending_factors:
        stale.factor_status = "REVOKED"
        stale.revoked_at = now

    secret = generate_totp_secret()
    factor = ParentMfaFactor(
        parent_id=parent.parent_id,
        factor_type="TOTP",
        factor_label=label.strip(),
        factor_status="PENDING",
        secret_ciphertext=encrypt_mfa_secret(secret),
    )
    db.add(factor)
    record_security_audit(
        db,
        "MFA_ENROLL_STARTED",
        "MFA_FACTOR",
        parent_id=parent.parent_id,
        resource_id=factor.mfa_factor_id,
    )
    db.commit()
    db.refresh(factor)

    account_label = parent.email or parent.username
    return TotpEnrollResponse(
        factorId=factor.mfa_factor_id,
        secret=secret,
        provisioningUri=build_totp_uri(secret, account_label, issuer="CLMS"),
        issuer="CLMS",
        label=factor.factor_label or "Authenticator App",
    )


def activate_totp_factor(
    db: Session, parent: ParentAccount, payload: TotpActivateRequest
) -> MfaTokenResponse:
    """Activate a pending TOTP factor after verifying a live 6-digit code."""
    factor = db.get(ParentMfaFactor, payload.factor_id)
    if (
        factor is None
        or factor.parent_id != parent.parent_id
        or factor.factor_type != "TOTP"
        or factor.factor_status != "PENDING"
        or factor.secret_ciphertext is None
    ):
        raise ApiError(404, "MFA_FACTOR_NOT_FOUND", "Pending TOTP factor was not found")

    secret = decrypt_mfa_secret(factor.secret_ciphertext)
    if not verify_totp_code(secret, payload.code):
        raise ApiError(401, "INVALID_MFA_CODE", "The verification code is invalid or expired")

    now = utc_now_for_db()
    factor.factor_status = "ACTIVE"
    factor.activated_at = now
    factor.last_used_at = now
    record_security_audit(
        db,
        "MFA_ACTIVATED",
        "MFA_FACTOR",
        parent_id=parent.parent_id,
        resource_id=factor.mfa_factor_id,
    )
    db.commit()
    db.refresh(factor)

    mfa_token, expires_in = create_mfa_token(parent.parent_id)
    return MfaTokenResponse(
        mfaToken=mfa_token,
        expiresIn=expires_in,
        factor=MfaFactorSummary.model_validate(factor),
    )


def verify_mfa_code(db: Session, parent: ParentAccount, code: str) -> MfaTokenResponse:
    """Verify a 6-digit TOTP code against the parent's active factor."""
    factor = db.scalar(
        select(ParentMfaFactor).where(
            ParentMfaFactor.parent_id == parent.parent_id,
            ParentMfaFactor.factor_type == "TOTP",
            ParentMfaFactor.factor_status == "ACTIVE",
        )
    )
    if factor is None or factor.secret_ciphertext is None:
        raise ApiError(404, "MFA_NOT_ENROLLED", "No active TOTP factor is enrolled")

    secret = decrypt_mfa_secret(factor.secret_ciphertext)
    if not verify_totp_code(secret, code):
        raise ApiError(401, "INVALID_MFA_CODE", "The verification code is invalid or expired")

    factor.last_used_at = utc_now_for_db()
    record_security_audit(
        db,
        "MFA_VERIFIED",
        "MFA_FACTOR",
        parent_id=parent.parent_id,
        resource_id=factor.mfa_factor_id,
    )
    db.commit()
    db.refresh(factor)

    mfa_token, expires_in = create_mfa_token(parent.parent_id)
    return MfaTokenResponse(
        mfaToken=mfa_token,
        expiresIn=expires_in,
        factor=MfaFactorSummary.model_validate(factor),
    )


def revoke_mfa_factor(
    db: Session, parent: ParentAccount, factor_id: str, payload: MfaRevokeRequest
) -> None:
    """Revoke an active TOTP factor after verifying password and current TOTP code."""
    if not verify_secret(payload.password, parent.password_hash):
        raise ApiError(401, "INVALID_CREDENTIALS", "The parent password is incorrect")

    factor = db.get(ParentMfaFactor, factor_id)
    if factor is None or factor.parent_id != parent.parent_id or factor.factor_status == "REVOKED":
        raise ApiError(404, "MFA_FACTOR_NOT_FOUND", "MFA factor was not found")

    if factor.factor_status == "ACTIVE" and (
        factor.secret_ciphertext is None
        or not verify_totp_code(decrypt_mfa_secret(factor.secret_ciphertext), payload.code)
    ):
        raise ApiError(401, "INVALID_MFA_CODE", "The verification code is invalid or expired")

    factor.factor_status = "REVOKED"
    factor.revoked_at = utc_now_for_db()
    record_security_audit(
        db,
        "MFA_REVOKED",
        "MFA_FACTOR",
        parent_id=parent.parent_id,
        resource_id=factor.mfa_factor_id,
    )
    db.commit()
