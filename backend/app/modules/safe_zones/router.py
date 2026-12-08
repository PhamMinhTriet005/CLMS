from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent
from app.db.models import ParentAccount
from app.db.session import get_db
from app.modules.safe_zones.schemas import (
    SafeZoneAuditResponse,
    SafeZoneCreateRequest,
    SafeZoneResponse,
    SafeZoneUpdateRequest,
)
from app.modules.safe_zones.service import (
    create_safe_zone,
    deactivate_safe_zone,
    get_safe_zone,
    list_audit_logs,
    list_safe_zones,
    update_safe_zone,
)
from app.shared.schemas import DataResponse

router = APIRouter(prefix="/children/{child_id}/safe-zones", tags=["Safe zones"])


@router.post("", response_model=DataResponse[SafeZoneResponse], status_code=status.HTTP_201_CREATED)
def create(
    child_id: str,
    payload: SafeZoneCreateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    return DataResponse(data=create_safe_zone(db, parent.parent_id, child_id, payload))


@router.get("", response_model=DataResponse[list[SafeZoneResponse]])
def list_for_child(
    child_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[SafeZoneResponse]]:
    return DataResponse(data=list_safe_zones(db, parent.parent_id, child_id))


@router.get("/{zone_id}", response_model=DataResponse[SafeZoneResponse])
def detail(
    child_id: str,
    zone_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    return DataResponse(data=get_safe_zone(db, parent.parent_id, child_id, zone_id))


@router.patch("/{zone_id}", response_model=DataResponse[SafeZoneResponse])
def update(
    child_id: str,
    zone_id: str,
    payload: SafeZoneUpdateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    return DataResponse(data=update_safe_zone(db, parent.parent_id, child_id, zone_id, payload))


@router.post("/{zone_id}/deactivate", response_model=DataResponse[SafeZoneResponse])
def deactivate(
    child_id: str,
    zone_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    return DataResponse(data=deactivate_safe_zone(db, parent.parent_id, child_id, zone_id))


@router.get("/{zone_id}/audit", response_model=DataResponse[list[SafeZoneAuditResponse]])
def audit(
    child_id: str,
    zone_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[SafeZoneAuditResponse]]:
    return DataResponse(data=list_audit_logs(db, parent.parent_id, child_id, zone_id))
