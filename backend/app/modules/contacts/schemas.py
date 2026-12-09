"""Pydantic schemas for child emergency contacts."""

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.shared.time import UtcDatetime


class EmergencyContactCreateRequest(BaseModel):
    """Payload to create a prioritized emergency contact for a child."""

    contact_name: str = Field(alias="contactName", min_length=1, max_length=160)
    relationship: str = Field(min_length=1, max_length=64)
    phone_number: str = Field(alias="phoneNumber", min_length=3, max_length=32)
    priority: int = Field(ge=1, le=20)

    @field_validator("contact_name", "relationship", "phone_number")
    @classmethod
    def strip_text(cls, value: str) -> str:
        """Trim surrounding whitespace."""
        cleaned = " ".join(value.split())
        if not cleaned:
            raise ValueError("Value must not be blank")
        return cleaned


class EmergencyContactUpdateRequest(BaseModel):
    """Partial update payload for an emergency contact."""

    contact_name: str | None = Field(
        default=None, alias="contactName", min_length=1, max_length=160
    )
    relationship: str | None = Field(default=None, min_length=1, max_length=64)
    phone_number: str | None = Field(default=None, alias="phoneNumber", min_length=3, max_length=32)
    priority: int | None = Field(default=None, ge=1, le=20)

    @field_validator("contact_name", "relationship", "phone_number")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when a string is supplied."""
        if value is None:
            return None
        cleaned = " ".join(value.split())
        if not cleaned:
            raise ValueError("Value must not be blank")
        return cleaned

    @model_validator(mode="after")
    def require_update_field(self) -> "EmergencyContactUpdateRequest":
        """Ensure at least one field is provided."""
        if not self.model_fields_set:
            raise ValueError("At least one emergency contact field must be updated")
        return self


class EmergencyContactResponse(BaseModel):
    """Serialized emergency contact entry."""

    contact_id: str = Field(alias="contactId")
    child_id: str = Field(alias="childId")
    created_by_parent_id: str = Field(alias="createdByParentId")
    contact_name: str = Field(alias="contactName")
    relationship: str
    phone_number: str = Field(alias="phoneNumber")
    priority: int
    is_active: bool = Field(alias="isActive")
    created_at: UtcDatetime = Field(alias="createdAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
