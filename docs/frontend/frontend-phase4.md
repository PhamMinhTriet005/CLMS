# Phase four safe-zone editing

The parent web now creates, replaces, and removes a child's single active safe zone through the in-memory service. Both circle and four-point polygon drafts can be positioned on Leaflet or entered numerically. The current telemetry contract and MQTT ingestion boundary are preserved. No database migration or device connection is performed by this phase.

## Demo workflow

1. Sign in and open **Vùng an toàn** for a linked child. The `other@example.test` account starts with no zone for Bé Minh, so it demonstrates first-time creation.
2. Edit the name, choose circle or four-point polygon, and enter valid coordinates. Circles require a radius from 10 through 5000 meters. Polygons require exactly four distinct perimeter vertices, non-crossing edges, and nonzero area.
3. Click the map to place the center or currently selected vertex. Numeric inputs provide keyboard access. The fit control frames the draft only when requested. Street tiles remain opt-in.
4. Save. If assurance has expired, the MFA dialog asks for the public mock code 123456. Incorrect, expired, consumed, or rate-limited challenges do not save anything. This is a simulation, not real TOTP.
5. Confirm the saved zone on the monitoring dashboard. Within the same running demo, navigation, getZone reload, scenario switches, and re-login preserve it. Browser refresh creates a fresh mock service and resets the demo.
6. Delete requires explicit confirmation and MFA assurance. The child then has no active zone, while GPS tracking can continue. Recreating a zone uses a higher revision.

## Failure and concurrency behavior

The form remains intact after failed saves or cancelled MFA. The demo outcome selector can inject a service failure or a one-shot update from another session. Conflicts block resubmission until the user explicitly discards the draft and loads/reviews the current configuration. Repeating an identical idempotency key returns its original result once; reusing it for another body or revision fails. Concurrent requests against one revision cannot both commit.

Unsaved drafts trigger a router navigation confirmation and the browser's unload guard. Logout or session expiry clears protected UI state. Async requests from an old session cannot mutate a new account. Tracking updates do not reset an editor draft, and saving a zone does not reset GPS freshness.

Each accepted mock change records CREATE, UPDATE, or DEACTIVATE with the parent, child, revision, timestamp, and previous/next configuration. The service replaces one active-zone slot atomically. The mock classifier supports the demo; production containment and accuracy policy remain authoritative on the backend.

## Phase five backend handoff

Keep the existing relational schema. Enforce one active owning account per child in backend linking and authorization, even though parent_child_access supports many-to-many rows. Every zone read and write must verify this ownership.

Serialize configuration changes for a child using a transaction and an appropriate child-row lock. Read and compare the child configuration revision, validate geometry and MFA, create/edit matching geometry while the zone is DRAFT or INACTIVE, deactivate the old ACTIVE zone, activate the replacement, increment the child's configuration revision, and append the audit record in the same transaction. Roll back the complete change on failure. Use DEACTIVATE for logical deletion so audit history and a monotonic revision survive it. The existing SQL schema does not enforce a single active zone by itself.

The proposed HTTP contract now treats the child's active-zone slot as a persistent versioned resource. GET returns {zone, revision, invalid}, including an empty slot. PUT and DELETE require If-Match and Idempotency-Key; all responses expose the new revision. A fresh slot begins at zero. A repairable invalid slot exposes its revision but hides untrusted geometry. Backend compatibility must be confirmed before phase 5.

Real MFA requires backend verification against parent_mfa_factor and server-side assurance, challenge expiry/rate limiting, and ownership checks. The public demo code must never be accepted by a live adapter. Email/username login differences remain deferred for the demo as agreed.

For the accepted alert proposal, phase 5 maps SOS to sos, ZONE_EXIT to geofence_exit, and DEVICE_OFFLINE to tracking_unavailable. Add acknowledged_by_parent_id and acknowledged_at through a new migration when implementing persistence; acknowledgement must not imply RESOLVED. The phase-four frontend does not alter the shared database schema.

## Verification limits

Automated checks cover geometry, service ownership, MFA expiry and replay, idempotency, concurrent versions, deletion/recreation, failures, audit data, UI forms, draft guards, and Leaflet placement. Real-browser visual verification and live backend/database integration remain separate checks.
