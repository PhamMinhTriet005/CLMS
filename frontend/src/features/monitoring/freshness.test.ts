import {describe, expect, it} from 'vitest';
import type {LocationPoint, SafeZone} from '../../types/clms';
import {evaluateMonitoringState, GPS_FRESHNESS_LIMIT_MS, parseUtcTimestamp} from './freshness';

const baseZone: SafeZone = {
  zoneId: 'zone-1',
  childId: 'child-1',
  createdByParentId: 'parent-1',
  zoneName: 'School',
  zoneType: 'CIRCLE',
  zoneStatus: 'ACTIVE',
  configurationVersion: 1,
  circle: {center: {latitude: 10.7721, longitude: 106.6578}, radiusMeters: 150},
  vertices: null,
  createdAt: '2026-12-09T10:00:00Z',
  updatedAt: '2026-12-09T10:00:00Z',
};

function makeLocation(timestamp: string, overrides: Partial<LocationPoint> = {}): LocationPoint {
  return {
    childId: 'child-1',
    deviceId: 'device-1',
    timestamp,
    latitude: 10.7721,
    longitude: 106.6578,
    accuracyMeters: 5,
    source: 'GPS',
    geofenceStatus: 'INSIDE',
    isStale: false,
    ...overrides,
  };
}

describe('GPS freshness and geofence presentation', () => {
  it('treats exactly 10,000 ms as fresh and 10,001 ms as signal lost', () => {
    const measuredAt = Date.parse('2026-12-09T10:00:00.000Z');
    const loc = makeLocation('2026-12-09T10:00:00.000Z');

    const atBoundary = evaluateMonitoringState(loc, baseZone, measuredAt + GPS_FRESHNESS_LIMIT_MS);
    expect(atBoundary.isFresh).toBe(true);
    expect(atBoundary.statusKey).toBe('inside');

    const pastBoundary = evaluateMonitoringState(
      loc,
      baseZone,
      measuredAt + GPS_FRESHNESS_LIMIT_MS + 1,
    );
    expect(pastBoundary.isFresh).toBe(false);
    expect(pastBoundary.statusKey).toBe('signal_lost');
    expect(pastBoundary.geofenceStatus).toBe('UNKNOWN');
  });

  it('surfaces OUTSIDE alerts when fresh telemetry exits active zone', () => {
    const measuredAt = Date.parse('2026-12-09T10:00:00.000Z');
    const loc = makeLocation('2026-12-09T10:00:00.000Z', {geofenceStatus: 'OUTSIDE'});
    const state = evaluateMonitoringState(loc, baseZone, measuredAt + 2_000);
    expect(state.statusKey).toBe('outside');
    expect(state.tone).toBe('danger');
  });

  it('reports no_data when no GPS fix has been received', () => {
    const state = evaluateMonitoringState(null, baseZone, Date.now());
    expect(state.statusKey).toBe('no_data');
    expect(state.isFresh).toBe(false);
  });

  it('parses naive ISO timestamps as UTC instead of local timezone', () => {
    const parsed = parseUtcTimestamp('2026-12-09T12:11:58');
    expect(parsed?.getTime()).toBe(Date.UTC(2026, 11, 9, 12, 11, 58));

    const parsedSpace = parseUtcTimestamp('2026-12-09 12:11:58.123456');
    expect(parsedSpace?.toISOString()).toBe('2026-12-09T12:11:58.123Z');
  });
});
