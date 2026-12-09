"""Realtime tracking, SOS, location history, alert management, and WebSocket routes."""

from datetime import datetime
from math import ceil

import jwt
from fastapi import APIRouter, Depends, Header, Query, Request, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_parent
from app.core.audit import record_security_audit
from app.core.errors import ApiError
from app.core.rate_limit import device_rate_limiter
from app.core.security import decode_access_token
from app.db.models import AlertEvent, ParentAccount
from app.db.session import get_db
from app.modules.children.service import require_child_access
from app.modules.realtime.schemas import (
    AlertResponse,
    IngestionResponse,
    LocationResponse,
    SosRequest,
    TelemetryRequest,
)
from app.modules.realtime.service import ingest_sos, ingest_telemetry, location_response
from app.modules.realtime.store import LocationStore
from app.modules.realtime.ws import connection_manager
from app.shared.schemas import DataResponse

router = APIRouter(tags=["Realtime tracking"])


def get_location_store(request: Request) -> LocationStore:
    """Return the active location store attached during FastAPI lifespan startup."""
    return request.app.state.location_store


@router.post("/realtime/telemetry", response_model=DataResponse[IngestionResponse])
async def telemetry(
    payload: TelemetryRequest,
    x_device_token: str | None = Header(default=None, alias="X-Device-Token"),
    db: Session = Depends(get_db),
    store: LocationStore = Depends(get_location_store),
) -> DataResponse[IngestionResponse]:
    """Ingest a 1-second telemetry update subject to per-device SEC-03 rate limiting."""
    allowed, retry_after = device_rate_limiter.allow(payload.device_id)
    if not allowed:
        raise ApiError(
            429,
            "RATE_LIMIT_EXCEEDED",
            "Device telemetry rate limit exceeded",
            details={"retryAfterSeconds": ceil(retry_after)},
            headers={"Retry-After": str(ceil(retry_after))},
        )
    result = await ingest_telemetry(db, store, connection_manager, payload, x_device_token)
    return DataResponse(data=result)


@router.post("/realtime/sos", response_model=DataResponse[AlertResponse])
async def sos(
    payload: SosRequest,
    x_device_token: str | None = Header(default=None, alias="X-Device-Token"),
    db: Session = Depends(get_db),
) -> DataResponse[AlertResponse]:
    """Ingest an emergency SOS signal on the unthrottled priority lane (SEC-03)."""
    alert = await ingest_sos(db, connection_manager, payload, x_device_token)
    return DataResponse(data=AlertResponse.model_validate(alert))


@router.get(
    "/children/{child_id}/locations/latest",
    response_model=DataResponse[LocationResponse],
)
async def latest_location(
    child_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
    store: LocationStore = Depends(get_location_store),
) -> DataResponse[LocationResponse]:
    """Return the latest location snapshot for an authorized child and log access."""
    require_child_access(db, parent.parent_id, child_id)
    document = await store.get_latest(child_id)
    if document is None:
        raise ApiError(404, "LOCATION_NOT_FOUND", "No location has been received for this child")
    record_security_audit(
        db,
        "LOCATION_LATEST_READ",
        "CHILD_LOCATION",
        parent_id=parent.parent_id,
        child_id=child_id,
        resource_id=document.get("childDeviceId"),
    )
    db.commit()
    return DataResponse(data=LocationResponse.model_validate(location_response(document)))


@router.get(
    "/children/{child_id}/locations/history",
    response_model=DataResponse[list[LocationResponse]],
)
async def location_history(
    child_id: str,
    start: datetime | None = None,
    end: datetime | None = None,
    limit: int = Query(default=100, ge=1, le=1000),
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
    store: LocationStore = Depends(get_location_store),
) -> DataResponse[list[LocationResponse]]:
    """Return historical location records for an authorized child and log access."""
    require_child_access(db, parent.parent_id, child_id)
    if start and end and start > end:
        raise ApiError(422, "INVALID_TIME_RANGE", "start must not be after end")
    documents = await store.get_history(child_id, start, end, limit)
    record_security_audit(
        db,
        "LOCATION_HISTORY_READ",
        "CHILD_LOCATION",
        parent_id=parent.parent_id,
        child_id=child_id,
        metadata={"limit": limit, "resultCount": len(documents)},
    )
    db.commit()
    return DataResponse(
        data=[LocationResponse.model_validate(location_response(item)) for item in documents]
    )


@router.get(
    "/children/{child_id}/alerts",
    response_model=DataResponse[list[AlertResponse]],
)
def list_alerts(
    child_id: str,
    alert_status: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[list[AlertResponse]]:
    """List alerts for an authorized child ordered newest-first."""
    require_child_access(db, parent.parent_id, child_id)
    query = select(AlertEvent).where(AlertEvent.child_id == child_id)
    if alert_status:
        normalized = alert_status.upper()
        if normalized not in {"OPEN", "ACKNOWLEDGED", "RESOLVED"}:
            raise ApiError(422, "INVALID_ALERT_STATUS", "Unsupported alert status")
        query = query.where(AlertEvent.alert_status == normalized)
    alerts = list(db.scalars(query.order_by(AlertEvent.occurred_at.desc()).limit(limit)))
    return DataResponse(data=[AlertResponse.model_validate(alert) for alert in alerts])


def _change_alert_status(
    alert_id: str, target_status: str, parent: ParentAccount, db: Session
) -> DataResponse[AlertResponse]:
    alert = db.get(AlertEvent, alert_id)
    if alert is None:
        raise ApiError(404, "ALERT_NOT_FOUND", "The alert was not found")
    require_child_access(db, parent.parent_id, alert.child_id)
    if alert.alert_status == "RESOLVED" and target_status != "RESOLVED":
        raise ApiError(409, "ALERT_ALREADY_RESOLVED", "A resolved alert cannot be reopened")
    alert.alert_status = target_status
    db.commit()
    db.refresh(alert)
    return DataResponse(data=AlertResponse.model_validate(alert))


@router.post("/alerts/{alert_id}/acknowledge", response_model=DataResponse[AlertResponse])
def acknowledge_alert(
    alert_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[AlertResponse]:
    """Acknowledge an open alert."""
    return _change_alert_status(alert_id, "ACKNOWLEDGED", parent, db)


@router.post("/alerts/{alert_id}/resolve", response_model=DataResponse[AlertResponse])
def resolve_alert(
    alert_id: str,
    parent: ParentAccount = Depends(get_current_parent),
    db: Session = Depends(get_db),
) -> DataResponse[AlertResponse]:
    """Resolve an alert."""
    return _change_alert_status(alert_id, "RESOLVED", parent, db)


@router.websocket("/realtime/ws")
async def parent_websocket(
    websocket: WebSocket,
    token: str = Query(min_length=20),
    db: Session = Depends(get_db),
) -> None:
    """Authenticate a parent JWT and stream live location and alert events."""
    try:
        payload = decode_access_token(token)
    except jwt.PyJWTError:
        await websocket.close(code=4401, reason="Invalid or expired access token")
        return
    parent = db.get(ParentAccount, payload["sub"])
    if parent is None or parent.account_status != "ACTIVE":
        await websocket.close(code=4401, reason="Parent account is unavailable")
        return
    await connection_manager.connect(parent.parent_id, websocket)
    try:
        while True:
            message = await websocket.receive_text()
            if message == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        connection_manager.disconnect(parent.parent_id, websocket)
