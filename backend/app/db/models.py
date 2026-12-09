"""SQLAlchemy ORM models mapping the CLMS MySQL schema."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Integer,
    LargeBinary,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def new_uuid() -> str:
    """Return a stringified UUID4 primary key."""
    return str(uuid4())


class ParentAccount(Base):
    """Registered parent or guardian account."""

    __tablename__ = "parent_account"

    parent_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    username: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str | None] = mapped_column(String(254))
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    phone_number: Mapped[str | None] = mapped_column(String(32))
    account_status: Mapped[str] = mapped_column(String(16), nullable=False, default="ACTIVE")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class ParentMfaFactor(Base):
    """Multi-factor authentication factor (TOTP or WebAuthn) bound to a parent."""

    __tablename__ = "parent_mfa_factor"

    mfa_factor_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    parent_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("parent_account.parent_id"), nullable=False
    )
    factor_type: Mapped[str] = mapped_column(String(16), nullable=False)
    factor_label: Mapped[str | None] = mapped_column(String(100))
    factor_status: Mapped[str] = mapped_column(String(16), nullable=False, default="PENDING")
    secret_ciphertext: Mapped[bytes | None] = mapped_column(LargeBinary(1024))
    credential_id_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    public_key: Mapped[bytes | None] = mapped_column(LargeBinary(2048))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    activated_at: Mapped[datetime | None] = mapped_column(DateTime)
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime)


class Child(Base):
    """Monitored child profile."""

    __tablename__ = "child"

    child_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    birth_date: Mapped[date | None] = mapped_column(Date)
    child_status: Mapped[str] = mapped_column(String(16), nullable=False, default="ACTIVE")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class ParentChildAccess(Base):
    """Authorization link and role between a parent account and a child."""

    __tablename__ = "parent_child_access"

    parent_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("parent_account.parent_id"), primary_key=True
    )
    child_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("child.child_id"), primary_key=True
    )
    relationship_type: Mapped[str] = mapped_column(String(32), nullable=False)
    access_role: Mapped[str] = mapped_column(String(16), nullable=False, default="GUARDIAN")
    access_status: Mapped[str] = mapped_column(String(16), nullable=False, default="PENDING")
    granted_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime)


class ChildTrackingDevice(Base):
    """Child tracking smartphone or smartwatch bound to a child profile."""

    __tablename__ = "child_tracking_device"
    __table_args__ = (
        UniqueConstraint("child_device_id", "child_id", name="uq_tracking_device_child_pair"),
    )

    child_device_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    child_id: Mapped[str] = mapped_column(String(36), ForeignKey("child.child_id"), nullable=False)
    device_type: Mapped[str] = mapped_column(String(32), nullable=False)
    device_name: Mapped[str | None] = mapped_column(String(100))
    identifier_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    credential_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    credential_reference: Mapped[str | None] = mapped_column(String(255))
    device_status: Mapped[str] = mapped_column(String(16), nullable=False, default="ACTIVE")
    registered_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime)


class ChildDevicePairing(Base):
    """Active or historical pairing between a parent and a child tracking device."""

    __tablename__ = "child_device_pairing"
    __table_args__ = (
        ForeignKeyConstraint(
            ["parent_id", "child_id"],
            ["parent_child_access.parent_id", "parent_child_access.child_id"],
        ),
        ForeignKeyConstraint(
            ["child_device_id", "child_id"],
            ["child_tracking_device.child_device_id", "child_tracking_device.child_id"],
        ),
    )

    pairing_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    parent_id: Mapped[str] = mapped_column(String(36), nullable=False)
    child_id: Mapped[str] = mapped_column(String(36), nullable=False)
    child_device_id: Mapped[str] = mapped_column(String(36), nullable=False)
    pairing_status: Mapped[str] = mapped_column(String(16), nullable=False, default="ACTIVE")
    paired_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    unpaired_at: Mapped[datetime | None] = mapped_column(DateTime)


class ChildEmergencyContact(Base):
    """Prioritized emergency contact configured for a child."""

    __tablename__ = "child_emergency_contact"
    __table_args__ = (
        ForeignKeyConstraint(
            ["created_by_parent_id", "child_id"],
            ["parent_child_access.parent_id", "parent_child_access.child_id"],
        ),
    )

    contact_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    child_id: Mapped[str] = mapped_column(String(36), nullable=False)
    created_by_parent_id: Mapped[str] = mapped_column(String(36), nullable=False)
    contact_name: Mapped[str] = mapped_column(String(160), nullable=False)
    relationship: Mapped[str] = mapped_column(String(64), nullable=False)
    phone_number: Mapped[str] = mapped_column(String(32), nullable=False)
    priority: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class SafeZone(Base):
    """Configured circular or four-point polygon safe zone."""

    __tablename__ = "safe_zone"

    zone_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    child_id: Mapped[str] = mapped_column(String(36), nullable=False)
    created_by_parent_id: Mapped[str] = mapped_column(String(36), nullable=False)
    zone_name: Mapped[str] = mapped_column(String(120), nullable=False)
    zone_type: Mapped[str] = mapped_column(String(16), nullable=False)
    zone_status: Mapped[str] = mapped_column(String(16), nullable=False, default="DRAFT")
    configuration_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )

    __table_args__ = (
        UniqueConstraint("zone_id", "child_id", name="uq_safe_zone_child"),
        ForeignKeyConstraint(
            ["created_by_parent_id", "child_id"],
            ["parent_child_access.parent_id", "parent_child_access.child_id"],
        ),
    )


class CircularSafeZone(Base):
    """Point-and-radius geometry for a `CIRCLE` safe zone."""

    __tablename__ = "circular_safe_zone"

    zone_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("safe_zone.zone_id"), primary_key=True
    )
    center_latitude: Mapped[Decimal] = mapped_column(Numeric(10, 7), nullable=False)
    center_longitude: Mapped[Decimal] = mapped_column(Numeric(10, 7), nullable=False)
    radius_meters: Mapped[Decimal] = mapped_column(Numeric(12, 3), nullable=False)


class PolygonSafeZoneVertex(Base):
    """Ordered vertex for a four-point `POLYGON` safe zone."""

    __tablename__ = "polygon_safe_zone_vertex"

    zone_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("safe_zone.zone_id"), primary_key=True
    )
    vertex_number: Mapped[int] = mapped_column(Integer, primary_key=True)
    latitude: Mapped[Decimal] = mapped_column(Numeric(10, 7), nullable=False)
    longitude: Mapped[Decimal] = mapped_column(Numeric(10, 7), nullable=False)


class SafeZoneAuditLog(Base):
    """Immutable audit log of safe-zone mutations and rollbacks."""

    __tablename__ = "safe_zone_audit_log"

    audit_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    zone_id: Mapped[str] = mapped_column(String(36), nullable=False)
    child_id: Mapped[str] = mapped_column(String(36), nullable=False)
    actor_parent_id: Mapped[str] = mapped_column(String(36), nullable=False)
    action: Mapped[str] = mapped_column(String(16), nullable=False)
    previous_configuration: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    new_configuration: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    __table_args__ = (
        ForeignKeyConstraint(["zone_id", "child_id"], ["safe_zone.zone_id", "safe_zone.child_id"]),
        ForeignKeyConstraint(
            ["actor_parent_id", "child_id"],
            ["parent_child_access.parent_id", "parent_child_access.child_id"],
        ),
    )


class AlertEvent(Base):
    """Safety and security alert generated for a child or tracking device."""

    __tablename__ = "alert_events"

    alert_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    child_id: Mapped[str] = mapped_column(String(36), ForeignKey("child.child_id"), nullable=False)
    child_device_id: Mapped[str | None] = mapped_column(String(36))
    zone_id: Mapped[str | None] = mapped_column(String(36))
    alert_type: Mapped[str] = mapped_column(String(32), nullable=False)
    alert_status: Mapped[str] = mapped_column(String(16), nullable=False, default="OPEN")
    occurred_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    details: Mapped[dict[str, Any] | None] = mapped_column(JSON)

    __table_args__ = (
        ForeignKeyConstraint(
            ["child_device_id", "child_id"],
            ["child_tracking_device.child_device_id", "child_tracking_device.child_id"],
        ),
        ForeignKeyConstraint(
            ["zone_id", "child_id"],
            ["safe_zone.zone_id", "safe_zone.child_id"],
        ),
    )


class SecurityAuditLog(Base):
    """Immutable audit log of location reads and MFA lifecycle operations."""

    __tablename__ = "security_audit_log"

    audit_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    parent_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("parent_account.parent_id")
    )
    child_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("child.child_id"))
    action: Mapped[str] = mapped_column(String(48), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(32), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(64))
    metadata_json: Mapped[dict[str, Any] | None] = mapped_column("metadata", JSON)
    occurred_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
