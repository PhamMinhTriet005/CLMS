from __future__ import annotations

import asyncio
import json
import logging
import ssl
from contextlib import suppress
from datetime import timedelta
from pathlib import Path

from sqlalchemy import select

from app.core.config import settings
from app.db.models import AlertEvent, ChildTrackingDevice
from app.db.session import SessionLocal
from app.modules.realtime.schemas import SosRequest, TelemetryRequest
from app.modules.realtime.service import (
    _alert_payload,
    _parent_ids,
    create_alert,
    ingest_sos,
    ingest_telemetry,
)
from app.modules.realtime.store import LocationStore
from app.modules.realtime.ws import connection_manager
from app.shared.time import utc_now_for_db

logger = logging.getLogger(__name__)


def create_mqtt_tls_context(tls_enabled: bool, ca_cert: str | None) -> ssl.SSLContext | None:
    if not tls_enabled:
        if ca_cert:
            raise ValueError("MQTT CA certificate requires MQTT TLS to be enabled")
        return None
    if ca_cert:
        certificate = Path(ca_cert).expanduser()
        if not certificate.is_file():
            raise FileNotFoundError(f"MQTT CA certificate was not found: {certificate}")
        return ssl.create_default_context(cafile=str(certificate))
    return ssl.create_default_context()


class RealtimeWorkers:
    def __init__(self, store: LocationStore) -> None:
        self.store = store
        self.tasks: list[asyncio.Task[None]] = []

    def start(self) -> None:
        if settings.mqtt_enabled:
            self.tasks.append(asyncio.create_task(self._mqtt_loop(), name="clms-mqtt"))
        if settings.heartbeat_enabled:
            self.tasks.append(asyncio.create_task(self._heartbeat_loop(), name="clms-heartbeat"))

    async def stop(self) -> None:
        for task in self.tasks:
            task.cancel()
        for task in self.tasks:
            with suppress(asyncio.CancelledError):
                await task
        self.tasks.clear()

    async def _mqtt_loop(self) -> None:
        import aiomqtt

        tls_context = create_mqtt_tls_context(settings.mqtt_tls, settings.mqtt_ca_cert)
        while True:
            try:
                kwargs = {
                    "hostname": settings.mqtt_host,
                    "port": settings.mqtt_port,
                    "username": settings.mqtt_username,
                    "password": settings.mqtt_password,
                    "tls_context": tls_context,
                }
                async with aiomqtt.Client(**kwargs) as client:
                    await client.subscribe("clms/devices/+/telemetry", qos=1)
                    await client.subscribe("clms/devices/+/sos", qos=1)
                    async for message in client.messages:
                        await self._handle_mqtt_message(str(message.topic), bytes(message.payload))
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("MQTT worker disconnected; retrying")
                await asyncio.sleep(3)

    async def _handle_mqtt_message(self, topic: str, raw_payload: bytes) -> None:
        try:
            data = json.loads(raw_payload)
            topic_device_id = topic.split("/")[2]
            if data.get("deviceId") != topic_device_id:
                raise ValueError("MQTT topic and payload deviceId do not match")
            with SessionLocal() as db:
                if topic.endswith("/sos"):
                    await ingest_sos(db, connection_manager, SosRequest.model_validate(data))
                else:
                    await ingest_telemetry(
                        db,
                        self.store,
                        connection_manager,
                        TelemetryRequest.model_validate(data),
                    )
        except Exception:
            logger.exception("Rejected MQTT message on topic %s", topic)

    async def _heartbeat_loop(self) -> None:
        while True:
            try:
                await asyncio.sleep(settings.heartbeat_check_seconds)
                cutoff = utc_now_for_db() - timedelta(seconds=settings.heartbeat_timeout_seconds)
                with SessionLocal() as db:
                    devices = list(
                        db.scalars(
                            select(ChildTrackingDevice).where(
                                ChildTrackingDevice.device_status == "ACTIVE",
                                (
                                    (ChildTrackingDevice.last_seen_at.is_not(None))
                                    & (ChildTrackingDevice.last_seen_at < cutoff)
                                )
                                | (
                                    (ChildTrackingDevice.last_seen_at.is_(None))
                                    & (ChildTrackingDevice.registered_at < cutoff)
                                ),
                            )
                        )
                    )
                    new_alerts = []
                    for device in devices:
                        existing = db.scalar(
                            select(AlertEvent).where(
                                AlertEvent.child_device_id == device.child_device_id,
                                AlertEvent.alert_type == "DEVICE_OFFLINE",
                                AlertEvent.alert_status != "RESOLVED",
                            )
                        )
                        if existing is None:
                            new_alerts.append(
                                create_alert(
                                    db,
                                    device.child_id,
                                    device.child_device_id,
                                    "DEVICE_OFFLINE",
                                    {
                                        "lastSeenAt": (
                                            device.last_seen_at.isoformat()
                                            if device.last_seen_at
                                            else None
                                        ),
                                        "timeoutSeconds": settings.heartbeat_timeout_seconds,
                                    },
                                )
                            )
                    db.commit()
                    for alert in new_alerts:
                        await connection_manager.broadcast(
                            _parent_ids(db, alert.child_id), _alert_payload(alert)
                        )
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("Heartbeat monitor failed")
