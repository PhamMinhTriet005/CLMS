"""Background MQTT subscriber (Windows/Linux safe) and heartbeat watchdog."""

from __future__ import annotations

import asyncio
import json
import logging
import ssl
from contextlib import suppress
from datetime import timedelta
from pathlib import Path
from typing import Any

import paho.mqtt.client as paho_mqtt
from sqlalchemy import select

from app.core.config import settings
from app.db.models import AlertEvent, ChildTrackingDevice
from app.db.session import SessionLocal
from app.modules.realtime.schemas import SosRequest, TelemetryRequest
from app.modules.realtime.service import (
    build_alert_event,
    create_alert,
    get_active_parent_ids,
    ingest_sos,
    ingest_telemetry,
)
from app.modules.realtime.store import LocationStore
from app.modules.realtime.ws import connection_manager
from app.shared.time import utc_now_for_db

logger = logging.getLogger(__name__)


def create_mqtt_tls_context(tls_enabled: bool, ca_cert: str | None) -> ssl.SSLContext | None:
    """Create a verified TLS context for MQTT connections when TLS is enabled."""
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
    """Manages background MQTT ingestion and 10-second offline heartbeat monitoring."""

    def __init__(self, store: LocationStore) -> None:
        self.store = store
        self.tasks: list[asyncio.Task[None]] = []
        self._mqtt_client: paho_mqtt.Client | None = None
        self._loop: asyncio.AbstractEventLoop | None = None

    def start(self) -> None:
        """Start enabled background tasks on the active asyncio event loop."""
        self._loop = asyncio.get_running_loop()
        if settings.mqtt_enabled:
            self._start_mqtt_client()
        if settings.heartbeat_enabled:
            self.tasks.append(asyncio.create_task(self._heartbeat_loop(), name="clms-heartbeat"))

    async def stop(self) -> None:
        """Stop MQTT client loop and cancel background asyncio tasks."""
        if self._mqtt_client is not None:
            try:
                self._mqtt_client.loop_stop()
                self._mqtt_client.disconnect()
            except Exception:
                logger.exception("Error while shutting down MQTT client")
            self._mqtt_client = None

        for task in self.tasks:
            task.cancel()
        for task in self.tasks:
            with suppress(asyncio.CancelledError):
                await task
        self.tasks.clear()

    def _start_mqtt_client(self) -> None:
        """Start `paho-mqtt` background network thread (safe on Windows and Linux)."""
        tls_context = create_mqtt_tls_context(settings.mqtt_tls, settings.mqtt_ca_cert)
        client = paho_mqtt.Client(paho_mqtt.CallbackAPIVersion.VERSION2)
        if settings.mqtt_username:
            client.username_pw_set(settings.mqtt_username, settings.mqtt_password)
        if tls_context is not None:
            client.tls_set_context(tls_context)

        def on_connect(
            mqtt_client: paho_mqtt.Client,
            _userdata: Any,
            _flags: Any,
            reason_code: Any,
            _properties: Any = None,
        ) -> None:
            if getattr(reason_code, "is_failure", False):
                logger.warning("MQTT connection rejected: %s", reason_code)
                return
            mqtt_client.subscribe("clms/devices/+/telemetry", qos=1)
            mqtt_client.subscribe("clms/devices/+/sos", qos=1)
            logger.info("MQTT subscribed to device telemetry and SOS topics")

        def on_message(
            _mqtt_client: paho_mqtt.Client,
            _userdata: Any,
            message: paho_mqtt.MQTTMessage,
        ) -> None:
            if self._loop is None or self._loop.is_closed():
                return
            future = asyncio.run_coroutine_threadsafe(
                self._handle_mqtt_message(str(message.topic), bytes(message.payload)),
                self._loop,
            )
            future.add_done_callback(self._log_future_error)

        client.on_connect = on_connect
        client.on_message = on_message
        client.reconnect_delay_set(min_delay=1, max_delay=15)
        client.connect_async(settings.mqtt_host, settings.mqtt_port, keepalive=60)
        client.loop_start()
        self._mqtt_client = client

    @staticmethod
    def _log_future_error(future: Any) -> None:
        with suppress(Exception):
            exc = future.exception()
            if exc is not None:
                logger.error("Unhandled MQTT coroutine failure: %s", exc)

    async def _handle_mqtt_message(self, topic: str, raw_payload: bytes) -> None:
        """Parse and dispatch an incoming MQTT telemetry or SOS message."""
        try:
            data = json.loads(raw_payload)
            topic_parts = topic.split("/")
            if len(topic_parts) < 4:
                raise ValueError("Invalid MQTT topic format")
            topic_device_id = topic_parts[2]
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
        """Detect devices silent longer than `heartbeat_timeout_seconds` (SR1)."""
        while True:
            try:
                await asyncio.sleep(settings.heartbeat_check_seconds)
                cutoff = utc_now_for_db() - timedelta(seconds=settings.heartbeat_timeout_seconds)
                with SessionLocal() as db:
                    devices = list(
                        db.scalars(
                            select(ChildTrackingDevice).where(
                                ChildTrackingDevice.device_status == "ACTIVE",
                                ChildTrackingDevice.child_id.is_not(None),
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
                    new_alerts: list[AlertEvent] = []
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
                            get_active_parent_ids(db, alert.child_id), build_alert_event(alert)
                        )
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("Heartbeat monitor failed")
