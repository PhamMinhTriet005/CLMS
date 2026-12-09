"""Pydantic schemas for child tracking devices and pairings."""

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.shared.time import OptionalUtcDatetime, UtcDatetime


class DeviceRegisterRequest(BaseModel):
    """Payload to register a tracking smartphone or smartwatch for a child."""

    device_type: str = Field(alias="deviceType", min_length=1, max_length=32)
    device_name: str | None = Field(default=None, alias="deviceName", max_length=100)
    identifier: str = Field(min_length=4, max_length=255)

    @field_validator("device_type", "identifier")
    @classmethod
    def strip_values(cls, value: str) -> str:
        """Trim surrounding whitespace."""
        return value.strip()

    @field_validator("device_name")
    @classmethod
    def normalize_device_name(cls, value: str | None) -> str | None:
        """Normalize optional friendly device name."""
        if value is None:
            return None
        cleaned = " ".join(value.split())
        return cleaned or None


class ParentDeviceRegisterRequest(DeviceRegisterRequest):
    """Register a tracking device under the parent account, optionally pre-linked."""

    child_id: str | None = Field(default=None, alias="childId", min_length=1, max_length=36)

    model_config = ConfigDict(populate_by_name=True)


class DeviceUpdateRequest(BaseModel):
    """Update a registered device's friendly name or linked child profile."""

    child_id: str | None = Field(default=None, alias="childId", max_length=36)
    device_name: str | None = Field(default=None, alias="deviceName", max_length=100)

    model_config = ConfigDict(populate_by_name=True)

    @field_validator("child_id")
    @classmethod
    def normalize_child_id(cls, value: str | None) -> str | None:
        """Treat blank child identifiers as unlinking."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("device_name")
    @classmethod
    def normalize_device_name(cls, value: str | None) -> str | None:
        """Normalize optional friendly device name."""
        if value is None:
            return None
        cleaned = " ".join(value.split())
        return cleaned or None


class DeviceResponse(BaseModel):
    """Serialized tracking device metadata."""

    child_device_id: str = Field(alias="deviceId")
    child_id: str | None = Field(default=None, alias="childId")
    child_name: str | None = Field(default=None, alias="childName")
    device_type: str = Field(alias="deviceType")
    device_name: str | None = Field(default=None, alias="deviceName")
    device_status: str = Field(alias="deviceStatus")
    registered_at: UtcDatetime = Field(alias="registeredAt")
    last_seen_at: OptionalUtcDatetime = Field(default=None, alias="lastSeenAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class DeviceRegistrationResponse(BaseModel):
    """One-time response returning the newly issued plaintext `deviceToken`."""

    device: DeviceResponse
    device_token: str = Field(alias="deviceToken")

    model_config = ConfigDict(populate_by_name=True)


class PairingResponse(BaseModel):
    """Serialized parent-device pairing status."""

    pairing_id: str = Field(alias="pairingId")
    parent_id: str = Field(alias="parentId")
    child_id: str = Field(alias="childId")
    child_device_id: str = Field(alias="deviceId")
    pairing_status: str = Field(alias="pairingStatus")
    paired_at: UtcDatetime = Field(alias="pairedAt")
    unpaired_at: OptionalUtcDatetime = Field(alias="unpairedAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
