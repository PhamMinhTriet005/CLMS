"""Pydantic schemas for circular and four-point polygon safe zones."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.modules.safe_zones.geometry import is_valid_quadrilateral
from app.shared.time import UtcDatetime


class Coordinate(BaseModel):
    """WGS-84 latitude/longitude coordinate pair."""

    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class CircleGeometry(BaseModel):
    """Point-and-radius circular geofence definition."""

    center: Coordinate
    radius_meters: float = Field(alias="radiusMeters", gt=0, le=100_000)

    model_config = ConfigDict(populate_by_name=True)


class SafeZoneCreateRequest(BaseModel):
    """Payload to create a circular or four-point polygon safe zone."""

    zone_name: str = Field(alias="zoneName", min_length=1, max_length=120)
    zone_type: Literal["CIRCLE", "POLYGON"] = Field(alias="zoneType")
    circle: CircleGeometry | None = None
    vertices: list[Coordinate] | None = None
    activate: bool = True
    replace_active: bool = Field(default=False, alias="replaceActive")

    @model_validator(mode="after")
    def validate_geometry(self) -> "SafeZoneCreateRequest":
        """Validate geometry matches `zoneType` and polygon edges do not self-intersect."""
        if self.zone_type == "CIRCLE":
            if self.circle is None or self.vertices is not None:
                raise ValueError("A circle zone requires circle geometry and no vertices")
        else:
            if self.circle is not None or self.vertices is None:
                raise ValueError("A polygon zone requires vertices and no circle geometry")
            points = [(vertex.longitude, vertex.latitude) for vertex in self.vertices]
            if not is_valid_quadrilateral(points):
                raise ValueError(
                    "A polygon zone requires four distinct, non-self-intersecting vertices"
                )
        self.zone_name = " ".join(self.zone_name.split())
        return self


class SafeZoneUpdateRequest(BaseModel):
    """Partial update payload for an existing safe zone."""

    zone_name: str | None = Field(default=None, alias="zoneName", min_length=1, max_length=120)
    circle: CircleGeometry | None = None
    vertices: list[Coordinate] | None = None
    activate: bool | None = None
    expected_version: int | None = Field(default=None, alias="expectedVersion", ge=1)

    @model_validator(mode="after")
    def validate_geometry(self) -> "SafeZoneUpdateRequest":
        """Validate update fields and polygon vertex ordering."""
        mutable_fields = self.model_fields_set - {"expected_version"}
        if not mutable_fields:
            raise ValueError("At least one safe-zone field must be provided")
        if self.circle is not None and self.vertices is not None:
            raise ValueError("Only one geometry type may be updated")
        if self.vertices is not None:
            points = [(vertex.longitude, vertex.latitude) for vertex in self.vertices]
            if not is_valid_quadrilateral(points):
                raise ValueError(
                    "A polygon zone requires four distinct, non-self-intersecting vertices"
                )
        if self.zone_name:
            self.zone_name = " ".join(self.zone_name.split())
        return self


class SafeZoneRollbackRequest(BaseModel):
    """Payload selecting a prior audit log revision to restore."""

    audit_id: str = Field(alias="auditId", min_length=1, max_length=36)

    model_config = ConfigDict(populate_by_name=True)


class SafeZoneResponse(BaseModel):
    """Serialized safe zone with circle or polygon geometry."""

    zone_id: str = Field(alias="zoneId")
    child_id: str = Field(alias="childId")
    created_by_parent_id: str = Field(alias="createdByParentId")
    zone_name: str = Field(alias="zoneName")
    zone_type: str = Field(alias="zoneType")
    zone_status: str = Field(alias="zoneStatus")
    configuration_version: int = Field(alias="configurationVersion")
    circle: CircleGeometry | None = None
    vertices: list[Coordinate] | None = None
    created_at: UtcDatetime = Field(alias="createdAt")
    updated_at: UtcDatetime = Field(alias="updatedAt")

    model_config = ConfigDict(populate_by_name=True)


class SafeZoneAuditResponse(BaseModel):
    """Serialized immutable safe-zone audit log entry."""

    audit_id: str = Field(alias="auditId")
    zone_id: str = Field(alias="zoneId")
    child_id: str = Field(alias="childId")
    actor_parent_id: str = Field(alias="actorParentId")
    action: str
    previous_configuration: dict | None = Field(alias="previousConfiguration")
    new_configuration: dict = Field(alias="newConfiguration")
    occurred_at: UtcDatetime = Field(alias="occurredAt")

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
