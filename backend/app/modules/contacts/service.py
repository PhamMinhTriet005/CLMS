"""Business logic for child emergency contacts."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.db.models import ChildEmergencyContact
from app.modules.children.service import require_child_access
from app.modules.contacts.schemas import (
    EmergencyContactCreateRequest,
    EmergencyContactUpdateRequest,
)


def _ensure_unique_priority(
    db: Session,
    child_id: str,
    priority: int,
    *,
    exclude_contact_id: str | None = None,
) -> None:
    query = select(ChildEmergencyContact).where(
        ChildEmergencyContact.child_id == child_id,
        ChildEmergencyContact.priority == priority,
        ChildEmergencyContact.is_active.is_(True),
    )
    if exclude_contact_id is not None:
        query = query.where(ChildEmergencyContact.contact_id != exclude_contact_id)
    if db.scalar(query) is not None:
        raise ApiError(
            409,
            "CONTACT_PRIORITY_CONFLICT",
            f"An active emergency contact already uses priority {priority}",
        )


def list_emergency_contacts(
    db: Session, parent_id: str, child_id: str
) -> list[ChildEmergencyContact]:
    """List active emergency contacts for a child ordered by priority."""
    require_child_access(db, parent_id, child_id)
    return list(
        db.scalars(
            select(ChildEmergencyContact)
            .where(
                ChildEmergencyContact.child_id == child_id,
                ChildEmergencyContact.is_active.is_(True),
            )
            .order_by(ChildEmergencyContact.priority.asc())
        )
    )


def create_emergency_contact(
    db: Session,
    parent_id: str,
    child_id: str,
    payload: EmergencyContactCreateRequest,
) -> ChildEmergencyContact:
    """Create a new prioritized emergency contact (GUARDIAN role required)."""
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    _ensure_unique_priority(db, child_id, payload.priority)

    contact = ChildEmergencyContact(
        child_id=child_id,
        created_by_parent_id=parent_id,
        contact_name=payload.contact_name,
        relationship=payload.relationship,
        phone_number=payload.phone_number,
        priority=payload.priority,
        is_active=True,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


def update_emergency_contact(
    db: Session,
    parent_id: str,
    child_id: str,
    contact_id: str,
    payload: EmergencyContactUpdateRequest,
) -> ChildEmergencyContact:
    """Update an active emergency contact (GUARDIAN role required)."""
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    contact = db.get(ChildEmergencyContact, contact_id)
    if contact is None or contact.child_id != child_id or not contact.is_active:
        raise ApiError(404, "CONTACT_NOT_FOUND", "The emergency contact was not found")

    if payload.priority is not None and payload.priority != contact.priority:
        _ensure_unique_priority(db, child_id, payload.priority, exclude_contact_id=contact_id)

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(contact, field, value)
    db.commit()
    db.refresh(contact)
    return contact


def delete_emergency_contact(
    db: Session,
    parent_id: str,
    child_id: str,
    contact_id: str,
) -> None:
    """Deactivate an emergency contact (GUARDIAN role required)."""
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    contact = db.get(ChildEmergencyContact, contact_id)
    if contact is None or contact.child_id != child_id or not contact.is_active:
        raise ApiError(404, "CONTACT_NOT_FOUND", "The emergency contact was not found")

    contact.is_active = False
    db.commit()
