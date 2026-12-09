"""Pydantic schemas for realtime telemetry ingestion, SOS, locations, and alerts."""

from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.shared.time import UtcDatetime


class LocationSource(StrEnum):
    """Source sensor or fused provider used for a location reading."""

    GPS = "GPS"
    NETWORK = "NETWORK"
    FUSED = "FUSED"


class NetworkStatus(StrEnum):
    """Reported device network connectivity state."""

    ONLINE = "ONLINE"
    DEGRADED = "DEGRADED"
    OFFLINE = "OFFLINE"


class LocationInput(BaseModel):
    """Spatial coordinates and sensor quality attributes in a telemetry packet."""

    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy_meters: float = Field(alias="accuracyMeters", gt=0, le=10_000)
    altitude_meters: float | None = Field(default=None, alias="altitudeMeters")
    speed_mps: float | None = Field(default=None, alias="speedMps", ge=0)
    source: LocationSource = LocationSource.GPS

    model_config = ConfigDict(populate_by_name=True)


class DeviceStatusInput(BaseModel):
    """Device battery, connectivity, and inferred activity state."""

    battery_level: int | None = Field(default=None, alias="batteryLevel", ge=0, le=100)
    network_status: NetworkStatus = Field(default=NetworkStatus.ONLINE, alias="networkStatus")
    activity: str | None = Field(default=None, max_length=64)

    model_config = ConfigDict(populate_by_name=True)


class TelemetryRequest(BaseModel):
    """1-second child tracking telemetry payload (HTTP & MQTT compatible)."""

    message_id: str = Field(alias="messageId", min_length=8, max_length=128)
    child_id: str | None = Field(default=None, alias="childId", max_length=36)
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
        """Ensure timestamps are timezone-aware UTC."""
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


class SosRequest(BaseModel):
    """High-priority emergency SOS event payload from a child device."""

    message_id: str = Field(alias="messageId", min_length=8, max_length=128)
    child_id: str | None = Field(default=None, alias="childId", max_length=36)
    device_id: str = Field(alias="deviceId", min_length=1, max_length=36)
    timestamp: datetime
    device_token: str | None = Field(default=None, alias="deviceToken", min_length=20)
    location: LocationInput | None = None

    model_config = ConfigDict(populate_by_name=True)

    @field_validator("timestamp")
    @classmethod
    def normalize_timestamp(cls, value: datetime) -> datetime:
        """Ensure SOS timestamps are timezone-aware UTC."""
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


class IngestionResponse(BaseModel):
    """Acknowledgement returned after processing a telemetry packet."""

    message_id: str = Field(alias="messageId")
    accepted: bool
    validation_status: str = Field(alias="validationStatus")
    alerts_created: list[str] = Field(default_factory=list, alias="alertsCreated")

    model_config = ConfigDict(populate_by_name=True)


class LocationResponse(BaseModel):
    """Location snapshot returned by `/locations/latest` and `/locations/history`."""

    child_id: str = Field(alias="childId")
    child_device_id: str = Field(alias="deviceId")
    timestamp: UtcDatetime
    latitude: float
    longitude: float
    accuracy_meters: float = Field(alias="accuracyMeters")
    speed_mps: float | None = Field(default=None, alias="speedMps")
    altitude_meters: float | None = Field(default=None, alias="altitudeMeters")
    battery_level: int | None = Field(default=None, alias="batteryLevel")
    network_status: str | None = Field(default=None, alias="networkStatus")
    activity: str | None = None
    source: str
    zone_states: dict[str, str] | None = Field(default=None, alias="zoneStates")
    geofence_status: str | None = Field(default=None, alias="geofenceStatus")
    geofence_votes: dict[str, list[bool]] | None = Field(default=None, alias="geofenceVotes")
    voter_disagreement: bool | None = Field(default=None, alias="voterDisagreement")
    is_stale: bool = Field(default=False, alias="isStale")

    model_config = ConfigDict(populate_by_name=True)


class AlertResponse(BaseModel):
    """Serialized safety or security alert record."""

    alert_id: str = Field(alias="alertId")
    child_id: str = Field(alias="childId")
    child_device_id: str | None = Field(alias="deviceId")
    zone_id: str | None = Field(alias="zoneId")
    alert_type: str = Field(alias="alertType")
    alert_status: str = Field(alias="alertStatus")
    occurred_at: UtcDatetime = Field(alias="occurredAt")
    details: dict[str, Any] | None = None

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
