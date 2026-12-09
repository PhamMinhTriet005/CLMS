import type {
  AlertEvent,
  AuthTokenResponse,
  ChildAccessRecord,
  ChildInvitation,
  ChildProfile,
  Coordinate,
  DevicePairing,
  DeviceRegistrationResult,
  EmergencyContact,
  HealthStatus,
  LocationPoint,
  MfaStatusResponse,
  MfaTokenResponse,
  ParentAccount,
  RegisterRequest,
  SafeZone,
  SafeZoneAuditEntry,
  TotpEnrollResponse,
  TrackingDevice,
} from '../types/clms';

const apiBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

/** Structured error thrown when a CLMS backend request fails. */
export class ApiClientError extends Error {
  readonly code: string;
  readonly httpStatus: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: string,
    message: string,
    httpStatus: number,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

function buildBackendBaseOrigin(): string {
  if (apiBaseUrl.startsWith('http://') || apiBaseUrl.startsWith('https://')) {
    return apiBaseUrl.replace(/\/api\/v1$/, '');
  }
  return '';
}

/** Typed REST client communicating with the CLMS FastAPI backend (`/api/v1`). */
export class ClmsApiClient {
  private readonly getToken: () => string | null;
  private readonly getMfaToken: () => string | null;

  constructor(
    getToken: () => string | null,
    getMfaToken: () => string | null = () => null,
  ) {
    this.getToken = getToken;
    this.getMfaToken = getMfaToken;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    options: {absoluteOrigin?: boolean; skipAuth?: boolean; includeMfa?: boolean} = {},
  ): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const token = options.skipAuth ? null : this.getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (options.includeMfa) {
      const mfaToken = this.getMfaToken();
      if (mfaToken) {
        headers.set('X-MFA-Token', mfaToken);
      }
    }

    const prefix = options.absoluteOrigin ? buildBackendBaseOrigin() : apiBaseUrl;
    const response = await fetch(`${prefix}${path}`, {
      ...init,
      headers,
      cache: 'no-store',
    });

    const text = await response.text();
    const json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    if (!response.ok) {
      const errorObj = (json?.error ?? {}) as Record<string, unknown>;
      const code =
        typeof errorObj.code === 'string'
          ? errorObj.code
          : response.status === 401
            ? 'UNAUTHENTICATED'
            : `HTTP_${response.status}`;
      const message =
        typeof errorObj.message === 'string'
          ? errorObj.message
          : 'Request failed. Please check your connection and try again.';
      const details =
        typeof errorObj.details === 'object' && errorObj.details !== null
          ? (errorObj.details as Record<string, unknown>)
          : undefined;
      throw new ApiClientError(code, message, response.status, details);
    }

    return (json?.data as T) ?? (undefined as T);
  }

  // --- Health ---

  checkHealthReady(): Promise<HealthStatus> {
    return this.request<HealthStatus>('/health/ready', {}, {absoluteOrigin: true, skipAuth: true});
  }

  // --- Authentication & MFA ---

  register(payload: RegisterRequest): Promise<ParentAccount> {
    return this.request<ParentAccount>(
      '/auth/register',
      {method: 'POST', body: JSON.stringify(payload)},
      {skipAuth: true},
    );
  }

  login(username: string, password: string): Promise<AuthTokenResponse> {
    return this.request<AuthTokenResponse>(
      '/auth/login',
      {method: 'POST', body: JSON.stringify({username: username.trim(), password})},
      {skipAuth: true},
    );
  }

  getMe(): Promise<ParentAccount> {
    return this.request<ParentAccount>('/auth/me');
  }

  updateMe(payload: {
    fullName?: string;
    email?: string | null;
    phoneNumber?: string | null;
  }): Promise<ParentAccount> {
    return this.request<ParentAccount>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  changePassword(currentPassword: string, newPassword: string): Promise<{message: string}> {
    return this.request<{message: string}>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({currentPassword, newPassword}),
    });
  }

  getMfaStatus(): Promise<MfaStatusResponse> {
    return this.request<MfaStatusResponse>('/auth/mfa/status');
  }

  enrollTotp(label = 'Authenticator App'): Promise<TotpEnrollResponse> {
    return this.request<TotpEnrollResponse>('/auth/mfa/totp/enroll', {
      method: 'POST',
      body: JSON.stringify({label}),
    });
  }

  activateTotp(factorId: string, code: string): Promise<MfaTokenResponse> {
    return this.request<MfaTokenResponse>('/auth/mfa/totp/activate', {
      method: 'POST',
      body: JSON.stringify({factorId, code}),
    });
  }

  verifyMfa(code: string): Promise<MfaTokenResponse> {
    return this.request<MfaTokenResponse>('/auth/mfa/verify', {
      method: 'POST',
      body: JSON.stringify({code}),
    });
  }

  revokeMfaFactor(factorId: string, password: string, code: string): Promise<{message: string}> {
    return this.request<{message: string}>(`/auth/mfa/${encodeURIComponent(factorId)}`, {
      method: 'DELETE',
      body: JSON.stringify({password, code}),
    });
  }

  // --- Children & Co-Guardian Access ---

  listChildren(): Promise<ChildProfile[]> {
    return this.request<ChildProfile[]>('/children');
  }

  createChild(payload: {
    fullName: string;
    birthDate?: string | null;
    relationshipType?: string;
  }): Promise<ChildProfile> {
    return this.request<ChildProfile>('/children', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  updateChild(
    childId: string,
    payload: {fullName?: string; birthDate?: string | null},
  ): Promise<ChildProfile> {
    return this.request<ChildProfile>(`/children/${encodeURIComponent(childId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  listPendingInvitations(): Promise<ChildInvitation[]> {
    return this.request<ChildInvitation[]>('/children/invitations');
  }

  listChildAccess(childId: string): Promise<ChildAccessRecord[]> {
    return this.request<ChildAccessRecord[]>(`/children/${encodeURIComponent(childId)}/access`);
  }

  inviteParent(
    childId: string,
    payload: {username: string; relationshipType: string; accessRole: 'GUARDIAN' | 'VIEWER'},
  ): Promise<ChildAccessRecord> {
    return this.request<ChildAccessRecord>(`/children/${encodeURIComponent(childId)}/access`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  acceptInvitation(childId: string): Promise<ChildAccessRecord> {
    return this.request<ChildAccessRecord>(
      `/children/${encodeURIComponent(childId)}/access/accept`,
      {method: 'POST', body: '{}'},
    );
  }

  revokeAccess(childId: string, targetParentId: string): Promise<{message: string}> {
    return this.request<{message: string}>(
      `/children/${encodeURIComponent(childId)}/access/${encodeURIComponent(targetParentId)}`,
      {method: 'DELETE'},
    );
  }

  // --- Devices & Pairings ---

  listAllDevices(): Promise<TrackingDevice[]> {
    return this.request<TrackingDevice[]>('/devices');
  }

  updateDevice(
    deviceId: string,
    payload: {childId?: string | null; deviceName?: string | null},
  ): Promise<TrackingDevice> {
    return this.request<TrackingDevice>(`/devices/${encodeURIComponent(deviceId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  revokeDeviceById(deviceId: string): Promise<{message: string}> {
    return this.request<{message: string}>(`/devices/${encodeURIComponent(deviceId)}`, {
      method: 'DELETE',
    });
  }

  listDevices(childId: string): Promise<TrackingDevice[]> {
    return this.request<TrackingDevice[]>(`/children/${encodeURIComponent(childId)}/devices`);
  }

  registerDevice(
    childId: string,
    payload: {deviceType: string; deviceName?: string; identifier: string},
  ): Promise<DeviceRegistrationResult> {
    return this.request<DeviceRegistrationResult>(
      `/children/${encodeURIComponent(childId)}/devices`,
      {method: 'POST', body: JSON.stringify(payload)},
    );
  }

  listPairings(childId: string): Promise<DevicePairing[]> {
    return this.request<DevicePairing[]>(`/children/${encodeURIComponent(childId)}/pairings`);
  }

  pairDevice(childId: string, deviceId: string): Promise<DevicePairing> {
    return this.request<DevicePairing>(
      `/children/${encodeURIComponent(childId)}/devices/${encodeURIComponent(deviceId)}/pairings`,
      {method: 'POST', body: '{}'},
    );
  }

  unpairDevice(pairingId: string): Promise<{message: string}> {
    return this.request<{message: string}>(`/pairings/${encodeURIComponent(pairingId)}`, {
      method: 'DELETE',
    });
  }

  revokeDevice(childId: string, deviceId: string): Promise<{message: string}> {
    return this.request<{message: string}>(
      `/children/${encodeURIComponent(childId)}/devices/${encodeURIComponent(deviceId)}`,
      {method: 'DELETE'},
    );
  }

  // --- Emergency Contacts ---

  listEmergencyContacts(childId: string): Promise<EmergencyContact[]> {
    return this.request<EmergencyContact[]>(
      `/children/${encodeURIComponent(childId)}/emergency-contacts`,
    );
  }

  createEmergencyContact(
    childId: string,
    payload: {contactName: string; relationship: string; phoneNumber: string; priority: number},
  ): Promise<EmergencyContact> {
    return this.request<EmergencyContact>(
      `/children/${encodeURIComponent(childId)}/emergency-contacts`,
      {method: 'POST', body: JSON.stringify(payload)},
    );
  }

  updateEmergencyContact(
    childId: string,
    contactId: string,
    payload: {contactName?: string; relationship?: string; phoneNumber?: string; priority?: number},
  ): Promise<EmergencyContact> {
    return this.request<EmergencyContact>(
      `/children/${encodeURIComponent(childId)}/emergency-contacts/${encodeURIComponent(contactId)}`,
      {method: 'PATCH', body: JSON.stringify(payload)},
    );
  }

  deleteEmergencyContact(childId: string, contactId: string): Promise<{message: string}> {
    return this.request<{message: string}>(
      `/children/${encodeURIComponent(childId)}/emergency-contacts/${encodeURIComponent(contactId)}`,
      {method: 'DELETE'},
    );
  }

  // --- Safe Zones & Rollback ---

  listSafeZones(childId: string): Promise<SafeZone[]> {
    return this.request<SafeZone[]>(`/children/${encodeURIComponent(childId)}/safe-zones`);
  }

  createSafeZone(
    childId: string,
    payload: {
      zoneName: string;
      zoneType: 'CIRCLE' | 'POLYGON';
      circle?: {center: Coordinate; radiusMeters: number};
      vertices?: Coordinate[];
      activate?: boolean;
      replaceActive?: boolean;
    },
  ): Promise<SafeZone> {
    return this.request<SafeZone>(
      `/children/${encodeURIComponent(childId)}/safe-zones`,
      {method: 'POST', body: JSON.stringify(payload)},
      {includeMfa: true},
    );
  }

  updateSafeZone(
    childId: string,
    zoneId: string,
    payload: {
      zoneName?: string;
      circle?: {center: Coordinate; radiusMeters: number};
      vertices?: Coordinate[];
      activate?: boolean;
      expectedVersion?: number;
    },
  ): Promise<SafeZone> {
    return this.request<SafeZone>(
      `/children/${encodeURIComponent(childId)}/safe-zones/${encodeURIComponent(zoneId)}`,
      {method: 'PATCH', body: JSON.stringify(payload)},
      {includeMfa: true},
    );
  }

  deactivateSafeZone(childId: string, zoneId: string): Promise<SafeZone> {
    return this.request<SafeZone>(
      `/children/${encodeURIComponent(childId)}/safe-zones/${encodeURIComponent(zoneId)}/deactivate`,
      {method: 'POST', body: '{}'},
      {includeMfa: true},
    );
  }

  rollbackSafeZone(childId: string, zoneId: string, auditId: string): Promise<SafeZone> {
    return this.request<SafeZone>(
      `/children/${encodeURIComponent(childId)}/safe-zones/${encodeURIComponent(zoneId)}/rollback`,
      {method: 'POST', body: JSON.stringify({auditId})},
      {includeMfa: true},
    );
  }

  listChildZoneAudit(childId: string, limit = 50): Promise<SafeZoneAuditEntry[]> {
    return this.request<SafeZoneAuditEntry[]>(
      `/children/${encodeURIComponent(childId)}/safe-zones/audit?limit=${limit}`,
    );
  }

  // --- Locations & Alerts ---

  getLatestLocation(childId: string): Promise<LocationPoint> {
    return this.request<LocationPoint>(
      `/children/${encodeURIComponent(childId)}/locations/latest`,
    );
  }

  getLocationHistory(
    childId: string,
    options: {start?: string; end?: string; limit?: number} = {},
  ): Promise<LocationPoint[]> {
    const params = new URLSearchParams();
    if (options.start) {
      params.set('start', options.start);
    }
    if (options.end) {
      params.set('end', options.end);
    }
    if (options.limit) {
      params.set('limit', String(options.limit));
    }
    const query = params.toString();
    return this.request<LocationPoint[]>(
      `/children/${encodeURIComponent(childId)}/locations/history${query ? `?${query}` : ''}`,
    );
  }

  listAlerts(childId: string, limit = 100): Promise<AlertEvent[]> {
    return this.request<AlertEvent[]>(
      `/children/${encodeURIComponent(childId)}/alerts?limit=${limit}`,
    );
  }

  acknowledgeAlert(alertId: string): Promise<AlertEvent> {
    return this.request<AlertEvent>(
      `/alerts/${encodeURIComponent(alertId)}/acknowledge`,
      {method: 'POST', body: '{}'},
    );
  }

  resolveAlert(alertId: string): Promise<AlertEvent> {
    return this.request<AlertEvent>(
      `/alerts/${encodeURIComponent(alertId)}/resolve`,
      {method: 'POST', body: '{}'},
    );
  }
}
