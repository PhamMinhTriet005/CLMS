from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient


def _create_tracking_setup(
    client: TestClient, auth_headers: dict[str, str]
) -> tuple[str, str, str]:
    child = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "Realtime Child", "relationshipType": "PARENT"},
    )
    assert child.status_code == 201
    child_id = child.json()["data"]["childId"]
    device = client.post(
        f"/api/v1/children/{child_id}/devices",
        headers=auth_headers,
        json={"deviceType": "SMARTWATCH", "identifier": "realtime-watch-001"},
    )
    assert device.status_code == 201
    device_id = device.json()["data"]["device"]["deviceId"]
    device_token = device.json()["data"]["deviceToken"]
    zone = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "Tiny home zone",
            "zoneType": "CIRCLE",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 20,
            },
        },
    )
    assert zone.status_code == 201
    return child_id, device_id, device_token


def _telemetry_payload(
    child_id: str,
    device_id: str,
    message_id: str,
    timestamp: datetime,
    latitude: float,
    longitude: float,
) -> dict:
    return {
        "messageId": message_id,
        "childId": child_id,
        "deviceId": device_id,
        "timestamp": timestamp.isoformat(),
        "location": {
            "latitude": latitude,
            "longitude": longitude,
            "accuracyMeters": 5,
            "speedMps": 20,
            "source": "GPS",
        },
        "deviceStatus": {
            "batteryLevel": 80,
            "networkStatus": "ONLINE",
            "activity": "MOVING",
        },
    }


def test_telemetry_zone_exit_latest_history_and_duplicate(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_id, device_id, token = _create_tracking_setup(client, auth_headers)
    now = datetime.now(UTC)
    inside = _telemetry_payload(
        child_id,
        device_id,
        "message-inside-0001",
        now - timedelta(seconds=5),
        10.7721,
        106.6578,
    )
    first = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": token},
        json=inside,
    )
    assert first.status_code == 200, first.text
    assert first.json()["data"]["alertsCreated"] == []

    outside = _telemetry_payload(
        child_id,
        device_id,
        "message-outside-0002",
        now - timedelta(seconds=3),
        10.7724,
        106.6578,
    )
    second = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": token},
        json=outside,
    )
    assert second.status_code == 200, second.text
    assert len(second.json()["data"]["alertsCreated"]) == 1

    duplicate = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": token},
        json=outside,
    )
    assert duplicate.status_code == 200
    assert duplicate.json()["data"]["validationStatus"] == "DUPLICATE_IGNORED"

    latest = client.get(f"/api/v1/children/{child_id}/locations/latest", headers=auth_headers)
    assert latest.status_code == 200
    assert latest.json()["data"]["latitude"] == 10.7724

    history = client.get(f"/api/v1/children/{child_id}/locations/history", headers=auth_headers)
    assert history.status_code == 200
    assert len(history.json()["data"]) == 2

    alerts = client.get(f"/api/v1/children/{child_id}/alerts", headers=auth_headers)
    assert alerts.status_code == 200
    assert alerts.json()["data"][0]["alertType"] == "ZONE_EXIT"


def test_device_auth_gps_validation_sos_and_alert_lifecycle(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_id, device_id, token = _create_tracking_setup(client, auth_headers)
    now = datetime.now(UTC)
    payload = _telemetry_payload(
        child_id,
        device_id,
        "message-invalid-auth",
        now,
        10.7721,
        106.6578,
    )
    invalid_auth = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": "wrong-token-that-is-long-enough"},
        json=payload,
    )
    assert invalid_auth.status_code == 401

    payload["messageId"] = "message-bad-accuracy"
    payload["location"]["accuracyMeters"] = 500
    invalid_gps = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": token},
        json=payload,
    )
    assert invalid_gps.status_code == 422
    assert invalid_gps.json()["error"]["code"] == "GPS_ACCURACY_TOO_LOW"

    sos = client.post(
        "/api/v1/realtime/sos",
        headers={"X-Device-Token": token},
        json={
            "messageId": "sos-message-0001",
            "childId": child_id,
            "deviceId": device_id,
            "timestamp": now.isoformat(),
            "location": {
                "latitude": 10.7721,
                "longitude": 106.6578,
                "accuracyMeters": 5,
            },
        },
    )
    assert sos.status_code == 200, sos.text
    assert sos.json()["data"]["alertType"] == "SOS"
    alert_id = sos.json()["data"]["alertId"]

    duplicate_sos = client.post(
        "/api/v1/realtime/sos",
        headers={"X-Device-Token": token},
        json={
            "messageId": "sos-message-0001",
            "childId": child_id,
            "deviceId": device_id,
            "timestamp": now.isoformat(),
            "location": {
                "latitude": 10.7721,
                "longitude": 106.6578,
                "accuracyMeters": 5,
            },
        },
    )
    assert duplicate_sos.status_code == 200
    assert duplicate_sos.json()["data"]["alertId"] == alert_id

    acknowledged = client.post(f"/api/v1/alerts/{alert_id}/acknowledge", headers=auth_headers)
    assert acknowledged.status_code == 200
    assert acknowledged.json()["data"]["alertStatus"] == "ACKNOWLEDGED"
    resolved = client.post(f"/api/v1/alerts/{alert_id}/resolve", headers=auth_headers)
    assert resolved.status_code == 200
    assert resolved.json()["data"]["alertStatus"] == "RESOLVED"
