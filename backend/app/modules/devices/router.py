"""Tracking device and pairing endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent
from app.db.models import ParentAccount
from app.db.session import get_db
from app.modules.devices.schemas import (
    DeviceRegisterRequest,
    DeviceRegistrationResponse,
    DeviceResponse,
    PairingResponse,
)
from app.modules.devices.service import (
    list_devices,
    list_pairings,
    pair_device,
    register_device,
    revoke_device,
    unpair_device,
)
from app.shared.schemas import DataResponse, MessageResponse

router = APIRouter(tags=["Devices and pairings"])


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
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[DeviceResponse]]:
    """List tracking devices for a child."""
    return DataResponse(data=list_devices(db, parent.parent_id, child_id))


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
