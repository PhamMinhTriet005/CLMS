"""Shared UTC datetime helpers."""

from datetime import UTC, datetime


def utc_now_for_db() -> datetime:
    """Return naive UTC datetime for MySQL `TIMESTAMP` columns."""
    return datetime.now(UTC).replace(tzinfo=None)
