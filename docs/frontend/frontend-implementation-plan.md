# CLMS web frontend implementation plan

Step one establishes the scope and integration contract. Continue with the milestones below in order; no dates are assumed because a delivery deadline has not been supplied.

## Updated device input baseline

Contract 0.4 retains the confirmed CLMS Monitor screenshot: latitude, longitude, accuracy, speed, altitude, Device ID, and battery. X/Y/Z were a user guess and are removed from the contract and dashboard. Altitude units and raw MQTT keys still require verification. See [telemetry mapping](frontend-telemetry.md).

MQTT remains the mobile ingestion transport. Confirm an actual payload, device authentication and ownership, measurement timestamps, update cadence, background collection, and SOS input. These checks do not block mock development. Each child belongs to exactly one CLMS account; each account may own multiple children.

## Step one scope and contract

Completed artifacts:

- [Frontend scope](frontend-scope.md): screens, release boundaries, transport split, responsibilities, and safety rules.
- [Web API contract](frontend-api-contract.md): proposed HTTP endpoints, cookie sessions, MFA, revisions, and WSS synchronization.
- [TypeScript contracts](../../frontend/contracts.ts): shared shapes for the service adapter and UI.
- [Synthetic fixtures](../../frontend/fixtures.json): example children, both zone types, monitoring states, alerts, and event frames.

The named monitoring scenarios are independent alternatives evaluated at `scenarioClock`; they are not one chronological event stream. The `events` array is a separate ordered stream example. Fixtures contain no password or working session token.

The frontend can proceed using these contracts. Backend compatibility must be checked against the actual mobile-to-backend adapter and server implementation before live integration. Do not send HTTP location payloads to replace the team's existing MQTT pipeline.

## Step two wireframes and visual system

Design the login, monitoring dashboard, safe-zone editor, alerts list, and alert detail view. Start with a desktop dashboard: child list and status summary, primary map, selected-child details, and recent critical alerts. At narrow widths, put the child selector and warning state before the map, with details below it. Show the last update time near the child marker and status summary.

The [existing interactive preview](../../frontend/design-preview.html) covers the original map workflows. The React dashboard uses the confirmed telemetry panel; the retained prototype does not depict that panel. Its visual desktop and mobile verification remains incomplete because browser control was unavailable.

Define tokens for spacing, typography, focus, surface colors, and alert severity. Draft all loading, empty, disconnected, stale, uncertain, and save-error states. Include numeric coordinate editing and an accessible MFA dialog. Review the wireframes against the acceptance scenarios before scaffolding.

Exit: the user can trace login, child selection, circle creation, polygon creation, a boundary breach, an SOS event, and a tracking outage through the designs.

## Step three frontend foundation and mock demonstration

Implementation status on 27 November 2026: completed for the mock frontend. See the [run guide](../../frontend/README.md). The application includes protected routes, demo accounts, child selection, a React Leaflet map, circle and polygon overlays, the confirmed telemetry panel, alerts and acknowledgement, and connection/freshness simulations. Phase 4 now replaces the read-only overview with a working mock editor. Live mode is explicitly blocked until its adapter exists. Type checking, the production build, and the automated service/component/map checks pass. Real-browser visual verification is still pending.

Scaffold the selected React and TypeScript stack inside `frontend/`. Preserve `contracts.ts` and `fixtures.json`. Separate `src/app`, `src/features`, `src/components`, `src/services`, and `src/styles`. Keep HTTP/WSS access behind service interfaces and provide explicit mock and live modes. Mock mode displays a persistent demo label and replays fixture timestamps relative to the current time; the fixed fixture date must never be treated as a fresh live device report.

Build layout, protected routes, child selection, the monitoring map using React Leaflet, zone overlays, the confirmed telemetry panel, and alert views with deterministic mock scenarios. Show unconfirmed altitude units explicitly. Include missing optional readings, zero readings, fresh battery with stale GPS, and missing GPS accuracy. Keep credentials and provider secrets out of source control and frontend environment variables. Add type checking and a production build as baseline checks when the toolchain exists.

Exit: the monitoring and alert screens plus a current-zone overview work with synthetic data, including switching children and simulated connection failures. Safe-zone creation and editing are verified in step four.

## Step four safe-zone editing

Implemented in the mock frontend. Circle and four-point polygon editing, Leaflet placement, numeric coordinates, validation, MFA challenge handling, conditional saves, deletion, audit records, idempotent retries, conflict review, and draft navigation guards are covered. See the [phase-four guide](frontend-phase4.md). The real database and authentication endpoints are phase 5 integration work.

Implement circle selection and radius input, four-point polygon editing, numeric coordinate input, preview, validation, and unsaved-change handling. Support save, replacement, removal, MFA, concurrency conflicts, and retryable errors. Share validation behavior with the API rules while preserving authoritative backend validation.

Exit: both shapes round-trip through the mock service; invalid geometry is blocked; failed saves preserve the form; conflicting saves never silently replace a newer zone.

## Step five live backend integration

Connect session management, authorized children, snapshots, zones, acknowledgement, and the WSS stream. Use a same-origin development proxy and production routing. Implement the snapshot-plus-buffer synchronization sequence, resource revisions, event deduplication, timeout display, reconnect behavior, and session expiry. Confirm the backend maps the confirmed mobile MQTT source into the agreed web types, preserves GPS and device-status timestamps, and does not treat backfilled data as live. Receiving fresh battery values must never reset the GPS timeout.

Exit: a real or simulated mobile MQTT publication reaches the backend and updates the web; the browser itself makes no device-telemetry submission. Verify a mobile SOS reaches the web through the backend's alert event path.

## Step six verification and demonstration

Use targeted component tests for safety presentation and meaningful integration tests for workflows. Keep timestamp handling deterministic with a controlled clock. Collect screenshots, logs with sensitive fields removed, and test outcomes for the assignment's safety claims. Do not describe proposed reports as completed evidence.

| ID | Scenario | Acceptance condition |
| --- | --- | --- |
| FE01 | Valid and invalid login | Successful session enters monitoring; invalid credentials show a generic error |
| FE02 | No linked children or no location | Clear empty state; no fabricated marker or safe classification |
| FE03 | Switch children during slow requests | A late response cannot replace the selected child's displayed data |
| FE04 | Create circle and polygon | Geometry, units, name, and selected child survive save and reload |
| FE05 | Invalid zone | Duplicate vertices, crossings, zero area, invalid coordinates, and invalid radius are rejected |
| FE06 | Sensitive zone mutation | Expired MFA assurance blocks mutation until verification; no false success |
| FE07 | Concurrent zone edit | A stale ETag produces a conflict and requires a reviewed resubmission |
| FE08 | Confirmed boundary breach | Selected child, breach location if known, time, and persistent alert are visible |
| FE09 | SOS while inside | Critical SOS alert appears independently of the zone classification |
| FE10 | Freshness boundary | Before and at ten seconds remain within the limit; after ten seconds display becomes unavailable without waiting for an event |
| FE11 | No initial GPS sample | Backend timeout produces an unavailable alert; UI still has no marker |
| FE12 | Invalid or replayed MQTT data | Timer is not reset; no assumed inside status or backward marker movement |
| FE13 | Invalid active zone | Live coordinates may remain visible, but safe-zone membership is unknown |
| FE14 | Browser disconnected while device is live | Connection warning replaces live indication; old map data stays clearly historical |
| FE15 | Reconnect race and missed alert | Snapshot and events merge by revision; unseen alerts are recovered without duplicate announcements |
| FE16 | Acknowledge an alert twice | Backend result is idempotent; acknowledgement does not resolve the emergency |
| FE17 | Session expiry or access removed | Protected cached data and sockets are cleared; late responses cannot restore them |
| FE18 | Hidden tab resumes | Clock and freshness are recalculated before showing live status |
| FE19 | Rate limiting and server failure | Form input survives; retries respect the server; no false saved state |
| FE20 | Phone width and keyboard workflow | Core actions remain usable at 360 pixels and without map clicking |
| FE21 | Map provider unavailable | Location text, timestamps, and alerts remain accessible with a map error |
| FE22 | Fresh GPS with missing optional telemetry | Map remains available; speed, altitude, and battery stay unknown |
| FE23 | Fresh battery with stale GPS | Device report updates while GPS stays unavailable and membership unknown |
| FE24 | Altitude units unconfirmed | Show the raw altitude with an explicit unknown-unit label |
| FE25 | GPS accuracy missing | Display unknown accuracy and unknown geofence membership under the initial policy |
| FE26 | Zero readings and device-only updates | Preserve zero speed, altitude, and battery; do not refresh GPS from device status |
| FE27 | Single account ownership | One account can select its multiple children; another account cannot read their GPS, device telemetry, zones, or alerts |

## Backend handoff

Share these artifacts with the backend and mobile teams when the user chooses to do so. No message has been sent automatically. The integration discussion should check:

1. Actual MQTT keys and types for coordinates, accuracy, speed, altitude, Device ID, and battery. Confirm altitude units/reference, measurement timestamps, and authenticated device-to-child mapping.
2. Parent sessions, CSRF handling, ownership, MFA provisioning, and same-origin deployment.
3. Safe-zone validation, ETags, idempotency, audit records, and authoritative classifications.
4. WSS event shapes, resource revisions, heartbeat and freshness timeouts, and durable incident alerts.
5. How mobile SOS ingestion creates a durable web alert and which service owns closed-page notifications or SMS.
6. Independent GPS and device-status timestamps, GPS accuracy availability, partial variable updates, message IDs, retained publications, offline buffers, stationary-phone cadence, background and screen-off behavior.

The assignment's availability percentages and POFOD values are internally inconsistent. Do not present them as achieved frontend guarantees. Backend and infrastructure owners should reconcile them before measuring system-level dependability. The frontend's explicit ten-second freshness behavior remains an acceptance requirement.
