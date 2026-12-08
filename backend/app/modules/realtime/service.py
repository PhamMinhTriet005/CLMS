from __future__ import annotations

import hashlib
import hmac
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import ApiError
from app.core.security import verify_secret
from app.db.models import (
    AlertEvent,
    ChildTrackingDevice,
    CircularSafeZone,
    ParentChildAccess,
    PolygonSafeZoneVertex,
    SafeZone,
)
from app.modules.realtime.geofence import circle_votes, haversine_distance, polygon_votes
from app.modules.realtime.schemas import IngestionResponse, SosRequest, TelemetryRequest
from app.modules.realtime.store import LocationStore
from app.modules.realtime.ws import ParentConnectionManager
from app.shared.time import utc_now_for_db


def authenticate_device(
    db: Session, child_id: str, device_id: str, token: str | None
) -> ChildTrackingDevice:
    if not token:
        raise ApiError(401, "DEVICE_TOKEN_REQUIRED", "A device token is required")
    device = db.get(ChildTrackingDevice, device_id)
    if (
        device is None
        or device.child_id != child_id
        or device.device_status != "ACTIVE"
        or not verify_secret(token, device.credential_hash)
    ):
        raise ApiError(401, "INVALID_DEVICE_CREDENTIALS", "The device credentials are invalid")
    return device


def _validate_hmac(payload: TelemetryRequest) -> None:
    if not settings.telemetry_hmac_secret:
        return
    if not payload.signature:
        raise ApiError(401, "SIGNATURE_REQUIRED", "Telemetry signature is required")
    canonical = "|".join(
        [
            payload.message_id,
            payload.device_id,
            payload.timestamp.isoformat(),
            str(payload.location.latitude),
            str(payload.location.longitude),
        ]
    )
    expected = hmac.new(
        settings.telemetry_hmac_secret.encode(), canonical.encode(), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected, payload.signature.lower()):
        raise ApiError(401, "INVALID_SIGNATURE", "Telemetry signature is invalid")


def _validate_location(payload: TelemetryRequest, previous: dict[str, Any] | None) -> None:
    now = datetime.now(UTC)
    if payload.timestamp < now - timedelta(seconds=settings.telemetry_max_age_seconds):
        raise ApiError(422, "STALE_TELEMETRY", "Telemetry timestamp is too old")
    if payload.timestamp > now + timedelta(seconds=settings.telemetry_future_skew_seconds):
        raise ApiError(422, "FUTURE_TELEMETRY", "Telemetry timestamp is too far in the future")
    if payload.location.accuracy_meters > settings.telemetry_max_accuracy_meters:
        raise ApiError(422, "GPS_ACCURACY_TOO_LOW", "GPS accuracy is outside the accepted limit")
    if (
        payload.location.speed_mps is not None
        and payload.location.speed_mps > settings.telemetry_max_speed_mps
    ):
        raise ApiError(422, "GPS_SPEED_IMPLAUSIBLE", "Reported device speed is implausible")
    if previous and payload.timestamp < previous["timestamp"]:
        raise ApiError(409, "OUT_OF_ORDER_TELEMETRY", "Telemetry is older than the latest location")
    if previous and payload.timestamp > previous["timestamp"]:
        coordinates = previous["location"]["coordinates"]
        distance = haversine_distance(
            (payload.location.latitude, payload.location.longitude),
            (float(coordinates[1]), float(coordinates[0])),
        )
        elapsed = (payload.timestamp - previous["timestamp"]).total_seconds()
        if elapsed > 0 and distance / elapsed > settings.telemetry_max_speed_mps:
            raise ApiError(422, "GPS_JUMP_DETECTED", "Location jump exceeds the accepted speed")


def _zone_states(
    db: Session, child_id: str, latitude: float, longitude: float
) -> tuple[dict[str, bool], dict[str, list[bool]]]:
    zones = list(
        db.scalars(
            select(SafeZone).where(
                SafeZone.child_id == child_id,
                SafeZone.zone_status == "ACTIVE",
            )
        )
    )
    states: dict[str, bool] = {}
    votes_by_zone: dict[str, list[bool]] = {}
    point = (latitude, longitude)
    for zone in zones:
        if zone.zone_type == "CIRCLE":
            circle = db.get(CircularSafeZone, zone.zone_id)
            if circle is None:
                continue
            inside, votes = circle_votes(
                point,
                (float(circle.center_latitude), float(circle.center_longitude)),
                float(circle.radius_meters),
            )
        else:
            vertices = list(
                db.scalars(
                    select(PolygonSafeZoneVertex)
                    .where(PolygonSafeZoneVertex.zone_id == zone.zone_id)
                    .order_by(PolygonSafeZoneVertex.vertex_number)
                )
            )
            inside, votes = polygon_votes(
                point,
                [(float(vertex.latitude), float(vertex.longitude)) for vertex in vertices],
            )
        states[zone.zone_id] = inside
        votes_by_zone[zone.zone_id] = votes
    return states, votes_by_zone


def _parent_ids(db: Session, child_id: str) -> list[str]:
    return list(
        db.scalars(
            select(ParentChildAccess.parent_id).where(
                ParentChildAccess.child_id == child_id,
                ParentChildAccess.access_status == "ACTIVE",
            )
        )
    )


def create_alert(
    db: Session,
    child_id: str,
    device_id: str | None,
    alert_type: str,
    details: dict[str, Any],
    zone_id: str | None = None,
) -> AlertEvent:
    alert = AlertEvent(
        child_id=child_id,
        child_device_id=device_id,
        zone_id=zone_id,
        alert_type=alert_type,
        details=details,
    )
    db.add(alert)
    db.flush()
    return alert


def _alert_payload(alert: AlertEvent) -> dict[str, Any]:
    return {
        "type": "alert.created",
        "data": {
            "alertId": alert.alert_id,
            "childId": alert.child_id,
            "deviceId": alert.child_device_id,
            "zoneId": alert.zone_id,
            "alertType": alert.alert_type,
            "alertStatus": alert.alert_status,
            "occurredAt": alert.occurred_at.isoformat() if alert.occurred_at else None,
            "details": alert.details,
        },
    }


async def ingest_telemetry(
    db: Session,
    store: LocationStore,
    manager: ParentConnectionManager,
    payload: TelemetryRequest,
    header_token: str | None = None,
) -> IngestionResponse:
    device = authenticate_device(
        db, payload.child_id, payload.device_id, header_token or payload.device_token
    )
    _validate_hmac(payload)
    previous = await store.get_latest(payload.child_id)
    _validate_location(payload, previous)
    zone_states, zone_votes = _zone_states(
        db, payload.child_id, payload.location.latitude, payload.location.longitude
    )
    document = {
        "messageId": payload.message_id,
        "childId": payload.child_id,
        "childDeviceId": payload.device_id,
        "timestamp": payload.timestamp,
        "location": {
            "type": "Point",
            "coordinates": [payload.location.longitude, payload.location.latitude],
        },
        "accuracy": payload.location.accuracy_meters,
        "altitude": payload.location.altitude_meters,
        "speed": payload.location.speed_mps,
        "batteryLevel": payload.device_status.battery_level,
        "networkStatus": payload.device_status.network_status.value,
        "locationSource": payload.location.source.value,
        "activity": payload.device_status.activity,
        "zoneStates": zone_states,
        "geofenceVotes": zone_votes,
    }
    if not await store.save_telemetry(document):
        return IngestionResponse(
            messageId=payload.message_id,
            accepted=True,
            validationStatus="DUPLICATE_IGNORED",
        )

    alerts: list[AlertEvent] = []
    previous_states = previous.get("zoneStates", {}) if previous else {}
    for zone_id, is_inside in zone_states.items():
        if zone_id not in previous_states or previous_states[zone_id] == is_inside:
            continue
        alert_type = "ZONE_ENTRY" if is_inside else "ZONE_EXIT"
        alerts.append(
            create_alert(
                db,
                payload.child_id,
                payload.device_id,
                alert_type,
                {"messageId": payload.message_id, "geofenceVotes": zone_votes[zone_id]},
                zone_id,
            )
        )
    battery_level = payload.device_status.battery_level
    low_battery_alerts = list(
        db.scalars(
            select(AlertEvent).where(
                AlertEvent.child_device_id == payload.device_id,
                AlertEvent.alert_type == "LOW_BATTERY",
                AlertEvent.alert_status != "RESOLVED",
            )
        )
    )
    if battery_level is not None:
        if battery_level <= 15 and not low_battery_alerts:
            alerts.append(
                create_alert(
                    db,
                    payload.child_id,
                    payload.device_id,
                    "LOW_BATTERY",
                    {"batteryLevel": battery_level},
                )
            )
        elif battery_level > 15:
            for alert in low_battery_alerts:
                alert.alert_status = "RESOLVED"
    device.last_seen_at = utc_now_for_db()
    offline_alerts = list(
        db.scalars(
            select(AlertEvent).where(
                AlertEvent.child_device_id == payload.device_id,
                AlertEvent.alert_type == "DEVICE_OFFLINE",
                AlertEvent.alert_status != "RESOLVED",
            )
        )
    )
    for alert in offline_alerts:
        alert.alert_status = "RESOLVED"
    db.commit()

    parent_ids = _parent_ids(db, payload.child_id)
    await manager.broadcast(
        parent_ids,
        {
            "type": "location.updated",
            "data": {
                "childId": payload.child_id,
                "deviceId": payload.device_id,
                "timestamp": payload.timestamp.isoformat(),
                "latitude": payload.location.latitude,
                "longitude": payload.location.longitude,
            },
        },
    )
    for alert in alerts:
        await manager.broadcast(parent_ids, _alert_payload(alert))
    return IngestionResponse(
        messageId=payload.message_id,
        accepted=True,
        validationStatus="VALID",
        alertsCreated=[alert.alert_id for alert in alerts],
    )


async def ingest_sos(
    db: Session,
    manager: ParentConnectionManager,
    payload: SosRequest,
    header_token: str | None = None,
) -> AlertEvent:
    device = authenticate_device(
        db, payload.child_id, payload.device_id, header_token or payload.device_token
    )
    existing = db.scalar(
        select(AlertEvent).where(
            AlertEvent.alert_type == "SOS",
            AlertEvent.child_device_id == payload.device_id,
            AlertEvent.details["messageId"].as_string() == payload.message_id,
        )
    )
    if existing is not None:
        return existing
    device.last_seen_at = utc_now_for_db()
    details: dict[str, Any] = {
        "messageId": payload.message_id,
        "deviceTimestamp": payload.timestamp.isoformat(),
    }
    if payload.location:
        details["location"] = {
            "latitude": payload.location.latitude,
            "longitude": payload.location.longitude,
            "accuracyMeters": payload.location.accuracy_meters,
        }
    alert = create_alert(db, payload.child_id, payload.device_id, "SOS", details)
    db.commit()
    await manager.broadcast(_parent_ids(db, payload.child_id), _alert_payload(alert))
    return alert


def location_response(document: dict[str, Any]) -> dict[str, Any]:
    coordinates = document["location"]["coordinates"]
    return {
        "childId": document["childId"],
        "deviceId": document["childDeviceId"],
        "timestamp": document["timestamp"],
        "latitude": coordinates[1],
        "longitude": coordinates[0],
        "accuracyMeters": document["accuracy"],
        "batteryLevel": document.get("batteryLevel"),
        "networkStatus": document.get("networkStatus"),
        "source": document["locationSource"],
    }
