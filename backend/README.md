# CLMS Backend

FastAPI modular monolith for the complete backend scope:

- Parent registration, login and JWT authorization.
- Parent-child creation, invitations, roles and revocation.
- Tracking-device registration, one-time device credentials and pairings.
- Circular and four-point polygon safe zones with immutable audit history.
- Realtime telemetry through HTTP or MQTT with device-token authentication.
- GPS quality, timestamp, speed, jump and optional HMAC validation.
- Three-algorithm majority voting for circle and polygon geofencing.
- SOS, zone entry/exit, low-battery and device-offline alerts.
- MongoDB location history/latest location and MySQL alert/configuration data.
- Authenticated parent WebSocket notifications.

## Local development

Python 3.12 is required.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
Copy-Item .env.example .env
uvicorn app.main:app --reload
```

The API is served at `http://localhost:8000`, Swagger at
`http://localhost:8000/docs`, and the readiness endpoint at
`http://localhost:8000/health/ready`.

The database schema must be created from the repository migrations in order:

1. `database/mysql/migrations/V1__initial_schema.sql`
2. `database/mysql/migrations/V2__parent_mfa_factor.sql`

Alternatively, start API, MySQL, MongoDB and Mosquitto together:

```powershell
docker compose -f compose.yml up --build
```

The Docker command requires Docker Desktop to be running. The local Mosquitto
configuration permits anonymous connections only for development. Production must use
TLS, a broker username/password and a strong JWT secret.

For an external EMQX TLS broker, create an ignored `backend/.env` with CLMS-prefixed
settings (do not use the unprefixed variables from the standalone example):

```dotenv
CLMS_MQTT_ENABLED=true
CLMS_MQTT_HOST=your-cluster.emqxsl.com
CLMS_MQTT_PORT=8883
CLMS_MQTT_TLS=true
CLMS_MQTT_CA_CERT=certs/emqxsl-ca.crt
CLMS_MQTT_USERNAME=replace-locally
CLMS_MQTT_PASSWORD=replace-locally
```

The checked-in CA is a public DigiCert root certificate, not a client credential. Never
commit the MQTT password. If a password is posted in chat, rotate it in EMQX before use.

## API summary

All protected endpoints require `Authorization: Bearer <accessToken>`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` |
| Children | `POST/GET /api/v1/children`, `GET/PATCH /api/v1/children/{childId}` |
| Access | invite, accept, list and revoke below `/api/v1/children/{childId}/access` |
| Devices | register/list below `/api/v1/children/{childId}/devices` |
| Pairings | pair/list/unpair through device and pairing endpoints |
| Safe zones | create/list/get/update/deactivate/audit below `/api/v1/children/{childId}/safe-zones` |
| Device ingestion | `POST /api/v1/realtime/telemetry`, `POST /api/v1/realtime/sos` |
| Locations | latest/history below `/api/v1/children/{childId}/locations` |
| Alerts | list below a child; acknowledge/resolve below `/api/v1/alerts/{alertId}` |
| Parent WebSocket | `/api/v1/realtime/ws?token=<parentAccessToken>` |

Device tokens are returned only once during registration. Only an active guardian may
write child, device and safe-zone configuration. Viewers may read resources but cannot
modify them.

## Realtime contract

MQTT devices publish QoS 1 JSON to either:

- `clms/devices/<deviceId>/telemetry`
- `clms/devices/<deviceId>/sos`

The same payload can be sent over HTTP. HTTP clients should put the one-time device
token in `X-Device-Token`; MQTT clients include `deviceToken` in the JSON body.

```json
{
  "messageId": "9dc8fa37-42e8-4ee8-acd4-6d119ddb247f",
  "childId": "<child UUID>",
  "deviceId": "<device UUID>",
  "deviceToken": "<one-time device token>",
  "timestamp": "2026-12-08T10:00:00Z",
  "location": {
    "latitude": 10.7721,
    "longitude": 106.6578,
    "accuracyMeters": 5,
    "speedMps": 1.2,
    "source": "GPS"
  },
  "deviceStatus": {
    "batteryLevel": 80,
    "networkStatus": "ONLINE",
    "activity": "MOVING"
  }
}
```

`messageId` makes telemetry idempotent. Repeating the same packet returns
`DUPLICATE_IGNORED` and does not create a second location or alert.

## Quick device simulation

First create a parent, child and device in Swagger. Copy the device token because it is
shown once. Then send a sample location:

```powershell
python scripts/simulate_device.py `
  --child-id "<child UUID>" `
  --device-id "<device UUID>" `
  --token "<device token>" `
  --latitude 10.7721 `
  --longitude 106.6578
```

Add `--sos` to send an emergency alert, or add `--transport mqtt` to publish through
Mosquitto. Use the parent access token—not the device token—for location, alert and
WebSocket reads.

For TLS MQTT simulation, set `CLMS_MQTT_USERNAME`, `CLMS_MQTT_PASSWORD` and
`CLMS_MQTT_CA_CERT=certs/emqxsl-ca.crt` in the terminal environment, then add
`--transport mqtt --mqtt-host <host> --mqtt-port 8883 --mqtt-tls`. Keeping the password
out of command-line arguments prevents it from being saved in shell history.

If `CLMS_MONGODB_URL` is omitted, the API uses an in-memory location store for lightweight
development/tests. Docker Compose configures persistent MongoDB automatically.

`pytest` always disables live MongoDB/MQTT workers so a developer's local `.env` cannot
make unit tests write to Atlas or depend on the network. Verify a configured MongoDB
deployment separately:

```powershell
python scripts/check_mongodb.py
```

## Verification

```powershell
python -m pytest
ruff check app tests
docker compose -f compose.yml config
```
