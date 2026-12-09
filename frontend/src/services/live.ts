import type {
  Alert,
  Child,
  Coordinate,
  MonitoringSnapshot,
  SafeZone,
  Session,
  ZoneMutation,
} from '../../contracts';
import type { ClientState, ClmsService } from './types';
import { ServiceError } from './types';

const TOKEN_KEY = 'clms.accessToken';
const baseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

type JsonObject = Record<string, unknown>;
interface LatestLocation {
  childId: string;
  deviceId: string | null;
  timestamp: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  batteryLevel: number | null;
  networkStatus: string | null;
  source: string;
}

function readData<T>(body: JsonObject): T {
  return body.data as T;
}

function backendError(body: unknown, status: number): ServiceError {
  const root = body as JsonObject | null;
  const error = (root?.error ?? {}) as JsonObject;
  const code = typeof error.code === 'string' ? error.code : status === 401 ? 'UNAUTHENTICATED' : 'SERVICE_UNAVAILABLE';
  const message = typeof error.message === 'string' ? error.message : 'Không thể hoàn tất yêu cầu.';
  return new ServiceError(code, message, {
    fieldErrors: (error.fieldErrors as Record<string, string>) ?? undefined,
    challengeId: typeof error.challengeId === 'string' ? error.challengeId : undefined,
  });
}

export function createLiveService(): ClmsService {
  let state: ClientState = { session: null, children: [], snapshots: {}, alerts: [], connection: 'disconnected', lastSyncedAt: null };
  let refreshTimer: number | null = null;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  const publish = (next: ClientState) => { state = next; notify(); };

  async function request<T>(path: string, init: RequestInit = {}, expectNoContent = false): Promise<T> {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (init.body) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(`${baseUrl}${path}`, { ...init, headers, cache: 'no-store' });
    if (!expectNoContent && response.status === 204) return undefined as T;
    const text = await response.text();
    const body = text ? JSON.parse(text) as JsonObject : null;
    if (!response.ok) throw backendError(body, response.status);
    return body ? readData<T>(body) : undefined as T;
  }

  async function refreshChild(child: Child) {
    let latest: LatestLocation | null = null;
    try {
      latest = await request<LatestLocation>(`/children/${encodeURIComponent(child.id)}/locations/latest`);
    } catch (error) {
      if (!(error instanceof ServiceError) || error.code !== 'LOCATION_NOT_FOUND') throw error;
    }

    const zones = await request<Array<{
      zoneId: string;
      zoneName: string;
      zoneType: 'CIRCLE' | 'POLYGON';
      zoneStatus: string;
      configurationVersion: number;
      circle: { center: Coordinate; radiusMeters: number } | null;
      vertices: Coordinate[] | null;
      updatedAt: string;
    }>>(`/children/${encodeURIComponent(child.id)}/safe-zones`);
    const active = zones.find(zone => zone.zoneStatus === 'ACTIVE');
    let activeZone: SafeZone | null = null;
    if (active) {
      activeZone = active.zoneType === 'CIRCLE'
        ? { id: active.zoneId, childId: child.id, name: active.zoneName, revision: active.configurationVersion, updatedAt: active.updatedAt, geometry: { type: 'circle', center: active.circle!.center, radiusMeters: active.circle!.radiusMeters } }
        : { id: active.zoneId, childId: child.id, name: active.zoneName, revision: active.configurationVersion, updatedAt: active.updatedAt, geometry: { type: 'polygon', vertices: active.vertices as [Coordinate, Coordinate, Coordinate, Coordinate] } };
    }

    const measuredAt = latest?.timestamp ?? null;
    const now = Date.now();
    const fresh = !!measuredAt && now - Date.parse(measuredAt) <= 10_000;
    const snapshot: MonitoringSnapshot = {
      child,
      revision: active?.configurationVersion ?? 0,
      location: latest ? {
        id: `${child.id}:${latest.timestamp}`,
        position: { latitude: latest.latitude, longitude: latest.longitude },
        accuracyMeters: latest.accuracyMeters ?? null,
        speedMetersPerSecond: null,
        altitude: null,
        source: latest.source?.toLowerCase() === 'network' ? 'wifi' : latest.source?.toLowerCase() === 'fused' ? 'fused' : 'gps',
        measuredAt: latest.timestamp,
        receivedAt: latest.timestamp,
      } : null,
      deviceTelemetry: latest ? {
        deviceId: latest.deviceId ?? child.device?.id ?? '',
        batteryPercent: latest.batteryLevel,
        receivedAt: latest.timestamp,
        freshUntil: new Date(Date.parse(latest.timestamp) + 10_000).toISOString(),
      } : null,
      tracking: latest
        ? { status: fresh ? 'live' : 'unavailable', reason: fresh ? null : 'no_valid_update', lastValidUpdateAt: latest.timestamp, freshUntil: new Date(Date.parse(latest.timestamp) + 10_000).toISOString() }
        : { status: 'no_data', reason: 'no_data', lastValidUpdateAt: null, freshUntil: null },
      activeZone,
      geofence: activeZone
        ? { status: latest && fresh ? 'unknown' : 'unknown', reason: latest && fresh ? 'boundary_uncertain' : 'tracking_unavailable', evaluatedAt: null, zoneRevision: activeZone.revision }
        : { status: 'not_configured', reason: 'not_configured', evaluatedAt: null, zoneRevision: null },
    };
    return snapshot;
  }

  async function synchronize() {
    const children = await request<Array<{ childId: string; fullName: string }>>('/children');
    const normalized: Child[] = await Promise.all(children.map(async raw => {
      let device: Child['device'] = null;
      try {
        const devices = await request<Array<{ deviceId: string; deviceName: string | null }>>(`/children/${encodeURIComponent(raw.childId)}/devices`);
        if (devices[0]) device = { id: devices[0].deviceId, label: devices[0].deviceName ?? 'Thiết bị theo dõi' };
      } catch { /* Devices are optional for a monitoring view. */ }
      return { id: raw.childId, displayName: raw.fullName, device };
    }));

    const snapshots: Record<string, MonitoringSnapshot> = {};
    for (const child of normalized) snapshots[child.id] = await refreshChild(child);

    const alerts: Alert[] = [];
    for (const child of normalized) {
      const childAlerts = await request<Array<{
        alertId: string;
        childId: string;
        childDeviceId: string | null;
        alertType: string;
        alertStatus: string;
        occurredAt: string;
        details: JsonObject | null;
      }>>(`/children/${encodeURIComponent(child.id)}/alerts`);
      for (const alert of childAlerts) {
        const type = alert.alertType === 'SOS' ? 'sos'
          : alert.alertType === 'GEOFENCE_EXIT' ? 'geofence_exit'
          : alert.alertType === 'LOW_BATTERY' ? 'tracking_unavailable'
          : 'location_uncertain';
        alerts.push({
          id: alert.alertId,
          childId: alert.childId,
          revision: 1,
          type,
          severity: alert.alertType === 'SOS' ? 'critical' : 'warning',
          createdAt: alert.occurredAt,
          location: null,
          acknowledgement: alert.alertStatus === 'ACKNOWLEDGED' ? { parentId: state.session?.parent.id ?? '', acknowledgedAt: alert.occurredAt } : null,
        });
      }
    }
    publish({ ...state, children: normalized, snapshots, alerts, connection: 'connected', lastSyncedAt: new Date().toISOString() });
    if (refreshTimer === null) refreshTimer = window.setInterval(() => {
      synchronize().catch(() => publish({ ...state, connection: 'disconnected' }));
    }, 10_000);
  }

  return {
    mode: 'live',
    async restore() {
      const token = sessionStorage.getItem(TOKEN_KEY);
      if (!token) return;
      try {
        const parent = await request<{ parentId: string; username: string; email: string | null; fullName: string }>('/auth/me');
        const session: Session = {
          parent: { id: parent.parentId, displayName: parent.fullName, email: parent.email ?? parent.username },
          expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
          mfaVerifiedUntil: null,
        };
        publish({ ...state, session, connection: 'connected' });
        await synchronize();
      } catch {
        sessionStorage.removeItem(TOKEN_KEY);
        publish({ session: null, children: [], snapshots: {}, alerts: [], connection: 'disconnected', lastSyncedAt: null });
      }
    },
    getState: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    async signIn(username, password) {
      const body = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
        cache: 'no-store',
      }).then(async response => {
        const text = await response.text();
        const json = text ? JSON.parse(text) as JsonObject : null;
          if (!response.ok) throw backendError(json, response.status);
          if (!json) throw new ServiceError('INVALID_RESPONSE', 'Backend không trả dữ liệu đăng nhập.');
          return json;
      });
      const login = body.data as { accessToken: string; expiresIn: number; parent: { parentId: string; username: string; email: string | null; fullName: string } };
      sessionStorage.setItem(TOKEN_KEY, login.accessToken);
      const expiresAt = new Date(Date.now() + login.expiresIn * 1000).toISOString();
      const session: Session = {
        parent: { id: login.parent.parentId, displayName: login.parent.fullName, email: login.parent.email ?? login.parent.username },
        expiresAt,
        mfaVerifiedUntil: null,
      };
      publish({ ...state, session, connection: 'connected' });
      await synchronize();
    },
    signOut() {
      sessionStorage.removeItem(TOKEN_KEY);
      if (refreshTimer !== null) { window.clearInterval(refreshTimer); refreshTimer = null; }
      publish({ session: null, children: [], snapshots: {}, alerts: [], connection: 'disconnected', lastSyncedAt: null });
    },
    async acknowledge(alertId) {
      await request<{ alertId: string }>(`/alerts/${encodeURIComponent(alertId)}/acknowledge`, { method: 'POST', body: '{}' });
      publish({ ...state, alerts: state.alerts.map(alert => alert.id === alertId ? { ...alert, revision: alert.revision + 1, acknowledgement: { parentId: state.session?.parent.id ?? '', acknowledgedAt: new Date().toISOString() } } : alert) });
    },
    async getZone(childId) {
      const zones = await request<Array<{ zoneId: string; childId: string; zoneName: string; zoneType: 'CIRCLE' | 'POLYGON'; zoneStatus: string; configurationVersion: number; circle: { center: Coordinate; radiusMeters: number } | null; vertices: Coordinate[] | null; updatedAt: string }>>(`/children/${encodeURIComponent(childId)}/safe-zones`);
      const active = zones.find(zone => zone.zoneStatus === 'ACTIVE');
      if (!active) return { zone: null, revision: 0, invalid: false };
      const zone: SafeZone = active.zoneType === 'CIRCLE'
        ? { id: active.zoneId, childId, name: active.zoneName, revision: active.configurationVersion, updatedAt: active.updatedAt, geometry: { type: 'circle', center: active.circle!.center, radiusMeters: active.circle!.radiusMeters } }
        : { id: active.zoneId, childId, name: active.zoneName, revision: active.configurationVersion, updatedAt: active.updatedAt, geometry: { type: 'polygon', vertices: active.vertices as [Coordinate, Coordinate, Coordinate, Coordinate] } };
      return { zone, revision: active.configurationVersion, invalid: false };
    },
    async saveZone(childId, input, options: ZoneMutation) {
      const current = await this.getZone(childId);
      if (options.expectedRevision !== current.revision) throw new ServiceError('REVISION_CONFLICT', 'Vùng an toàn đã thay đổi. Tải lại trước khi lưu.');
      const payload = input.geometry.type === 'circle'
        ? { zoneName: input.name, zoneType: 'CIRCLE', circle: { center: input.geometry.center, radiusMeters: input.geometry.radiusMeters }, activate: true }
        : { zoneName: input.name, zoneType: 'POLYGON', vertices: input.geometry.vertices, activate: true };
      if (current.zone) {
        await request<{ zoneId: string; zoneName: string; zoneType: 'CIRCLE' | 'POLYGON'; zoneStatus: string; configurationVersion: number; circle: { center: Coordinate; radiusMeters: number } | null; vertices: Coordinate[] | null; updatedAt: string }>(`/children/${encodeURIComponent(childId)}/safe-zones/${encodeURIComponent(current.zone.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(input.geometry.type === 'circle'
            ? { zoneName: input.name, circle: payload.circle, activate: true }
            : { zoneName: input.name, vertices: payload.vertices, activate: true }),
        });
      } else {
        await request<{ zoneId: string; zoneName: string; zoneType: 'CIRCLE' | 'POLYGON'; zoneStatus: string; configurationVersion: number; circle: { center: Coordinate; radiusMeters: number } | null; vertices: Coordinate[] | null; updatedAt: string }>(`/children/${encodeURIComponent(childId)}/safe-zones`, { method: 'POST', body: JSON.stringify(payload) });
      }
      const resource = await this.getZone(childId);
      await synchronize();
      return resource;
    },
    async deleteZone(childId, options: ZoneMutation) {
      const current = await this.getZone(childId);
      if (!current.zone) return current;
      if (options.expectedRevision !== current.revision) throw new ServiceError('REVISION_CONFLICT', 'Vùng an toàn đã thay đổi. Tải lại trước khi xóa.');
      await request(`/children/${encodeURIComponent(childId)}/safe-zones/${encodeURIComponent(current.zone.id)}/deactivate`, { method: 'POST', body: '{}' });
      const resource = await this.getZone(childId);
      await synchronize();
      return resource;
    },
    async verifyMfa() {
      throw new ServiceError('MFA_NOT_SUPPORTED', 'Backend hiện không hỗ trợ xác minh MFA trên giao diện web.');
    },
  };
}
