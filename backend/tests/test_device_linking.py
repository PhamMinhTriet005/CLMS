from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.db.models import AlertEvent, ChildTrackingDevice
from app.db.session import get_db
from app.main import app
from app.modules.realtime.service import authenticate_device
from app.modules.realtime.workers import check_offline_devices
from app.shared.time import utc_now_for_db


def _register_and_login(client: TestClient, username: str) -> dict[str, str]:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "password": "StrongPass123!",
            "fullName": f"Parent {username}",
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": "StrongPass123!"},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['data']['accessToken']}"}


def _create_child(client: TestClient, auth_headers: dict[str, str], name: str) -> str:
    res = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": name, "relationshipType": "PARENT"},
    )
    assert res.status_code == 201
    return res.json()["data"]["childId"]


def _telemetry(
    device_id: str,
    message_id: str,
    lat: float,
    lng: float,
    child_id: str | None = None,
    seconds_ago: int = 2,
) -> dict:
    payload: dict = {
        "messageId": message_id,
        "deviceId": device_id,
        "timestamp": (datetime.now(UTC) - timedelta(seconds=seconds_ago)).isoformat(),
        "location": {
            "latitude": lat,
            "longitude": lng,
            "accuracyMeters": 5,
            "speedMps": 1,
            "source": "GPS",
        },
        "deviceStatus": {
            "batteryLevel": 92,
            "networkStatus": "ONLINE",
            "activity": "STILL",
        },
    }
    if child_id is not None:
        payload["childId"] = child_id
    return payload


def test_parent_device_registration_linking_reassignment_and_revocation(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_a = _create_child(client, auth_headers, "Minh An")
    child_b = _create_child(client, auth_headers, "Gia Bao")

    # 1. Child phone authenticates with parent account and registers unassigned device.
    reg = client.post(
        "/api/v1/devices",
        headers=auth_headers,
        json={
            "deviceType": "SMARTPHONE",
            "deviceName": "Child Pixel",
            "identifier": "pixel-install-001",
        },
    )
    assert reg.status_code == 201, reg.text
    device_id = reg.json()["data"]["device"]["deviceId"]
    device_token = reg.json()["data"]["deviceToken"]
    assert reg.json()["data"]["device"]["childId"] is None
    assert reg.json()["data"]["device"]["deviceName"] == "Child Pixel"

    # Parent portal lists unassigned device.
    listed = client.get("/api/v1/devices", headers=auth_headers)
    assert listed.status_code == 200
    assert len(listed.json()["data"]) == 1
    assert listed.json()["data"][0]["childId"] is None

    # Telemetry fails cleanly with 409 until parent links a child profile.
    unlinked_telemetry = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": device_token},
        json=_telemetry(device_id, "msg-unlinked-001", 10.7721, 106.6578),
    )
    assert unlinked_telemetry.status_code == 409
    assert unlinked_telemetry.json()["error"]["code"] == "DEVICE_NOT_LINKED"

    # 2. Parent links device manually to Child A on the web.
    linked_a = client.patch(
        f"/api/v1/devices/{device_id}",
        headers=auth_headers,
        json={"childId": child_a, "deviceName": "An's Pixel 8"},
    )
    assert linked_a.status_code == 200, linked_a.text
    assert linked_a.json()["data"]["childId"] == child_a
    assert linked_a.json()["data"]["childName"] == "Minh An"
    assert linked_a.json()["data"]["deviceName"] == "An's Pixel 8"

    # Telemetry and SOS now route to Child A.
    t1 = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": device_token},
        json=_telemetry(device_id, "msg-child-a-0001", 10.7721, 106.6578, child_a, 5),
    )
    assert t1.status_code == 200, t1.text

    sos_a = client.post(
        "/api/v1/realtime/sos",
        headers={"X-Device-Token": device_token},
        json={
            "messageId": "sos-child-a-0001",
            "childId": child_a,
            "deviceId": device_id,
            "timestamp": datetime.now(UTC).isoformat(),
            "location": {"latitude": 10.7721, "longitude": 106.6578, "accuracyMeters": 5},
        },
    )
    assert sos_a.status_code == 200, sos_a.text

    # 3. Parent reassigns the device to Child B even with existing pairings & alert events.
    linked_b = client.patch(
        f"/api/v1/devices/{device_id}",
        headers=auth_headers,
        json={"childId": child_b},
    )
    assert linked_b.status_code == 200, linked_b.text
    assert linked_b.json()["data"]["childId"] == child_b
    assert linked_b.json()["data"]["childName"] == "Gia Bao"

    # Old pairing on Child A is unpaired; Child B has an active pairing.
    pairings_a = client.get(f"/api/v1/children/{child_a}/pairings", headers=auth_headers).json()[
        "data"
    ]
    pairings_b = client.get(f"/api/v1/children/{child_b}/pairings", headers=auth_headers).json()[
        "data"
    ]
    assert pairings_a[0]["pairingStatus"] == "UNPAIRED"
    assert pairings_b[0]["pairingStatus"] == "ACTIVE"

    # Even if the phone still sends stale child_a in payload, server routes to Child B.
    t2 = client.post(
        "/api/v1/realtime/telemetry",
        headers={"X-Device-Token": device_token},
        json=_telemetry(device_id, "msg-child-b-0002", 10.7799, 106.6699, child_a, 1),
    )
    assert t2.status_code == 200, t2.text

    latest_b = client.get(f"/api/v1/children/{child_b}/locations/latest", headers=auth_headers)
    assert latest_b.status_code == 200
    assert latest_b.json()["data"]["latitude"] == 10.7799
    assert latest_b.json()["data"]["childId"] == child_b

    # 4. Parent unlinks device (returns to Unassigned) and then revokes it cleanly.
    unlinked = client.patch(
        f"/api/v1/devices/{device_id}",
        headers=auth_headers,
        json={"childId": None},
    )
    assert unlinked.status_code == 200
    assert unlinked.json()["data"]["childId"] is None

    revoked = client.delete(f"/api/v1/devices/{device_id}", headers=auth_headers)
    assert revoked.status_code == 200
    assert client.get("/api/v1/devices", headers=auth_headers).json()["data"] == []
    with_revoked = client.get(
        "/api/v1/devices?includeRevoked=true", headers=auth_headers
    ).json()["data"]
    assert with_revoked[0]["deviceStatus"] == "REVOKED"


def test_device_management_authorization_blocks_unrelated_or_viewer_parent(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_id = _create_child(client, auth_headers, "Protected Child")
    other_headers = _register_and_login(client, "stranger.parent")

    reg = client.post(
        "/api/v1/devices",
        headers=auth_headers,
        json={"deviceType": "PHONE", "identifier": "protected-phone-001"},
    )
    device_id = reg.json()["data"]["device"]["deviceId"]

    denied_unassigned = client.patch(
        f"/api/v1/devices/{device_id}",
        headers=other_headers,
        json={"deviceName": "Hijacked"},
    )
    assert denied_unassigned.status_code == 403
    assert denied_unassigned.json()["error"]["code"] == "DEVICE_ACCESS_DENIED"

    # Link to child, invite stranger as VIEWER, accept -> VIEWER still cannot mutate device.
    client.patch(
        f"/api/v1/devices/{device_id}",
        headers=auth_headers,
        json={"childId": child_id},
    )
    client.post(
        f"/api/v1/children/{child_id}/access",
        headers=auth_headers,
        json={
            "username": "stranger.parent",
            "relationshipType": "RELATIVE",
            "accessRole": "VIEWER",
        },
    )
    client.post(f"/api/v1/children/{child_id}/access/accept", headers=other_headers)

    viewer_devices = client.get("/api/v1/devices", headers=other_headers)
    assert viewer_devices.status_code == 200
    assert len(viewer_devices.json()["data"]) == 1

    denied_viewer = client.patch(
        f"/api/v1/devices/{device_id}",
        headers=other_headers,
        json={"deviceName": "Viewer Change"},
    )
    assert denied_viewer.status_code == 403
    assert denied_viewer.json()["error"]["code"] == "CHILD_ROLE_DENIED"
    assert authenticate_device is not None


def test_offline_alerts_deduplicated_utc_and_resolved_on_revoke(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_id = _create_child(client, auth_headers, "Offline Watch Child")
    reg = client.post(
        f"/api/v1/children/{child_id}/devices",
        headers=auth_headers,
        json={"deviceType": "SMARTPHONE", "identifier": "offline-dedupe-001"},
    )
    device_id = reg.json()["data"]["device"]["deviceId"]
    device_token = reg.json()["data"]["deviceToken"]

    db_gen = app.dependency_overrides[get_db]()
    db = next(db_gen)
    try:
        # Brand-new device with last_seen_at=None must not spam offline alerts yet.
        assert check_offline_devices(db) == []

        # Simulate device streaming then going silent 25 seconds ago.
        ok = client.post(
            "/api/v1/realtime/telemetry",
            headers={"X-Device-Token": device_token},
            json=_telemetry(device_id, "msg-before-offline", 10.7721, 106.6578, child_id, 2),
        )
        assert ok.status_code == 200

        dev = db.get(ChildTrackingDevice, device_id)
        assert dev is not None
        dev.last_seen_at = utc_now_for_db() - timedelta(seconds=25)
        db.commit()

        first_run = check_offline_devices(db)
        assert len(first_run) == 1
        # Repeated heartbeat ticks during the same offline episode create zero duplicates.
        assert check_offline_devices(db) == []

        # Alert API returns explicit UTC offset (+00:00 or Z).
        alerts = client.get(f"/api/v1/children/{child_id}/alerts", headers=auth_headers).json()[
            "data"
        ]
        assert len(alerts) == 1
        assert alerts[0]["occurredAt"].endswith(("Z", "+00:00"))
        alert_id = alerts[0]["alertId"]

        # Parent resolves the alert while phone is still offline -> no duplicate respawn.
        resolved = client.post(f"/api/v1/alerts/{alert_id}/resolve", headers=auth_headers)
        assert resolved.status_code == 200
        assert check_offline_devices(db) == []

        # Phone reconnects (new telemetry), then drops offline again -> new episode alert fires.
        ok2 = client.post(
            "/api/v1/realtime/telemetry",
            headers={"X-Device-Token": device_token},
            json=_telemetry(device_id, "msg-reconnect-001", 10.7722, 106.6579, child_id, 1),
        )
        assert ok2.status_code == 200
        # Simulate time passing after reconnect: Alert #1 was 60s ago, reconnect happened 30s ago.
        first_alert = db.get(AlertEvent, alert_id)
        assert first_alert is not None
        first_alert.occurred_at = utc_now_for_db() - timedelta(seconds=60)
        dev.last_seen_at = utc_now_for_db() - timedelta(seconds=30)
        db.commit()

        second_episode = check_offline_devices(db)
        assert len(second_episode) == 1

        # Revoking the device automatically resolves its OPEN DEVICE_OFFLINE alert.
        del_resp = client.delete(f"/api/v1/devices/{device_id}", headers=auth_headers)
        assert del_resp.status_code == 200
        final_alerts = client.get(
            f"/api/v1/children/{child_id}/alerts", headers=auth_headers
        ).json()["data"]
        assert all(item["alertStatus"] == "RESOLVED" for item in final_alerts)
    finally:
        db_gen.close()
