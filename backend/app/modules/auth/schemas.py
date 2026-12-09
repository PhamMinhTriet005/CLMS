"""Pydantic schemas for parent authentication, profile updates, and TOTP MFA."""

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.shared.time import OptionalUtcDatetime, UtcDatetime


class RegisterRequest(BaseModel):
    """Parent account registration payload."""

    username: str = Field(min_length=3, max_length=64, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)
    email: EmailStr | None = None
    full_name: str = Field(alias="fullName", min_length=1, max_length=160)
    phone_number: str | None = Field(default=None, alias="phoneNumber", max_length=32)

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        """Trim and lowercase the username."""
        return value.strip().lower()

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        """Collapse repeated whitespace in full name."""
        return " ".join(value.split())


class LoginRequest(BaseModel):
    """Parent login credentials."""

    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        """Trim and lowercase the login username."""
        return value.strip().lower()


class ParentUpdateRequest(BaseModel):
    """Editable fields on the signed-in parent profile."""

    email: EmailStr | None = None
    full_name: str | None = Field(default=None, alias="fullName", min_length=1, max_length=160)
    phone_number: str | None = Field(default=None, alias="phoneNumber", max_length=32)

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str | None) -> str | None:
        """Collapse repeated whitespace when full name is provided."""
        return " ".join(value.split()) if value else value

    @model_validator(mode="after")
    def require_at_least_one_field(self) -> "ParentUpdateRequest":
        """Ensure at least one profile field is present in the PATCH payload."""
        if not self.model_fields_set:
            raise ValueError("At least one profile field must be provided")
        return self


class ChangePasswordRequest(BaseModel):
    """Password rotation payload requiring the current password."""

    current_password: str = Field(alias="currentPassword", min_length=1, max_length=128)
    new_password: str = Field(alias="newPassword", min_length=8, max_length=128)


class ParentResponse(BaseModel):
    """Serialized parent account response."""

    parent_id: str = Field(alias="parentId")
    username: str
    email: str | None
    full_name: str = Field(alias="fullName")
    phone_number: str | None = Field(alias="phoneNumber")
    account_status: str = Field(alias="accountStatus")
    created_at: UtcDatetime = Field(alias="createdAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class TokenResponse(BaseModel):
    """Bearer access token returned on login."""

    access_token: str = Field(alias="accessToken")
    token_type: str = Field(default="bearer", alias="tokenType")
    expires_in: int = Field(alias="expiresIn")
    parent: ParentResponse

    model_config = ConfigDict(populate_by_name=True)


class MfaFactorSummary(BaseModel):
    """Public summary of an enrolled or pending MFA factor."""

    mfa_factor_id: str = Field(alias="factorId")
    factor_type: str = Field(alias="factorType")
    factor_label: str | None = Field(alias="label")
    factor_status: str = Field(alias="status")
    created_at: UtcDatetime = Field(alias="createdAt")
    activated_at: OptionalUtcDatetime = Field(alias="activatedAt")
    last_used_at: OptionalUtcDatetime = Field(alias="lastUsedAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class MfaStatusResponse(BaseModel):
    """Current parent MFA enrollment and policy status."""

    mfa_enabled: bool = Field(alias="mfaEnabled")
    enforce_for_zones: bool = Field(alias="enforceForZones")
    factors: list[MfaFactorSummary]

    model_config = ConfigDict(populate_by_name=True)


class TotpEnrollRequest(BaseModel):
    """Optional custom label for a new TOTP authenticator enrollment."""

    label: str = Field(default="Authenticator App", min_length=1, max_length=100)


class TotpEnrollResponse(BaseModel):
    """Provisioning payload returned once during TOTP enrollment."""

    factor_id: str = Field(alias="factorId")
    secret: str
    provisioning_uri: str = Field(alias="provisioningUri")
    issuer: str
    label: str

    model_config = ConfigDict(populate_by_name=True)


class TotpActivateRequest(BaseModel):
    """Activation payload confirming possession of the TOTP secret."""

    factor_id: str = Field(alias="factorId", min_length=1, max_length=36)
    code: str = Field(min_length=6, max_length=12)


class MfaVerifyRequest(BaseModel):
    """Step-up MFA verification payload."""

    code: str = Field(min_length=6, max_length=12)


class MfaRevokeRequest(BaseModel):
    """Payload requiring current password and active TOTP code to revoke MFA."""

    password: str = Field(min_length=1, max_length=128)
    code: str = Field(min_length=6, max_length=12)


class MfaTokenResponse(BaseModel):
    """Short-lived step-up MFA token returned after verification."""

    mfa_token: str = Field(alias="mfaToken")
    expires_in: int = Field(alias="expiresIn")
    factor: MfaFactorSummary | None = None

    model_config = ConfigDict(populate_by_name=True)
