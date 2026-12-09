"""Child management, invitations, and parent-child access endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent
from app.db.models import ParentAccount
from app.db.session import get_db
from app.modules.children.schemas import (
    AccessInviteRequest,
    AccessResponse,
    ChildCreateRequest,
    ChildResponse,
    ChildUpdateRequest,
    InvitationResponse,
)
from app.modules.children.service import (
    accept_invitation,
    create_child,
    get_child,
    invite_parent,
    list_access,
    list_children,
    list_pending_invitations,
    revoke_access,
    update_child,
)
from app.shared.schemas import DataResponse, MessageResponse

router = APIRouter(prefix="/children", tags=["Children and access"])


@router.post("", response_model=DataResponse[ChildResponse], status_code=status.HTTP_201_CREATED)
def create(
    payload: ChildCreateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[ChildResponse]:
    """Create a child profile under the authenticated guardian."""
    return DataResponse(data=create_child(db, parent.parent_id, payload))


@router.get("", response_model=DataResponse[list[ChildResponse]])
def list_for_parent(
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[ChildResponse]]:
    """List children accessible to the authenticated parent."""
    return DataResponse(data=list_children(db, parent.parent_id))


@router.get("/invitations", response_model=DataResponse[list[InvitationResponse]])
def pending_invitations(
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[InvitationResponse]]:
    """List pending child-access invitations for the authenticated parent."""
    return DataResponse(data=list_pending_invitations(db, parent.parent_id))


@router.get("/{child_id}", response_model=DataResponse[ChildResponse])
def detail(
    child_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[ChildResponse]:
    """Get details for an accessible child."""
    return DataResponse(data=get_child(db, parent.parent_id, child_id))


@router.patch("/{child_id}", response_model=DataResponse[ChildResponse])
def update(
    child_id: str,
    payload: ChildUpdateRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[ChildResponse]:
    """Update a child's profile."""
    return DataResponse(data=update_child(db, parent.parent_id, child_id, payload))


@router.post(
    "/{child_id}/access",
    response_model=DataResponse[AccessResponse],
    status_code=status.HTTP_201_CREATED,
)
def invite(
    child_id: str,
    payload: AccessInviteRequest,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[AccessResponse]:
    """Invite another parent account to access a child."""
    return DataResponse(data=invite_parent(db, parent.parent_id, child_id, payload))


@router.get("/{child_id}/access", response_model=DataResponse[list[AccessResponse]])
def access_list(
    child_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[AccessResponse]]:
    """List parent access links for a child."""
    return DataResponse(data=list_access(db, parent.parent_id, child_id))


@router.post("/{child_id}/access/accept", response_model=DataResponse[AccessResponse])
def accept(
    child_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[AccessResponse]:
    """Accept a pending invitation for the given child."""
    return DataResponse(data=accept_invitation(db, parent.parent_id, child_id))


@router.delete(
    "/{child_id}/access/{target_parent_id}",
    response_model=DataResponse[MessageResponse],
)
def revoke(
    child_id: str,
    target_parent_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[MessageResponse]:
    """Revoke a parent's access to a child."""
    revoke_access(db, parent.parent_id, child_id, target_parent_id)
    return DataResponse(data=MessageResponse(message="Parent-child access revoked"))
