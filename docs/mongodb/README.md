# CLMS MongoDB Test Script

This directory contains an async Python script for verifying connectivity to MongoDB, listing databases, inspecting collection validation schemas, and reading documents in the `clms` database.

## Files

- `mongo.py` — Async script using `pymongo` (`AsyncMongoClient`) and `python-dotenv` to ping MongoDB, inspect `clms` collection schemas, and print documents as formatted JSON.
- `requirements.txt` — Python dependencies (`pymongo`, `python-dotenv`).
- `.env.example` — Template for required MongoDB environment variables.
- `.env` *(gitignored)* — Local environment configuration copied from `.env.example`.

## Configuration

| Variable | Description | Default |
| :--- | :--- | :--- |
| `MONGO_URL` | MongoDB connection string (`mongodb://...` or `mongodb+srv://...`) | `mongodb://localhost:27017` |

## Quick Start (Python)

From PowerShell in `docs/mongodb`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and set your `MONGO_URL`:

```powershell
Copy-Item .env.example .env
```

Run the script:

```powershell
python mongo.py
```

## Inspected Collections (`clms`)

- `device_telemetry` — Device battery, network status, GPS accuracy, and activity updates.
- `latest_child_location` — Newest GeoJSON location per tracking device.
- `location_history` — Historical GeoJSON GPS updates and movement telemetry.
