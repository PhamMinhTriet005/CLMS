"""Security audit logging helper for immutable MySQL `security_audit_log` rows."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.db.models import SecurityAuditLog


def record_security_audit(
    db: Session,
    action: str,
    resource_type: str,
    *,
    parent_id: str | None = None,
    child_id: str | None = None,
    resource_id: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> SecurityAuditLog:
    """Stage an immutable security audit entry in the active database session."""
    entry = SecurityAuditLog(
        parent_id=parent_id,
        child_id=child_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        metadata_json=metadata,
    )
    db.add(entry)
    return entry
