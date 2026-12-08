from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


class LocationSource(StrEnum):
    GPS = "GPS"
    NETWORK = "NETWORK"
    FUSED = "FUSED"


class NetworkStatus(StrEnum):
    ONLINE = "ONLINE"
    DEGRADED = "DEGRADED"
    OFFLINE = "OFFLINE"


class LocationInput(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy_meters: float = Field(alias="accuracyMeters", gt=0, le=10_000)
    altitude_meters: float | None = Field(default=None, alias="altitudeMeters")
    speed_mps: float | None = Field(default=None, alias="speedMps", ge=0)
    source: LocationSource = LocationSource.GPS

    model_config = ConfigDict(populate_by_name=True)


class DeviceStatusInput(BaseModel):
    battery_level: int | None = Field(default=None, alias="batteryLevel", ge=0, le=100)
    network_status: NetworkStatus = Field(default=NetworkStatus.ONLINE, alias="networkStatus")
    activity: str | None = Field(default=None, max_length=64)

    model_config = ConfigDict(populate_by_name=True)


class TelemetryRequest(BaseModel):
    message_id: str = Field(alias="messageId", min_length=8, max_length=128)
    child_id: str = Field(alias="childId", min_length=1, max_length=36)
    device_id: str = Field(alias="deviceId", min_length=1, max_length=36)
    timestamp: datetime
    location: LocationInput
    device_status: DeviceStatusInput = Field(
        default_factory=DeviceStatusInput, alias="deviceStatus"
    )
    device_token: str | None = Field(default=None, alias="deviceToken", min_length=20)
    signature: str | None = Field(default=None, min_length=64, max_length=64)

    model_config = ConfigDict(populate_by_name=True)

    @field_validator("timestamp")
    @classmethod
    def normalize_timestamp(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


class SosRequest(BaseModel):
    message_id: str = Field(alias="messageId", min_length=8, max_length=128)
    child_id: str = Field(alias="childId", min_length=1, max_length=36)
    device_id: str = Field(alias="deviceId", min_length=1, max_length=36)
    timestamp: datetime
    device_token: str | None = Field(default=None, alias="deviceToken", min_length=20)
    location: LocationInput | None = None

    model_config = ConfigDict(populate_by_name=True)

    @field_validator("timestamp")
    @classmethod
    def normalize_timestamp(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


class IngestionResponse(BaseModel):
    message_id: str = Field(alias="messageId")
    accepted: bool
    validation_status: str = Field(alias="validationStatus")
    alerts_created: list[str] = Field(default_factory=list, alias="alertsCreated")

    model_config = ConfigDict(populate_by_name=True)


class LocationResponse(BaseModel):
    child_id: str = Field(alias="childId")
    child_device_id: str = Field(alias="deviceId")
    timestamp: datetime
    latitude: float
    longitude: float
    accuracy_meters: float = Field(alias="accuracyMeters")
    battery_level: int | None = Field(default=None, alias="batteryLevel")
    network_status: str | None = Field(default=None, alias="networkStatus")
    source: str

    model_config = ConfigDict(populate_by_name=True)


class AlertResponse(BaseModel):
    alert_id: str = Field(alias="alertId")
    child_id: str = Field(alias="childId")
    child_device_id: str | None = Field(alias="deviceId")
    zone_id: str | None = Field(alias="zoneId")
    alert_type: str = Field(alias="alertType")
    alert_status: str = Field(alias="alertStatus")
    occurred_at: datetime = Field(alias="occurredAt")
    details: dict[str, Any] | None = None

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
