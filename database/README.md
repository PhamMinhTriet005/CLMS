# CLMS Database Layer (MySQL 8 & MongoDB Atlas)

CLMS separates transactional governance data (**MySQL 8**) from high-frequency geospatial telemetry (**MongoDB Atlas**).

---

## Entity Relationship Diagram (MySQL 8)

```mermaid
erDiagram
    parent_account ||--o{ parent_mfa_factor : "enrolls"
    parent_account ||--o{ parent_child_access : "authorized"
    child ||--o{ parent_child_access : "monitored_by"
    child ||--o{ child_tracking_device : "carries"
    child_tracking_device ||--o{ child_device_pairing : "paired_via"
    child ||--o{ child_emergency_contact : "has"
    child ||--o{ safe_zone : "bounded_by"
    safe_zone ||--o| circular_safe_zone : "circle_geometry"
    safe_zone ||--o{ polygon_safe_zone_vertex : "polygon_vertices"
    safe_zone ||--o{ safe_zone_audit_log : "audited_in"
    child ||--o{ alert_events : "triggers"
    parent_account ||--o{ security_audit_log : "logs"
```

---

## Storage Responsibilities

### MySQL 8 (`clms`, 13 tables across `V1`–`V3`)
- `parent_account`, `parent_mfa_factor`: Parent credentials (Argon2id) and encrypted TOTP MFA secrets.
- `child`, `parent_child_access`: Child profiles and `GUARDIAN` / `VIEWER` authorization links.
- `child_tracking_device`, `child_device_pairing`: Registered tracking devices (with optional `device_name`), hashed device credentials, and parent pairings.
- `child_emergency_contact`: Prioritized emergency contacts (`1..20`).
- `safe_zone`, `circular_safe_zone`, `polygon_safe_zone_vertex`, `safe_zone_audit_log`: Active/draft/inactive safe zones and immutable `CREATE` / `UPDATE` / `DEACTIVATE` / `ROLLBACK` audit snapshots.
- `alert_events`: `SOS`, `ZONE_ENTRY`, `ZONE_EXIT`, `LOW_BATTERY`, `DEVICE_OFFLINE`, `LOCATION_UNCERTAIN`, `SAFE_ZONE_INVALID`.
- `security_audit_log`: Immutable audit trail for location access and MFA events.

### MongoDB Atlas (`clms`, 3 collections)
- `location_history`: Full time-series GeoJSON `Point` (`[longitude, latitude]`), `messageId` (sparse unique), `accuracy`, `speed`, `altitude`, `activity`, `zoneStates`, `geofenceVotes`.
- `latest_child_location`: Latest snapshot per child (`_id == childId`) for instant dashboard reads.
- `device_telemetry`: Device health/activity stream indexed by `(childDeviceId, communicationTimestamp)`.

---

## Setup & Reset

### Automated Reset (Recommended for Local Development)

Using the MySQL URL configured in `backend/.env`:

```powershell
cd backend
.\.venv\Scripts\python.exe ..\database\scripts\reset_mysql.py
```

Add `--verify-only` to validate an existing database without dropping it.

> **Note on MySQL Error 1419 (`log_bin_trust_function_creators`)**:  
> If your local `clms` MySQL user does not hold `SUPER` privilege and MySQL binary logging is active (`log_bin=ON`), `reset_mysql.py` automatically skips `CREATE TRIGGER` statements and prints a warning so all 13 tables, foreign keys, and `CHECK` constraints still apply cleanly. To enable database-level triggers as well, run once as MySQL `root`:
> ```sql
> SET GLOBAL log_bin_trust_function_creators = 1;
> ```
> and re-run `reset_mysql.py` with `--strict-triggers`.

### Manual MongoDB Setup (`mongosh`)

```powershell
cd database
mongosh "<YOUR_MONGODB_URI>" --file mongodb/validators/001_create_collections.js
mongosh "<YOUR_MONGODB_URI>" --file mongodb/indexes/002_create_indexes.js
```
