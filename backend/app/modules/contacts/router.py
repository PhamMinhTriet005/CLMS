"""Emergency contact management endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent
from app.db.models import ParentAccount
from app.db.session import get_db
from app.modules.contacts.schemas import (
    EmergencyContactCreateRequest,
    EmergencyContactResponse,
    EmergencyContactUpdateRequest,
)
from app.modules.contacts.service import (
    create_emergency_contact,
    delete_emergency_contact,
    list_emergency_contacts,
    update_emergency_contact,
)
from app.shared.schemas import DataResponse, MessageResponse

router = APIRouter(prefix="/children/{child_id}/emergency-contacts", tags=["Emergency contacts"])


@router.get("", response_model=DataResponse[list[EmergencyContactResponse]])
def list_contacts(
    child_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[EmergencyContactResponse]]:
    """List active emergency contacts for a child ordered by priority."""
    return DataResponse(data=list_emergency_contacts(db, parent.parent_id, child_id))


@router.post(
    "",
    response_model=DataResponse[EmergencyContactResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_contact(
    child_id: str,
    payload: EmergencyContactCreateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[EmergencyContactResponse]:
    """Create a prioritized emergency contact for a child."""
    return DataResponse(data=create_emergency_contact(db, parent.parent_id, child_id, payload))


@router.patch("/{contact_id}", response_model=DataResponse[EmergencyContactResponse])
def update_contact(
    child_id: str,
    contact_id: str,
    payload: EmergencyContactUpdateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[EmergencyContactResponse]:
    """Update an emergency contact."""
    return DataResponse(
        data=update_emergency_contact(db, parent.parent_id, child_id, contact_id, payload)
    )


@router.delete("/{contact_id}", response_model=DataResponse[MessageResponse])
def delete_contact(
    child_id: str,
    contact_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MessageResponse]:
    """Deactivate an emergency contact."""
    delete_emergency_contact(db, parent.parent_id, child_id, contact_id)
    return DataResponse(data=MessageResponse(message="Emergency contact removed"))
