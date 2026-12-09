# CLMS parent web application

The React and TypeScript frontend connects to the FastAPI backend. Mobile telemetry is ingested by the backend through HTTP/MQTT; the browser does not contain or send MQTT credentials.

## Run locally

Use Node.js 24 LTS and npm. From the repository root:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Local URL printed by Vite, normally `http://127.0.0.1:5173`. Vite proxies `/api` to `http://127.0.0.1:8000` and keeps the browser on the same origin.

## Accounts

Sign in with a parent account provisioned in the backend. The browser stores the backend access token in `sessionStorage` for the current tab and clears it on logout. Do not use public demo credentials.

## Try the workflows

1. Sign in and switch between children on the monitoring dashboard.
2. Open an alert and acknowledge it through the backend.
3. Open the safe-zone editor to create, edit, replace, or delete a circle or four-point polygon.
4. Monitor live HTTP refreshes every ten seconds. GPS and alert state come from the backend.

The confirmed panel shows speed, altitude, Device ID, and battery alongside GPS coordinates and accuracy. Altitude units are explicitly unknown until confirmed. Missing values stay unknown and zero readings are retained. Battery freshness is independent of GPS. X/Y/Z are excluded.

## Map background

React Leaflet renders coordinate-based markers, circular zones, polygons, accuracy rings, and map controls. The initial background is a coordinate grid, so the app works without contacting a map provider. Select `Tải bản đồ đường phố` to request the street map from OpenStreetMap. If tiles fail, the marker and other monitoring information remain accessible.

Optional public browser configuration is listed in [.env.example](.env.example). A configured tile URL must have the correct attribution. These frontend variables cannot hold secrets. Normal browser caching is used for tiles; there is no offline download or prefetch feature. Before public deployment, choose a suitable provider and follow its usage policy, including visible attribution. See the [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).

## Data modes

`VITE_DATA_MODE=live` is the default. Selecting an unsupported mode shows an unavailable-configuration page. The frontend uses the backend HTTP API; mobile MQTT ingestion stays in the backend.

## Verification

```powershell
npm run typecheck
npm test
npm run build
```

Type checking, the production build, and all 75 automated tests pass. Tests cover account isolation and session races, independent GPS and device-status freshness, the ten-second GPS boundary, alert acknowledgement, zone geometry, first-time creation, MFA, idempotency, concurrent revisions, deletion/recreation, unsaved-draft guards, and actual Leaflet rendering in a DOM environment. Those checks do not establish real-browser desktop/mobile layout quality or live backend compatibility. Interactive browser visual verification remains pending.

For a local production-build check, run `npm run preview` after building. Production hosting must serve `index.html` for application routes such as `/monitoring`; the web uses browser history routing.

## Source layout

| Path | Responsibility |
| --- | --- |
| `src/app` | Routing, protected layout, provider and demo controls |
| `src/features/auth` | Demo login |
| `src/features/monitoring` | Dashboard, freshness presentation, Leaflet map |
| `src/features/alerts` | Filters, alert details and acknowledgement |
| `src/features/zones` | Circle/polygon editor, placement, validation, MFA and conflict handling |
| `src/services` | Service boundary and in-memory implementation |
| `src/components` | Shared icons and accessible dialog |
| `src/styles` | Responsive application styles using the design tokens |
| `contracts.ts` and `fixtures.json` | Proposed web contract and synthetic examples |

The original export formats and MQTT topics are owned by the backend/mobile integration. The web consumes the normalized shapes in the [API contract](../docs/frontend/frontend-api-contract.md).

See the [phase-four guide](../docs/frontend/frontend-phase4.md) for versioned saves, audit behavior and backend transaction requirements.
