# CLMS Backend (FastAPI)

The CLMS backend is a modular FastAPI service adhering to the **Google Python Style Guide**, powering parent authentication, TOTP MFA, child/device governance, circular & four-point polygon safe zones, N-version geofence voting, real-time MQTT/HTTP ingestion, WebSocket push alerts, and dual MySQL + MongoDB Atlas persistence.

---

## Local Setup & Running

Python 3.12+ is required.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- **OpenAPI / Swagger UI**: `http://127.0.0.1:8000/docs`
- **Liveness**: `GET /health/live`
- **Readiness**: `GET /health/ready` (checks MySQL 8 + MongoDB Atlas)

---

## Environment Configuration (`CLMS_*`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `CLMS_DATABASE_URL` | `mysql+pymysql://clms:clms@localhost:3306/clms?charset=utf8mb4` | Local MySQL 8 connection string |
| `CLMS_MONGODB_URL` | `None` (uses `MemoryLocationStore` if unset) | MongoDB Atlas / local MongoDB URI |
| `CLMS_MONGODB_DATABASE` | `clms` | Target MongoDB database |
| `CLMS_JWT_SECRET` | Dev default (32+ chars) | HS256 signing key for parent & MFA JWTs |
| `CLMS_ENFORCE_MFA_FOR_ZONES` | `false` | **Demo mode `false`**: safe-zone edits succeed without MFA. Set **`true`** in production to enforce `X-MFA-Token` (`SEC-02`) |
| `CLMS_MFA_ENCRYPTION_KEY` | `None` (derives from `CLMS_JWT_SECRET`) | Optional dedicated key for Fernet-encrypting TOTP secrets in `parent_mfa_factor` |
| `CLMS_TELEMETRY_RATE_LIMIT_ENABLED` | `true` | Enable SEC-03 per-device telemetry throttling |
| `CLMS_TELEMETRY_RATE_LIMIT_PER_SECOND` | `2.0` | Token-bucket refill rate per device (`POST /realtime/telemetry`) |
| `CLMS_TELEMETRY_RATE_BURST` | `4` | Token-bucket burst allowance (`SOS` always bypasses limits) |
| `CLMS_MQTT_ENABLED` | `false` | Start `paho-mqtt` TLS subscriber (`clms/devices/+/telemetry`, `/sos`) |
| `CLMS_MQTT_HOST` / `PORT` / `TLS` / `CA_CERT` | `localhost` / `1883` / `false` | EMQX TLS broker config (`certs/emqxsl-ca.crt` for EMQX Serverless) |
| `CLMS_HEARTBEAT_ENABLED` | `false` | Enable 10-second offline watchdog (`SR1`) |

> **Windows MQTT Support**: `RealtimeWorkers` uses `paho-mqtt` (`CallbackAPIVersion.VERSION2`) in a dedicated network thread bridging into the asyncio loop via `asyncio.run_coroutine_threadsafe`, avoiding the Windows `ProactorEventLoop` timeout seen with `aiomqtt`.

---

## N-Version Geofence Engine (`N = 3`) & Safety Controls

In software engineering, software diversity across N-Version Programming can be achieved via three strategies: **different programming languages**, **different design methods**, or **different algorithms**. CLMS implements **algorithmic diversity (`N = 3`)** in [app/modules/realtime/geofence.py](app/modules/realtime/geofence.py):

1. **Circular Safe Zones (1-Point Center + Radius)**:
   - **Version 1 (`haversine`)**: Spherical great-circle Haversine formula.
   - **Version 2 (`local_equirectangular`)**: Local tangent-plane metric Euclidean projection.
   - **Version 3 (`ecef_3d_chord`)**: 3D Earth-Centered Earth-Fixed Cartesian chord length mapped to arc distance.
2. **Four-Point Polygon Safe Zones**:
   - Coordinates are first projected into a local East-North metric plane centered on the polygon centroid and pre-validated for 4 distinct non-self-intersecting vertices with nonzero area (`is_valid_quadrilateral`).
   - **Version 1 (`ray_casting`)**: Even-odd horizontal ray parity + explicit on-edge check.
   - **Version 2 (`winding_number`)**: Topological signed cross-product winding number.
   - **Version 3 (`signed_angle_sum`)**: Trigonometric signed exterior-angle summation.
3. **Fault-Isolated 2-of-3 Majority Selector & SR2 Fail-Safe**:
   - Each algorithm runs inside an isolated wrapper (`VersionVote`). If one algorithm throws an exception, the remaining 2 still form a valid quorum and `disagreement=True` is logged.
   - If fewer than 2 versions return a valid vote or geometry validation fails, the engine returns **`UNCERTAIN`** (never defaults to `INSIDE`) and triggers `SAFE_ZONE_INVALID`.
4. **SR2 Telemetry Self-Monitoring**:
   - Low-accuracy GPS (`> 100 m`), implausible speed/jumps (`> 70 m/s`), or stationary motion mismatches (`activity == "STILL"` with sudden large displacement) emit throttled `LOCATION_UNCERTAIN` alerts and `location.uncertain` WebSocket events.

---

## API Endpoints (`/api/v1`)

| Domain | Endpoints |
| :--- | :--- |
| **Auth & Profile** | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PATCH /auth/me`, `POST /auth/change-password` |
| **TOTP MFA (`SEC-02`)** | `GET /auth/mfa/status`, `POST /auth/mfa/totp/enroll`, `POST /auth/mfa/totp/activate`, `POST /auth/mfa/verify`, `DELETE /auth/mfa/{factorId}` |
| **Children & Access** | `POST /children`, `GET /children`, `GET /children/invitations`, `GET/PATCH /children/{childId}`, `POST/GET /children/{childId}/access`, `POST /children/{childId}/access/accept`, `DELETE /children/{childId}/access/{parentId}` |
| **Emergency Contacts** | `GET/POST /children/{childId}/emergency-contacts`, `PATCH/DELETE /children/{childId}/emergency-contacts/{contactId}` |
| **Devices & Pairings** | `POST/GET /children/{childId}/devices`, `DELETE /children/{childId}/devices/{deviceId}`, `POST /children/{childId}/devices/{deviceId}/pairings`, `GET /children/{childId}/pairings`, `DELETE /pairings/{pairingId}` |
| **Safe Zones & Rollback** | `POST/GET /children/{childId}/safe-zones`, `GET /children/{childId}/safe-zones/audit`, `GET/PATCH /children/{childId}/safe-zones/{zoneId}`, `POST .../deactivate`, `POST .../rollback`, `GET .../{zoneId}/audit` |
| **Realtime & Alerts** | `POST /realtime/telemetry` (rate-limited), `POST /realtime/sos` (priority unthrottled), `GET /children/{childId}/locations/latest`, `GET /children/{childId}/locations/history`, `GET /children/{childId}/alerts`, `POST /alerts/{alertId}/acknowledge`, `POST /alerts/{alertId}/resolve`, `WS /realtime/ws?token=<jwt>` |

---

## Verification

```powershell
cd backend
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m ruff format --check app tests
.\.venv\Scripts\python.exe -m pytest -v --cov=app
```

`tests/conftest.py` isolates `pytest` from live MongoDB Atlas and live MQTT so unit/integration tests remain fast and deterministic.
