"""Tracking device registration, child linking, pairing, and revocation services."""

import hashlib
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import record_security_audit
from app.core.errors import ApiError
from app.core.security import hash_secret
from app.db.models import (
    AlertEvent,
    Child,
    ChildDevicePairing,
    ChildTrackingDevice,
    ParentChildAccess,
)
from app.modules.children.service import require_child_access
from app.modules.devices.schemas import (
    DeviceRegisterRequest,
    DeviceRegistrationResponse,
    DeviceResponse,
    DeviceUpdateRequest,
    ParentDeviceRegisterRequest,
)
from app.shared.time import utc_now_for_db


def _identifier_digest(identifier: str) -> str:
    normalized = identifier.strip().lower().encode()
    return hashlib.sha256(normalized).hexdigest()


def _child_name_map(db: Session, child_ids: set[str]) -> dict[str, str]:
    if not child_ids:
        return {}
    rows = db.execute(
        select(Child.child_id, Child.full_name).where(Child.child_id.in_(child_ids))
    ).all()
    return {cid: name for cid, name in rows}


def _serialize_device(
    device: ChildTrackingDevice, child_name: str | None = None
) -> DeviceResponse:
    return DeviceResponse(
        deviceId=device.child_device_id,
        childId=device.child_id,
        childName=child_name,
        deviceType=device.device_type,
        deviceName=device.device_name,
        deviceStatus=device.device_status,
        registeredAt=device.registered_at,
        lastSeenAt=device.last_seen_at,
    )


def _unpair_all_active(db: Session, device_id: str) -> None:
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


def _resolve_open_device_alerts(db: Session, device_id: str) -> None:
    open_alerts = db.scalars(
        select(AlertEvent).where(
            AlertEvent.child_device_id == device_id,
            AlertEvent.alert_type.in_(("DEVICE_OFFLINE", "LOW_BATTERY", "LOCATION_UNCERTAIN")),
            AlertEvent.alert_status != "RESOLVED",
        )
    )
    for alert in open_alerts:
        alert.alert_status = "RESOLVED"


def _require_device_manage_access(
    db: Session, parent_id: str, device: ChildTrackingDevice
) -> None:
    if device.child_id is not None:
        require_child_access(db, parent_id, device.child_id, {"GUARDIAN"})
        return
    if device.registered_by_parent_id != parent_id:
        raise ApiError(403, "DEVICE_ACCESS_DENIED", "You are not authorized to manage this device")


def register_device(
    db: Session,
    parent_id: str,
    child_id: str,
    payload: DeviceRegisterRequest,
) -> DeviceRegistrationResponse:
    """Register a child device bound to `child_id`, issue a token, and pair it."""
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
        registered_by_parent_id=parent_id,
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
    child = db.get(Child, child_id)
    return DeviceRegistrationResponse(
        device=_serialize_device(device, child.full_name if child else None),
        deviceToken=token,
    )


def register_parent_device(
    db: Session,
    parent_id: str,
    payload: ParentDeviceRegisterRequest,
) -> DeviceRegistrationResponse:
    """Register a tracking device under `parent_id`, optionally without a child yet."""
    if payload.child_id is not None:
        return register_device(db, parent_id, payload.child_id, payload)

    identifier_hash = _identifier_digest(payload.identifier)
    if db.scalar(
        select(ChildTrackingDevice).where(ChildTrackingDevice.identifier_hash == identifier_hash)
    ):
        raise ApiError(
            409, "DEVICE_ALREADY_REGISTERED", "The device identifier is already registered"
        )

    token = secrets.token_urlsafe(32)
    device = ChildTrackingDevice(
        child_id=None,
        registered_by_parent_id=parent_id,
        device_type=payload.device_type,
        device_name=payload.device_name,
        identifier_hash=identifier_hash,
        credential_hash=hash_secret(token),
        credential_reference=hashlib.sha256(token.encode()).hexdigest()[:12],
    )
    db.add(device)
    db.flush()
    record_security_audit(
        db,
        "DEVICE_REGISTERED",
        "DEVICE",
        parent_id=parent_id,
        child_id=None,
        resource_id=device.child_device_id,
        metadata={"deviceType": payload.device_type},
    )
    db.commit()
    db.refresh(device)
    return DeviceRegistrationResponse(
        device=_serialize_device(device, None),
        deviceToken=token,
    )


def list_all_devices(
    db: Session, parent_id: str, *, include_revoked: bool = False
) -> list[DeviceResponse]:
    """List devices owned by `parent_id` or linked to accessible children."""
    active_child_ids = list(
        db.scalars(
            select(ParentChildAccess.child_id).where(
                ParentChildAccess.parent_id == parent_id,
                ParentChildAccess.access_status == "ACTIVE",
            )
        )
    )
    ownership_filter = ChildTrackingDevice.registered_by_parent_id == parent_id
    if active_child_ids:
        ownership_filter = ownership_filter | ChildTrackingDevice.child_id.in_(active_child_ids)

    query = select(ChildTrackingDevice).where(ownership_filter)
    if not include_revoked:
        query = query.where(ChildTrackingDevice.device_status == "ACTIVE")

    devices = list(
        db.scalars(
            query.order_by(
                ChildTrackingDevice.child_id.is_not(None),
                ChildTrackingDevice.registered_at.desc(),
            )
        )
    )
    child_ids = {device.child_id for device in devices if device.child_id is not None}
    names = _child_name_map(db, child_ids)
    return [_serialize_device(device, names.get(device.child_id or "")) for device in devices]


def list_devices(
    db: Session, parent_id: str, child_id: str, *, include_revoked: bool = False
) -> list[DeviceResponse]:
    """List tracking devices bound to `child_id`."""
    require_child_access(db, parent_id, child_id)
    child = db.get(Child, child_id)
    child_name = child.full_name if child else None
    query = select(ChildTrackingDevice).where(ChildTrackingDevice.child_id == child_id)
    if not include_revoked:
        query = query.where(ChildTrackingDevice.device_status == "ACTIVE")
    devices = list(db.scalars(query.order_by(ChildTrackingDevice.registered_at.desc())))
    return [_serialize_device(device, child_name) for device in devices]


def update_device(
    db: Session,
    parent_id: str,
    device_id: str,
    payload: DeviceUpdateRequest,
) -> DeviceResponse:
    """Update a device's friendly name or link/reassign it to a child profile."""
    device = db.get(ChildTrackingDevice, device_id)
    if device is None:
        raise ApiError(404, "DEVICE_NOT_FOUND", "The tracking device was not found")

    _require_device_manage_access(db, parent_id, device)

    if "device_name" in payload.model_fields_set:
        device.device_name = payload.device_name

    if "child_id" in payload.model_fields_set and payload.child_id != device.child_id:
        if device.device_status != "ACTIVE":
            raise ApiError(409, "DEVICE_NOT_ACTIVE", "Only an active device can be linked")
        if payload.child_id is not None:
            require_child_access(db, parent_id, payload.child_id, {"GUARDIAN"})

        _unpair_all_active(db, device_id)
        _resolve_open_device_alerts(db, device_id)
        db.flush()

        previous_child_id = device.child_id
        device.child_id = payload.child_id
        db.flush()

        if payload.child_id is not None:
            db.add(
                ChildDevicePairing(
                    parent_id=parent_id,
                    child_id=payload.child_id,
                    child_device_id=device_id,
                    pairing_status="ACTIVE",
                )
            )
            audit_action = "DEVICE_LINKED"
        else:
            audit_action = "DEVICE_UNLINKED"

        record_security_audit(
            db,
            audit_action,
            "DEVICE",
            parent_id=parent_id,
            child_id=payload.child_id or previous_child_id,
            resource_id=device_id,
            metadata={"previousChildId": previous_child_id, "newChildId": payload.child_id},
        )

    db.commit()
    db.refresh(device)
    child_name = None
    if device.child_id is not None:
        child = db.get(Child, device.child_id)
        child_name = child.full_name if child else None
    return _serialize_device(device, child_name)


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
    """Revoke a child tracking device bound to `child_id` and unpair all pairings."""
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    device = db.get(ChildTrackingDevice, device_id)
    if device is None or device.child_id != child_id:
        raise ApiError(404, "DEVICE_NOT_FOUND", "The tracking device was not found for this child")
    if device.device_status == "REVOKED":
        return

    _unpair_all_active(db, device_id)
    _resolve_open_device_alerts(db, device_id)
    db.flush()
    device.device_status = "REVOKED"
    db.commit()


def revoke_device_by_id(db: Session, parent_id: str, device_id: str) -> None:
    """Revoke either a linked or unassigned tracking device owned by the parent."""
    device = db.get(ChildTrackingDevice, device_id)
    if device is None:
        raise ApiError(404, "DEVICE_NOT_FOUND", "The tracking device was not found")
    _require_device_manage_access(db, parent_id, device)
    if device.device_status == "REVOKED":
        return

    _unpair_all_active(db, device_id)
    _resolve_open_device_alerts(db, device_id)
    db.flush()
    device.device_status = "REVOKED"
    record_security_audit(
        db,
        "DEVICE_REVOKED",
        "DEVICE",
        parent_id=parent_id,
        child_id=device.child_id,
        resource_id=device_id,
    )
    db.commit()
