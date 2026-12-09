"""Shared UTC datetime helpers and Pydantic serializers."""

from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator


def utc_now_for_db() -> datetime:
    """Return naive UTC datetime for MySQL `TIMESTAMP` columns."""
    return datetime.now(UTC).replace(tzinfo=None)


def ensure_utc(value: datetime) -> datetime:
    """Attach UTC tzinfo to naive DB datetimes or normalize aware datetimes to UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def format_utc_iso(value: datetime | None) -> str | None:
    """Format a datetime as an ISO-8601 UTC string ending in `Z`."""
    if value is None:
        return None
    return ensure_utc(value).isoformat().replace("+00:00", "Z")


def _ensure_optional_utc(value: datetime | None) -> datetime | None:
    return ensure_utc(value) if value is not None else None


UtcDatetime = Annotated[datetime, AfterValidator(ensure_utc)]
OptionalUtcDatetime = Annotated[datetime | None, AfterValidator(_ensure_optional_utc)]
