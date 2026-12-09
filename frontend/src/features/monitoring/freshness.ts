import type {GeofenceStatus, LocationPoint, SafeZone} from '../../types/clms';

/** Signal freshness threshold: GPS fixes older than 10,000 ms are shown as paused. */
export const GPS_FRESHNESS_LIMIT_MS = 10_000;

export type MonitoringTone = 'success' | 'danger' | 'warning' | 'neutral';

export interface MonitoringPresentation {
  isFresh: boolean;
  geofenceStatus: GeofenceStatus;
  tone: MonitoringTone;
  statusKey: 'inside' | 'outside' | 'signal_lost' | 'uncertain' | 'no_data';
}

/** Parse an ISO timestamp as UTC even if a backend omits a trailing `Z` offset. */
export function parseUtcTimestamp(iso: string | null | undefined): Date | null {
  if (!iso) {
    return null;
  }
  const trimmed = iso.trim();
  const hasOffset = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(trimmed);
  const normalized = !hasOffset && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Derive authoritative GPS freshness and geofence presentation state from the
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

  const measuredDate = parseUtcTimestamp(location.timestamp);
  const measuredMs = measuredDate ? measuredDate.getTime() : NaN;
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
  const date = parseUtcTimestamp(iso);
  if (!date) {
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
  const date = parseUtcTimestamp(iso);
  if (!date) {
    return '—';
  }
  return date.toLocaleString();
}
