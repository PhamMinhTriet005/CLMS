from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def new_uuid() -> str:
    return str(uuid4())


class ParentAccount(Base):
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


class Child(Base):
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
    __tablename__ = "child_tracking_device"
    __table_args__ = (
        UniqueConstraint("child_device_id", "child_id", name="uq_tracking_device_child_pair"),
    )

    child_device_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    child_id: Mapped[str] = mapped_column(String(36), ForeignKey("child.child_id"), nullable=False)
    device_type: Mapped[str] = mapped_column(String(32), nullable=False)
    identifier_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    credential_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    credential_reference: Mapped[str | None] = mapped_column(String(255))
    device_status: Mapped[str] = mapped_column(String(16), nullable=False, default="ACTIVE")
    registered_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime)


class ChildDevicePairing(Base):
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


class SafeZone(Base):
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
    __tablename__ = "circular_safe_zone"

    zone_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("safe_zone.zone_id"), primary_key=True
    )
    center_latitude: Mapped[Decimal] = mapped_column(Numeric(10, 7), nullable=False)
    center_longitude: Mapped[Decimal] = mapped_column(Numeric(10, 7), nullable=False)
    radius_meters: Mapped[Decimal] = mapped_column(Numeric(12, 3), nullable=False)


class PolygonSafeZoneVertex(Base):
    __tablename__ = "polygon_safe_zone_vertex"

    zone_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("safe_zone.zone_id"), primary_key=True
    )
    vertex_number: Mapped[int] = mapped_column(Integer, primary_key=True)
    latitude: Mapped[Decimal] = mapped_column(Numeric(10, 7), nullable=False)
    longitude: Mapped[Decimal] = mapped_column(Numeric(10, 7), nullable=False)


class SafeZoneAuditLog(Base):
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
