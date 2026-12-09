"""Shared response envelope schemas."""

from pydantic import BaseModel


class DataResponse[T](BaseModel):
    """Standard `{ "data": ... }` response wrapper."""

    data: T


class MessageResponse(BaseModel):
    """Standard human-readable status message payload."""

    message: str
