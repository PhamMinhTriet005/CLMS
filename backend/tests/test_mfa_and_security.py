import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.security import generate_totp_code


def test_profile_update_and_password_change(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    updated = client.patch(
        "/api/v1/auth/me",
        headers=auth_headers,
        json={"fullName": "Guardian Updated", "phoneNumber": "+84901234567"},
    )
    assert updated.status_code == 200
    assert updated.json()["data"]["fullName"] == "Guardian Updated"
    assert updated.json()["data"]["phoneNumber"] == "+84901234567"

    changed = client.post(
        "/api/v1/auth/change-password",
        headers=auth_headers,
        json={"currentPassword": "StrongPass123!", "newPassword": "NewStrongPass456!"},
    )
    assert changed.status_code == 200

    old_login = client.post(
        "/api/v1/auth/login",
        json={"username": "guardian.one", "password": "StrongPass123!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"username": "guardian.one", "password": "NewStrongPass456!"},
    )
    assert new_login.status_code == 200


def test_totp_mfa_lifecycle_and_zone_enforcement_modes(
    client: TestClient,
    auth_headers: dict[str, str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    child_id = client.post(
        "/api/v1/children",
        headers=auth_headers,
        json={"fullName": "MFA Child", "relationshipType": "PARENT"},
    ).json()["data"]["childId"]

    # Default demo mode: enforce_mfa_for_zones is False, zone creation succeeds without MFA.
    status_before = client.get("/api/v1/auth/mfa/status", headers=auth_headers)
    assert status_before.status_code == 200
    assert status_before.json()["data"]["mfaEnabled"] is False
    assert status_before.json()["data"]["enforceForZones"] is False

    demo_zone = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "Demo Home",
            "zoneType": "CIRCLE",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 100,
            },
        },
    )
    assert demo_zone.status_code == 201

    # Enable strict MFA enforcement for zones (production mode).
    monkeypatch.setattr(settings, "enforce_mfa_for_zones", True)
    blocked_un_enrolled = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "Strict Zone",
            "zoneType": "CIRCLE",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 120,
            },
        },
    )
    assert blocked_un_enrolled.status_code == 403
    assert blocked_un_enrolled.json()["error"]["code"] == "MFA_ENROLLMENT_REQUIRED"

    # Enroll and activate TOTP.
    enrolled = client.post(
        "/api/v1/auth/mfa/totp/enroll",
        headers=auth_headers,
        json={"label": "Parent Phone"},
    )
    assert enrolled.status_code == 201
    factor_id = enrolled.json()["data"]["factorId"]
    secret = enrolled.json()["data"]["secret"]
    assert enrolled.json()["data"]["provisioningUri"].startswith("otpauth://totp/")

    bad_activate = client.post(
        "/api/v1/auth/mfa/totp/activate",
        headers=auth_headers,
        json={"factorId": factor_id, "code": "000000"},
    )
    if generate_totp_code(secret) != "000000":
        assert bad_activate.status_code == 401

    code = generate_totp_code(secret)
    activated = client.post(
        "/api/v1/auth/mfa/totp/activate",
        headers=auth_headers,
        json={"factorId": factor_id, "code": code},
    )
    assert activated.status_code == 200
    assert activated.json()["data"]["mfaToken"]

    # Missing X-MFA-Token must now return 403 MFA_REQUIRED.
    blocked_no_token = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers=auth_headers,
        json={
            "zoneName": "Strict Zone",
            "zoneType": "CIRCLE",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 150,
            },
        },
    )
    assert blocked_no_token.status_code == 403
    assert blocked_no_token.json()["error"]["code"] == "MFA_REQUIRED"

    # Verify TOTP step-up token and perform protected mutation.
    verified = client.post(
        "/api/v1/auth/mfa/verify",
        headers=auth_headers,
        json={"code": generate_totp_code(secret)},
    )
    assert verified.status_code == 200
    mfa_token = verified.json()["data"]["mfaToken"]

    allowed = client.post(
        f"/api/v1/children/{child_id}/safe-zones",
        headers={**auth_headers, "X-MFA-Token": mfa_token},
        json={
            "zoneName": "Verified School",
            "zoneType": "CIRCLE",
            "circle": {
                "center": {"latitude": 10.7721, "longitude": 106.6578},
                "radiusMeters": 150,
            },
            "replaceActive": True,
        },
    )
    assert allowed.status_code == 201

    revoked = client.request(
        "DELETE",
        f"/api/v1/auth/mfa/{factor_id}",
        headers=auth_headers,
        json={"password": "StrongPass123!", "code": generate_totp_code(secret)},
    )
    assert revoked.status_code == 200
    status_after = client.get("/api/v1/auth/mfa/status", headers=auth_headers)
    assert status_after.json()["data"]["mfaEnabled"] is False
