import type {GeofenceStatus, LocationPoint, SafeZone} from '../../types/clms';

/** SR1 threshold: valid GPS fixes older than 10,000 ms cannot be displayed as live. */
export const GPS_FRESHNESS_LIMIT_MS = 10_000;

export type MonitoringTone = 'success' | 'danger' | 'warning' | 'neutral';

export interface MonitoringPresentation {
  isFresh: boolean;
  geofenceStatus: GeofenceStatus;
  tone: MonitoringTone;
  statusKey: 'inside' | 'outside' | 'signal_lost' | 'uncertain' | 'no_data';
}

/**
 * Derive authoritative SR1 freshness and geofence presentation state from the
 * latest backend location snapshot, active safe zone, and monotonic client clock.
 */
export function evaluateMonitoringState(
  location: LocationPoint | null | undefined,
  activeZone: SafeZone | null | undefined,
  nowMs: number,
): MonitoringPresentation {
  if (!location) {
    return {
      isFresh: false,
      geofenceStatus: activeZone ? 'UNKNOWN' : 'NOT_CONFIGURED',
      tone: 'neutral',
      statusKey: 'no_data',
    };
  }

  const measuredMs = Date.parse(location.timestamp);
  const ageMs = Number.isFinite(measuredMs) ? nowMs - measuredMs : Infinity;
  const isFresh = ageMs <= GPS_FRESHNESS_LIMIT_MS && !location.isStale;

  if (!isFresh) {
    return {
      isFresh: false,
      geofenceStatus: activeZone ? 'UNKNOWN' : 'NOT_CONFIGURED',
      tone: 'warning',
      statusKey: 'signal_lost',
    };
  }

  if (!activeZone) {
    return {
      isFresh: true,
      geofenceStatus: 'NOT_CONFIGURED',
      tone: 'success',
      statusKey: 'inside',
    };
  }

  const rawStatus = location.geofenceStatus;
  if (rawStatus === 'OUTSIDE') {
    return {
      isFresh: true,
      geofenceStatus: 'OUTSIDE',
      tone: 'danger',
      statusKey: 'outside',
    };
  }
  if (rawStatus === 'INSIDE') {
    return {
      isFresh: true,
      geofenceStatus: 'INSIDE',
      tone: 'success',
      statusKey: 'inside',
    };
  }
  return {
    isFresh: true,
    geofenceStatus: 'UNKNOWN',
    tone: 'warning',
    statusKey: 'uncertain',
  };
}

/** Format an ISO timestamp into readable local `HH:MM:SS`. */
export function formatTime(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** Format an ISO timestamp into readable local date and time. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleString();
}
