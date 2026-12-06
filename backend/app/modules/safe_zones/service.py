from decimal import Decimal

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.db.models import (
    CircularSafeZone,
    PolygonSafeZoneVertex,
    SafeZone,
    SafeZoneAuditLog,
)
from app.modules.children.service import require_child_access
from app.modules.safe_zones.schemas import (
    CircleGeometry,
    Coordinate,
    SafeZoneCreateRequest,
    SafeZoneResponse,
    SafeZoneUpdateRequest,
)


def _circle_dict(circle: CircularSafeZone) -> dict:
    return {
        "center": {
            "latitude": float(circle.center_latitude),
            "longitude": float(circle.center_longitude),
        },
        "radiusMeters": float(circle.radius_meters),
    }


def _vertices_dict(vertices: list[PolygonSafeZoneVertex]) -> list[dict]:
    return [
        {"latitude": float(vertex.latitude), "longitude": float(vertex.longitude)}
        for vertex in vertices
    ]


def _load_geometry(
    db: Session, zone: SafeZone
) -> tuple[CircularSafeZone | None, list[PolygonSafeZoneVertex]]:
    circle = db.get(CircularSafeZone, zone.zone_id) if zone.zone_type == "CIRCLE" else None
    vertices = (
        list(
            db.scalars(
                select(PolygonSafeZoneVertex)
                .where(PolygonSafeZoneVertex.zone_id == zone.zone_id)
                .order_by(PolygonSafeZoneVertex.vertex_number)
            )
        )
        if zone.zone_type == "POLYGON"
        else []
    )
    return circle, vertices


def _configuration(db: Session, zone: SafeZone) -> dict:
    circle, vertices = _load_geometry(db, zone)
    return {
        "zoneId": zone.zone_id,
        "zoneName": zone.zone_name,
        "zoneType": zone.zone_type,
        "zoneStatus": zone.zone_status,
        "configurationVersion": zone.configuration_version,
        "circle": _circle_dict(circle) if circle else None,
        "vertices": _vertices_dict(vertices) if vertices else None,
    }


def to_response(db: Session, zone: SafeZone) -> SafeZoneResponse:
    circle, vertices = _load_geometry(db, zone)
    return SafeZoneResponse(
        zoneId=zone.zone_id,
        childId=zone.child_id,
        createdByParentId=zone.created_by_parent_id,
        zoneName=zone.zone_name,
        zoneType=zone.zone_type,
        zoneStatus=zone.zone_status,
        configurationVersion=zone.configuration_version,
        circle=(
            CircleGeometry(
                center=Coordinate(
                    latitude=float(circle.center_latitude),
                    longitude=float(circle.center_longitude),
                ),
                radiusMeters=float(circle.radius_meters),
            )
            if circle
            else None
        ),
        vertices=(
            [
                Coordinate(latitude=float(vertex.latitude), longitude=float(vertex.longitude))
                for vertex in vertices
            ]
            if vertices
            else None
        ),
        createdAt=zone.created_at,
        updatedAt=zone.updated_at,
    )


def _add_audit(
    db: Session,
    zone: SafeZone,
    parent_id: str,
    action: str,
    previous: dict | None,
) -> None:
    db.add(
        SafeZoneAuditLog(
            zone_id=zone.zone_id,
            child_id=zone.child_id,
            actor_parent_id=parent_id,
            action=action,
            previous_configuration=previous,
            new_configuration=_configuration(db, zone),
        )
    )


def create_safe_zone(
    db: Session,
    parent_id: str,
    child_id: str,
    payload: SafeZoneCreateRequest,
) -> SafeZoneResponse:
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    zone = SafeZone(
        child_id=child_id,
        created_by_parent_id=parent_id,
        zone_name=payload.zone_name,
        zone_type=payload.zone_type,
        zone_status="DRAFT",
    )
    db.add(zone)
    db.flush()

    if payload.circle:
        db.add(
            CircularSafeZone(
                zone_id=zone.zone_id,
                center_latitude=Decimal(str(payload.circle.center.latitude)),
                center_longitude=Decimal(str(payload.circle.center.longitude)),
                radius_meters=Decimal(str(payload.circle.radius_meters)),
            )
        )
    else:
        for index, vertex in enumerate(payload.vertices or [], start=1):
            db.add(
                PolygonSafeZoneVertex(
                    zone_id=zone.zone_id,
                    vertex_number=index,
                    latitude=Decimal(str(vertex.latitude)),
                    longitude=Decimal(str(vertex.longitude)),
                )
            )
    db.flush()
    if payload.activate:
        zone.zone_status = "ACTIVE"
        db.flush()
    _add_audit(db, zone, parent_id, "CREATE", None)
    db.commit()
    db.refresh(zone)
    return to_response(db, zone)


def list_safe_zones(db: Session, parent_id: str, child_id: str) -> list[SafeZoneResponse]:
    require_child_access(db, parent_id, child_id)
    zones = db.scalars(
        select(SafeZone).where(SafeZone.child_id == child_id).order_by(SafeZone.created_at.desc())
    )
    return [to_response(db, zone) for zone in zones]


def get_safe_zone(db: Session, parent_id: str, child_id: str, zone_id: str) -> SafeZoneResponse:
    require_child_access(db, parent_id, child_id)
    zone = db.get(SafeZone, zone_id)
    if zone is None or zone.child_id != child_id:
        raise ApiError(404, "SAFE_ZONE_NOT_FOUND", "The safe zone was not found")
    return to_response(db, zone)


def update_safe_zone(
    db: Session,
    parent_id: str,
    child_id: str,
    zone_id: str,
    payload: SafeZoneUpdateRequest,
) -> SafeZoneResponse:
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    zone = db.get(SafeZone, zone_id)
    if zone is None or zone.child_id != child_id:
        raise ApiError(404, "SAFE_ZONE_NOT_FOUND", "The safe zone was not found")
    if payload.circle and zone.zone_type != "CIRCLE":
        raise ApiError(409, "ZONE_TYPE_IMMUTABLE", "A polygon zone cannot use circle geometry")
    if payload.vertices and zone.zone_type != "POLYGON":
        raise ApiError(409, "ZONE_TYPE_IMMUTABLE", "A circle zone cannot use polygon geometry")

    previous = _configuration(db, zone)
    previous_status = zone.zone_status
    geometry_changed = payload.circle is not None or payload.vertices is not None
    if geometry_changed and zone.zone_status == "ACTIVE":
        zone.zone_status = "INACTIVE"
        db.flush()

    if payload.zone_name is not None:
        zone.zone_name = payload.zone_name
    if payload.circle is not None:
        circle = db.get(CircularSafeZone, zone_id)
        if circle is None:
            circle = CircularSafeZone(zone_id=zone_id)
            db.add(circle)
        circle.center_latitude = Decimal(str(payload.circle.center.latitude))
        circle.center_longitude = Decimal(str(payload.circle.center.longitude))
        circle.radius_meters = Decimal(str(payload.circle.radius_meters))
    if payload.vertices is not None:
        db.execute(delete(PolygonSafeZoneVertex).where(PolygonSafeZoneVertex.zone_id == zone_id))
        for index, vertex in enumerate(payload.vertices, start=1):
            db.add(
                PolygonSafeZoneVertex(
                    zone_id=zone_id,
                    vertex_number=index,
                    latitude=Decimal(str(vertex.latitude)),
                    longitude=Decimal(str(vertex.longitude)),
                )
            )
    db.flush()

    if payload.activate is not None:
        zone.zone_status = "ACTIVE" if payload.activate else "INACTIVE"
    elif geometry_changed:
        zone.zone_status = previous_status
    zone.configuration_version += 1
    db.flush()
    _add_audit(db, zone, parent_id, "UPDATE", previous)
    db.commit()
    db.refresh(zone)
    return to_response(db, zone)


def deactivate_safe_zone(
    db: Session, parent_id: str, child_id: str, zone_id: str
) -> SafeZoneResponse:
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    zone = db.get(SafeZone, zone_id)
    if zone is None or zone.child_id != child_id:
        raise ApiError(404, "SAFE_ZONE_NOT_FOUND", "The safe zone was not found")
    if zone.zone_status == "INACTIVE":
        return to_response(db, zone)
    previous = _configuration(db, zone)
    zone.zone_status = "INACTIVE"
    zone.configuration_version += 1
    db.flush()
    _add_audit(db, zone, parent_id, "DEACTIVATE", previous)
    db.commit()
    db.refresh(zone)
    return to_response(db, zone)


def list_audit_logs(
    db: Session, parent_id: str, child_id: str, zone_id: str
) -> list[SafeZoneAuditLog]:
    require_child_access(db, parent_id, child_id)
    zone = db.get(SafeZone, zone_id)
    if zone is None or zone.child_id != child_id:
        raise ApiError(404, "SAFE_ZONE_NOT_FOUND", "The safe zone was not found")
    return list(
        db.scalars(
            select(SafeZoneAuditLog)
            .where(SafeZoneAuditLog.zone_id == zone_id)
            .order_by(SafeZoneAuditLog.occurred_at.desc())
        )
    )
