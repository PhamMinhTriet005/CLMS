from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.db.models import (
    Child,
    ChildDevicePairing,
    ParentAccount,
    ParentChildAccess,
)
from app.modules.children.schemas import AccessInviteRequest, ChildCreateRequest, ChildUpdateRequest
from app.shared.time import utc_now_for_db


def require_child_access(
    db: Session,
    parent_id: str,
    child_id: str,
    allowed_roles: set[str] | None = None,
) -> ParentChildAccess:
    access = db.get(ParentChildAccess, (parent_id, child_id))
    if access is None or access.access_status != "ACTIVE":
        raise ApiError(403, "CHILD_ACCESS_DENIED", "You are not authorized to access this child")
    if allowed_roles and access.access_role not in allowed_roles:
        raise ApiError(403, "CHILD_ROLE_DENIED", "Your role cannot perform this operation")
    return access


def create_child(db: Session, parent_id: str, payload: ChildCreateRequest) -> Child:
    child = Child(full_name=payload.full_name, birth_date=payload.birth_date)
    db.add(child)
    db.flush()
    db.add(
        ParentChildAccess(
            parent_id=parent_id,
            child_id=child.child_id,
            relationship_type=payload.relationship_type,
            access_role="GUARDIAN",
            access_status="ACTIVE",
            accepted_at=utc_now_for_db(),
        )
    )
    db.commit()
    db.refresh(child)
    return child


def list_children(db: Session, parent_id: str) -> list[Child]:
    return list(
        db.scalars(
            select(Child)
            .join(ParentChildAccess, ParentChildAccess.child_id == Child.child_id)
            .where(
                ParentChildAccess.parent_id == parent_id,
                ParentChildAccess.access_status == "ACTIVE",
                Child.child_status != "ARCHIVED",
            )
            .order_by(Child.full_name)
        )
    )


def get_child(db: Session, parent_id: str, child_id: str) -> Child:
    require_child_access(db, parent_id, child_id)
    child = db.get(Child, child_id)
    if child is None:
        raise ApiError(404, "CHILD_NOT_FOUND", "The child was not found")
    return child


def update_child(db: Session, parent_id: str, child_id: str, payload: ChildUpdateRequest) -> Child:
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    child = db.get(Child, child_id)
    if child is None:
        raise ApiError(404, "CHILD_NOT_FOUND", "The child was not found")
    changes = payload.model_dump(exclude_unset=True)
    for field, value in changes.items():
        setattr(child, field, value)
    db.commit()
    db.refresh(child)
    return child


def invite_parent(
    db: Session,
    actor_parent_id: str,
    child_id: str,
    payload: AccessInviteRequest,
) -> ParentChildAccess:
    require_child_access(db, actor_parent_id, child_id, {"GUARDIAN"})
    target = db.scalar(
        select(ParentAccount).where(func.lower(ParentAccount.username) == payload.username)
    )
    if target is None or target.account_status != "ACTIVE":
        raise ApiError(404, "PARENT_NOT_FOUND", "No active parent account has that username")
    if target.parent_id == actor_parent_id:
        raise ApiError(409, "ACCESS_ALREADY_EXISTS", "You already have access to this child")

    access = db.get(ParentChildAccess, (target.parent_id, child_id))
    if access is not None and access.access_status in {"PENDING", "ACTIVE"}:
        raise ApiError(
            409, "ACCESS_ALREADY_EXISTS", "That parent already has access or an invitation"
        )
    if access is None:
        access = ParentChildAccess(parent_id=target.parent_id, child_id=child_id)
        db.add(access)

    access.relationship_type = payload.relationship_type
    access.access_role = payload.access_role
    access.access_status = "PENDING"
    access.granted_at = utc_now_for_db()
    access.accepted_at = None
    access.revoked_at = None
    db.commit()
    db.refresh(access)
    return access


def accept_invitation(db: Session, parent_id: str, child_id: str) -> ParentChildAccess:
    access = db.get(ParentChildAccess, (parent_id, child_id))
    if access is None or access.access_status != "PENDING":
        raise ApiError(404, "INVITATION_NOT_FOUND", "No pending invitation was found")
    access.access_status = "ACTIVE"
    access.accepted_at = utc_now_for_db()
    access.revoked_at = None
    db.commit()
    db.refresh(access)
    return access


def list_access(db: Session, parent_id: str, child_id: str) -> list[ParentChildAccess]:
    require_child_access(db, parent_id, child_id, {"GUARDIAN"})
    return list(
        db.scalars(
            select(ParentChildAccess)
            .where(ParentChildAccess.child_id == child_id)
            .order_by(ParentChildAccess.granted_at)
        )
    )


def revoke_access(db: Session, actor_parent_id: str, child_id: str, target_parent_id: str) -> None:
    require_child_access(db, actor_parent_id, child_id, {"GUARDIAN"})
    target = db.get(ParentChildAccess, (target_parent_id, child_id))
    if target is None or target.access_status == "REVOKED":
        raise ApiError(404, "ACCESS_NOT_FOUND", "Active or pending access was not found")

    if target.access_role == "GUARDIAN" and target.access_status == "ACTIVE":
        guardian_count = db.scalar(
            select(func.count())
            .select_from(ParentChildAccess)
            .where(
                ParentChildAccess.child_id == child_id,
                ParentChildAccess.access_role == "GUARDIAN",
                ParentChildAccess.access_status == "ACTIVE",
            )
        )
        if guardian_count == 1:
            raise ApiError(409, "LAST_GUARDIAN", "The last active guardian cannot be revoked")

    now = utc_now_for_db()
    active_pairings = db.scalars(
        select(ChildDevicePairing).where(
            ChildDevicePairing.parent_id == target_parent_id,
            ChildDevicePairing.child_id == child_id,
            ChildDevicePairing.pairing_status == "ACTIVE",
        )
    )
    for pairing in active_pairings:
        pairing.pairing_status = "UNPAIRED"
        pairing.unpaired_at = now
    db.flush()

    target.access_status = "REVOKED"
    target.revoked_at = now
    db.commit()
