"""Realtime telemetry validation, geofencing, SOS handling, and alert dispatch."""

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
from app.modules.realtime.geofence import (
    GeofenceEvaluation,
    evaluate_circle_zone,
    evaluate_polygon_zone,
    haversine_distance,
)
from app.modules.realtime.schemas import IngestionResponse, SosRequest, TelemetryRequest
from app.modules.realtime.store import LocationStore
from app.modules.realtime.ws import ParentConnectionManager
from app.shared.time import format_utc_iso, utc_now_for_db


def authenticate_device(
    db: Session, device_id: str, token: str | None
) -> tuple[ChildTrackingDevice, str]:
    """Verify device status, Argon2id token, and active child assignment."""
    if not token:
        raise ApiError(401, "DEVICE_TOKEN_REQUIRED", "A device token is required")
    device = db.get(ChildTrackingDevice, device_id)
    if (
        device is None
        or device.device_status != "ACTIVE"
        or not verify_secret(token, device.credential_hash)
    ):
        raise ApiError(401, "INVALID_DEVICE_CREDENTIALS", "The device credentials are invalid")
    if device.child_id is None:
        raise ApiError(
            409,
            "DEVICE_NOT_LINKED",
            "This device has not been linked to a child profile yet",
        )
    return device, device.child_id


def get_active_parent_ids(db: Session, child_id: str) -> list[str]:
    """Return parent IDs with active authorization to view `child_id`."""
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
    """Stage a new `AlertEvent` row in the database session."""
    alert = AlertEvent(
        child_id=child_id,
        child_device_id=device_id,
        zone_id=zone_id,
        alert_type=alert_type,
        occurred_at=utc_now_for_db(),
        details=details,
    )
    db.add(alert)
    db.flush()
    return alert


def build_alert_event(alert: AlertEvent) -> dict[str, Any]:
    """Serialize an `AlertEvent` into the WebSocket `alert.created` envelope."""
    return {
        "type": "alert.created",
        "data": {
            "alertId": alert.alert_id,
            "childId": alert.child_id,
            "deviceId": alert.child_device_id,
            "zoneId": alert.zone_id,
            "alertType": alert.alert_type,
            "alertStatus": alert.alert_status,
            "occurredAt": format_utc_iso(alert.occurred_at),
            "details": alert.details,
        },
    }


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


async def _record_and_broadcast_uncertainty(
    db: Session,
    manager: ParentConnectionManager,
    child_id: str,
    payload: TelemetryRequest,
    reason_code: str,
    message: str,
) -> None:
    """Record a throttled SR2 `LOCATION_UNCERTAIN` alert and notify parents."""
    existing_open = db.scalar(
        select(AlertEvent).where(
            AlertEvent.child_device_id == payload.device_id,
            AlertEvent.alert_type == "LOCATION_UNCERTAIN",
            AlertEvent.alert_status != "RESOLVED",
        )
    )
    parent_ids = get_active_parent_ids(db, child_id)
    alert: AlertEvent | None = None
    if existing_open is None:
        alert = create_alert(
            db,
            child_id,
            payload.device_id,
            "LOCATION_UNCERTAIN",
            {
                "reasonCode": reason_code,
                "message": message,
                "messageId": payload.message_id,
                "accuracyMeters": payload.location.accuracy_meters,
            },
        )
        db.commit()

    await manager.broadcast(
        parent_ids,
        {
            "type": "location.uncertain",
            "data": {
                "childId": child_id,
                "deviceId": payload.device_id,
                "timestamp": payload.timestamp.isoformat(),
                "reasonCode": reason_code,
                "message": message,
            },
        },
    )
    if alert is not None:
        await manager.broadcast(parent_ids, build_alert_event(alert))


async def _validate_location(
    db: Session,
    manager: ParentConnectionManager,
    child_id: str,
    payload: TelemetryRequest,
    previous: dict[str, Any] | None,
) -> None:
    now = datetime.now(UTC)
    if payload.timestamp < now - timedelta(seconds=settings.telemetry_max_age_seconds):
        raise ApiError(422, "STALE_TELEMETRY", "Telemetry timestamp is too old")
    if payload.timestamp > now + timedelta(seconds=settings.telemetry_future_skew_seconds):
        raise ApiError(422, "FUTURE_TELEMETRY", "Telemetry timestamp is too far in the future")

    if payload.location.accuracy_meters > settings.telemetry_max_accuracy_meters:
        await _record_and_broadcast_uncertainty(
            db,
            manager,
            child_id,
            payload,
            "GPS_ACCURACY_TOO_LOW",
            "GPS accuracy is outside the accepted limit",
        )
        raise ApiError(422, "GPS_ACCURACY_TOO_LOW", "GPS accuracy is outside the accepted limit")

    if (
        payload.location.speed_mps is not None
        and payload.location.speed_mps > settings.telemetry_max_speed_mps
    ):
        await _record_and_broadcast_uncertainty(
            db,
            manager,
            child_id,
            payload,
            "GPS_SPEED_IMPLAUSIBLE",
            "Reported device speed is implausible",
        )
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
            await _record_and_broadcast_uncertainty(
                db,
                manager,
                child_id,
                payload,
                "GPS_JUMP_DETECTED",
                "Location jump exceeds the accepted speed",
            )
            raise ApiError(422, "GPS_JUMP_DETECTED", "Location jump exceeds the accepted speed")

        # Self-monitoring cross-check: stationary accelerometer with sudden large jump.
        if (
            payload.device_status.activity == "STILL"
            and elapsed <= 5
            and distance > max(50.0, payload.location.accuracy_meters * 2.5)
        ):
            await _record_and_broadcast_uncertainty(
                db,
                manager,
                child_id,
                payload,
                "MOTION_GPS_MISMATCH",
                "GPS shifted rapidly while device reported stationary motion state",
            )
            raise ApiError(
                422,
                "GPS_JUMP_DETECTED",
                "Location jump conflicts with stationary motion state",
            )


def _evaluate_zones(
    db: Session, child_id: str, latitude: float, longitude: float
) -> tuple[dict[str, str], dict[str, list[bool]], dict[str, GeofenceEvaluation], bool]:
    zones = list(
        db.scalars(
            select(SafeZone).where(
                SafeZone.child_id == child_id,
                SafeZone.zone_status == "ACTIVE",
            )
        )
    )
    states: dict[str, str] = {}
    votes_by_zone: dict[str, list[bool]] = {}
    evaluations: dict[str, GeofenceEvaluation] = {}
    any_disagreement = False
    point = (latitude, longitude)

    for zone in zones:
        if zone.zone_type == "CIRCLE":
            circle = db.get(CircularSafeZone, zone.zone_id)
            if circle is None:
                evaluation = GeofenceEvaluation(
                    verdict="UNCERTAIN",
                    votes=[],
                    disagreement=False,
                    invalid_reason="MISSING_CIRCLE_GEOMETRY",
                )
            else:
                evaluation = evaluate_circle_zone(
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
            evaluation = evaluate_polygon_zone(
                point,
                [(float(vertex.latitude), float(vertex.longitude)) for vertex in vertices],
            )

        states[zone.zone_id] = evaluation.verdict
        votes_by_zone[zone.zone_id] = evaluation.boolean_votes
        evaluations[zone.zone_id] = evaluation
        if evaluation.disagreement:
            any_disagreement = True

    return states, votes_by_zone, evaluations, any_disagreement


def _overall_geofence_status(zone_states: dict[str, str]) -> str:
    if not zone_states:
        return "NOT_CONFIGURED"
    values = set(zone_states.values())
    if "UNCERTAIN" in values:
        return "UNKNOWN"
    if "INSIDE" in values:
        return "INSIDE"
    return "OUTSIDE"


def _coerce_zone_state(value: Any) -> str:
    if isinstance(value, bool):
        return "INSIDE" if value else "OUTSIDE"
    if isinstance(value, str):
        return value
    return "UNCERTAIN"


async def ingest_telemetry(
    db: Session,
    store: LocationStore,
    manager: ParentConnectionManager,
    payload: TelemetryRequest,
    header_token: str | None = None,
) -> IngestionResponse:
    """Validate, persist, geofence-evaluate, and broadcast a 1-second telemetry update."""
    device, child_id = authenticate_device(
        db, payload.device_id, header_token or payload.device_token
    )
    _validate_hmac(payload)
    previous = await store.get_latest(child_id)
    await _validate_location(db, manager, child_id, payload, previous)

    zone_states, zone_votes, evaluations, voter_disagreement = _evaluate_zones(
        db, child_id, payload.location.latitude, payload.location.longitude
    )
    geofence_status = _overall_geofence_status(zone_states)

    document = {
        "messageId": payload.message_id,
        "childId": child_id,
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
        "voterDisagreement": voter_disagreement,
    }
    if not await store.save_telemetry(document):
        return IngestionResponse(
            messageId=payload.message_id,
            accepted=True,
            validationStatus="DUPLICATE_IGNORED",
        )

    alerts: list[AlertEvent] = []
    previous_states = previous.get("zoneStates", {}) if previous else {}
    for zone_id, verdict in zone_states.items():
        evaluation = evaluations[zone_id]
        if verdict == "UNCERTAIN":
            existing_invalid = db.scalar(
                select(AlertEvent).where(
                    AlertEvent.child_id == child_id,
                    AlertEvent.zone_id == zone_id,
                    AlertEvent.alert_type == "SAFE_ZONE_INVALID",
                    AlertEvent.alert_status != "RESOLVED",
                )
            )
            if existing_invalid is None:
                alerts.append(
                    create_alert(
                        db,
                        child_id,
                        payload.device_id,
                        "SAFE_ZONE_INVALID",
                        {
                            "reason": evaluation.invalid_reason or "UNCERTAIN_EVALUATION",
                            "geofenceVotes": zone_votes[zone_id],
                        },
                        zone_id,
                    )
                )
            continue

        if zone_id not in previous_states:
            continue
        prev_verdict = _coerce_zone_state(previous_states[zone_id])
        if prev_verdict == verdict or prev_verdict == "UNCERTAIN":
            continue
        alert_type = "ZONE_ENTRY" if verdict == "INSIDE" else "ZONE_EXIT"
        alerts.append(
            create_alert(
                db,
                child_id,
                payload.device_id,
                alert_type,
                {
                    "messageId": payload.message_id,
                    "geofenceVotes": zone_votes[zone_id],
                    "disagreement": evaluation.disagreement,
                    "latitude": payload.location.latitude,
                    "longitude": payload.location.longitude,
                },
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
                    child_id,
                    payload.device_id,
                    "LOW_BATTERY",
                    {"batteryLevel": battery_level},
                )
            )
        elif battery_level > 15:
            for alert in low_battery_alerts:
                alert.alert_status = "RESOLVED"

    device.last_seen_at = utc_now_for_db()
    for resolved_type in ("DEVICE_OFFLINE", "LOCATION_UNCERTAIN"):
        open_alerts = list(
            db.scalars(
                select(AlertEvent).where(
                    AlertEvent.child_device_id == payload.device_id,
                    AlertEvent.alert_type == resolved_type,
                    AlertEvent.alert_status != "RESOLVED",
                )
            )
        )
        for alert in open_alerts:
            alert.alert_status = "RESOLVED"

    db.commit()

    parent_ids = get_active_parent_ids(db, child_id)
    await manager.broadcast(
        parent_ids,
        {
            "type": "location.updated",
            "data": {
                "childId": child_id,
                "deviceId": payload.device_id,
                "timestamp": payload.timestamp.isoformat(),
                "latitude": payload.location.latitude,
                "longitude": payload.location.longitude,
                "accuracyMeters": payload.location.accuracy_meters,
                "speedMps": payload.location.speed_mps,
                "altitudeMeters": payload.location.altitude_meters,
                "batteryLevel": payload.device_status.battery_level,
                "networkStatus": payload.device_status.network_status.value,
                "activity": payload.device_status.activity,
                "source": payload.location.source.value,
                "zoneStates": zone_states,
                "geofenceStatus": geofence_status,
                "geofenceVotes": zone_votes,
                "voterDisagreement": voter_disagreement,
            },
        },
    )
    for alert in alerts:
        await manager.broadcast(parent_ids, build_alert_event(alert))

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
    """Process a high-priority SOS event idempotently and alert all active parents."""
    device, child_id = authenticate_device(
        db, payload.device_id, header_token or payload.device_token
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
    alert = create_alert(db, child_id, payload.device_id, "SOS", details)
    db.commit()
    await manager.broadcast(get_active_parent_ids(db, child_id), build_alert_event(alert))
    return alert


def location_response(document: dict[str, Any]) -> dict[str, Any]:
    """Convert a MongoDB/in-memory location document into the API response dictionary."""
    coordinates = document["location"]["coordinates"]
    raw_states = document.get("zoneStates") or {}
    normalized_states = {
        zone_id: _coerce_zone_state(value) for zone_id, value in raw_states.items()
    }
    timestamp: datetime = document["timestamp"]
    ts_utc = timestamp if timestamp.tzinfo else timestamp.replace(tzinfo=UTC)
    age_seconds = (datetime.now(UTC) - ts_utc).total_seconds()
    return {
        "childId": document["childId"],
        "deviceId": document["childDeviceId"],
        "timestamp": ts_utc,
        "latitude": coordinates[1],
        "longitude": coordinates[0],
        "accuracyMeters": document["accuracy"],
        "speedMps": document.get("speed"),
        "altitudeMeters": document.get("altitude"),
        "batteryLevel": document.get("batteryLevel"),
        "networkStatus": document.get("networkStatus"),
        "activity": document.get("activity"),
        "source": document["locationSource"],
        "zoneStates": normalized_states or None,
        "geofenceStatus": _overall_geofence_status(normalized_states),
        "geofenceVotes": document.get("geofenceVotes"),
        "voterDisagreement": document.get("voterDisagreement"),
        "isStale": age_seconds > settings.heartbeat_timeout_seconds,
    }
