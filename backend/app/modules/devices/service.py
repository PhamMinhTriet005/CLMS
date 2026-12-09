"""Tracking device registration, pairing, and revocation services."""

import hashlib
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.security import hash_secret
from app.db.models import ChildDevicePairing, ChildTrackingDevice
from app.modules.children.service import require_child_access
from app.modules.devices.schemas import DeviceRegisterRequest, DeviceRegistrationResponse
from app.shared.time import utc_now_for_db


def _identifier_digest(identifier: str) -> str:
    normalized = identifier.strip().lower().encode()
    return hashlib.sha256(normalized).hexdigest()


def register_device(
    db: Session,
    parent_id: str,
    child_id: str,
    payload: DeviceRegisterRequest,
) -> DeviceRegistrationResponse:
    """Register a child device, issue a one-time token, and pair it to the caller."""
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    identifier_hash = _identifier_digest(payload.identifier)
    if db.scalar(
        select(ChildTrackingDevice).where(ChildTrackingDevice.identifier_hash == identifier_hash)
    ):
        raise ApiError(
            409, "DEVICE_ALREADY_REGISTERED", "The device identifier is already registered"
        )

    token = secrets.token_urlsafe(32)
    device = ChildTrackingDevice(
        child_id=child_id,
        device_type=payload.device_type,
        device_name=payload.device_name,
        identifier_hash=identifier_hash,
        credential_hash=hash_secret(token),
        credential_reference=hashlib.sha256(token.encode()).hexdigest()[:12],
    )
    db.add(device)
    db.flush()
    db.add(
        ChildDevicePairing(
            parent_id=parent_id,
            child_id=child_id,
            child_device_id=device.child_device_id,
            pairing_status="ACTIVE",
        )
    )
    db.commit()
    db.refresh(device)
    return DeviceRegistrationResponse(device=device, deviceToken=token)


def list_devices(db: Session, parent_id: str, child_id: str) -> list[ChildTrackingDevice]:
    """List all tracking devices bound to `child_id`."""
    require_child_access(db, parent_id, child_id)
    return list(
        db.scalars(
            select(ChildTrackingDevice)
            .where(ChildTrackingDevice.child_id == child_id)
            .order_by(ChildTrackingDevice.registered_at.desc())
        )
    )


def pair_device(db: Session, parent_id: str, child_id: str, device_id: str) -> ChildDevicePairing:
    """Pair an active tracking device with the requesting guardian."""
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    device = db.get(ChildTrackingDevice, device_id)
    if device is None or device.child_id != child_id:
        raise ApiError(404, "DEVICE_NOT_FOUND", "The tracking device was not found for this child")
    if device.device_status != "ACTIVE":
        raise ApiError(409, "DEVICE_NOT_ACTIVE", "Only an active device can be paired")

    existing = db.scalar(
        select(ChildDevicePairing).where(
            ChildDevicePairing.parent_id == parent_id,
            ChildDevicePairing.child_device_id == device_id,
            ChildDevicePairing.pairing_status == "ACTIVE",
        )
    )
    if existing is not None:
        raise ApiError(409, "PAIRING_ALREADY_EXISTS", "The device is already paired to this parent")

    pairing = ChildDevicePairing(
        parent_id=parent_id,
        child_id=child_id,
        child_device_id=device_id,
        pairing_status="ACTIVE",
    )
    db.add(pairing)
    db.commit()
    db.refresh(pairing)
    return pairing


def list_pairings(db: Session, parent_id: str, child_id: str) -> list[ChildDevicePairing]:
    """List pairing history for a child."""
    require_child_access(db, parent_id, child_id)
    return list(
        db.scalars(
            select(ChildDevicePairing)
            .where(ChildDevicePairing.child_id == child_id)
            .order_by(ChildDevicePairing.paired_at.desc())
        )
    )


def unpair_device(db: Session, actor_parent_id: str, pairing_id: str) -> None:
    """Deactivate an active parent-device pairing."""
    pairing = db.get(ChildDevicePairing, pairing_id)
    if pairing is None or pairing.pairing_status != "ACTIVE":
        raise ApiError(404, "PAIRING_NOT_FOUND", "An active pairing was not found")
    access = require_child_access(db, actor_parent_id, pairing.child_id)
    if pairing.parent_id != actor_parent_id and access.access_role != "GUARDIAN":
        raise ApiError(403, "PAIRING_ACCESS_DENIED", "You cannot remove this pairing")
    pairing.pairing_status = "UNPAIRED"
    pairing.unpaired_at = utc_now_for_db()
    db.commit()


def revoke_device(db: Session, parent_id: str, child_id: str, device_id: str) -> None:
    """Revoke a child tracking device and unpair all active pairings."""
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    device = db.get(ChildTrackingDevice, device_id)
    if device is None or device.child_id != child_id:
        raise ApiError(404, "DEVICE_NOT_FOUND", "The tracking device was not found for this child")
    if device.device_status == "REVOKED":
        return

    now = utc_now_for_db()
    active_pairings = db.scalars(
        select(ChildDevicePairing).where(
            ChildDevicePairing.child_device_id == device_id,
            ChildDevicePairing.pairing_status == "ACTIVE",
        )
    )
    for pairing in active_pairings:
        pairing.pairing_status = "UNPAIRED"
        pairing.unpaired_at = now
    db.flush()
    device.device_status = "REVOKED"
    db.commit()
