# CLMS MQTT Documentation & Test Scripts

This directory contains Python test scripts and the MQTT payload specification for testing TLS-encrypted communication with the CLMS MQTT broker.

## Files

- `pub.py` — Sample MQTT publisher over TLS (port `8883`) reading connection settings from `.env` / environment variables.
- `sub.py` — Sample MQTT subscriber over TLS (port `8883`) reading connection settings from `.env` / environment variables.
- `requirements.txt` — Python dependencies (`paho-mqtt`, `python-dotenv`).
- `.env.example` — Template for required MQTT environment variables.
- `.env` *(gitignored)* — Local environment configuration copied from `.env.example`.
- `ca.crt` *(gitignored, optional)* — TLS CA certificate if your broker uses a custom or self-signed CA.

## Broker Connection

Connection parameters are configured via environment variables (no credentials or certificates are stored in this repository):

| Variable | Description | Default |
| :--- | :--- | :--- |
| `MQTT_BROKER` | Broker hostname | `broker.example.com` |
| `MQTT_PORT` | TLS MQTT port | `8883` |
| `MQTT_TOPIC` | Topic to publish/subscribe | `clms/test/mqtt` |
| `MQTT_USERNAME` | Broker authentication username | `your-username` |
| `MQTT_PASSWORD` | Broker authentication password | `your-password` |
| `MQTT_CA_CERT` | Path to CA certificate file (falls back to system CAs if absent) | `./ca.crt` |

## Quick Start (Python)

From PowerShell in `docs/mqtt`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and fill in your broker credentials:

```powershell
Copy-Item .env.example .env
```

Then run the subscriber and publisher in separate terminals:

```powershell
python sub.py
python pub.py
```

To subscribe to device telemetry messages, set `MQTT_TOPIC=clms/devices/+/telemetry` in `.env` (or `$env:MQTT_TOPIC="clms/devices/+/telemetry"`).

## Topic Convention

| Direction | Topic Pattern | Example |
| :--- | :--- | :--- |
| Device Telemetry | `clms/devices/<deviceId>/telemetry` | `clms/devices/device-001/telemetry` |
| Wildcard (all devices) | `clms/devices/+/telemetry` | Subscribes to telemetry from every device |

## Device Telemetry Payload

Example telemetry JSON payload published on `clms/devices/device-001/telemetry`:

```json
{
  "ChildId": "child-001",
  "DeviceId": "device-001",
  "Time": 1700000000000,
  "Location": {
    "Latitude": 12.345678,
    "Longitude": 98.765432,
    "Altitude": 0,
    "Speed": 0,
    "LocationSource": "FUSED"
  },
  "DeviceStatus": {
    "Battery": "100.0%",
    "Network": "Null",
    "DeviceActivity": "Null"
  },
  "EventType": null
}
```

### Field Reference

| Field | Type | Description | Example |
| :--- | :--- | :--- | :--- |
| `ChildId` | `string` | Identifier of the tracked child | `"child-001"` |
| `DeviceId` | `string` | Unique tracking device identifier (matches `<deviceId>` in topic) | `"device-001"` |
| `Time` | `number` | Unix timestamp in milliseconds | `1700000000000` |
| `Location.Latitude` | `number` | Latitude in decimal degrees | `12.345678` |
| `Location.Longitude` | `number` | Longitude in decimal degrees | `98.765432` |
| `Location.Altitude` | `number` | Altitude in meters | `0` |
| `Location.Speed` | `number` | Speed in m/s | `0` |
| `Location.LocationSource` | `string` | Device location provider (e.g., `FUSED`, `GPS`) | `"FUSED"` |
| `DeviceStatus.Battery` | `string` | Device battery percentage | `"100.0%"` |
| `DeviceStatus.Network` | `string` | Network state/type (or `"Null"` if unavailable) | `"Null"` |
| `DeviceStatus.DeviceActivity` | `string` | Detected device activity state (or `"Null"` if unavailable) | `"Null"` |
| `EventType` | `string \| null` | Optional alert/event trigger (e.g., SOS, geofence), or `null` for periodic updates | `null` |
