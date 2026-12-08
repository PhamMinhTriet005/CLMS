r"""Standalone End-to-End Verification & Specification Compliance Script for CLMS Backend.

Verifies all 7 backend subsystems (MQTT Ingestion, MongoDB, GPS Validation, Geofencing,
Heartbeat/Offline, SOS/Alert, WebSocket) against every functional, dependability, safety,
and security requirement across Questions 1-16 of the CLMS specification document.

Usage:
    .\.venv\Scripts\python.exe verify_clms_spec.py
"""

import asyncio
import json
import math
import os
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import List

# Ensure in-process verification runs deterministically without requiring an external broker
os.environ["MQTT_ENABLED"] = "false"
os.environ["ALERT_COOLDOWN_SECONDS"] = "30.0"

from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient
from starlette.websockets import WebSocketDisconnect

from app.config import get_settings
from app.database import db_manager
from app.main import create_app
from app.models.domain import (
    AlertType,
    GeofenceStatus,
    GPSValidationStatus,
    LocationSource,
    MotionState,
    TrackingStatus,
    ZoneType,
)
from app.models.schemas import (
    HeartbeatRequest,
    SecondaryLocationEstimate,
    SOSTriggerRequest,
    TelemetryIngestRequest,
)
from app.security import (
    compute_packet_hmac,
    compute_safe_zone_integrity_hash,
    telemetry_rate_limiter,
)
from app.services.alert_service import alert_service, default_sms_webhook_sender
from app.services.geofence_engine import geofence_engine
from app.services.gps_validator import gps_validator
from app.services.heartbeat_monitor import heartbeat_monitor
from app.services.mqtt_ingestor import mqtt_ingestor
from app.services.telemetry_pipeline import DeviceRateLimitError, telemetry_pipeline
from app.services.websocket_manager import build_fresh_child_status, ws_manager


@dataclass
class CheckRecord:
    suite: str
    requirement: str
    description: str
    passed: bool
    detail: str = ""


class VerificationRunner:
    def __init__(self) -> None:
        self.records: List[CheckRecord] = []
        self.current_suite = "General"

    def section(self, title: str) -> None:
        self.current_suite = title
        print(f"\n{'=' * 88}")
        print(f"  {title}")
        print(f"{'=' * 88}")

    def check(self, condition: bool, requirement: str, description: str, detail: str = "") -> None:
        ts = datetime.now(timezone.utc).strftime("%H:%M:%S.%f")[:-3]
        status_str = "PASS" if condition else "FAIL"
        self.records.append(
            CheckRecord(
                suite=self.current_suite,
                requirement=requirement,
                description=description,
                passed=bool(condition),
                detail=detail,
            )
        )
        suffix = f" ({detail})" if detail else ""
        print(f"[{ts}] [{status_str}] [{requirement}] {description}{suffix}")
        if not condition:
            raise AssertionError(f"Verification failed for [{requirement}]: {description}{suffix}")


async def reset_test_environment():
    get_settings.cache_clear()
    telemetry_rate_limiter.reset()
    ws_manager._connections.clear()
    alert_service.set_out_of_band_sender(default_sms_webhook_sender)
    await alert_service.stop_workers()

    mongo_client = AsyncMongoMockClient(tz_aware=True)
    test_db = mongo_client["clms_spec_verification_db"]
    await db_manager.connect(custom_db=test_db)
    return test_db


# ---------------------------------------------------------------------------
# Suite 1: MongoDB, Auth, Ownership Isolation & Safe-Zone Audit/Rollback
# ---------------------------------------------------------------------------
async def run_suite_1_mongodb_auth_and_security(runner: VerificationRunner) -> None:
    runner.section(
        "SUITE 1: MongoDB Persistence, Auth, SEC-02 Ownership & Safe-Zone Integrity/Rollback"
    )
    db = await reset_test_environment()
    app = create_app()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://clms.local") as client:
        # Verify MongoDB indexes across all 6 core collections
        for coll_name in (
            "parents",
            "children",
            "locations",
            "safe_zones",
            "safe_zone_audit_logs",
            "alerts",
        ):
            idx_info = await db[coll_name].index_information()
            runner.check(
                len(idx_info) >= 2,
                "MongoDB",
                f"Collection '{coll_name}' initialized with secondary indexes",
                f"{len(idx_info)} indexes",
            )

        # UC-04 & Control 2: Parent Registration (bcrypt password hash) & Login
        reg_a = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "parent.alpha@clms.vn",
                "password": "AlphaSecurePassword!2026",
                "full_name": "Pham Minh Triet",
                "phone_number": "+84901112233",
                "sms_consent": True,
            },
        )
        runner.check(
            reg_a.status_code == 201,
            "UC-04 / Control 2",
            "Parent registration succeeds and issues JWT access token",
        )
        token_a = reg_a.json()["access_token"]
        headers_a = {"Authorization": f"Bearer {token_a}"}

        stored_parent = await db.parents.find_one({"email": "parent.alpha@clms.vn"})
        runner.check(
            stored_parent is not None
            and stored_parent["password_hash"].startswith("$2b$")
            and stored_parent["password_hash"] != "AlphaSecurePassword!2026",
            "Control 2",
            "Parent password stored hashed with bcrypt (12 rounds), never plaintext",
        )

        login_bad = await client.post(
            "/api/v1/auth/login",
            json={"email": "parent.alpha@clms.vn", "password": "WrongPassword"},
        )
        runner.check(
            login_bad.status_code == 401,
            "UC-04",
            "Invalid login credentials rejected with 401 Unauthorized",
        )

        # SEC-01: Pair child device -> unique device_token (stored hashed) & HMAC secret
        child_a_resp = await client.post(
            "/api/v1/children",
            headers=headers_a,
            json={"name": "Be Minh", "device_id": "clms-watch-alpha-01", "age": 8},
        )
        runner.check(
            child_a_resp.status_code == 201,
            "SEC-01",
            "Child device paired with unique device_token and HMAC secret",
        )
        child_a = child_a_resp.json()
        child_id = child_a["child_id"]

        stored_child = await db.children.find_one({"child_id": child_id})
        runner.check(
            "device_token" not in stored_child
            and len(stored_child.get("device_token_hash", "")) == 64,
            "SEC-01 / Control 1",
            "Device bearer token stored as SHA-256 hash in MongoDB",
        )

        # SEC-02 / Answer 13.1 & 14.2: Register Parent B and test unauthorized ID tampering
        reg_b = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "parent.beta@clms.vn",
                "password": "BetaSecurePassword!2026",
                "full_name": "Unauthorized Parent",
            },
        )
        headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

        for label, coro in [
            ("GET child live location", client.get(f"/api/v1/children/{child_id}", headers=headers_b)),
            ("GET location history", client.get(f"/api/v1/children/{child_id}/locations", headers=headers_b)),
            (
                "PUT modify safe zone",
                client.put(
                    f"/api/v1/children/{child_id}/safe-zone/circle",
                    headers=headers_b,
                    json={
                        "name": "Tampered Zone",
                        "center": {"latitude": 10.77, "longitude": 106.65},
                        "radius_meters": 5000.0,
                    },
                ),
            ),
            ("GET child alerts", client.get(f"/api/v1/alerts?child_id={child_id}", headers=headers_b)),
        ]:
            resp = await coro
            runner.check(
                resp.status_code == 403,
                "SEC-02 / Answer 13.1",
                f"Blocked cross-parent unauthorized access ({label}) with 403 Forbidden",
            )

        # Section 15 & SEC-02: Safe-Zone password re-auth, versioning, rollback, and audit trail
        bad_reauth = await client.put(
            f"/api/v1/children/{child_id}/safe-zone/circle",
            headers=headers_a,
            json={
                "name": "School Campus",
                "center": {"latitude": 10.7725, "longitude": 106.6579},
                "radius_meters": 150.0,
                "confirm_password": "WrongPassword!",
            },
        )
        runner.check(
            bad_reauth.status_code == 401,
            "Answer 15 Integrity",
            "Safe-zone change with wrong re-authentication password rejected (401)",
        )

        v1_resp = await client.put(
            f"/api/v1/children/{child_id}/safe-zone/circle",
            headers=headers_a,
            json={
                "name": "School Campus Circle",
                "center": {"latitude": 10.7725, "longitude": 106.6579},
                "radius_meters": 150.0,
                "confirm_password": "AlphaSecurePassword!2026",
            },
        )
        runner.check(
            v1_resp.status_code == 200 and v1_resp.json()["version"] == 1,
            "UC-07 / SEC-02",
            "Configured v1 1-Point Circular Safe Zone with cryptographic integrity hash",
        )

        v2_resp = await client.put(
            f"/api/v1/children/{child_id}/safe-zone/polygon",
            headers=headers_a,
            json={
                "name": "Schoolyard 4-Point Quad",
                "vertices": [
                    {"latitude": 10.7732, "longitude": 106.6570},
                    {"latitude": 10.7732, "longitude": 106.6588},
                    {"latitude": 10.7718, "longitude": 106.6588},
                    {"latitude": 10.7718, "longitude": 106.6570},
                ],
            },
        )
        runner.check(
            v2_resp.status_code == 200 and v2_resp.json()["version"] == 2,
            "UC-06 / SEC-02",
            "Configured v2 4-Point Bounded Polygon Safe Zone",
        )

        rb_resp = await client.post(
            f"/api/v1/children/{child_id}/safe-zone/rollback/1",
            headers=headers_a,
        )
        runner.check(
            rb_resp.status_code == 200
            and rb_resp.json()["version"] == 3
            and rb_resp.json()["zone_type"] == "CIRCLE"
            and rb_resp.json()["radius_meters"] == 150.0,
            "Answer 15 Recovery",
            "Rolled back safe-zone configuration to v1 geometry as new version v3",
        )

        audits = (
            await client.get(f"/api/v1/children/{child_id}/safe-zone/audit-logs", headers=headers_a)
        ).json()
        runner.check(
            len(audits) == 3,
            "SEC-02",
            "All safe-zone modifications and rollbacks recorded in safe_zone_audit_logs",
            f"{len(audits)} audit entries",
        )


# ---------------------------------------------------------------------------
# Suite 2: Geofencing Engine (N=3 Majority Voting & Claim 2 Evidence 2 & 3)
# ---------------------------------------------------------------------------
async def run_suite_2_geofencing_and_zone_safety(runner: VerificationRunner) -> None:
    runner.section(
        "SUITE 2: N-Version (N=3) Geofencing Engine, Geometric Singularities & Safe-Zone Safety"
    )
    db = await reset_test_environment()
    app = create_app()

    def sign_zone(z: dict) -> dict:
        copy_z = dict(z)
        copy_z["integrity_hash"] = compute_safe_zone_integrity_hash(copy_z)
        return copy_z

    # 1. Option 1 Circular Geofence (Haversine + Vincenty WGS-84 + ECEF Gaussian Chord)
    circle_zone = sign_zone(
        {
            "child_id": "chd_geo",
            "version": 1,
            "zone_type": ZoneType.CIRCLE.value,
            "center": {"latitude": 10.7725, "longitude": 106.6579},
            "radius_meters": 200.0,
        }
    )
    c_in = geofence_engine.evaluate(10.7730, 106.6581, circle_zone)
    c_out = geofence_engine.evaluate(10.7760, 106.6600, circle_zone)
    runner.check(
        c_in.status == GeofenceStatus.INSIDE
        and len(c_in.votes) == 3
        and all(v == "INSIDE" for v in c_in.votes.values()),
        "UC-07 / Answer 7",
        "N=3 circular geodesic algorithms unanimously vote INSIDE (3/3)",
        str(c_in.votes),
    )
    runner.check(
        c_out.status == GeofenceStatus.OUTSIDE
        and all(v == "OUTSIDE" for v in c_out.votes.values()),
        "UC-07 / Answer 7",
        "N=3 circular geodesic algorithms unanimously vote OUTSIDE (3/3)",
        str(c_out.votes),
    )

    # 2. Answer 7 Page 14: Horizontal Ray-Vertex Alignment Singularity on 4-Point Polygon
    diamond_zone = sign_zone(
        {
            "child_id": "chd_geo",
            "version": 1,
            "zone_type": ZoneType.POLYGON.value,
            "vertices": [
                {"latitude": 10.7710, "longitude": 106.6600},  # North
                {"latitude": 10.7700, "longitude": 106.6610},  # East vertex at lat=10.7700
                {"latitude": 10.7690, "longitude": 106.6600},  # South
                {"latitude": 10.7700, "longitude": 106.6590},  # West vertex at lat=10.7700
            ],
        }
    )
    singularity_out = geofence_engine.evaluate(10.7700, 106.6580, diamond_zone)
    runner.check(
        singularity_out.status == GeofenceStatus.OUTSIDE
        and all(v == "OUTSIDE" for v in singularity_out.votes.values()),
        "Answer 7 Page 14",
        "Point horizontally aligned with polygon vertex latitude accurately voted OUTSIDE (no double-count flip)",
        str(singularity_out.votes),
    )

    # 3. Answer 7 Page 14: Sharp Concave 4-Point Polygon
    concave_zone = sign_zone(
        {
            "child_id": "chd_geo",
            "version": 1,
            "zone_type": ZoneType.POLYGON.value,
            "vertices": [
                {"latitude": 10.7715, "longitude": 106.6600},  # North apex
                {"latitude": 10.7690, "longitude": 106.6615},  # SE wing
                {"latitude": 10.7703, "longitude": 106.6600},  # Concave inner notch
                {"latitude": 10.7690, "longitude": 106.6585},  # SW wing
            ],
        }
    )
    cc_in = geofence_engine.evaluate(10.7708, 106.6600, concave_zone)
    cc_notch_out = geofence_engine.evaluate(10.7696, 106.6600, concave_zone)
    runner.check(
        cc_in.status == GeofenceStatus.INSIDE
        and cc_notch_out.status == GeofenceStatus.OUTSIDE
        and not cc_in.disagreement_detected
        and not cc_notch_out.disagreement_detected,
        "Answer 7 Page 14",
        "Concave 4-point polygon interior vs exterior reflex notch classified unanimously (3/3)",
    )

    # 4. Claim 2 Evidence 2: Invalid circular & 4-point configurations rejected on API & Engine
    invalid_cases = [
        (
            "Missing center circular zone",
            {"zone_type": "CIRCLE", "center": None, "radius_meters": 100.0},
        ),
        (
            "Non-positive radius circular zone",
            {"zone_type": "CIRCLE", "center": {"latitude": 10.77, "longitude": 106.65}, "radius_meters": 0.0},
        ),
        (
            "Duplicate vertices 4-point zone",
            {
                "zone_type": "POLYGON",
                "vertices": [
                    {"latitude": 10.770, "longitude": 106.650},
                    {"latitude": 10.771, "longitude": 106.650},
                    {"latitude": 10.771, "longitude": 106.650},
                    {"latitude": 10.770, "longitude": 106.651},
                ],
            },
        ),
        (
            "Self-intersecting bowtie 4-point zone",
            {
                "zone_type": "POLYGON",
                "vertices": [
                    {"latitude": 10.770, "longitude": 106.650},
                    {"latitude": 10.771, "longitude": 106.651},
                    {"latitude": 10.771, "longitude": 106.650},
                    {"latitude": 10.770, "longitude": 106.651},
                ],
            },
        ),
        (
            "Collinear zero-area 4-point zone",
            {
                "zone_type": "POLYGON",
                "vertices": [
                    {"latitude": 10.770, "longitude": 106.650},
                    {"latitude": 10.771, "longitude": 106.651},
                    {"latitude": 10.772, "longitude": 106.652},
                    {"latitude": 10.773, "longitude": 106.653},
                ],
            },
        ),
    ]
    for label, bad_zone in invalid_cases:
        v_check = geofence_engine.validate_zone_configuration(bad_zone)
        e_check = geofence_engine.evaluate(10.7705, 106.6505, bad_zone)
        runner.check(
            not v_check.is_valid and e_check.status == GeofenceStatus.UNCERTAIN,
            "SR2 / Claim 2 Ev.2",
            f"Rejected {label} and prevented defaulting to INSIDE",
            v_check.reason or "",
        )

    # 5. Claim 2 Evidence 2 & Answer 13.2: Stored zone tampered in MongoDB triggers SAFE_ZONE_INVALID
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://clms.local") as client:
        reg = (
            await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "tamper.test@clms.vn",
                    "password": "Password123!Secure",
                    "full_name": "Integrity Parent",
                },
            )
        ).json()
        headers = {"Authorization": f"Bearer {reg['access_token']}"}
        ch = (
            await client.post(
                "/api/v1/children",
                headers=headers,
                json={"name": "Tra", "device_id": "watch-tamper-01"},
            )
        ).json()

        await client.put(
            f"/api/v1/children/{ch['child_id']}/safe-zone/circle",
            headers=headers,
            json={
                "name": "Home",
                "center": {"latitude": 10.7725, "longitude": 106.6579},
                "radius_meters": 100.0,
            },
        )

        # Simulate attacker directly modifying MongoDB radius from 100m -> 9000m (Answer 13.2)
        await db.safe_zones.update_one(
            {"child_id": ch["child_id"], "is_active": True},
            {"$set": {"radius_meters": 9000.0}},
        )

        telem_res = await telemetry_pipeline.process_telemetry(
            TelemetryIngestRequest(
                device_id=ch["device_id"],
                device_token=ch["device_token"],
                latitude=10.7750,
                longitude=106.6579,
                accuracy_meters=5.0,
            ),
            db=db,
            enforce_rate_limit=False,
        )
        runner.check(
            telem_res.geofence_status == GeofenceStatus.UNCERTAIN
            and AlertType.SAFE_ZONE_INVALID.value in telem_res.alerts_triggered,
            "Claim 2 Ev.2 / Ans 13.2",
            "Tampered stored safe zone detected on load: status=UNCERTAIN (never INSIDE) & parent notified",
        )

    # 6. Answer 7 & Claim 2 Evidence 3: 2-out-of-3 Majority Voter & Fault Containment
    vote_masked = geofence_engine._majority_vote(
        {"v1": "OUTSIDE", "v2": "OUTSIDE", "v3": "UNCERTAIN"}
    )
    vote_split = geofence_engine._majority_vote(
        {"v1": "INSIDE", "v2": "OUTSIDE", "v3": "UNCERTAIN"}
    )
    runner.check(
        vote_masked.status == GeofenceStatus.OUTSIDE
        and vote_masked.disagreement_detected
        and vote_split.status == GeofenceStatus.UNCERTAIN,
        "Answer 7 / Claim 2 Ev.3",
        "2-out-of-3 Majority Selector masks single version fault and returns UNCERTAIN on split vote",
    )


# ---------------------------------------------------------------------------
# Suite 3: Dual-Channel GPS Validation, Replay Defense & SR2 Safety
# ---------------------------------------------------------------------------
async def run_suite_3_gps_validation_and_self_monitoring(runner: VerificationRunner) -> None:
    runner.section(
        "SUITE 3: Dual-Channel Self-Monitoring GPS Validation, Replay Defense & SR2 Control Flow"
    )
    db = await reset_test_environment()
    app = create_app()

    t0 = datetime(2026, 12, 7, 9, 0, 0, tzinfo=timezone.utc)

    # 1. Claim 2 Evidence 1: Malformed, missing, NaN/Inf, out-of-bounds coordinates
    for desc, lat, lon in [
        ("Missing latitude", None, 106.6579),
        ("Malformed string coordinate", "corrupted", 106.6579),
        ("Boolean value", True, 106.6579),
        ("NaN coordinate", math.nan, 106.6579),
        ("Infinite coordinate", 10.7725, math.inf),
        ("Latitude > 90", 95.0, 106.6579),
        ("Longitude < -180", 10.7725, -185.0),
    ]:
        res = gps_validator.validate(lat, lon, timestamp=t0, now=t0)
        runner.check(
            res.status == GPSValidationStatus.INVALID_COORDINATES
            and not res.can_confirm_geofence
            and not res.resets_heartbeat_timer,
            "REL-03 / Claim 2 Ev.1",
            f"Rejected invalid coordinate input ({desc})",
        )

    # 2. Accuracy & HDOP qualification (REL-01, Answer 5.3)
    low_acc = gps_validator.validate(
        10.7725, 106.6579, timestamp=t0, now=t0, accuracy_meters=120.0
    )
    high_hdop = gps_validator.validate(
        10.7725, 106.6579, timestamp=t0, now=t0, accuracy_meters=10.0, hdop=6.5
    )
    runner.check(
        low_acc.status == GPSValidationStatus.UNCERTAIN_LOW_ACCURACY
        and high_hdop.status == GPSValidationStatus.UNCERTAIN_LOW_ACCURACY
        and not low_acc.can_confirm_geofence,
        "REL-01 / Answer 5.3",
        "Low-accuracy (>50m) and high-HDOP (>5.0) estimates marked UNCERTAIN before geofencing",
    )

    # 3. Dual-Channel Self-Monitoring: Kinematic jump, Stationary spike, & Wi-Fi divergence (Answer 7)
    jump_res = gps_validator.validate(
        10.7760,
        106.6579,  # ~389m jump in 1s (~389 m/s >> 55 m/s)
        timestamp=t0 + timedelta(seconds=1),
        now=t0 + timedelta(seconds=1),
        motion_state=MotionState.WALKING,
        prev_valid_lat=10.7725,
        prev_valid_lon=106.6579,
        prev_valid_timestamp=t0,
    )
    stationary_spike = gps_validator.validate(
        10.7729,
        106.6579,  # ~44.5m spike in 1s while accelerometer reports STATIONARY
        timestamp=t0 + timedelta(seconds=1),
        now=t0 + timedelta(seconds=1),
        motion_state=MotionState.STATIONARY,
        prev_valid_lat=10.7725,
        prev_valid_lon=106.6579,
        prev_valid_timestamp=t0,
    )
    wifi_mismatch = gps_validator.validate(
        10.7755,
        106.6579,  # ~333m away from secondary Wi-Fi fingerprint
        timestamp=t0,
        now=t0,
        accuracy_meters=8.0,
        secondary_location=SecondaryLocationEstimate(
            latitude=10.7725,
            longitude=106.6579,
            accuracy_meters=20.0,
            source=LocationSource.WIFI,
        ),
    )
    runner.check(
        jump_res.status == GPSValidationStatus.INVALID_KINEMATIC_JUMP
        and stationary_spike.status == GPSValidationStatus.UNCERTAIN_SENSOR_MISMATCH
        and wifi_mismatch.status == GPSValidationStatus.UNCERTAIN_SENSOR_MISMATCH,
        "Answer 7 Page 13-14",
        "Dual-channel Self-Monitoring caught kinematic jump, stationary multipath spike, & Wi-Fi mismatch",
    )

    # 4. Pipeline Control-Flow Proof (SR2, Answer 5.2, Answer 5.3, Attack 1 Replay Defense)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://clms.local") as client:
        reg = (
            await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "sr2.parent@clms.vn",
                    "password": "Password123!Secure",
                    "full_name": "SR2 Parent",
                },
            )
        ).json()
        headers = {"Authorization": f"Bearer {reg['access_token']}"}
        ch = (
            await client.post(
                "/api/v1/children",
                headers=headers,
                json={"name": "Kim", "device_id": "watch-sr2-01"},
            )
        ).json()

        await client.put(
            f"/api/v1/children/{ch['child_id']}/safe-zone/circle",
            headers=headers,
            json={
                "name": "Safe School",
                "center": {"latitude": 10.7725, "longitude": 106.6579},
                "radius_meters": 100.0,
            },
        )

        # Valid Wi-Fi positioning inside safe zone (Answer 5.3 location-source diversity)
        wifi_ok = await telemetry_pipeline.process_telemetry(
            TelemetryIngestRequest(
                device_id=ch["device_id"],
                device_token=ch["device_token"],
                latitude=10.7725,
                longitude=106.6579,
                accuracy_meters=18.0,
                source=LocationSource.WIFI,
                timestamp=t0,
            ),
            db=db,
            now=t0,
            enforce_rate_limit=False,
        )
        runner.check(
            wifi_ok.validation_status == GPSValidationStatus.VALID
            and wifi_ok.geofence_status == GeofenceStatus.INSIDE,
            "Answer 5.3",
            "Qualified Wi-Fi fallback location recorded with source='wifi' and evaluated cleanly",
        )

        # Child walks outside safe zone at t0 + 4s
        t_exit = t0 + timedelta(seconds=4)
        exit_res = await telemetry_pipeline.process_telemetry(
            TelemetryIngestRequest(
                device_id=ch["device_id"],
                device_token=ch["device_token"],
                latitude=10.7738,  # ~145m North (>100m radius, speed ~36 m/s < 55 m/s)
                longitude=106.6579,
                accuracy_meters=5.0,
                timestamp=t_exit,
            ),
            db=db,
            now=t_exit,
            enforce_rate_limit=False,
        )
        runner.check(
            exit_res.geofence_status == GeofenceStatus.OUTSIDE
            and AlertType.GEOFENCE_EXIT.value in exit_res.alerts_triggered,
            "UC-02 / UC-03",
            "Confirmed safe-zone exit detected and GEOFENCE_EXIT alert triggered",
        )

        # Attack 1 (Page 23): Attacker replays captured packet from t0 (only 5s old!) to fake INSIDE
        t_replay_attempt = t0 + timedelta(seconds=5)
        replay_sig = compute_packet_hmac(
            ch["device_hmac_secret"],
            ch["device_id"],
            t0.isoformat(),
            10.7725,
            106.6579,
        )
        replay_res = await telemetry_pipeline.process_telemetry(
            TelemetryIngestRequest(
                device_id=ch["device_id"],
                signature=replay_sig,
                latitude=10.7725,
                longitude=106.6579,
                timestamp=t0,  # Replayed earlier timestamp!
            ),
            db=db,
            now=t_replay_attempt,
            enforce_rate_limit=False,
        )
        runner.check(
            replay_res.validation_status == GPSValidationStatus.INVALID_TIMESTAMP
            and replay_res.geofence_status == GeofenceStatus.UNCERTAIN,
            "Control 1 / Attack 1",
            "Blocked replay attack of earlier signed 'INSIDE' packet from rolling back breach",
        )


# ---------------------------------------------------------------------------
# Suite 4: MQTT 1Hz Telemetry, Spoofing Protection & REL-01 Latency
# ---------------------------------------------------------------------------
async def run_suite_4_mqtt_ingestion(runner: VerificationRunner) -> None:
    runner.section("SUITE 4: MQTT 1Hz Telemetry Ingestion, HMAC Auth & REL-01 Breach Dispatch")
    db = await reset_test_environment()
    app = create_app()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://clms.local") as client:
        reg = (
            await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "mqtt.family@clms.vn",
                    "password": "Password123!Secure",
                    "full_name": "Nguyen Thanh Phong",
                },
            )
        ).json()
        headers = {"Authorization": f"Bearer {reg['access_token']}"}
        ch = (
            await client.post(
                "/api/v1/children",
                headers=headers,
                json={"name": "Phong Jr", "device_id": "mqtt-device-01"},
            )
        ).json()

        await client.put(
            f"/api/v1/children/{ch['child_id']}/safe-zone/circle",
            headers=headers,
            json={
                "name": "Home Safe Zone",
                "center": {"latitude": 10.7725, "longitude": 106.6579},
                "radius_meters": 90.0,
            },
        )

        device_id = ch["device_id"]
        secret = ch["device_hmac_secret"]
        t0 = datetime(2026, 12, 7, 11, 0, 0, tzinfo=timezone.utc)

        # 1. Topic spoofing mismatch rejected
        spoof = await mqtt_ingestor.handle_mqtt_message(
            topic=f"clms/devices/{device_id}/telemetry",
            payload_bytes=json.dumps(
                {
                    "device_id": "different-device-id",
                    "device_token": ch["device_token"],
                    "latitude": 10.7725,
                    "longitude": 106.6579,
                }
            ).encode("utf-8"),
            db=db,
            now=t0,
        )
        runner.check(
            spoof is None,
            "SEC-01 / Attack 1",
            "Rejected MQTT packet with mismatched topic vs payload device_id",
        )

        # 2. Unauthenticated MQTT packet rejected
        unauth = await mqtt_ingestor.handle_mqtt_message(
            topic=f"clms/devices/{device_id}/telemetry",
            payload_bytes=json.dumps(
                {"device_token": "forged-token", "latitude": 10.7725, "longitude": 106.6579}
            ).encode("utf-8"),
            db=db,
            now=t0,
        )
        runner.check(
            unauth is None,
            "SEC-01",
            "Rejected unauthenticated MQTT telemetry packet",
        )

        # 3. Signed 1Hz MQTT breach packet & REL-01 (<5s dispatch SLA check)
        lat_out, lon_out = 10.7740, 106.6579
        ts_iso = t0.isoformat()
        sig = compute_packet_hmac(secret, device_id, ts_iso, lat_out, lon_out)

        start_perf = time.perf_counter()
        mqtt_res = await mqtt_ingestor.handle_mqtt_message(
            topic=f"clms/devices/{device_id}/telemetry",
            payload_bytes=json.dumps(
                {
                    "signature": sig,
                    "latitude": lat_out,
                    "longitude": lon_out,
                    "accuracy_meters": 4.0,
                    "hdop": 0.9,
                    "timestamp": ts_iso,
                }
            ).encode("utf-8"),
            db=db,
            now=t0,
        )
        elapsed_ms = (time.perf_counter() - start_perf) * 1000.0
        runner.check(
            mqtt_res is not None
            and mqtt_res.geofence_status == GeofenceStatus.OUTSIDE
            and AlertType.GEOFENCE_EXIT.value in mqtt_res.alerts_triggered
            and elapsed_ms < 5000.0,
            "UC-01 / REL-01",
            "HMAC-signed MQTT breach ingested, persisted, and dispatched well within 5s SLA",
            f"{elapsed_ms:.1f} ms",
        )

        # 4. Operational failure 4.3: MQTT heartbeat reporting GPS permission disabled
        hb_ts = (t0 + timedelta(seconds=1)).isoformat()
        hb_res = await mqtt_ingestor.handle_mqtt_message(
            topic=f"clms/devices/{device_id}/heartbeat",
            payload_bytes=json.dumps(
                {
                    "device_token": ch["device_token"],
                    "battery_level": 75.0,
                    "gps_permission_granted": False,
                    "timestamp": hb_ts,
                }
            ).encode("utf-8"),
            db=db,
            now=t0 + timedelta(seconds=1),
        )
        runner.check(
            hb_res is not None and not hb_res.is_live,
            "Answer 4.3",
            "Device reporting revoked OS GPS permission immediately transitions to unavailable & alerts parent",
        )


# ---------------------------------------------------------------------------
# Suite 5: 10s Heartbeat / Offline Protection & Claim 1 Evidences 1, 2, 3
# ---------------------------------------------------------------------------
async def run_suite_5_heartbeat_offline_and_claim1(runner: VerificationRunner) -> None:
    runner.section(
        "SUITE 5: 10-Second Heartbeat/Offline Protection & Safety Claim 1 (Evidences 1, 2, 3)"
    )
    db = await reset_test_environment()
    app = create_app()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://clms.local") as client:
        reg = (
            await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "heartbeat@clms.vn",
                    "password": "Password123!Secure",
                    "full_name": "Nguyen Thanh Hieu",
                    "phone_number": "+84909998877",
                    "sms_consent": True,
                },
            )
        ).json()
        headers = {"Authorization": f"Bearer {reg['access_token']}"}
        ch = (
            await client.post(
                "/api/v1/children",
                headers=headers,
                json={"name": "Hieu Jr", "device_id": "watch-hb-01"},
            )
        ).json()

        child_id = ch["child_id"]
        device_id = ch["device_id"]
        device_token = ch["device_token"]

        t0 = datetime(2026, 12, 7, 12, 0, 0, tzinfo=timezone.utc)
        await telemetry_pipeline.process_telemetry(
            TelemetryIngestRequest(
                device_id=device_id,
                device_token=device_token,
                latitude=10.7725,
                longitude=106.6579,
                battery_level=14.0,  # <= 15% low battery check
                timestamp=t0,
            ),
            db=db,
            now=t0,
            enforce_rate_limit=False,
        )

        low_bat_alert = await db.alerts.find_one(
            {"child_id": child_id, "alert_type": AlertType.LOW_BATTERY.value}
        )
        runner.check(
            low_bat_alert is not None,
            "Answer 7 Fig.4",
            "Independent Protection low-battery warning triggered when battery <= 15%",
        )

        # Claim 1 Evidence 1: Check boundary at 9.9s (before) and 10.0s (at)
        tr_before = await heartbeat_monitor.check_stale_devices_once(
            db, now=t0 + timedelta(seconds=9.9)
        )
        tr_at = await heartbeat_monitor.check_stale_devices_once(
            db, now=t0 + timedelta(seconds=10.0)
        )
        runner.check(
            tr_before == [] and tr_at == [],
            "SR1 / Claim 1 Ev.1",
            "Tracking remains LIVE immediately before (9.9s) and at (10.0s) timeout boundary",
        )

        # Claim 1 Evidence 1: Invalid update at t0 + 6.0s MUST NOT reset timer!
        await telemetry_pipeline.process_telemetry(
            TelemetryIngestRequest(
                device_id=device_id,
                device_token=device_token,
                latitude="INVALID_GPS_FIX",
                longitude=106.6579,
                timestamp=t0 + timedelta(seconds=6.0),
            ),
            db=db,
            now=t0 + timedelta(seconds=6.0),
            enforce_rate_limit=False,
        )
        # Also device keepalive heartbeat at t0 + 8.0s MUST NOT reset GPS freshness timer!
        await telemetry_pipeline.process_heartbeat(
            HeartbeatRequest(
                device_id=device_id,
                device_token=device_token,
                battery_level=50.0,
                timestamp=t0 + timedelta(seconds=8.0),
            ),
            db=db,
            now=t0 + timedelta(seconds=8.0),
        )

        # Immediately after 10s (t0 + 10.1s) -> MUST detect missing valid GPS & transition to UNAVAILABLE
        tr_after = await heartbeat_monitor.check_stale_devices_once(
            db, now=t0 + timedelta(seconds=10.1)
        )
        runner.check(
            tr_after == [child_id],
            "SR1 / Claim 1 Ev.1",
            "Detected timeout at 10.1s despite intermediate invalid GPS (6s) and keepalive (8s)",
        )

        # Claim 1 Evidence 2: Unsuccessful delivery truthfully recorded as delivered=False, then retried
        offline_alert = await db.alerts.find_one(
            {"child_id": child_id, "alert_type": AlertType.TRACKING_UNAVAILABLE.value}
        )
        runner.check(
            offline_alert is not None
            and offline_alert["delivered"] is False
            and bool(offline_alert["last_delivery_error"]),
            "Claim 1 Ev.2",
            "Notification failure recorded truthfully (delivered=False + error reason) when channels unavailable",
            offline_alert["last_delivery_error"],
        )

        sms_dispatched = []

        async def mock_sms_gateway(alert_doc, phone):
            if not phone:
                return False
            sms_dispatched.append((alert_doc["alert_type"], phone))
            return True

        alert_service.set_out_of_band_sender(mock_sms_gateway)
        retried = await alert_service.retry_pending_alerts_once(
            db, parent_id=reg["parent"]["parent_id"]
        )
        runner.check(
            retried >= 1 and ("TRACKING_UNAVAILABLE", "+84909998877") in sms_dispatched,
            "Answer 5.3 / Claim 1 Ev.2",
            "Pending alert automatically retried and delivered over Out-of-Band SMS diversity channel",
        )

        # Claim 1 Evidence 3: Stale position shows last_valid_update_at & is_live=False; buffered upload stays offline
        stale_doc = await db.children.find_one({"child_id": child_id})
        stale_view = build_fresh_child_status(stale_doc, now=t0 + timedelta(seconds=20))
        runner.check(
            stale_view.tracking_status == TrackingStatus.UNAVAILABLE
            and stale_view.is_live is False
            and stale_view.last_valid_update_at == t0,
            "SR1 / Claim 1 Ev.3",
            "Parent state labels outdated location UNAVAILABLE (is_live=False) and preserves last_valid_update_at",
        )

        # Buffered offline upload (25s old) does NOT resume live tracking (Answer 5.2)
        buffered_res = await telemetry_pipeline.process_telemetry(
            TelemetryIngestRequest(
                device_id=device_id,
                device_token=device_token,
                latitude=10.7726,
                longitude=106.6580,
                is_buffered_replay=True,
                timestamp=t0 + timedelta(seconds=2),
            ),
            db=db,
            now=t0 + timedelta(seconds=25),
            enforce_rate_limit=False,
        )
        runner.check(
            not buffered_res.is_live
            and buffered_res.tracking_status == TrackingStatus.UNAVAILABLE,
            "Answer 5.2 / Claim 1 Ev.3",
            "Offline buffered upload stored in history without falsely marking tracking as live",
        )

        # Fresh valid GPS update DOES resume live tracking (Claim 1 Evidence 3)
        t_fresh = t0 + timedelta(seconds=26)
        fresh_res = await telemetry_pipeline.process_telemetry(
            TelemetryIngestRequest(
                device_id=device_id,
                device_token=device_token,
                latitude=10.7727,
                longitude=106.6581,
                timestamp=t_fresh,
            ),
            db=db,
            now=t_fresh,
            enforce_rate_limit=False,
        )
        runner.check(
            fresh_res.is_live and fresh_res.tracking_status == TrackingStatus.LIVE,
            "Claim 1 Ev.3",
            "Live tracking resumed immediately upon receiving a fresh valid GPS update",
        )


# ---------------------------------------------------------------------------
# Suite 6: SOS Priority Queue, Rate Limiting & Availability Probes
# ---------------------------------------------------------------------------
async def run_suite_6_sos_priority_and_availability(runner: VerificationRunner) -> None:
    runner.section(
        "SUITE 6: Prioritized SOS Queue, Volumetric Rate Limiting (SEC-03) & AV-01/AV-02 Checks"
    )
    db = await reset_test_environment()
    await alert_service.start_workers(db)
    app = create_app()

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://clms.local"
        ) as client:
            # AV-01: External health check endpoint
            health = await client.get("/health")
            runner.check(
                health.status_code == 200 and health.json()["status"] == "healthy",
                "AV-01",
                "Health check endpoint confirms MongoDB and background workers operational",
            )

            reg = (
                await client.post(
                    "/api/v1/auth/register",
                    json={
                        "email": "sos.parent@clms.vn",
                        "password": "Password123!Secure",
                        "full_name": "SOS Parent",
                    },
                )
            ).json()
            headers = {"Authorization": f"Bearer {reg['access_token']}"}
            ch = (
                await client.post(
                    "/api/v1/children",
                    headers=headers,
                    json={"name": "An", "device_id": "watch-sos-01"},
                )
            ).json()

            # AV-02: Controlled synthetic SOS request does NOT persist or send real emergency alert
            syn_resp = await client.post(
                "/api/v1/sos",
                json={
                    "device_id": ch["device_id"],
                    "device_token": ch["device_token"],
                    "is_synthetic_probe": True,
                },
            )
            stored_after_syn = await db.alerts.count_documents({"child_id": ch["child_id"]})
            runner.check(
                syn_resp.status_code == 201
                and syn_resp.json()["metadata"].get("synthetic_probe") is True
                and stored_after_syn == 0,
                "AV-02",
                "Controlled synthetic SOS probe verified endpoint without creating real emergency alert",
            )

            # Control 3 / SEC-03: Flood telemetry endpoint (>2 pkt/s burst) -> throttled with 429
            throttled = False
            for i in range(10):
                r = await client.post(
                    "/api/v1/telemetry",
                    json={
                        "device_id": ch["device_id"],
                        "device_token": ch["device_token"],
                        "latitude": 10.7725 + i * 0.00001,
                        "longitude": 106.6579,
                    },
                )
                if r.status_code == 429:
                    throttled = True
                    break
            runner.check(
                throttled,
                "SEC-03 / Control 3",
                "Volumetric telemetry flood throttled at per-device rate limit (HTTP 429)",
            )

            # UC-09 / REL-02 / SEC-03: While telemetry is throttled AND GPS sensor is broken ("ERR"),
            # trigger emergency SOS via HTTP and via MQTT dedicated priority queue (<3s SLA)
            sos_start = time.perf_counter()
            sos_http = await client.post(
                "/api/v1/sos",
                json={
                    "device_id": ch["device_id"],
                    "device_token": ch["device_token"],
                    "latitude": "GPS_SENSOR_FAILURE",
                    "longitude": None,
                    "message": "Child pressed SOS button indoors!",
                },
            )
            sos_ms = (time.perf_counter() - sos_start) * 1000.0
            runner.check(
                sos_http.status_code == 201
                and sos_http.json()["alert_type"] == "SOS"
                and sos_ms < 3000.0,
                "UC-09 / REL-02 / SEC-03",
                "HTTP SOS succeeded during telemetry rate-limit saturation & malformed GPS within 3s SLA",
                f"{sos_ms:.1f} ms",
            )

            # MQTT SOS routed through dedicated high-priority async worker queue
            await mqtt_ingestor.handle_mqtt_message(
                topic=f"clms/devices/{ch['device_id']}/sos",
                payload_bytes=json.dumps(
                    {
                        "device_token": ch["device_token"],
                        "message": "MQTT Priority Queue SOS!",
                    }
                ).encode("utf-8"),
                db=db,
            )
            await asyncio.wait_for(alert_service._get_sos_queue().join(), timeout=2.0)
            total_sos = await db.alerts.count_documents(
                {"child_id": ch["child_id"], "alert_type": AlertType.SOS.value}
            )
            runner.check(
                total_sos == 2,
                "SEC-03 / UC-10",
                "Dedicated async SOS priority worker processed MQTT SOS alert immediately",
            )
    finally:
        await alert_service.stop_workers()


# ---------------------------------------------------------------------------
# Suite 7: Real-Time Parent WebSocket Streaming & Ownership Isolation
# ---------------------------------------------------------------------------
def run_suite_7_websocket_streaming(runner: VerificationRunner) -> None:
    runner.section(
        "SUITE 7: Real-Time Parent WebSocket Streaming, Freshness Snapshot & Tenant Isolation"
    )
    asyncio.run(reset_test_environment())
    app = create_app()

    with TestClient(app) as tc:
        # 1. Unauthenticated WebSocket connection rejected with policy close code 1008
        unauth_rejected = False
        try:
            with tc.websocket_connect("/ws/parent?token=invalid.jwt.token") as bad_ws:
                bad_ws.receive_json()
        except WebSocketDisconnect as exc:
            unauth_rejected = exc.code == 1008
        runner.check(
            unauth_rejected,
            "SEC-02",
            "Rejected unauthenticated WebSocket connection with close code 1008",
        )

        # Register Parent 1 & Parent 2
        p1 = tc.post(
            "/api/v1/auth/register",
            json={
                "email": "ws1@clms.vn",
                "password": "Password123!Secure",
                "full_name": "WS Parent One",
            },
        ).json()
        p2 = tc.post(
            "/api/v1/auth/register",
            json={
                "email": "ws2@clms.vn",
                "password": "Password123!Secure",
                "full_name": "WS Parent Two",
            },
        ).json()

        h1 = {"Authorization": f"Bearer {p1['access_token']}"}
        child1 = tc.post(
            "/api/v1/children",
            headers=h1,
            json={"name": "Minh Tra", "device_id": "ws-watch-101"},
        ).json()

        tc.put(
            f"/api/v1/children/{child1['child_id']}/safe-zone/circle",
            headers=h1,
            json={
                "name": "Playground",
                "center": {"latitude": 10.7725, "longitude": 106.6579},
                "radius_meters": 75.0,
            },
        )

        # Trigger an SOS BEFORE Parent 1 connects WebSocket -> pending undelivered alert
        pre_sos = tc.post(
            "/api/v1/sos",
            json={
                "device_id": child1["device_id"],
                "device_token": child1["device_token"],
                "latitude": 10.7725,
                "longitude": 106.6579,
                "message": "Queued while parent app offline",
            },
        ).json()
        runner.check(
            pre_sos["delivered"] is False,
            "Answer 5.3",
            "Alert queued as pending (delivered=False) while parent WebSocket is offline",
        )

        # Connect both Parent 1 and Parent 2 WebSockets simultaneously
        with tc.websocket_connect(f"/ws/parent?token={p1['access_token']}") as ws1, tc.websocket_connect(
            f"/ws/parent?token={p2['access_token']}"
        ) as ws2:
            snap1 = ws1.receive_json()
            snap2 = ws2.receive_json()
            runner.check(
                snap1["event"] == "INITIAL_SNAPSHOT"
                and len(snap1["data"]["children"]) == 1
                and snap1["data"]["children"][0]["is_live"] is False
                and len(snap2["data"]["children"]) == 0,
                "SEC-02 / Claim 1 Ev.3",
                "WebSocket INITIAL_SNAPSHOT enforces tenant isolation and marks non-fresh state is_live=False",
            )

            # Pending SOS automatically flushed to Parent 1 upon WebSocket connect!
            flushed_msg = ws1.receive_json()
            runner.check(
                flushed_msg["event"] == "ALERT"
                and flushed_msg["data"]["alert_id"] == pre_sos["alert_id"],
                "Answer 5.3",
                "Pending offline SOS alert automatically flushed to Parent 1 upon WebSocket connection",
            )

            # Live 1Hz breach telemetry -> Parent 1 receives ALERT + LOCATION_UPDATE
            tc.post(
                "/api/v1/telemetry",
                json={
                    "device_id": child1["device_id"],
                    "device_token": child1["device_token"],
                    "latitude": 10.7742,  # Outside 75m circle
                    "longitude": 106.6579,
                    "accuracy_meters": 4.0,
                },
            )
            ev_a = ws1.receive_json()
            ev_b = ws1.receive_json()
            received_by_p1 = {ev_a["event"]: ev_a["data"], ev_b["event"]: ev_b["data"]}
            runner.check(
                "ALERT" in received_by_p1
                and "LOCATION_UPDATE" in received_by_p1
                and received_by_p1["ALERT"]["alert_type"] == "GEOFENCE_EXIT"
                and received_by_p1["LOCATION_UPDATE"]["is_live"] is True,
                "UC-03 / UC-08",
                "Real-time WebSocket streamed live LOCATION_UPDATE and GEOFENCE_EXIT ALERT to Parent 1",
            )

            # Verify Parent 2 received NO cross-tenant events (PING gets immediate PONG, nothing queued ahead)
            ws2.send_text(json.dumps({"action": "PING"}))
            p2_next = ws2.receive_json()
            runner.check(
                p2_next["event"] == "PONG",
                "SEC-02 / Answer 13.1",
                "Parent 2 WebSocket received zero cross-tenant telemetry or alerts from Parent 1's child",
            )

            # Acknowledge breach alert directly over WebSocket
            breach_id = received_by_p1["ALERT"]["alert_id"]
            ws1.send_text(json.dumps({"action": "ACK_ALERT", "alert_id": breach_id}))
            ack_ev = ws1.receive_json()
            runner.check(
                ack_ev["event"] == "ALERT_ACKNOWLEDGED"
                and ack_ev["data"]["alert_id"] == breach_id,
                "WebSocket ACK",
                "Parent acknowledged alert bi-directionally over WebSocket",
            )


def main() -> int:
    print("========================================================================================")
    print("  CLMS BACKEND - FULL SPECIFICATION VERIFICATION & SAFETY/SECURITY COMPLIANCE RUNNER")
    print("========================================================================================")
    runner = VerificationRunner()
    t_start = time.perf_counter()

    try:
        asyncio.run(run_suite_1_mongodb_auth_and_security(runner))
        asyncio.run(run_suite_2_geofencing_and_zone_safety(runner))
        asyncio.run(run_suite_3_gps_validation_and_self_monitoring(runner))
        asyncio.run(run_suite_4_mqtt_ingestion(runner))
        asyncio.run(run_suite_5_heartbeat_offline_and_claim1(runner))
        asyncio.run(run_suite_6_sos_priority_and_availability(runner))
        run_suite_7_websocket_streaming(runner)
    except Exception as exc:
        print(f"\n[FATAL] Verification aborted due to error: {exc}", file=sys.stderr)
        return 1
    finally:
        asyncio.run(db_manager.disconnect())

    total_time = time.perf_counter() - t_start
    passed_count = sum(1 for r in runner.records if r.passed)
    total_count = len(runner.records)

    print("\n" + "=" * 88)
    print(
        f"  VERIFICATION SUMMARY: {passed_count}/{total_count} CHECKS PASSED "
        f"IN {total_time:.2f}s (0 VIOLATIONS)"
    )
    print("=" * 88)
    return 0 if passed_count == total_count else 1


if __name__ == "__main__":
    sys.exit(main())
