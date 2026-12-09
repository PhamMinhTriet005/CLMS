"""Pydantic schemas for child profiles and parent-child access links."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.shared.time import OptionalUtcDatetime, UtcDatetime


class ChildCreateRequest(BaseModel):
    """Payload to register a new child profile under the caller as GUARDIAN."""

    full_name: str = Field(alias="fullName", min_length=1, max_length=160)
    birth_date: date | None = Field(default=None, alias="birthDate")
    relationship_type: str = Field(
        default="PARENT", alias="relationshipType", min_length=1, max_length=32
    )

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        """Collapse repeated whitespace in full name."""
        return " ".join(value.split())


class ChildUpdateRequest(BaseModel):
    """Editable child profile fields."""

    full_name: str | None = Field(default=None, alias="fullName", min_length=1, max_length=160)
    birth_date: date | None = Field(default=None, alias="birthDate")

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str | None) -> str | None:
        """Collapse repeated whitespace when full name is provided."""
        return " ".join(value.split()) if value else value


class ChildResponse(BaseModel):
    """Serialized child profile with optional caller access role."""

    child_id: str = Field(alias="childId")
    full_name: str = Field(alias="fullName")
    birth_date: date | None = Field(alias="birthDate")
    child_status: str = Field(alias="childStatus")
    access_role: str | None = Field(default=None, alias="accessRole")
    created_at: UtcDatetime = Field(alias="createdAt")
    updated_at: UtcDatetime = Field(alias="updatedAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class AccessInviteRequest(BaseModel):
    """Invitation payload granting another parent GUARDIAN or VIEWER access."""

    username: str = Field(min_length=3, max_length=64)
    relationship_type: str = Field(alias="relationshipType", min_length=1, max_length=32)
    access_role: Literal["GUARDIAN", "VIEWER"] = Field(default="VIEWER", alias="accessRole")

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        """Trim and lowercase the invited parent's username."""
        return value.strip().lower()


class AccessResponse(BaseModel):
    """Serialized parent-child access record."""

    parent_id: str = Field(alias="parentId")
    child_id: str = Field(alias="childId")
    relationship_type: str = Field(alias="relationshipType")
    access_role: str = Field(alias="accessRole")
    access_status: str = Field(alias="accessStatus")
    granted_at: UtcDatetime = Field(alias="grantedAt")
    accepted_at: OptionalUtcDatetime = Field(alias="acceptedAt")
    revoked_at: OptionalUtcDatetime = Field(alias="revokedAt")
    parent_username: str | None = Field(default=None, alias="parentUsername")
    parent_full_name: str | None = Field(default=None, alias="parentFullName")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class InvitationResponse(BaseModel):
    """Pending parent-child access invitation visible to the invited parent."""

    child_id: str = Field(alias="childId")
    child_name: str = Field(alias="childName")
    relationship_type: str = Field(alias="relationshipType")
    access_role: str = Field(alias="accessRole")
    granted_at: UtcDatetime = Field(alias="grantedAt")

    model_config = ConfigDict(populate_by_name=True)
