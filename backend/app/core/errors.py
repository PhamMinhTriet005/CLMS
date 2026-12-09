"""Structured API error definitions and FastAPI exception handlers."""

from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError, IntegrityError


class ApiError(Exception):
    """Domain or HTTP-layer error serialized into the standard error envelope."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: Any | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details
        self.headers = headers


def _trace_id(request: Request) -> str | None:
    return getattr(request.state, "trace_id", None)


async def api_error_handler(request: Request, exc: ApiError) -> JSONResponse:
    """Serialize `ApiError` exceptions into the standard error payload."""
    return JSONResponse(
        status_code=exc.status_code,
        headers=exc.headers,
        content={
            "error": {
                "code": exc.code,
                "message": exc.message,
                "details": exc.details,
            },
            "traceId": _trace_id(request),
        },
    )


async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    """Serialize Pydantic validation failures into `VALIDATION_ERROR` responses."""
    details = []
    for error in exc.errors():
        serializable_error = dict(error)
        if context := serializable_error.get("ctx"):
            serializable_error["ctx"] = {
                key: str(value) if isinstance(value, Exception) else value
                for key, value in context.items()
            }
        details.append(serializable_error)
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Request validation failed",
                "details": details,
            },
            "traceId": _trace_id(request),
        },
    )


async def integrity_error_handler(request: Request, exc: IntegrityError) -> JSONResponse:
    """Handle SQL integrity constraint violations uniformly."""
    return JSONResponse(
        status_code=409,
        content={
            "error": {
                "code": "DATABASE_CONSTRAINT_VIOLATION",
                "message": "The operation conflicts with a database constraint",
                "details": None,
            },
            "traceId": _trace_id(request),
        },
    )


async def database_error_handler(request: Request, exc: DBAPIError) -> JSONResponse:
    """Handle transient database connectivity failures uniformly."""
    return JSONResponse(
        status_code=503,
        content={
            "error": {
                "code": "DATABASE_UNAVAILABLE",
                "message": "The database operation could not be completed",
                "details": None,
            },
            "traceId": _trace_id(request),
        },
    )
