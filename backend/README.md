# CLMS Backend — Children's Location Monitoring System

FastAPI + Python cloud backend implementing the safety-critical **Children's Location Monitoring System (CLMS)** specification:

1. **MQTT 1Hz Telemetry Ingestion (`app/services/mqtt_ingestor.py`)**
   - Subscribes to `clms/devices/{device_id}/telemetry`, `clms/devices/{device_id}/sos`, and `clms/devices/{device_id}/heartbeat` via `aiomqtt` (with HTTP REST fallbacks).
   - Enforces unique device token authentication & HMAC-SHA256 packet signature verification (`SEC-01`, `Control 1`) plus per-device 2 packets/sec rate limiting (`SEC-03`, `Control 3`).

2. **MongoDB Persistence (`app/database.py`)**
   - Async `motor` collections with compound indexes across `parents`, `children`, `locations`, `safe_zones`, `safe_zone_audit_logs`, and `alerts`.

3. **Dual-Channel Self-Monitoring GPS Validation (`app/services/gps_validator.py`)**
   - Validates coordinate bounds, clock skew, horizontal accuracy & HDOP (`REL-01`, `REL-03`), kinematic speed jumps, accelerometer stationary multipath spikes, Wi-Fi/Cellular secondary telemetry divergence, and offline buffered uploads.
   - Enforces **Safety Requirement SR2**: invalid or uncertain GPS packets never reset the 10-second live timer and never default to `INSIDE`, triggering `LOCATION_UNCERTAIN` warnings instead.

4. **Geofencing Engine with N-Version Programming ($N=3$) (`app/services/geofence_engine.py`)**
   - Supports **Option 1: Circular Safe Zone** (Center $C$ + scalar radius $R$ in meters) and **Option 2: Four-Point Polygon Safe Zone** ($V_1, V_2, V_3, V_4$).
   - Validates safe-zone geometries (rejecting non-positive radii, duplicate vertices, collinear/zero-area polygons, and self-intersecting edges) and verifies HMAC integrity hashes on both write and storage load, with full version history, rollback, and audit logs (`SEC-02`).
   - Runs 3 diverse geometric algorithms per mode (Haversine, WGS-84 Vincenty, 3D ECEF Gaussian Chord for circles; Winding Number, Oblique Rotated Ray-Casting, and Reflex-Aware Ear-Clipping Triangulation for 4-gons) resolved by a **2-out-of-3 Majority Output Selector**.

5. **10-Second Heartbeat / Offline Independent Protection System (`app/services/heartbeat_monitor.py`)**
   - Continuously monitors valid GPS freshness (`SR1`, `REL-03`). When no valid GPS update arrives for `> 10.0` seconds, transitions tracking status to `UNAVAILABLE`, pushes `last_valid_update_at` over WebSocket so stale coordinates are never displayed as live, and dispatches a `TRACKING_UNAVAILABLE` alert.

6. **Prioritized SOS & Multi-Channel Alert Service (`app/services/alert_service.py`)**
   - Processes manual child SOS triggers independently of GPS/geofence state via an isolated high-priority async queue (`SEC-03`, `REL-02`).
   - Dispatches alerts over real-time Parent WebSockets and an Out-of-Band SMS/Webhook diversity channel, recording truthful delivery outcomes and retrying pending undelivered alerts.

7. **Authenticated Real-Time WebSocket (`app/routers/ws.py`)**
   - `/ws/parent?token=<JWT>` enforces parent-child ownership isolation (`SEC-02`), sends an initial freshness-checked snapshot, flushes pending alerts, and streams `LOCATION_UPDATE`, `TRACKING_STATUS_CHANGE`, and `ALERT` events in real time.

---

## Quick Start

### Option A: Docker Compose (MongoDB + Mosquitto MQTT + Backend)
```powershell
docker compose up --build
```

### Option B: Local Virtual Environment
1. **(Recommended for persistent storage & live MQTT)** Start MongoDB (`:27017`) and Mosquitto (`:1883`) via Docker (or point `MONGODB_URI` in `.env` to a local MongoDB service / MongoDB Atlas cluster):
   ```powershell
   docker compose up -d mongodb mosquitto
   ```
   *(If MongoDB is not running locally in `development` mode, the backend automatically falls back to an in-memory MongoDB (`mongomock-motor`) so `uvicorn` still starts immediately for local API/WebSocket testing.)*

2. Start FastAPI with Uvicorn:
   ```powershell
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
   ```
Interactive OpenAPI docs are served at `http://127.0.0.1:8000/docs` and health status at `http://127.0.0.1:8000/health`.

### Run Automated Test & Specification Verification Suites
```powershell
.\.venv\Scripts\python.exe verify_clms_spec.py
.\.venv\Scripts\pytest.exe -v
```
