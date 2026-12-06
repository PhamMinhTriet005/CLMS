from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import DBAPIError, IntegrityError

from app.api.router import api_router, health_router
from app.core.config import settings
from app.core.errors import (
    ApiError,
    api_error_handler,
    database_error_handler,
    integrity_error_handler,
    validation_error_handler,
)

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Authentication, parent-child access, device pairing and safe-zone API for CLMS.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_trace_id(request: Request, call_next):
    request.state.trace_id = request.headers.get("X-Trace-Id", str(uuid4()))
    response = await call_next(request)
    response.headers["X-Trace-Id"] = request.state.trace_id
    return response


app.add_exception_handler(ApiError, api_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(IntegrityError, integrity_error_handler)
app.add_exception_handler(DBAPIError, database_error_handler)
app.include_router(health_router)
app.include_router(api_router, prefix=settings.api_prefix)
