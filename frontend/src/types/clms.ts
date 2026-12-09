/**
 * Shared TypeScript contracts aligned with the CLMS FastAPI backend (`/api/v1`)
 * and Android Child App (`ClmsApiClient.kt`).
 */

export type Id = string;
export type UtcTimestamp = string;

export interface Coordinate {
  latitude: number;
  longitude: number;
}

export interface ParentAccount {
  parentId: Id;
  username: string;
  email: string | null;
  fullName: string;
  phoneNumber: string | null;
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'CLOSED' | string;
  createdAt: UtcTimestamp;
}

export interface AuthTokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  parent: ParentAccount;
}

export interface RegisterRequest {
  username: string;
  password: string;
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
}

export interface MfaFactorSummary {
  factorId: Id;
  factorType: 'TOTP' | 'WEBAUTHN' | string;
  label: string | null;
  status: 'PENDING' | 'ACTIVE' | 'REVOKED' | string;
  createdAt: UtcTimestamp;
  activatedAt: UtcTimestamp | null;
  lastUsedAt: UtcTimestamp | null;
}

export interface MfaStatusResponse {
  mfaEnabled: boolean;
  enforceForZones: boolean;
  factors: MfaFactorSummary[];
}

export interface TotpEnrollResponse {
  factorId: Id;
  secret: string;
  provisioningUri: string;
  issuer: string;
  label: string;
}

export interface MfaTokenResponse {
  mfaToken: string;
  expiresIn: number;
  factor?: MfaFactorSummary | null;
}

export interface ChildProfile {
  childId: Id;
  fullName: string;
  birthDate: string | null;
  childStatus: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' | string;
  accessRole?: 'GUARDIAN' | 'VIEWER' | string | null;
  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

export interface ChildInvitation {
  childId: Id;
  childName: string;
  relationshipType: string;
  accessRole: 'GUARDIAN' | 'VIEWER' | string;
  grantedAt: UtcTimestamp;
}

export interface ChildAccessRecord {
  parentId: Id;
  childId: Id;
  relationshipType: string;
  accessRole: 'GUARDIAN' | 'VIEWER' | string;
  accessStatus: 'PENDING' | 'ACTIVE' | 'REVOKED' | string;
  grantedAt: UtcTimestamp;
  acceptedAt: UtcTimestamp | null;
  revokedAt: UtcTimestamp | null;
  parentUsername?: string | null;
  parentFullName?: string | null;
}

export interface TrackingDevice {
  deviceId: Id;
  childId: Id | null;
  childName?: string | null;
  deviceType: string;
  deviceName?: string | null;
  deviceStatus: 'ACTIVE' | 'REVOKED' | 'LOST' | string;
  registeredAt: UtcTimestamp;
  lastSeenAt: UtcTimestamp | null;
}

export interface DeviceRegistrationResult {
  device: TrackingDevice;
  deviceToken: string;
}

export interface DevicePairing {
  pairingId: Id;
  parentId: Id;
  childId: Id;
  deviceId: Id;
  pairingStatus: 'ACTIVE' | 'UNPAIRED' | string;
  pairedAt: UtcTimestamp;
  unpairedAt: UtcTimestamp | null;
}

export interface EmergencyContact {
  contactId: Id;
  childId: Id;
  createdByParentId: Id;
  contactName: string;
  relationship: string;
  phoneNumber: string;
  priority: number;
  isActive: boolean;
  createdAt: UtcTimestamp;
}

export interface CircleGeometry {
  center: Coordinate;
  radiusMeters: number;
}

export interface SafeZone {
  zoneId: Id;
  childId: Id;
  createdByParentId: Id;
  zoneName: string;
  zoneType: 'CIRCLE' | 'POLYGON';
  zoneStatus: 'DRAFT' | 'ACTIVE' | 'INACTIVE' | string;
  configurationVersion: number;
  circle: CircleGeometry | null;
  vertices: Coordinate[] | null;
  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

export interface SafeZoneAuditEntry {
  auditId: Id;
  zoneId: Id;
  childId: Id;
  actorParentId: Id;
  action: 'CREATE' | 'UPDATE' | 'DEACTIVATE' | 'ROLLBACK' | string;
  previousConfiguration: Record<string, unknown> | null;
  newConfiguration: Record<string, unknown>;
  occurredAt: UtcTimestamp;
}

export type GeofenceStatus = 'INSIDE' | 'OUTSIDE' | 'UNKNOWN' | 'NOT_CONFIGURED';

export interface LocationPoint {
  childId: Id;
  deviceId: Id;
  timestamp: UtcTimestamp;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  speedMps?: number | null;
  altitudeMeters?: number | null;
  batteryLevel?: number | null;
  networkStatus?: string | null;
  activity?: string | null;
  source: string;
  zoneStates?: Record<string, string> | null;
  geofenceStatus?: GeofenceStatus | string | null;
  geofenceVotes?: Record<string, boolean[]> | null;
  voterDisagreement?: boolean | null;
  isStale?: boolean;
}

export type AlertType =
  | 'SOS'
  | 'ZONE_EXIT'
  | 'ZONE_ENTRY'
  | 'DEVICE_OFFLINE'
  | 'LOW_BATTERY'
  | 'LOCATION_UNCERTAIN'
  | 'SAFE_ZONE_INVALID';

export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface AlertEvent {
  alertId: Id;
  childId: Id;
  deviceId: Id | null;
  zoneId: Id | null;
  alertType: AlertType | string;
  alertStatus: AlertStatus | string;
  occurredAt: UtcTimestamp;
  details: Record<string, unknown> | null;
}

export interface HealthStatus {
  status: string;
  mysql: string;
  locationStore: string;
}

export type WsConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';

export interface WsLocationUpdatedData {
  childId: Id;
  deviceId: Id;
  timestamp: UtcTimestamp;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  speedMps?: number | null;
  altitudeMeters?: number | null;
  batteryLevel?: number | null;
  networkStatus?: string | null;
  activity?: string | null;
  source?: string;
  zoneStates?: Record<string, string>;
  geofenceStatus?: GeofenceStatus | string;
  geofenceVotes?: Record<string, boolean[]>;
  voterDisagreement?: boolean;
}

export interface WsLocationUncertainData {
  childId: Id;
  deviceId: Id;
  timestamp: UtcTimestamp;
  reasonCode: string;
  message: string;
}

export type WsServerEvent =
  | {type: 'pong'}
  | {type: 'location.updated'; data: WsLocationUpdatedData}
  | {type: 'location.uncertain'; data: WsLocationUncertainData}
  | {type: 'alert.created'; data: AlertEvent};

export interface CircleInput {
  type: 'circle';
  center: Coordinate;
  radiusMeters: number;
}

export interface PolygonInput {
  type: 'polygon';
  vertices: [Coordinate, Coordinate, Coordinate, Coordinate];
}

export interface SafeZoneFormInput {
  name: string;
  geometry: CircleInput | PolygonInput;
}
