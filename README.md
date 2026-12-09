# CLMS — Children's Location Monitoring System

[![Backend Style](https://img.shields.io/badge/Python-Google%20Style%20(Ruff)-1A73E8)](backend/pyproject.toml)
[![Frontend Style](https://img.shields.io/badge/TypeScript-Google%20Style%20(ESLint)-1A73E8)](frontend/eslint.config.js)
[![Architecture](https://img.shields.io/badge/Architecture-FastAPI%20%2B%20React%2019%20%2B%20MySQL%20%2B%20MongoDB-188038)](#system-architecture)

**CLMS** is a real-time cloud platform for location monitoring and spatial geofencing. It helps parents and legal guardians monitor their children's live whereabouts, define circular or four-point polygonal safe zones, and receive immediate boundary-exit, signal-loss, and emergency SOS notifications.

The platform pairs a responsive parent web application with the CLMS mobile app (Android), communicating over **MQTTS TLS (QoS 1)** with automatic **HTTPS REST fallback**.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Child["Child Mobile Device (Android)"]
        GPS["1s GPS + Accelerometer\n+ Battery + Network"]
        SOSBtn["Emergency SOS Trigger"]
    end

    subgraph Cloud["CLMS Cloud Backend (FastAPI · Python 3.12+)"]
        MQTT["Windows/Linux MQTT TLS\n(paho-mqtt · EMQX :8883)"]
        API["REST API (/api/v1)\nJWT + TOTP MFA + Rate Limiter"]
        SOSLane["Priority SOS Handler\n(Unthrottled Lane)"]
        NVer["Multi-Algorithm Geofence Engine\n(2-of-3 Majority Voter)"]
        HB["Heartbeat Watchdog\n(10s Signal-Loss Monitor)"]
        WSHub["WebSocket Broadcast Hub\n(/api/v1/realtime/ws)"]
    end

    subgraph Storage["Dual Database Layer"]
        MySQL["MySQL 8 (Local)\nAccounts, TOTP MFA, Children,\nDevices, Contacts, Zones, Audits, Alerts"]
        Mongo["MongoDB Atlas\nlocation_history, latest_child_location,\ndevice_telemetry"]
    end

    subgraph Web["Parent Web Platform (React 19 + TypeScript + Leaflet)"]
        Landing["Public Landing Page (/)\n& Sign In / Sign Up"]
        Portal["Parent Workspace\nLive Map • Safe Zones • Alerts\nHistory • Family & Devices • Security"]
    end

    GPS -->|"MQTTS QoS 1"| MQTT
    GPS -.->|"HTTPS Fallback"| API
    SOSBtn -->|"Priority SOS"| API
    SOSBtn -->|"MQTTS /sos"| MQTT
    MQTT --> NVer
    MQTT --> SOSLane
    API --> NVer
    API --> SOSLane
    NVer --> MySQL
    NVer --> Mongo
    NVer --> WSHub
    SOSLane --> MySQL
    SOSLane --> WSHub
    HB --> MySQL
    HB --> WSHub
    Landing -->|"REST Auth"| API
    Portal <-->|"REST + Live WebSocket"| API
    Portal <-->|"Push Events"| WSHub
```

---

## Key Capabilities & Dependability Controls

| Capability | Engineering Implementation |
| :--- | :--- |
| **Dual Safe-Zone Geometry** | Supports 1-point center + radius circles and 4-vertex polygonal perimeters with interactive map placement and atomic type replacement (`replaceActive`). |
| **Multi-Algorithm Geofence Consensus** | Evaluates containment via 3 independent geometric families for circles (`haversine`, `local_equirectangular`, `ecef_3d_chord`) and 4-point polygons (`ray_casting`, `winding_number`, `signed_angle_sum` in local East-North meters) with per-algorithm fault isolation and 2-of-3 majority voting. |
| **Signal Freshness & Offline Detection** | Background heartbeat watchdog emits `DEVICE_OFFLINE` when valid telemetry pauses beyond 10 seconds; the parent UI dims stale pins and surfaces the last confirmed timestamp instead of presenting old data as live. |
| **Fail-Safe Boundary Validation** | Pre-validates GPS accuracy, speed, trajectory jumps, stationary-motion mismatches, and polygon geometry; emits `LOCATION_UNCERTAIN` or `SAFE_ZONE_INVALID` rather than assuming a child is inside a zone. |
| **Device & Transport Security** | One-time Argon2id-hashed `deviceToken` (`X-Device-Token`), DigiCert EMQX TLS CA (`emqxsl-ca.crt`), and optional SHA-256 HMAC packet signatures. |
| **Access Control & Immutable Audits** | Parent-child `GUARDIAN` and `VIEWER` role enforcement on every endpoint, RFC 6238 TOTP two-step verification (`parent_mfa_factor`), immutable `safe_zone_audit_log` with one-click version rollback, and `security_audit_log` tracking location reads. |
| **Traffic Throttling & Priority SOS** | Token-bucket per-device rate limiting (`429 RATE_LIMIT_EXCEEDED`) on telemetry ingestion while emergency `/realtime/sos` requests bypass rate limits on an unthrottled lane. |

---

## Quick Start (Local Development)

### 1. Prerequisites
- **Python 3.12+** (with virtual environment in `backend/.venv`)
- **Node.js 22 LTS+** & **npm 10+**
- **MySQL Server 8.0+** (running locally)
- **MongoDB Atlas** cluster (or local MongoDB 8.0)

### 2. Initialize Databases

```powershell
# Drop, recreate, and migrate local MySQL 8 (V1–V4)
cd backend
.\.venv\Scripts\python.exe ..\database\scripts\reset_mysql.py

# Verify MongoDB Atlas connectivity
.\.venv\Scripts\python.exe scripts\check_mongodb.py
```

> See [database/README.md](database/README.md) for MySQL trigger privilege notes (`log_bin_trust_function_creators`) and MongoDB Atlas collection validators.

### 3. Run the FastAPI Backend

```powershell
cd backend
Copy-Item .env.example .env   # Configure MySQL, MongoDB Atlas, and MQTT credentials locally
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Readiness check: `http://127.0.0.1:8000/health/ready`
- Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

### 4. Run the React Parent Web App

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` (HTTP and WebSocket) to `http://127.0.0.1:8000`.

---

## Configuration: Two-Step Verification for Safe Zones

CLMS implements RFC 6238 **TOTP Two-Step Verification** (`GET /api/v1/auth/mfa/status`, `/mfa/totp/enroll`, `/mfa/totp/activate`, `/mfa/verify`, `DELETE /mfa/{factorId}`) alongside QR code setup in **Account & Security Settings**.

- **Development Default**: `CLMS_ENFORCE_MFA_FOR_ZONES=false` allows immediate safe-zone configuration during local development and demonstrations.
- **Strict Enforcement**: Set `CLMS_ENFORCE_MFA_FOR_ZONES=true` in `backend/.env` to require an enrolled authenticator app and valid `X-MFA-Token` header (`403 MFA_REQUIRED`) for every safe-zone create, update, deactivate, or rollback operation.

---

## Verification & Quality Checks

### Backend (Google Python Style via Ruff + Pytest)

```powershell
cd backend
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m ruff format --check app tests
.\.venv\Scripts\python.exe -m pytest -v --cov=app
```

### Frontend (Google TypeScript Style via ESLint + TSC + Vitest + Vite)

```powershell
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Repository Structure

```text
CLMS_ChildrenLocationManagementSystem/
├── backend/            # FastAPI modular monolith (Python 3.12+, Google Style)
├── frontend/           # React 19 + TypeScript + Leaflet Parent Web App (Google Style)
├── database/           # MySQL V1–V4 migrations, reset helper, MongoDB validators/indexes
├── docs/               # Supporting frontend, MongoDB, and MQTT integration guides
├── .github/            # Repository governance & CODEOWNERS
├── CONTRIBUTING.md     # Branching, style guides, commit rules, and PR checklist
└── README.md           # Project overview (this file)
```

For subsystem details, refer to [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md), [database/README.md](database/README.md), and [docs/README.md](docs/README.md).

---

## Brand & Logo Attribution

The **HCMUT** hexagonal emblem (`BK TP.HCM`) and horizontal wordmark (`HCMUT`) bundled in [frontend/public/hcmut-emblem.png](frontend/public/hcmut-emblem.png) and [frontend/public/hcmut-logo.png](frontend/public/hcmut-logo.png) are registered trademarks and intellectual property belonging to **Ho Chi Minh City University of Technology (HCMUT — VNU-HCM)**.

- Official guidelines and source assets: [HCMUT Brand Identity](https://hcmut.edu.vn/gioi-thieu/nhan-dien-thuong-hieu)
- Used strictly for non-commercial academic project attribution without altering the university's official colors (`#030391`, `#1488D8`) or proportions.

---

## Contact

For project inquiries, feedback, or documentation requests, please send an email to [phamtriet15@gmail.com](mailto:phamtriet15@gmail.com).
