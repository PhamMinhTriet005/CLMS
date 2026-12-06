from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ChildCreateRequest(BaseModel):
    full_name: str = Field(alias="fullName", min_length=1, max_length=160)
    birth_date: date | None = Field(default=None, alias="birthDate")
    relationship_type: str = Field(
        default="PARENT", alias="relationshipType", min_length=1, max_length=32
    )

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        return " ".join(value.split())


class ChildUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, alias="fullName", min_length=1, max_length=160)
    birth_date: date | None = Field(default=None, alias="birthDate")

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str | None) -> str | None:
        return " ".join(value.split()) if value else value


class ChildResponse(BaseModel):
    child_id: str = Field(alias="childId")
    full_name: str = Field(alias="fullName")
    birth_date: date | None = Field(alias="birthDate")
    child_status: str = Field(alias="childStatus")
    created_at: datetime = Field(alias="createdAt")
    updated_at: datetime = Field(alias="updatedAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class AccessInviteRequest(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    relationship_type: str = Field(alias="relationshipType", min_length=1, max_length=32)
    access_role: Literal["GUARDIAN", "VIEWER"] = Field(default="VIEWER", alias="accessRole")

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        return value.strip().lower()


class AccessResponse(BaseModel):
    parent_id: str = Field(alias="parentId")
    child_id: str = Field(alias="childId")
    relationship_type: str = Field(alias="relationshipType")
    access_role: str = Field(alias="accessRole")
    access_status: str = Field(alias="accessStatus")
    granted_at: datetime = Field(alias="grantedAt")
    accepted_at: datetime | None = Field(alias="acceptedAt")
    revoked_at: datetime | None = Field(alias="revokedAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
