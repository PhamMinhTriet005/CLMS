# CLMS Parent Web Frontend (React 19 + TypeScript)

Modern responsive Web Application for parents and legal guardians, built with **React 19**, **TypeScript**, **Vite**, and **Leaflet**, adhering to the **Google TypeScript Style Guide** and harmonized with the CLMS Android Child App visual palette (`#1488D8` Primary Blue, `#D81445` SOS Crimson, `#15803D` Safe Green, `Inter` typography).

---

## Features

- **Public Landing Page (`/`)**: Microsoft/Google-inspired product introduction explaining CLMS capabilities, 3-step onboarding workflow, and SR1/SR2/SEC safety guarantees with direct **Sign In** and **Get Started** actions.
- **Sign In (`/login`) & Sign Up (`/register`)**: Clean light split-card authentication screens aligned with the Mobile App Login aesthetic.
- **Bilingual UI (`EN | VI`)**: English by default with an instant Vietnamese toggle persisted in `localStorage`.
- **Live Monitoring (`/monitoring`)**:
  - Real-time WebSocket updates (`/api/v1/realtime/ws`) with automatic heartbeat & exponential-backoff reconnection.
  - Child selector cards styled with the Mobile App `CardPalette`.
  - Interactive Leaflet map showing OpenStreetMap tiles (with instant coordinate-grid toggle/fallback), circular or 4-point polygon safe zones, GPS accuracy ring, and live breadcrumb trail.
  - **SR1 10-Second Freshness Guard**: Monotonic client clock dims stale markers and surfaces an explicit signal-loss banner after 10 seconds without a valid GPS update.
  - **N-Version Verdict Card**: Displays 2-of-3 algorithm vote consensus and independent speed, altitude, activity, network, and battery telemetry.
- **Safe Zones & Audit (`/zones` & `/children/:childId/safe-zone`)**:
  - Click-to-place interactive Circle (center + radius 10–5000 m) and 4-Point Polygon (`A, B, C, D`) editor.
  - Atomic Circle ↔ Polygon replacement (`replaceActive`), TOTP MFA step-up dialog on `403 MFA_REQUIRED`, and immutable audit table with one-click **Restore Version (Rollback)**.
- **Alerts Center (`/alerts`)**: Filter by status (`OPEN`, `ACKNOWLEDGED`, `RESOLVED`), child, and type (`SOS`, `ZONE_EXIT`, `ZONE_ENTRY`, `DEVICE_OFFLINE`, `LOW_BATTERY`, `LOCATION_UNCERTAIN`, `SAFE_ZONE_INVALID`) with detail inspection and Acknowledge/Resolve actions.
- **Location History (`/history`)**: Query historical routes from MongoDB Atlas (`1h` / `24h` / `7d`), scrub/replay paths on Leaflet, and inspect timestamped coordinates.
- **Family, Devices & Contacts (`/family`)**: Manage child profiles, accept pending co-guardian invitations, register tracking devices with secure **One-Time Device Token** display for Android pairing, manage `GUARDIAN`/`VIEWER` access, and edit prioritized emergency contacts.
- **Account & Security Settings (`/settings`)**: Update profile, rotate password, enroll/activate/revoke TOTP MFA with a scannable QR code, and view live `/health/ready` status.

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
frontend/src/
├── app/            # AppRoot, AppShell, ClmsProvider (REST + WebSocket + 1s clock)
├── components/     # Accessible Modal dialog
├── features/
│   ├── alerts/     # AlertsPage & Vitest suite
│   ├── auth/       # LoginPage & RegisterPage
│   ├── family/     # Children, Devices, Invitations, Co-Guardians, Emergency Contacts
│   ├── history/    # HistoryPage & Leaflet route replay map
│   ├── landing/    # Public LandingPage & Vitest suite
│   ├── monitoring/ # MonitoringPage, TrackingMap, SR1 freshness evaluator & tests
│   ├── settings/   # Profile, Password, TOTP MFA QR setup, System Health
│   └── zones/      # ZonesPage, ZoneMap, MfaChallengeModal, geometry validation & tests
├── i18n/           # EN/VI translation catalog & LanguageSwitch
├── services/       # Typed ClmsApiClient & RealtimeSocketClient
├── styles/         # Design tokens, global styles, landing & workspace layouts
└── types/          # Backend-aligned TypeScript contracts
```
