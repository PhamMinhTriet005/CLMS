# CLMS — Children's Location Monitoring System

[![Backend Style](https://img.shields.io/badge/Python-Google%20Style%20(Ruff)-1488D8)](backend/pyproject.toml)
[![Frontend Style](https://img.shields.io/badge/TypeScript-Google%20Style%20(ESLint)-1488D8)](frontend/eslint.config.js)
[![Architecture](https://img.shields.io/badge/Architecture-FastAPI%20%2B%20React%2019%20%2B%20MySQL%20%2B%20MongoDB-15803D)](#system-architecture)

**CLMS** is a real-time, cloud-native socio-technical location monitoring and spatial geofencing platform designed for parents and legal guardians to track school-age children safely, configure circular or four-point polygonal safe zones, and receive immediate breach, offline, and emergency SOS notifications.

> **Source of Truth**: `HK261-ASE-Project-Group G06-Proj3.docx` (Advanced Software Engineering — Group G06).  
> **Companion Client**: Android Child App (`ChildrenLocationMonitoringSystem`, read-only external repo) communicating over **MQTTS TLS (QoS 1)** with automatic **HTTPS REST fallback**.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Child["Child Mobile Device (Android App)"]
        GPS["1s GPS + Accelerometer\n+ Battery + Network"]
        SOSBtn["Emergency SOS Trigger"]
    end

    subgraph Cloud["CLMS Cloud Backend (FastAPI · Python 3.12+)"]
        MQTT["Windows/Linux MQTT TLS\n(paho-mqtt · EMQX :8883)"]
        API["REST API (/api/v1)\nJWT + TOTP MFA + Rate Limiter"]
        SOSLane["Priority SOS Handler\n(Unthrottled Lane)"]
        NVer["N-Version Geofence Engine\n(N=3 Majority Voter)"]
        HB["Heartbeat Watchdog\n(SR1 10s Timeout)"]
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

## Engineering & Safety Traceability

| Requirement ID | Specification Requirement | Implementation |
| :--- | :--- | :--- |
| **Zone Mode 1 & 2** | 1-point circular geofences + 4-point polygonal safe zones | `safe_zones` module + Leaflet interactive editor & atomic `replaceActive` |
| **N-Version (`N=3`)** | Software diversity with 2-of-3 majority voting | 3 independent geometric families for circles (`haversine`, `local_equirectangular`, `ecef_3d_chord`) & polygons (`ray_casting`, `winding_number`, `signed_angle_sum` in local East-North meters) with per-version fault isolation |
| **SR1 (10s Freshness)** | Detect >10s missing valid GPS; never show stale GPS as live | Backend `Heartbeat` worker (`DEVICE_OFFLINE`) + `isStale` flag + Frontend monotonic 1s clock dimming & warning banner |
| **SR2 (Fail-Safe)** | Validate GPS & zone geometry; never assume `INSIDE` on uncertainty | Pre-validation gate (`UNCERTAIN` on invalid polygons or `< 2` valid votes) + `LOCATION_UNCERTAIN` & `SAFE_ZONE_INVALID` alerts |
| **SEC-01** | Device token auth, TLS/MQTTS, optional HMAC signatures | Argon2id hashed one-time `deviceToken`, `X-Device-Token` header, DigiCert EMQX CA (`emqxsl-ca.crt`), optional SHA-256 HMAC |
| **SEC-02** | Ownership RBAC, TOTP MFA, immutable audit logs & rollback | Parent-child `GUARDIAN`/`VIEWER` checks, RFC 6238 TOTP MFA (`parent_mfa_factor`), immutable `safe_zone_audit_log` + `ROLLBACK`, `security_audit_log` |
| **SEC-03** | Per-device telemetry rate limiting + unthrottled SOS lane | Token-bucket `DeviceRateLimiter` (`429 RATE_LIMIT_EXCEEDED`) on telemetry; `/realtime/sos` bypasses rate limits |

---

## Quick Start (Local Development)

### 1. Prerequisites
- **Python 3.12+** (with `.venv` in `backend/.venv`)
- **Node.js 22 LTS+** & **npm 10+**
- **MySQL Server 8.0+** (running locally)
- **MongoDB Atlas** cluster (or local MongoDB 8.0)

### 2. Initialize Databases

```powershell
# Drop, recreate, and migrate local MySQL 8 (V1 + V2 + V3)
cd backend
.\.venv\Scripts\python.exe ..\database\scripts\reset_mysql.py

# Verify MongoDB Atlas connectivity
.\.venv\Scripts\python.exe scripts\check_mongodb.py
```

> See [database/README.md](database/README.md) for MySQL trigger privilege notes (`log_bin_trust_function_creators`) and MongoDB Atlas collection validators.

### 3. Run the FastAPI Backend

```powershell
cd backend
Copy-Item .env.example .env   # Configure MySQL, MongoDB Atlas, and MQTT secrets locally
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

Open `http://127.0.0.1:5173`. Vite automatically proxies `/api` (HTTP & WebSocket) to `http://127.0.0.1:8000`.

---

## MFA Enforcement Policy (Demo vs Production)

CLMS includes a complete RFC 6238 **TOTP Multi-Factor Authentication** system (`GET /api/v1/auth/mfa/status`, `/mfa/totp/enroll`, `/mfa/totp/activate`, `/mfa/verify`, `DELETE /mfa/{factorId}`) plus QR code enrollment in **Account & Security Settings**.

- **Development / Demo Default**: `CLMS_ENFORCE_MFA_FOR_ZONES=false` so developers and evaluators can test safe-zone creation and editing immediately without mandatory 2FA prompts.
- **Production Mode (`SEC-02`)**: Set `CLMS_ENFORCE_MFA_FOR_ZONES=true` in `backend/.env`. Every safe-zone create, update, deactivate, or rollback request will then require an enrolled TOTP factor and a valid `X-MFA-Token` header (`403 MFA_REQUIRED`), which triggers the interactive step-up OTP dialog in the Web UI.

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
├── database/           # MySQL V1–V3 migrations, reset helper, MongoDB validators/indexes
├── docs/               # Supporting frontend, MongoDB, and MQTT integration guides
├── .github/            # Repository governance & CODEOWNERS
├── CONTRIBUTING.md     # Branching, style guides, commit rules, and PR checklist
└── README.md           # Project overview (this file)
```

For subsystem details, refer to [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md), [database/README.md](database/README.md), and [docs/README.md](docs/README.md).
