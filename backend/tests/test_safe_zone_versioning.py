from fastapi.testclient import TestClient


def test_safe_zone_atomic_replace_optimistic_lock_and_rollback(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    child_id = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "Versioned Child", "relationshipType": "PARENT"},
    ).json()["data"]["childId"]

    circle = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "Home Circle",
            "zoneType": "CIRCLE",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 100,
            },
            "activate": True,
        },
    )
    assert circle.status_code == 201
    circle_id = circle.json()["data"]["zoneId"]

    # Optimistic concurrency mismatch returns 409 REVISION_CONFLICT.
    stale_update = client.patch(
        f"/api/v1/children/{child_id}/safe-zones/{circle_id}",
        headers=auth_headers,
        json={"zoneName": "Stale Edit", "expectedVersion": 99},
    )
    assert stale_update.status_code == 409
    assert stale_update.json()["error"]["code"] == "REVISION_CONFLICT"

    # Update circle radius from 100m -> 250m.
    updated_circle = client.patch(
        f"/api/v1/children/{child_id}/safe-zones/{circle_id}",
        headers=auth_headers,
        json={
            "zoneName": "Home Circle Wide",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 250,
            },
            "expectedVersion": 1,
        },
    )
    assert updated_circle.status_code == 200
    assert updated_circle.json()["data"]["configurationVersion"] == 2

    # Rollback to the initial CREATE audit entry (100m).
    audit_entries = client.get(
        f"/api/v1/children/{child_id}/safe-zones/{circle_id}/audit",
        headers=auth_headers,
    ).json()["data"]
    create_entry = next(entry for entry in audit_entries if entry["action"] == "CREATE")

    rolled_back = client.post(
        f"/api/v1/children/{child_id}/safe-zones/{circle_id}/rollback",
        headers=auth_headers,
        json={"auditId": create_entry["auditId"]},
    )
    assert rolled_back.status_code == 200, rolled_back.text
    assert rolled_back.json()["data"]["zoneName"] == "Home Circle"
    assert rolled_back.json()["data"]["circle"]["radiusMeters"] == 100.0
    assert rolled_back.json()["data"]["configurationVersion"] == 3

    # Atomic replaceActive converts active zone from CIRCLE -> 4-point POLYGON cleanly.
    polygon = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "School Yard",
            "zoneType": "POLYGON",
            "vertices": [
                {"latitude": 10.77, "longitude": 106.65},
                {"latitude": 10.77, "longitude": 106.66},
                {"latitude": 10.78, "longitude": 106.66},
                {"latitude": 10.78, "longitude": 106.65},
            ],
            "activate": True,
            "replaceActive": True,
        },
    )
    assert polygon.status_code == 201, polygon.text
    zones = client.get(f"/api/v1/children/{child_id}/safe-zones", headers=auth_headers).json()[
        "data"
    ]
    active = [z for z in zones if z["zoneStatus"] == "ACTIVE"]
    assert len(active) == 1
    assert active[0]["zoneType"] == "POLYGON"

    child_audit = client.get(
        f"/api/v1/children/{child_id}/safe-zones/audit",
        headers=auth_headers,
    )
    assert child_audit.status_code == 200
    assert any(entry["action"] == "ROLLBACK" for entry in child_audit.json()["data"])
