# CLMS database

CLMS uses MySQL for relational data and MongoDB for location history and device telemetry. This project use MySQL Server 8.4 and MongoDB Community Server 8.0.

## What is stored

**MySQL** stores parent accounts, children, parent-child access, tracking devices and pairings, emergency contacts, safe zones, audit history, and alerts. `parent_mfa_factor` stores factor data for future MFA development.

**MongoDB** stores:

- `location_history`: GPS updates, using GeoJSON points in `[longitude, latitude]` order.
- `latest_child_location`: the newest location per tracking device.
- `device_telemetry`: battery, network, activity, and communication details.

## Getting started

Start the MySQL and MongoDB services from Windows Services. Open PowerShell in the repository's `database` folder.

### MySQL

Connect as the MySQL administrator:

```powershell
mysql -u root -p
```

At the MySQL prompt, run these files in order **once on a fresh local database**:

```sql
SOURCE mysql/migrations/V1__initial_schema.sql;
SOURCE mysql/migrations/V2__parent_mfa_factor.sql;
SOURCE mysql/seed/development_seed.sql;
```

### MongoDB

Run each command from PowerShell in the `database` folder, in order:

```powershell
mongosh "mongodb://localhost:27017" --file mongodb/validators/001_create_collections.js
mongosh "mongodb://localhost:27017" --file mongodb/indexes/002_create_indexes.js
mongosh "mongodb://localhost:27017" --file mongodb/seed/003_development_seed.js
```

Run the collection creation and seed scripts only once on a fresh local database. Rerunning them can fail because collections already exist or insert duplicate sample documents.

## Verify setup (Optional)


At the MySQL prompt, run:

```sql
SHOW TABLES;
SELECT COUNT(*) AS parents FROM parent_account;
SELECT COUNT(*) AS children FROM child;
SELECT COUNT(*) AS devices FROM child_tracking_device;
```

Start `mongosh` from PowerShell with `mongosh "mongodb://localhost:27017/clms"`. At the prompt, run:

```javascript
use clms
show collections
db.location_history.countDocuments()
db.latest_child_location.find().sort({ timestamp: -1 }).limit(5)
db.location_history.getIndexes()
```
