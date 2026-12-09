"""Tracking device and pairing endpoints."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent
from app.db.models import ParentAccount
from app.db.session import get_db
from app.modules.devices.schemas import (
    DeviceRegisterRequest,
    DeviceRegistrationResponse,
    DeviceResponse,
    DeviceUpdateRequest,
    PairingResponse,
    ParentDeviceRegisterRequest,
)
from app.modules.devices.service import (
    list_all_devices,
    list_devices,
    list_pairings,
    pair_device,
    register_device,
    register_parent_device,
    revoke_device,
    revoke_device_by_id,
    unpair_device,
    update_device,
)
from app.shared.schemas import DataResponse, MessageResponse

router = APIRouter(tags=["Devices and pairings"])


@router.post(
    "/devices",
    response_model=DataResponse[DeviceRegistrationResponse],
    status_code=status.HTTP_201_CREATED,
)
def register_parent_owned(
    payload: ParentDeviceRegisterRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[DeviceRegistrationResponse]:
    """Register a tracking device under the parent account for manual child linking."""
    return DataResponse(data=register_parent_device(db, parent.parent_id, payload))


@router.get("/devices", response_model=DataResponse[list[DeviceResponse]])
def all_devices(
    include_revoked: bool = Query(default=False, alias="includeRevoked"),
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[DeviceResponse]]:
    """List registered devices owned by the parent or linked to accessible children."""
    return DataResponse(
        data=list_all_devices(db, parent.parent_id, include_revoked=include_revoked)
    )


@router.patch("/devices/{device_id}", response_model=DataResponse[DeviceResponse])
def patch_device(
    device_id: str,
    payload: DeviceUpdateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[DeviceResponse]:
    """Update a device's friendly name or link/reassign it to a child profile."""
    return DataResponse(data=update_device(db, parent.parent_id, device_id, payload))


@router.delete("/devices/{device_id}", response_model=DataResponse[MessageResponse])
def revoke_by_id(
    device_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MessageResponse]:
    """Revoke a registered tracking device owned by the parent or a guarded child."""
    revoke_device_by_id(db, parent.parent_id, device_id)
    return DataResponse(data=MessageResponse(message="Device revoked"))


@router.post(
    "/children/{child_id}/devices",
    response_model=DataResponse[DeviceRegistrationResponse],
    status_code=status.HTTP_201_CREATED,
)
def register(
    child_id: str,
    payload: DeviceRegisterRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[DeviceRegistrationResponse]:
    """Register a child tracking device and return its one-time device token."""
    return DataResponse(data=register_device(db, parent.parent_id, child_id, payload))


@router.get("/children/{child_id}/devices", response_model=DataResponse[list[DeviceResponse]])
def devices(
    child_id: str,
    include_revoked: bool = Query(default=False, alias="includeRevoked"),
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[DeviceResponse]]:
    """List tracking devices for a child."""
    return DataResponse(
        data=list_devices(db, parent.parent_id, child_id, include_revoked=include_revoked)
    )


@router.post(
    "/children/{child_id}/devices/{device_id}/pairings",
    response_model=DataResponse[PairingResponse],
    status_code=status.HTTP_201_CREATED,
)
def pair(
    child_id: str,
    device_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[PairingResponse]:
    """Pair a child tracking device with the authenticated parent."""
    return DataResponse(data=pair_device(db, parent.parent_id, child_id, device_id))


@router.get("/children/{child_id}/pairings", response_model=DataResponse[list[PairingResponse]])
def pairings(
    child_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[PairingResponse]]:
    """List device pairings for a child."""
    return DataResponse(data=list_pairings(db, parent.parent_id, child_id))


@router.delete("/pairings/{pairing_id}", response_model=DataResponse[MessageResponse])
def unpair(
    pairing_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MessageResponse]:
    """Unpair an active parent-device pairing."""
    unpair_device(db, parent.parent_id, pairing_id)
    return DataResponse(data=MessageResponse(message="Device unpaired"))


@router.delete(
    "/children/{child_id}/devices/{device_id}", response_model=DataResponse[MessageResponse]
)
def revoke(
    child_id: str,
    device_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MessageResponse]:
    """Revoke a child tracking device."""
    revoke_device(db, parent.parent_id, child_id, device_id)
    return DataResponse(data=MessageResponse(message="Device revoked"))
