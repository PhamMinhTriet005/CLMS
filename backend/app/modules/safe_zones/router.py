"""Safe-zone CRUD, audit history, and rollback endpoints."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent, require_mfa_for_sensitive_action
from app.db.models import ParentAccount
from app.db.session import get_db
from app.modules.safe_zones.schemas import (
    SafeZoneAuditResponse,
    SafeZoneCreateRequest,
    SafeZoneResponse,
    SafeZoneRollbackRequest,
    SafeZoneUpdateRequest,
)
from app.modules.safe_zones.service import (
    create_safe_zone,
    deactivate_safe_zone,
    get_safe_zone,
    list_audit_logs,
    list_child_audit_logs,
    list_safe_zones,
    rollback_safe_zone,
    update_safe_zone,
)
from app.shared.schemas import DataResponse

router = APIRouter(prefix="/children/{child_id}/safe-zones", tags=["Safe zones"])


@router.post(
    "",
    response_model=DataResponse[SafeZoneResponse],
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_mfa_for_sensitive_action)],
)
def create(
    child_id: str,
    payload: SafeZoneCreateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    """Create a circular or four-point polygon safe zone."""
    return DataResponse(data=create_safe_zone(db, parent.parent_id, child_id, payload))


@router.get("", response_model=DataResponse[list[SafeZoneResponse]])
def list_for_child(
    child_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[SafeZoneResponse]]:
    """List all safe zones for a child."""
    return DataResponse(data=list_safe_zones(db, parent.parent_id, child_id))


@router.get("/audit", response_model=DataResponse[list[SafeZoneAuditResponse]])
def child_audit(
    child_id: str,
    limit: int = Query(default=50, ge=1, le=200),
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[SafeZoneAuditResponse]]:
    """List immutable safe-zone audit history across all zones for a child."""
    return DataResponse(data=list_child_audit_logs(db, parent.parent_id, child_id, limit))


@router.get("/{zone_id}", response_model=DataResponse[SafeZoneResponse])
def detail(
    child_id: str,
    zone_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    """Get a single safe zone by ID."""
    return DataResponse(data=get_safe_zone(db, parent.parent_id, child_id, zone_id))


@router.patch(
    "/{zone_id}",
    response_model=DataResponse[SafeZoneResponse],
    dependencies=[Depends(require_mfa_for_sensitive_action)],
)
def update(
    child_id: str,
    zone_id: str,
    payload: SafeZoneUpdateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    """Update safe-zone name, geometry, or activation state."""
    return DataResponse(data=update_safe_zone(db, parent.parent_id, child_id, zone_id, payload))


@router.post(
    "/{zone_id}/deactivate",
    response_model=DataResponse[SafeZoneResponse],
    dependencies=[Depends(require_mfa_for_sensitive_action)],
)
def deactivate(
    child_id: str,
    zone_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    """Deactivate an active safe zone."""
    return DataResponse(data=deactivate_safe_zone(db, parent.parent_id, child_id, zone_id))


@router.post(
    "/{zone_id}/rollback",
    response_model=DataResponse[SafeZoneResponse],
    dependencies=[Depends(require_mfa_for_sensitive_action)],
)
def rollback(
    child_id: str,
    zone_id: str,
    payload: SafeZoneRollbackRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[SafeZoneResponse]:
    """Roll back a safe zone to a prior immutable audit snapshot."""
    return DataResponse(
        data=rollback_safe_zone(db, parent.parent_id, child_id, zone_id, payload.audit_id)
    )


@router.get("/{zone_id}/audit", response_model=DataResponse[list[SafeZoneAuditResponse]])
def audit(
    child_id: str,
    zone_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[SafeZoneAuditResponse]]:
    """List immutable audit entries for a specific safe zone."""
    return DataResponse(data=list_audit_logs(db, parent.parent_id, child_id, zone_id))
