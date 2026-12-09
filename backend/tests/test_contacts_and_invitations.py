from fastapi.testclient import TestClient


def _register_and_login(client: TestClient, username: str) -> dict[str, str]:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "password": "StrongPass123!",
            "fullName": f"User {username}",
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": "StrongPass123!"},
    )
    return {"Authorization": f"Bearer {login.json()['data']['accessToken']}"}


def test_emergency_contacts_crud_and_priority_uniqueness(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_id = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "Contacts Child", "relationshipType": "PARENT"},
    ).json()["data"]["childId"]

    first = client.post(
        f"/api/v1/children/{child_id}/emergency-contacts",
        headers=auth_headers,
        json={
            "contactName": "Mom",
            "relationship": "MOTHER",
            "phoneNumber": "+84901111222",
            "priority": 1,
        },
    )
    assert first.status_code == 201
    contact_id = first.json()["data"]["contactId"]

    conflict = client.post(
        f"/api/v1/children/{child_id}/emergency-contacts",
        headers=auth_headers,
        json={
            "contactName": "Dad",
            "relationship": "FATHER",
            "phoneNumber": "+84903333444",
            "priority": 1,
        },
    )
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "CONTACT_PRIORITY_CONFLICT"

    updated = client.patch(
        f"/api/v1/children/{child_id}/emergency-contacts/{contact_id}",
        headers=auth_headers,
        json={"priority": 2, "phoneNumber": "+84909999888"},
    )
    assert updated.status_code == 200
    assert updated.json()["data"]["priority"] == 2

    listed = client.get(f"/api/v1/children/{child_id}/emergency-contacts", headers=auth_headers)
    assert listed.status_code == 200
    assert len(listed.json()["data"]) == 1

    deleted = client.delete(
        f"/api/v1/children/{child_id}/emergency-contacts/{contact_id}",
        headers=auth_headers,
    )
    assert deleted.status_code == 200
    listed_after = client.get(
        f"/api/v1/children/{child_id}/emergency-contacts", headers=auth_headers
    )
    assert listed_after.json()["data"] == []


def test_pending_invitations_list_viewer_rbac_and_device_name(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    viewer_headers = _register_and_login(client, "co.viewer")
    child_id = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "Shared Child", "relationshipType": "PARENT"},
    ).json()["data"]["childId"]

    device = client.post(
        f"/api/v1/children/{child_id}/devices",
        headers=auth_headers,
        json={
            "deviceType": "SMARTPHONE",
            "deviceName": "An's Pixel",
            "identifier": "pixel-device-01",
        },
    )
    assert device.status_code == 201
    assert device.json()["data"]["device"]["deviceName"] == "An's Pixel"

    invite = client.post(
        f"/api/v1/children/{child_id}/access",
        headers=auth_headers,
        json={"username": "co.viewer", "relationshipType": "AUNT", "accessRole": "VIEWER"},
    )
    assert invite.status_code == 201

    pending = client.get("/api/v1/children/invitations", headers=viewer_headers)
    assert pending.status_code == 200
    assert len(pending.json()["data"]) == 1
    assert pending.json()["data"][0]["childId"] == child_id

    accept = client.post(f"/api/v1/children/{child_id}/access/accept", headers=viewer_headers)
    assert accept.status_code == 200

    pending_after = client.get("/api/v1/children/invitations", headers=viewer_headers)
    assert pending_after.json()["data"] == []

    denied_contact = client.post(
        f"/api/v1/children/{child_id}/emergency-contacts",
        headers=viewer_headers,
        json={
            "contactName": "Unauthorized",
            "relationship": "OTHER",
            "phoneNumber": "+84901234567",
            "priority": 3,
        },
    )
    assert denied_contact.status_code == 403
    assert denied_contact.json()["error"]["code"] == "CHILD_ROLE_DENIED"
