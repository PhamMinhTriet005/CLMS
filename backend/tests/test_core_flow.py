from fastapi.testclient import TestClient


def _register_and_login(
    client: TestClient, username: str, full_name: str = "Second Parent"
) -> tuple[str, dict[str, str]]:
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "password": "StrongPass123!",
            "fullName": full_name,
        },
    )
    assert registration.status_code == 201
    parent_id = registration.json()["data"]["parentId"]
    login = client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": "StrongPass123!"},
    )
    token = login.json()["data"]["accessToken"]
    return parent_id, {"Authorization": f"Bearer {token}"}


def test_auth_child_device_and_circle_zone_flow(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    me = client.get("/api/v1/auth/me", headers=auth_headers)
    assert me.status_code == 200
    assert me.json()["data"]["username"] == "guardian.one"

    child_response = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={
            "fullName": "Child One",
            "birthDate": "2016-05-12",
            "relationshipType": "PARENT",
        },
    )
    assert child_response.status_code == 201
    child_id = child_response.json()["data"]["childId"]

    device_response = client.post(
        f"/api/v1/children/{child_id}/devices",
        headers=auth_headers,
        json={"deviceType": "SMARTWATCH", "identifier": "watch-serial-001"},
    )
    assert device_response.status_code == 201
    assert device_response.json()["data"]["deviceToken"]

    zone_response = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "Home",
            "zoneType": "CIRCLE",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 250,
            },
            "activate": True,
        },
    )
    assert zone_response.status_code == 201, zone_response.text
    assert zone_response.json()["data"]["zoneStatus"] == "ACTIVE"

    children = client.get("/api/v1/children", headers=auth_headers)
    assert children.status_code == 200
    assert len(children.json()["data"]) == 1


def test_protected_endpoint_requires_bearer_token(client: TestClient) -> None:
    response = client.get("/api/v1/children")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "AUTHENTICATION_REQUIRED"


def test_rejects_self_intersecting_polygon(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "Child Two", "relationshipType": "PARENT"},
    ).json()["data"]
    response = client.post(
        f"/api/v1/children/{child['childId']}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "Invalid bow tie",
            "zoneType": "POLYGON",
            "vertices": [
                {"latitude": 10.0, "longitude": 106.0},
                {"latitude": 11.0, "longitude": 107.0},
                {"latitude": 10.0, "longitude": 107.0},
                {"latitude": 11.0, "longitude": 106.0},
            ],
        },
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_parent_child_invitation_and_viewer_authorization(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    _, viewer_headers = _register_and_login(client, "viewer.parent")
    child = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "Shared Child", "relationshipType": "PARENT"},
    ).json()["data"]
    child_id = child["childId"]

    invitation = client.post(
        f"/api/v1/children/{child_id}/access",
        headers=auth_headers,
        json={
            "username": "viewer.parent",
            "relationshipType": "RELATIVE",
            "accessRole": "VIEWER",
        },
    )
    assert invitation.status_code == 201
    assert invitation.json()["data"]["accessStatus"] == "PENDING"

    accepted = client.post(f"/api/v1/children/{child_id}/access/accept", headers=viewer_headers)
    assert accepted.status_code == 200

    detail = client.get(f"/api/v1/children/{child_id}", headers=viewer_headers)
    assert detail.status_code == 200
    denied = client.patch(
        f"/api/v1/children/{child_id}",
        headers=viewer_headers,
        json={"fullName": "Unauthorized change"},
    )
    assert denied.status_code == 403
    assert denied.json()["error"]["code"] == "CHILD_ROLE_DENIED"


def test_polygon_update_deactivate_and_audit(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_id = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "Polygon Child", "relationshipType": "PARENT"},
    ).json()["data"]["childId"]
    created = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "School",
            "zoneType": "POLYGON",
            "vertices": [
                {"latitude": 10.0, "longitude": 106.0},
                {"latitude": 10.0, "longitude": 107.0},
                {"latitude": 11.0, "longitude": 107.0},
                {"latitude": 11.0, "longitude": 106.0},
            ],
        },
    )
    assert created.status_code == 201, created.text
    zone_id = created.json()["data"]["zoneId"]

    updated = client.patch(
        f"/api/v1/children/{child_id}/safe-zones/{zone_id}",
        headers=auth_headers,
        json={
            "zoneName": "New School",
            "vertices": [
                {"latitude": 10.1, "longitude": 106.1},
                {"latitude": 10.1, "longitude": 107.1},
                {"latitude": 11.1, "longitude": 107.1},
                {"latitude": 11.1, "longitude": 106.1},
            ],
        },
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["data"]["configurationVersion"] == 2
    assert updated.json()["data"]["zoneStatus"] == "ACTIVE"

    deactivated = client.post(
        f"/api/v1/children/{child_id}/safe-zones/{zone_id}/deactivate",
        headers=auth_headers,
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["data"]["zoneStatus"] == "INACTIVE"

    audit = client.get(
        f"/api/v1/children/{child_id}/safe-zones/{zone_id}/audit",
        headers=auth_headers,
    )
    assert audit.status_code == 200
    assert {entry["action"] for entry in audit.json()["data"]} == {
        "CREATE",
        "UPDATE",
        "DEACTIVATE",
    }


def test_health_ready_exposed_at_root_and_api_prefix(client: TestClient) -> None:
    for path in ("/health/ready", "/api/v1/health/ready"):
        response = client.get(path)
        assert response.status_code == 200, path
        data = response.json()["data"]
        assert data["status"] == "ready"
        assert data["mysql"] == "ok"
        assert "locationStore" in data
