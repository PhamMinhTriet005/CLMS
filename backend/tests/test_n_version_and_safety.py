from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.core.rate_limit import device_rate_limiter
from app.modules.realtime.geofence import (
    equirectangular_distance,
    evaluate_circle_zone,
    evaluate_polygon_zone,
    haversine_distance,
)


def _setup_child_device_zone(
    client: TestClient, auth_headers: dict[str, str]
) -> tuple[str, str, str]:
    child_id = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "Safety Child", "relationshipType": "PARENT"},
    ).json()["data"]["childId"]
    reg = client.post(
        f"/api/v1/children/{child_id}/devices",
        headers=auth_headers,
        json={"deviceType": "SMARTPHONE", "identifier": "safety-phone-001"},
    ).json()["data"]
    device_id = reg["device"]["deviceId"]
    device_token = reg["deviceToken"]

    client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "Campus",
            "zoneType": "CIRCLE",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 100,
            },
        },
    )
    return child_id, device_id, device_token


def test_n_version_fault_isolation_and_fail_safe_quorum() -> None:
    def broken_distance(_a: tuple[float, float], _b: tuple[float, float]) -> float:
        raise RuntimeError("Simulated numeric overflow")

    # Single version failure is masked by remaining 2 versions (2-of-3 quorum).
    resilient = evaluate_circle_zone(
        (10.7721, 106.6578),
        (10.7721, 106.6578),
        100.0,
        algorithms=[
            ("haversine", haversine_distance),
            ("broken", broken_distance),
            ("equirectangular", equirectangular_distance),
        ],
    )
    assert resilient.verdict == "INSIDE"
    assert resilient.disagreement is True

    # Two version failures violate quorum -> fail-safe UNCERTAIN (never defaults to INSIDE).
    no_quorum = evaluate_circle_zone(
        (10.7721, 106.6578),
        (10.7721, 106.6578),
        100.0,
        algorithms=[
            ("haversine", haversine_distance),
            ("broken_1", broken_distance),
            ("broken_2", broken_distance),
        ],
    )
    assert no_quorum.verdict == "UNCERTAIN"
    assert no_quorum.invalid_reason == "INSUFFICIENT_ALGORITHM_QUORUM"

    # Invalid bow-tie polygon is rejected before voting -> UNCERTAIN.
    bow_tie = [(10.0, 106.0), (11.0, 107.0), (10.0, 107.0), (11.0, 106.0)]
    invalid_poly = evaluate_polygon_zone((10.5, 106.5), bow_tie)
    assert invalid_poly.verdict == "UNCERTAIN"
    assert invalid_poly.invalid_reason == "INVALID_POLYGON_GEOMETRY"


def test_sr2_uncertain_location_and_sec03_rate_limit_with_sos_bypass(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_id, device_id, device_token = _setup_child_device_zone(client, auth_headers)
    now = datetime.now(UTC)

    # Low accuracy emits 422 AND creates a LOCATION_UNCERTAIN parent alert (SR2).
    bad_accuracy = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": device_token},
        json={
            "messageId": "uncertain-acc-0001",
            "childId": child_id,
            "deviceId": device_id,
            "timestamp": now.isoformat(),
            "location": {
                "latitude": 10.7721,
                "longitude": 106.6578,
                "accuracyMeters": 350,
                "source": "NETWORK",
            },
        },
    )
    assert bad_accuracy.status_code == 422

    alerts = client.get(f"/api/v1/children/{child_id}/alerts", headers=auth_headers).json()["data"]
    assert any(alert["alertType"] == "LOCATION_UNCERTAIN" for alert in alerts)

    # Burst past token bucket (burst=4) triggers 429 RATE_LIMIT_EXCEEDED on telemetry,
    # while SOS priority lane continues working unthrottled (SEC-03).
    statuses: list[int] = []
    for idx in range(6):
        resp = client.post(
            "/api/v1/realtime/telemetry",
            headers={"X-Device-Token": device_token},
            json={
                "messageId": f"burst-msg-000{idx}",
                "childId": child_id,
                "deviceId": device_id,
                "timestamp": (now + timedelta(milliseconds=100 * (idx + 1))).isoformat(),
                "location": {
                    "latitude": 10.7721,
                    "longitude": 106.6578,
                    "accuracyMeters": 5,
                    "speedMps": 1.2,
                    "altitudeMeters": 12.5,
                    "source": "FUSED",
                },
                "deviceStatus": {
                    "batteryLevel": 88,
                    "networkStatus": "ONLINE",
                    "activity": "WALKING",
                },
            },
        )
        statuses.append(resp.status_code)

    assert 200 in statuses
    assert 429 in statuses

    # SOS must succeed even while telemetry is rate-limited!
    sos = client.post(
        "/api/v1/realtime/sos",
        headers={"X-Device-Token": device_token},
        json={
            "messageId": "sos-priority-0001",
            "childId": child_id,
            "deviceId": device_id,
            "timestamp": (now + timedelta(seconds=2)).isoformat(),
            "location": {
                "latitude": 10.7721,
                "longitude": 106.6578,
                "accuracyMeters": 5,
            },
        },
    )
    assert sos.status_code == 200
    assert sos.json()["data"]["alertType"] == "SOS"

    device_rate_limiter.reset()
    latest = client.get(f"/api/v1/children/{child_id}/locations/latest", headers=auth_headers)
    assert latest.status_code == 200
    data = latest.json()["data"]
    assert data["geofenceStatus"] == "INSIDE"
    assert data["speedMps"] == 1.2
    assert data["altitudeMeters"] == 12.5
    assert data["activity"] == "WALKING"
    assert data["isStale"] is False
