# CLMS web API contract

Version 0.4. Proposed web contract; the live backend adapter is not implemented. See [contracts.ts](../../frontend/contracts.ts), [fixtures.json](../../frontend/fixtures.json), and [telemetry mapping](frontend-telemetry.md). Telemetry stays as confirmed in version 0.3. Phase 4 adds a versioned active-zone resource for each child, shared through ZoneResource and ZoneMutation.

## Transport and conventions

The HTTP base is `/api/v1`. The event URL is `/api/v1/events` on the same host. Production uses HTTPS and WSS. Local development should proxy both paths to the backend to preserve the same-origin session model.

**Mobile GPS ingestion uses MQTT.** None of the HTTP routes below submit mobile location telemetry. The backend's MQTT consumer translates existing device messages into `LocationSample` and `MonitoringSnapshot` data for the web. The web does not need MQTT topics or broker secrets.

## Confirmed telemetry mapping

Map the actual mobile MQTT payload into the normalized web types. Screenshot labels are not established JSON keys. Device identity is bound server-side to one child and its owning CLMS account. The displayed string android_id is a placeholder to verify, not proof of a configured unique device.

LocationSample contains position, nullable accuracyMeters, nullable speedMetersPerSecond, and nullable altitude with a numeric value and unit. The altitude unit is m only after backend verification or conversion; otherwise it is null and the UI shows an unknown-unit label. Speed and altitude inherit the GPS sample timestamp. Zero is valid; finite negative altitudes may also be valid. Missing optional readings do not remove valid coordinates.

MonitoringSnapshot.deviceTelemetry is nullable. When present it contains deviceId, nullable batteryPercent, receivedAt, and freshUntil. Battery is finite and between 0 and 100 inclusive; invalid readings become unknown. Device IDs must match the registered device for the child. A device ID string is not authentication and cannot reassign ownership.

Device-status updates may increment the snapshot revision while preserving location and the GPS lastValidUpdateAt and freshUntil. Normal timeout processing still invalidates old membership. The proposed device-status display deadline is ten seconds after a new accepted report, independent of GPS freshness. Retained, replayed, duplicate, or backfilled messages cannot refresh either timer. Event arrival time and revision are not evidence of fresh GPS.

Unknown GPS accuracy remains null. Initially, fresh coordinates may be displayed but membership stays unknown with reason accuracy_unavailable until the backend uncertainty policy supports classification. Confirm source measurement timestamps; do not substitute battery receipt time for GPS time. X/Y/Z are excluded from this contract.

JSON bodies use UTF-8 and camelCase. IDs are opaque strings. Timestamps use ISO 8601 UTC. Revisions are positive safe integers. Coordinates use `{ "latitude": 10.772, "longitude": 106.658 }`, never an ambiguous numeric pair. Latitude must be finite and within -90 through 90; longitude within -180 through 180. Zone vertices are in perimeter order, with exactly four points and no repeated closing vertex.

Successful JSON responses use `{ "data": ..., "serverTime": "..." }`. Paginated data uses `{ "items": [...], "nextCursor": null }`. Errors use `{ "error": { "code": "...", "message": "...", "requestId": "...", "fieldErrors": {} }, "serverTime": "..." }`. Optional challenge and retry fields are defined in `ApiError`. Display Vietnamese messages by error code; treat the server message as plain text. Do not log credentials, coordinates, or full sensitive payloads to browser analytics.

Return `Cache-Control: no-store` on authenticated and CSRF responses. Do not persist family data, location responses, sessions, or alerts in localStorage or a service-worker cache. In-memory data is cleared on logout or session expiry. A late response from an old child selection or expired session must not repopulate cleared state.

## Authentication

Use an opaque session in a `__Host-clms_session` cookie with `Secure`, `HttpOnly`, `SameSite=Lax`, and `Path=/`. The browser uses `credentials: "include"`; JavaScript never reads the session token. An initial GET to `/auth/csrf` establishes an anonymous CSRF context and returns a token. Send `X-CSRF-Token` on all POST, PUT, and DELETE requests, including login. Rotate the CSRF context after authentication and refetch the token after login or session renewal.

Authenticated GET `/auth/session` returns the parent and expiry. A 401 invalidates all local family data and closes the event socket. Login uses a generic invalid-credentials error. Provision accounts and TOTP enrollment outside this web release.

Safe-zone creation, replacement, and deletion require MFA verified within the preceding five minutes. If assurance has expired, return 403 `MFA_REQUIRED` with a short-lived, session-bound `challengeId`; no change is made. Submit the six-digit TOTP code to `/auth/mfa/verify`, then retry the intended mutation once with its original concurrency condition and idempotency key. Challenges expire after five minutes and are rate limited. Incorrect codes return `INVALID_MFA_CODE`; missing enrollment returns `MFA_NOT_ENROLLED` and blocks the change. A successful verification elevates the existing session, rather than returning a reusable bearer credential. A later revision conflict still requires a fresh preview and explicit user confirmation.

## HTTP endpoints

Paths below are relative to `/api/v1`. Response shapes refer to the `data` field unless the response has no body.

| Method | Path | Input | Success |
| --- | --- | --- | --- |
| GET | `/auth/csrf` | None | 200 `{ csrfToken }` |
| POST | `/auth/login` | `LoginRequest` | 200 `Session`; sets session cookie |
| GET | `/auth/session` | Session cookie | 200 `Session` |
| POST | `/auth/logout` | CSRF header | 204; expires session and invalidates sockets |
| POST | `/auth/mfa/verify` | `MfaVerifyRequest` | 200 `{ verifiedUntil }` |
| GET | `/children` | Session cookie | 200 `{ items: Child[] }`; authorized children only |
| GET | `/children/{childId}/monitoring` | Authorized child ID | 200 `MonitoringSnapshot` |
| GET | `/children/{childId}/safe-zone` | Authorized child ID | 200 `ZoneResource` with ETag, including an empty or invalid slot |
| PUT | `/children/{childId}/safe-zone` | `SafeZoneInput`, concurrency and idempotency headers, MFA | 200 `ZoneResource` and the new ETag |
| DELETE | `/children/{childId}/safe-zone` | Concurrency and idempotency headers, MFA | 200 `ZoneResource` with null zone and a new revision; monitoring reports not_configured |
| GET | `/alerts` | Optional `childId`, `status`, `cursor`, `limit` | 200 `Page<Alert>` |
| POST | `/alerts/{alertId}/acknowledgement` | Empty JSON object and CSRF header | 200 `Alert`; repeated requests are idempotent |

For `/alerts`, status is `unacknowledged` or `acknowledged`; omission includes both. Limit defaults to 20 with a maximum of 100. Sort by `createdAt` descending with ID as a deterministic tie breaker. Cursors are opaque, bound to the parent and filters, and provide stable pagination as new events arrive. Changing filters resets the cursor. An invalid or expired cursor returns 400 `INVALID_CURSOR`; restart from the first page. New live alerts are upserted by ID. Acknowledgement is per parent, enforced by the backend, and includes that parent's ID and timestamp.

GET returns a ZoneResource: { zone, revision, invalid }. A child with no active zone returns zone: null and invalid: false. A configuration that cannot be trusted returns zone: null and invalid: true; retain its revision for repair or deletion, and draw no invalid geometry. Unknown or unauthorized children still return 404.

All child and alert reads, writes, and event delivery require ownership checks on the server. Unknown or inaccessible resource IDs return 404 `NOT_FOUND` without exposing another family's existence. The backend must invalidate affected web state when parent-child authorization changes, using `access.changed` followed by refetching the authorized child list.

## Safe-zone mutation rules

Create, replace, or delete using If-Match with the quoted revision of the child's active-zone slot. A never-configured slot begins at revision 0. GET and mutation responses return ZoneResource and ETag; DELETE leaves an empty slot with a higher revision. This replaces the earlier If-None-Match creation proposal and keeps stale forms detectable across delete/recreate cycles. Missing required preconditions return 428 `PRECONDITION_REQUIRED`; a changed or removed zone returns 412 `REVISION_CONFLICT`. Refresh the zone and ask the parent to review before resubmission; do not silently overwrite it. A child has at most one active zone, with revision increasing across replacements and delete/recreate cycles to avoid reusing an old ETag.

Supply a unique UUID `Idempotency-Key` for each intentional safe-zone mutation. The backend caches successful outcomes for 24 hours by parent, key, method, path, expected revision, and body. An identical retry returns the same result; reusing a key for a different request or expected revision returns 409 `IDEMPOTENCY_CONFLICT`. MFA and validation failures do not consume the key. Evaluate ownership and session validity on every retry, including cached outcomes.

Example circle request:

```json
{
  "name": "Truong hoc demo",
  "geometry": {
    "type": "circle",
    "center": { "latitude": 10.772, "longitude": 106.658 },
    "radiusMeters": 300
  }
}
```

A polygon request replaces `geometry` with `type: "polygon"` and a `vertices` array of four coordinate objects. Validate a trimmed name of 1 through 80 characters, a circle radius of 10 through 5,000 meters, and polygon geometry as specified in the scope. The server repeats these checks before persistence and whenever it loads a zone for evaluation. Invalid stored geometry cannot default to `inside`. Validation errors use 422 `VALIDATION_ERROR` and field paths such as `geometry.radiusMeters` or `geometry.vertices`.

## Location freshness and classification

`LocationSample.measuredAt` is device measurement time; `receivedAt` is backend receipt time. `Tracking.lastValidUpdateAt` records backend acceptance of the most recent fresh valid sample. `Tracking.freshUntil` equals that time plus ten seconds; both are null before the first valid sample. At exactly ten seconds the sample has not exceeded the requirement; it becomes stale when the interval is greater than ten seconds. A no-data device is monitored from tracking activation, and the backend emits a tracking-unavailable alert after ten seconds without any valid sample even though there is no previous marker.

The backend must distinguish new samples from retained MQTT publications, duplicate or out-of-order messages, and buffered history sent after reconnection. Those messages cannot restore a live state or move the current marker backwards. The backend owns initial sample-age, device-clock-skew, accuracy, plausibility, and exit-confirmation policies. Proposed initial thresholds for backend integration are sample age at receipt at most ten seconds, future clock skew at most five seconds, and reported horizontal accuracy at most 50 meters when supplied. Missing accuracy follows the unknown-membership policy above. These are configurable defaults requiring real-device verification; the web consumes the resulting status instead of reproducing sensor validation or geofencing calculations.

Each `MonitoringSnapshot` contains a child, latest valid location or null, latest device-status report or null, tracking state, active zone or null, and geofence classification. It is atomic: its revision increases whenever any displayed monitoring state changes. The location may be historical while tracking is `unavailable` or `uncertain`; its presence alone cannot imply live tracking. A null active zone with reason `invalid_zone` means a saved configuration cannot be trusted; a null zone with `not_configured` means no zone is configured.

The browser calibrates server time from HTTP round-trip timing and `serverTime`, advances that estimate with monotonic elapsed time, and performs its own `freshUntil` check. Delay or uncertainty in synchronization must not extend a live indication. Losing the WSS connection immediately makes the live indication unconfirmed even if the last GPS timestamp is recent. Server heartbeat events demonstrate stream liveness, not child GPS freshness.

## WebSocket events

Connect to `wss://<same-host>/api/v1/events` using the session cookie. The backend validates the handshake Origin against an allowlist and authenticates the session. Do not pass passwords or bearer tokens in the URL. Subscribe server-side to all children currently authorized for this parent; the browser does not send arbitrary child subscriptions.

All frames are JSON `ServerEvent` objects. Send `stream.ready` first with sequence 0 and a connection-scoped stream ID. Subsequent frames carry contiguous sequence numbers beginning at 1. On a new connection, both stream ID and sequence reset. Event IDs are unique; monitoring and alert payloads also carry resource revisions. No durable replay or resume cursor is promised by this first release.

| Event type | Data | Frontend action |
| --- | --- | --- |
| `stream.ready` | `{ heartbeatIntervalSeconds: 5 }` | Begin snapshot synchronization |
| `monitoring.updated` | Full `MonitoringSnapshot` | Replace the child's state if its revision is newer |
| `alert.upserted` | Full `Alert` | Upsert by alert ID and revision; announce new critical alert once |
| `access.changed` | `{}` | Clear cached family data and resynchronize authorized children |
| `heartbeat` | `{}` | Update stream-liveness timer only |

Events use `occurredAt` for the underlying change and `serverTime` for send time. The initial snapshot requests occur after `stream.ready`; buffer incoming events until those requests finish, then apply only events newer than their resource revisions. Fetch the child list, a monitoring snapshot for each authorized child, and the first page of unacknowledged alerts. Limit monitoring-request concurrency to four. A failed snapshot leaves that resource unavailable and is retried; do not label the whole dashboard synchronized while required resources are missing.

On reconnect perform the same synchronization, retaining already displayed alert IDs in memory for deduplication. Invalidate existing paginated alert results and refetch both the first unacknowledged page and the currently selected filter, so missed acknowledgements cannot leave stale list entries. Never display a snapshot for a child absent from the current authorized list. Cancel or ignore requests started under an old authorization generation. Pause applying events during an `access.changed` resynchronization so later stale responses cannot restore removed access. Mark retained data as historical until its resource has been resynchronized.

Reconnect with jittered delays near 1, 2, 4, 8, 16, then 30 seconds maximum. Close and resynchronize on a sequence gap, malformed frame, revision regression with conflicting contents, a buffer over 500 frames, or no valid server frame for more than 15 seconds. A duplicate event with identical revision and contents is ignored. Close code 4401 means the session expired: return to login and stop retrying. Code 4403 means access is denied: show an error and stop retrying. On focus or network recovery, recheck session, timestamps, and synchronization. Do not fall back to browser polling or direct MQTT without revising this contract.

The backend emits tracking-unavailable events and durable alerts when the freshness timeout occurs. The local browser timer still changes the presentation if that event cannot arrive. Alert generation deduplicates a continuous incident: repeated outside samples or ongoing downtime update state without creating one alert per sample. A fresh valid recovery ends a downtime incident; a later failure creates a new incident.

## Shared errors

| HTTP status | Code examples | UI behavior |
| --- | --- | --- |
| 400 | `INVALID_REQUEST`, `INVALID_CURSOR` | Explain the invalid action; reset an expired cursor |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` | Clear protected state or show login error |
| 403 | `CSRF_INVALID`, `MFA_REQUIRED`, `MFA_NOT_ENROLLED`, `INVALID_MFA_CODE` | Refresh CSRF once, open MFA, or explain the blocked action |
| 404 | `NOT_FOUND` | Refresh authorized children and remove inaccessible data |
| 409 | `IDEMPOTENCY_CONFLICT`, `INVALID_STORED_ZONE` | Stop conflicting retries or open the zone repair form |
| 412 / 428 | `REVISION_CONFLICT`, `PRECONDITION_REQUIRED` | Refetch zone and require review |
| 422 | `VALIDATION_ERROR` | Show field errors and preserve the editable form |
| 429 | `RATE_LIMITED` | Respect `Retry-After` and disable repeat submission temporarily |
| 500 / 503 | `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE` | Preserve form input, show retry, never show a false success |

Only retry safe reads automatically. A mutation with an uncertain outcome can be retried using its original idempotency key, or verified by refetching the resource. Do not mark an alert acknowledged or a zone saved before a confirmed response. Return a request ID on errors to support investigation without displaying internal stack traces.
