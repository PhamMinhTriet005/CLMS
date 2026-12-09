"""FastAPI application factory and lifecycle hooks."""

from contextlib import asynccontextmanager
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
from app.modules.realtime.store import MemoryLocationStore, MongoLocationStore
from app.modules.realtime.workers import RealtimeWorkers


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize location storage and background MQTT/heartbeat workers."""
    store = (
        MongoLocationStore(settings.mongodb_url, settings.mongodb_database)
        if settings.mongodb_url
        else MemoryLocationStore()
    )
    await store.initialize()
    workers = RealtimeWorkers(store)
    workers.start()
    app.state.location_store = store
    app.state.realtime_workers = workers
    try:
        yield
    finally:
        await workers.stop()
        await store.close()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    application = FastAPI(
        title=settings.app_name,
        version="0.3.0",
        description=(
            "CLMS core management API with authenticated realtime tracking, N-version "
            "geofencing, TOTP MFA, emergency contacts, MQTT ingestion, and WebSocket alerts."
        ),
        lifespan=lifespan,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.middleware("http")
    async def add_trace_id(request: Request, call_next):
        request.state.trace_id = request.headers.get("X-Trace-Id", str(uuid4()))
        response = await call_next(request)
        response.headers["X-Trace-Id"] = request.state.trace_id
        return response

    application.add_exception_handler(ApiError, api_error_handler)
    application.add_exception_handler(RequestValidationError, validation_error_handler)
    application.add_exception_handler(IntegrityError, integrity_error_handler)
    application.add_exception_handler(DBAPIError, database_error_handler)
    application.include_router(health_router)
    application.include_router(api_router, prefix=settings.api_prefix)
    return application


app = create_app()
