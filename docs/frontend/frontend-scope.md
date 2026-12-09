# CLMS web frontend scope

Version 0.4, 27 November 2026. This is the implementation baseline for the parent web application. The user authorized the frontend scope and defaults below. Phase 4 implements safe-zone editing against the in-memory service. Database many-to-many relations remain; the backend must enforce a single active owning account per child and at most one ACTIVE zone. API paths and payloads are proposed integration contracts; the repository does not yet contain a backend implementation of them.

## Confirmed transport boundary

Phone location service → MQTT broker → Backend → Parent web through HTTPS and WebSocket. Mobile SOS may use a separate application request as agreed earlier.

The user confirmed the readings shown by CLMS Monitor Location Service. The screenshot establishes displayed values, not MQTT field names, topics, authentication, or an Arduino Cloud bridge. Verify the existing integration against a redacted real payload. The web holds no broker credentials.

## First release

The first release supports one authenticated parent monitoring multiple linked children. Each child belongs to exactly one CLMS parent account; one account can own many children. Device credentials and source identifiers are integration details, separate from CLMS parent accounts. Each child can have zero or one active safe zone. Saving a zone replaces that child's active zone. Parent accounts, linked children, devices, and MFA enrollment are provisioned outside this web release. The child selector is populated by the backend, never by a hardcoded family list in production.

| Route | Purpose | Required states |
| --- | --- | --- |
| `/login` | Parent sign in | Submitting, invalid credentials, rate limited, service unavailable |
| `/monitoring?childId=...` | Child selector, live map, tracking status, current zone, speed, altitude, Device ID, battery, recent alerts | Loading, no children, no location, fresh, uncertain, stale, disconnected, forbidden, missing sensor data |
| `/children/:childId/safe-zone` | Preview, create, replace, or remove the active circle or four-point polygon | Invalid geometry, unsaved edits, MFA challenge, saving, save conflict, failure, success |
| `/alerts?childId=...&status=...` | Paginated alerts, filtering, event details, acknowledgement | Loading, empty, new event, acknowledging, failed request |

Selecting an alert opens its details and provides a link to the relevant child on the monitoring page. The map centers automatically on initial child selection; later updates move the marker without overriding a parent's manual pan. A recenter control restores following. Route parameters do not authorize access: the backend checks ownership on every request and event.

Deferred work includes native mobile development, account registration and recovery, family administration, device pairing UI, multiple simultaneous zones, schedules, route-history playback, exports, billing, and an admin portal. The first release displays a breach position when one is available. Full movement-history and trajectory playback from the wider project description remain a later milestone, not a completed requirement.

Closed-page browser push, SMS delivery, redundant cloud deployment, and three-version geofence voting require backend or infrastructure work. The web release displays delivered alerts and service status; it does not claim to provide those capabilities by itself.

## Frontend defaults

Use React, TypeScript in strict mode, Vite, React Leaflet with Leaflet stable, and ordinary CSS with shared design tokens. Use the browser Fetch and WebSocket APIs behind a small service layer. Keep server data, UI state, and the map adapter separate. Pin compatible stable dependency versions when scaffolding and commit the lockfile. A tile provider and its attribution must be configured before a public map deployment; Leaflet is the renderer, not a tile hosting service.

The initial interface language is Vietnamese. Format dates with `vi-VN` and `Asia/Ho_Chi_Minh`, visibly labeled UTC+7. Transfer timestamps as ISO 8601 UTC strings. Use meters for distance and named latitude/longitude fields for coordinates. Demo data must be clearly marked and use fictional people.

Support widths from 360 pixels through desktop. Provide keyboard access, visible focus, explicit form labels, accessible validation messages, and text with every status color. Circle centers and polygon vertices can also be entered numerically so map clicking is not the only way to configure a zone. Announce new critical alerts through an accessible live region without moving focus. Sound is optional and requires a user action to enable; visual alerts must work independently.

## Monitoring and safety rules

The confirmed readings are latitude, longitude, GPS accuracy in meters, speed in meters per second, altitude, Device ID, and battery percentage. GPS drives the marker and two-dimensional safe zones. Speed and altitude use the GPS sample time; battery has its own device-report time. The screenshot does not establish altitude units or reference, so preserve an unknown-unit label. Zero speed, altitude, and battery are valid; missing readings remain unknown.

A device-status update cannot refresh the GPS timer, move a marker, or establish inside status. Source measurement timestamps and one-second background GPS behavior remain integration checks. The user clarified that X/Y/Z were an earlier guess; they are removed from the current contract and dashboard.

Track browser connection, GPS freshness, and geofence classification independently. A connected browser does not prove that a device is sending locations. A fresh position does not prove that a valid zone is configured.

| Condition | Required display |
| --- | --- |
| Fresh validated update | Current position, accuracy, last update time, backend classification |
| Backend confirms outside | Boundary breach status and the corresponding alert |
| More than 10 seconds without a fresh valid update | Tracking unavailable, last known marker styled as stale, last valid update time |
| Invalid or low-confidence location | Location cannot be confirmed; retain the previous valid marker as historical |
| Missing or invalid safe zone | Location may still be live, but safe-zone status is unknown or not configured |
| Browser loses its backend connection | Persistent disconnected indicator, last synchronization time, no claim of current live status |
| No previous valid location | No child marker; explain that tracking data has not arrived |

The backend determines whether an update is valid and fresh, and whether an exit is confirmed. Invalid, retained, duplicate, replayed, or backfilled MQTT messages cannot reset the freshness timer. The browser also expires a previously live display locally, so a delayed backend timeout event cannot keep stale data looking live. Use the last valid update time with server-clock calibration and a monotonic elapsed timer. Re-evaluate on page focus and visibility changes.

Geofence labels are `inside`, `outside`, `unknown`, and `not_configured`. Only show `inside` or `outside` while tracking is live and the backend classification is current. A last known `inside` classification must become unknown when tracking expires. SOS alerts are independent of zone state.

Proposed initial validation limits are a circle radius of 10 through 5,000 meters, exactly four distinct polygon vertices, no self-intersection, and positive polygon area. These limits are product defaults, not numbers from the assignment. The backend is authoritative and returns validation errors in the same units. Use one consistent geometry representation throughout.

Create persistent critical banners for SOS and confirmed exits. The alerts list remains available after a banner is dismissed. Acknowledgement records that this parent has seen an alert; it does not mark an emergency resolved or change the child's geofence state. Do not repeatedly announce the same alert ID on reconnect.

## Responsibility boundaries

| Owner | Responsibilities |
| --- | --- |
| Web frontend | Screens, forms, map, client validation, connection recovery, freshness display, alert presentation, acknowledgement requests |
| Backend | Parent authentication and ownership, MQTT normalization, timestamps and ordering, authoritative GPS and zone validation, geofence evaluation, timeout detection, alerts, audit records, HTTP and WSS interfaces |
| Mobile and integration | Phone location-service configuration, confirmed telemetry mapping, MQTT integration, background operation, device permissions, and verification of a separate SOS initiation path |
| Infrastructure | HTTPS/WSS routing, broker and API protection, durable delivery, backups, external notification providers |

The backend must coordinate the existing mobile payload's device ID, message ID, timestamps, accuracy, ordering, retained-message policy, and SOS deduplication. This contract does not require the mobile app to rename its current fields: the backend adapter maps them to web-facing types.

Before live integration, verify periodic GPS updates when the phone is stationary, background and screen-off behavior, and a real SOS input path. The screenshot alone does not establish a one-second background stream or an SOS button.

## Exit criteria for step one

- [x] Confirm MQTT for mobile location ingestion and separate it from the web transport.
- [x] Define release scope, screens, responsibilities, and safety behavior.
- [x] Define proposed HTTP endpoints and WebSocket synchronization rules.
- [x] Supply shared TypeScript shapes and fictional integration examples.
- [x] Define acceptance scenarios and the next implementation milestones.

See [phase-four behavior and backend handoff](frontend-phase4.md). Browser refresh resets demo data; client navigation, zone reload, and re-login in the same running demo preserve saved configurations.

Backend compatibility remains unverified until its implementation or actual API documentation is available. Frontend mock development can proceed with this baseline. Reconcile differences through the service adapter before live integration.

## References

- Project assignment supplied by the user: `HK261-ASE-Project-Group G06-Proj3.docx`, especially Questions 1, 2, 6, 11, 12, and 16.
- User clarification on 26 November 2026: mobile location telemetry uses MQTT; other mobile requests can use another transport, including HTTP for SOS.
- User clarification on 27 November 2026: the CLMS Monitor screenshot is the actual telemetry baseline; X/Y/Z were a guess.
- [Confirmed telemetry mapping](frontend-telemetry.md) records units and unresolved source details.
- [Vite guide](https://vite.dev/guide/) for React and TypeScript scaffolding.
- [Leaflet stable reference](https://leafletjs.com/reference-1.9.4.html) for map, marker, circle, and polygon rendering.
- [Browser WebSocket reference](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket) and [WebSocket server guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API/Writing_WebSocket_servers) for connection behavior and handshake origin checks.
