# CLMS Parent Web Frontend (React 19 + TypeScript)

Responsive web application for parents and legal guardians, built with **React 19**, **TypeScript**, **Vite**, and **Leaflet**, adhering to the **Google TypeScript Style Guide** and styled with crisp Google Workspace / Microsoft surface hierarchy.

---

## Features

- **Public Landing Page (`/`)**: Clean product introduction showcasing live tracking, circular & four-point safe zones, priority SOS alerts, and family privacy controls with direct **Sign In** and **Get Started** entry points.
- **Sign In (`/login`) & Sign Up (`/register`)**: Clean light authentication flow with immediate session setup.
- **Bilingual UI (`EN | VI`)**: English by default with an instant Vietnamese toggle persisted in `localStorage`.
- **Live Monitoring (`/monitoring`)**:
  - Real-time WebSocket updates (`/api/v1/realtime/ws`) with automatic heartbeat & exponential-backoff reconnection.
  - Interactive Leaflet map showing OpenStreetMap tiles (with instant coordinate-grid toggle/fallback), place/coordinate search, parent **My location** centering, circular or 4-point polygon safe zones, GPS accuracy ring, and live breadcrumb trail.
  - **10-Second Signal Freshness Guard**: Monotonic client clock dims stale markers and surfaces an explicit signal-loss banner when no valid GPS update arrives within 10 seconds.
  - **Geofence & Telemetry Panel**: Displays multi-algorithm boundary consensus alongside speed, altitude, activity, network, and battery status.
- **Safe Zones & Audit (`/zones` & `/children/:childId/safe-zone`)**:
  - Click-to-place interactive Circle (center + radius 10–5000 m) and 4-Point Polygon (`A, B, C, D`) editor with **My location** auto-centering for new zones and floating place/coordinate search.
  - Atomic Circle ↔ Polygon replacement (`replaceActive`), TOTP step-up verification modal when enforced, and immutable audit table with one-click **Restore Version (Rollback)**.
- **Alerts Center (`/alerts`)**: Filter by status (`OPEN`, `ACKNOWLEDGED`, `RESOLVED`), child, and type (`SOS`, `ZONE_EXIT`, `ZONE_ENTRY`, `DEVICE_OFFLINE`, `LOW_BATTERY`, `LOCATION_UNCERTAIN`, `SAFE_ZONE_INVALID`) with detail inspection and Acknowledge/Resolve actions.
- **Location History (`/history`)**: Query historical routes from MongoDB Atlas (`1h` / `24h` / `7d`), scrub/replay paths on Leaflet, and inspect timestamped coordinates.
- **Family, Devices & Contacts (`/family`)**: Review and edit child profiles registered via the mobile app, accept co-guardian invitations, link/reassign or revoke registered tracking devices (`GET /api/v1/devices`, `PATCH /api/v1/devices/{deviceId}`), manage `GUARDIAN`/`VIEWER` access, and edit prioritized emergency contacts.
- **Account & Security Settings (`/settings`)**: Update profile, rotate password, enroll/activate/revoke TOTP two-step verification with a scannable QR code, and view live `/health/ready` status.

---

## Local Development

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` (HTTP and WebSocket) to `http://127.0.0.1:8000`.

Optional environment variables are documented in [.env.example](.env.example).

---

## Verification

```powershell
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Source Layout

```text
frontend/
├── public/
│   ├── hcmut-emblem.png  # Official HCMUT hexagonal BK TP.HCM emblem (favicon & headers)
│   └── hcmut-logo.png    # Official HCMUT horizontal wordmark (landing footer)
└── src/
    ├── app/            # AppRoot, AppShell, ClmsProvider (REST + WebSocket + 1s clock)
    ├── components/     # Accessible Modal, MapSearchControl & vector SVG Illustrations
    ├── features/
    │   ├── alerts/     # AlertsPage & Vitest suite
    │   ├── auth/       # LoginPage & RegisterPage
    │   ├── family/     # Children, Devices, Invitations, Co-Guardians, Emergency Contacts
    │   ├── history/    # HistoryPage & Leaflet route replay map
    │   ├── landing/    # Public LandingPage & Vitest suite
    │   ├── monitoring/ # MonitoringPage, TrackingMap, freshness evaluator & tests
    │   ├── settings/   # Profile, Password, TOTP MFA QR setup, System Health
    │   └── zones/      # ZonesPage, ZoneMap, MfaChallengeModal, geometry validation & tests
    ├── i18n/           # EN/VI translation catalog & LanguageSwitch
    ├── services/       # Typed ClmsApiClient, RealtimeSocketClient & Nominatim geocoding
    ├── styles/         # Design tokens, global styles, landing & workspace layouts
    └── types/          # Backend-aligned TypeScript contracts
```

---

## Brand Assets & Attribution

The official **HCMUT** hexagonal emblem (`frontend/public/hcmut-emblem.png`) and horizontal wordmark (`frontend/public/hcmut-logo.png`) are registered trademarks belonging to **Ho Chi Minh City University of Technology (HCMUT — VNU-HCM)**. They are included strictly for non-commercial educational project attribution in accordance with the official [HCMUT Brand Identity](https://hcmut.edu.vn/gioi-thieu/nhan-dien-thuong-hieu) guidelines, preserving original colors (`#030391`, `#1488D8`) and aspect ratios.
