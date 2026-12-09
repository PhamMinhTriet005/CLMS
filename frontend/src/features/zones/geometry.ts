import type {Coordinate, SafeZone, SafeZoneFormInput} from '../../types/clms';

export interface ZoneDraft {
  name: string;
  type: 'circle' | 'polygon';
  latitude: string;
  longitude: string;
  radius: string;
  vertices: [string, string][];
}

export type ValidationErrors = Record<string, string>;

type Point = [number, number];

const EPS = 1e-12;
const RAD = Math.PI / 180;
const EARTH_RADIUS_METERS = 6_371_008.8;

const wrapLonDelta = (lon: number): number => ((lon + 540) % 360) - 180;

const isValidCoordinate = (coord: Coordinate | null | undefined): coord is Coordinate =>
  Boolean(
    coord &&
      Number.isFinite(coord.latitude) &&
      Math.abs(coord.latitude) <= 90 &&
      Number.isFinite(coord.longitude) &&
      Math.abs(coord.longitude) <= 180,
  );

const toLocalDegPlane = (coord: Coordinate, origin: Coordinate): Point => [
  wrapLonDelta(coord.longitude - origin.longitude),
  coord.latitude - origin.latitude,
];

const cross = (a: Point, b: Point, c: Point): number =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

const onSegment = (point: Point, a: Point, b: Point): boolean =>
  Math.abs(cross(a, b, point)) <= EPS &&
  point[0] >= Math.min(a[0], b[0]) - EPS &&
  point[0] <= Math.max(a[0], b[0]) + EPS &&
  point[1] >= Math.min(a[1], b[1]) - EPS &&
  point[1] <= Math.max(a[1], b[1]) + EPS;

const segmentsIntersect = (a: Point, b: Point, c: Point, d: Point): boolean =>
  (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) ||
  onSegment(c, a, b) ||
  onSegment(d, a, b) ||
  onSegment(a, c, d) ||
  onSegment(b, c, d);

/**
 * Validate safe-zone name and circular or 4-vertex polygon geometry.
 */
export function validateZone(value: unknown): ValidationErrors {
  const errors: ValidationErrors = {};
  const input = value as SafeZoneFormInput | null;

  if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 80) {
    errors.name = 'Zone name must be between 1 and 80 characters.';
  }

  const geometry = input?.geometry;
  if (!geometry || !['circle', 'polygon'].includes(geometry.type)) {
    return {...errors, geometry: 'Select a valid safe-zone type.'};
  }

  if (geometry.type === 'circle') {
    if (!isValidCoordinate(geometry.center)) {
      errors.center = 'Latitude must be within -90..90 and longitude within -180..180.';
    }
    if (!Number.isFinite(geometry.radiusMeters) || geometry.radiusMeters < 10 || geometry.radiusMeters > 5000) {
      errors.radius = 'Radius must be between 10 and 5,000 meters.';
    }
    return errors;
  }

  if (!Array.isArray(geometry.vertices) || geometry.vertices.length !== 4 || !geometry.vertices.every(isValidCoordinate)) {
    errors.vertices = 'Provide four valid boundary coordinates.';
    return errors;
  }

  const points = geometry.vertices.map((vertex) => toLocalDegPlane(vertex, geometry.vertices[0]));
  const hasDuplicates = points.some((v, i) =>
    points.some((w, j) => i !== j && Math.abs(v[0] - w[0]) < EPS && Math.abs(v[1] - w[1]) < EPS),
  );
  if (hasDuplicates) {
    errors.vertices = 'All four vertices must be distinct.';
  } else if (Math.max(...points.map((v) => v[0])) - Math.min(...points.map((v) => v[0])) >= 180) {
    errors.vertices = 'Select a local perimeter smaller than half a hemisphere.';
  } else if (
    segmentsIntersect(points[0], points[1], points[2], points[3]) ||
    segmentsIntersect(points[1], points[2], points[3], points[0])
  ) {
    errors.vertices = 'Polygon edges must not intersect each other.';
  } else {
    const twiceArea = Math.abs(
      points.reduce((sum, v, idx) => sum + v[0] * points[(idx + 1) % 4][1] - points[(idx + 1) % 4][0] * v[1], 0),
    );
    if (twiceArea <= EPS) {
      errors.vertices = 'Polygon area must be greater than zero.';
    }
  }

  return errors;
}

/** Build an editable form draft from an active `SafeZone` or default coordinates. */
export function zoneDraft(zone: SafeZone | null, position?: Coordinate): ZoneDraft {
  const center =
    zone?.zoneType === 'CIRCLE' && zone.circle
      ? zone.circle.center
      : position ?? {latitude: 10.7721, longitude: 106.6578};

  return {
    name: zone?.zoneName ?? '',
    type: zone?.zoneType === 'POLYGON' ? 'polygon' : 'circle',
    latitude: String(center.latitude),
    longitude: String(center.longitude),
    radius: zone?.zoneType === 'CIRCLE' && zone.circle ? String(zone.circle.radiusMeters) : '250',
    vertices:
      zone?.zoneType === 'POLYGON' && zone.vertices && zone.vertices.length === 4
        ? zone.vertices.map((vertex) => [String(vertex.latitude), String(vertex.longitude)])
        : Array.from({length: 4}, () => ['', '']),
  };
}

const parseNumeric = (value: string): number => (value.trim() === '' ? NaN : Number(value));

/** Convert a `ZoneDraft` into a typed `SafeZoneFormInput`. */
export function draftInput(draft: ZoneDraft): SafeZoneFormInput {
  return {
    name: draft.name.trim(),
    geometry:
      draft.type === 'circle'
        ? {
            type: 'circle',
            center: {
              latitude: parseNumeric(draft.latitude),
              longitude: parseNumeric(draft.longitude),
            },
            radiusMeters: parseNumeric(draft.radius),
          }
        : {
            type: 'polygon',
            vertices: draft.vertices.map((pair) => ({
              latitude: parseNumeric(pair[0]),
              longitude: parseNumeric(pair[1]),
            })) as [Coordinate, Coordinate, Coordinate, Coordinate],
          },
  };
}

/** Extract valid coordinates from a draft for map pin rendering. */
export function draftCoordinates(draft: ZoneDraft): Coordinate[] {
  const candidates =
    draft.type === 'circle'
      ? [{latitude: parseNumeric(draft.latitude), longitude: parseNumeric(draft.longitude)}]
      : draft.vertices.map((pair) => ({
          latitude: parseNumeric(pair[0]),
          longitude: parseNumeric(pair[1]),
        }));
  return candidates.filter(isValidCoordinate);
}

/**
 * Local map-preview membership check (authoritative geofence voting runs on the backend).
 */
export function classifyMembership(
  zone: SafeZone,
  point: Coordinate,
  accuracy: number | null,
): 'inside' | 'outside' | 'unknown' {
  if (
    !isValidCoordinate(point) ||
    accuracy === null ||
    !Number.isFinite(accuracy) ||
    accuracy < 0
  ) {
    return 'unknown';
  }

  const formLike: SafeZoneFormInput =
    zone.zoneType === 'CIRCLE' && zone.circle
      ? {
          name: zone.zoneName,
          geometry: {
            type: 'circle',
            center: zone.circle.center,
            radiusMeters: zone.circle.radiusMeters,
          },
        }
      : {
          name: zone.zoneName,
          geometry: {
            type: 'polygon',
            vertices: (zone.vertices ?? []) as [
              Coordinate,
              Coordinate,
              Coordinate,
              Coordinate,
            ],
          },
        };

  if (Object.keys(validateZone(formLike)).length > 0) {
    return 'unknown';
  }

  if (formLike.geometry.type === 'circle') {
    const center = formLike.geometry.center;
    const dLat = (point.latitude - center.latitude) * RAD;
    const dLon = wrapLonDelta(point.longitude - center.longitude) * RAD;
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(center.latitude * RAD) * Math.cos(point.latitude * RAD) * Math.sin(dLon / 2) ** 2;
    const dist = 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
    const offset = dist - formLike.geometry.radiusMeters;
    return Math.abs(offset) <= accuracy ? 'unknown' : offset < 0 ? 'inside' : 'outside';
  }

  const points = formLike.geometry.vertices.map((vertex) => toLocalDegPlane(vertex, point));
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j];
    const b = points[i];
    if ((a[1] > 0) !== (b[1] > 0) && 0 < ((b[0] - a[0]) * -a[1]) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
    const x = a[0] * RAD * EARTH_RADIUS_METERS * Math.cos(point.latitude * RAD);
    const y = a[1] * RAD * EARTH_RADIUS_METERS;
    const dx = (b[0] - a[0]) * RAD * EARTH_RADIUS_METERS * Math.cos(point.latitude * RAD);
    const dy = (b[1] - a[1]) * RAD * EARTH_RADIUS_METERS;
    const t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x + t * dx, y + t * dy) <= accuracy) {
      return 'unknown';
    }
  }
  return inside ? 'inside' : 'outside';
}
