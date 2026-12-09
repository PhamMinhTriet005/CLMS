/** Proposed parent-web contract v0.4. Mobile location ingestion uses MQTT. */
export type Id = string;
export type UtcTimestamp = string;

export interface Coordinate {
  latitude: number;
  longitude: number;
}

export interface CircleGeometry {
  type: "circle";
  center: Coordinate;
  radiusMeters: number;
}

export interface PolygonGeometry {
  type: "polygon";
  /** Four distinct vertices in perimeter order, without a closing duplicate. */
  vertices: [Coordinate, Coordinate, Coordinate, Coordinate];
}

export interface SafeZoneInput {
  name: string;
  geometry: CircleGeometry | PolygonGeometry;
}

export interface SafeZone extends SafeZoneInput {
  id: Id;
  childId: Id;
  revision: number;
  updatedAt: UtcTimestamp;
}

/** One versioned active-zone slot per child; revisions survive deletion. */
export interface ZoneResource { zone: SafeZone | null; revision: number; invalid: boolean }
export interface ZoneMutation { expectedRevision: number; idempotencyKey: string }
export interface ZoneAuditEntry { childId: string; parentId: string; action: "CREATE" | "UPDATE" | "DEACTIVATE"; at: UtcTimestamp; revision: number; previous: SafeZone | null; next: SafeZone | null }

export interface Parent {
  id: Id;
  displayName: string;
  email: string;
}

export interface Session {
  parent: Parent;
  expiresAt: UtcTimestamp;
  mfaVerifiedUntil: UtcTimestamp | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface MfaVerifyRequest {
  challengeId: Id;
  code: string;
}

export interface Child {
  id: Id;
  displayName: string;
  device: { id: Id; label: string } | null;
}

export interface LocationSample {
  id: Id;
  position: Coordinate;
  /** Null when the upstream GPS variable does not include accuracy. */
  accuracyMeters: number | null;
  speedMetersPerSecond: number | null;
  /** The screenshot does not establish the altitude unit or reference. */
  altitude: { value: number; unit: "m" | null } | null;
  source: "gps" | "wifi" | "cellular" | "fused";
  measuredAt: UtcTimestamp;
  receivedAt: UtcTimestamp;
}

export type TrackingReason =
  | "no_valid_update"
  | "invalid_location"
  | "low_accuracy"
  | "no_data";

export interface Tracking {
  status: "live" | "unavailable" | "uncertain" | "no_data";
  reason: TrackingReason | null;
  /** Backend acceptance time of the last fresh valid sample, not any packet. */
  lastValidUpdateAt: UtcTimestamp | null;
  freshUntil: UtcTimestamp | null;
}

export interface DeviceTelemetry {
  deviceId: Id;
  batteryPercent: number | null;
  receivedAt: UtcTimestamp;
  /** Device-only updates never reset the GPS deadline. */
  freshUntil: UtcTimestamp;
}

export interface Geofence {
  status: "inside" | "outside" | "unknown" | "not_configured";
  reason:
    | "tracking_unavailable"
    | "invalid_location"
    | "invalid_zone"
    | "boundary_uncertain"
    | "accuracy_unavailable"
    | "not_configured"
    | null;
  evaluatedAt: UtcTimestamp | null;
  zoneRevision: number | null;
}

export interface MonitoringSnapshot {
  child: Child;
  /** Monotonic for all monitoring state changes for this child. */
  revision: number;
  location: LocationSample | null;
  deviceTelemetry: DeviceTelemetry | null;
  tracking: Tracking;
  activeZone: SafeZone | null;
  geofence: Geofence;
}

export interface Alert {
  id: Id;
  childId: Id;
  revision: number;
  type: "geofence_exit" | "sos" | "tracking_unavailable" | "location_uncertain";
  severity: "critical" | "warning";
  createdAt: UtcTimestamp;
  location: Coordinate | null;
  /** This parent's acknowledgement; not an emergency-resolution state. */
  acknowledgement: { parentId: Id; acknowledgedAt: UtcTimestamp } | null;
}

export interface ApiSuccess<T> {
  data: T;
  serverTime: UtcTimestamp;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    requestId: Id;
    fieldErrors?: Record<string, string>;
    challengeId?: Id;
    retryAfterSeconds?: number;
    currentRevision?: number;
  };
  serverTime: UtcTimestamp;
}

export interface EventEnvelope<Type extends string, Data> {
  id: Id;
  streamId: Id;
  sequence: number;
  type: Type;
  occurredAt: UtcTimestamp;
  serverTime: UtcTimestamp;
  data: Data;
}

export type ServerEvent =
  | EventEnvelope<"stream.ready", { heartbeatIntervalSeconds: 5 }>
  | EventEnvelope<"monitoring.updated", MonitoringSnapshot>
  | EventEnvelope<"alert.upserted", Alert>
  | EventEnvelope<"access.changed", Record<string, never>>
  | EventEnvelope<"heartbeat", Record<string, never>>;

/** Fixture times are a fixed scenario clock, never live device readings. */
export interface ContractFixtures {
  contractVersion: "0.4";
  demoOnly: true;
  scenarioClock: UtcTimestamp;
  session: ApiSuccess<Session>;
  children: ApiSuccess<{ items: Child[] }>;
  zoneExamples: { circle: SafeZone; polygon: SafeZone };
  monitoringScenarios: {
    liveInside: MonitoringSnapshot;
    liveOutside: MonitoringSnapshot;
    unavailable: MonitoringSnapshot;
    uncertain: MonitoringSnapshot;
    noData: MonitoringSnapshot;
    invalidZone: MonitoringSnapshot;
    deviceWithoutGps: MonitoringSnapshot;
    unknownAccuracy: MonitoringSnapshot;
  };
  alerts: ApiSuccess<Page<Alert>>;
  events: ServerEvent[];
  errors: { mfaRequired: ApiError; revisionConflict: ApiError };
}
