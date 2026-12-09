import {describe, expect, it} from 'vitest';
import type {SafeZone, SafeZoneFormInput} from '../../types/clms';
import {classifyMembership, draftInput, validateZone, zoneDraft} from './geometry';

const circleInput: SafeZoneFormInput = {
  name: 'Home',
  geometry: {
    type: 'circle',
    center: {latitude: 0, longitude: 0},
    radiusMeters: 100,
  },
};

const polygonInput: SafeZoneFormInput = {
  name: 'School',
  geometry: {
    type: 'polygon',
    vertices: [
      {latitude: 10, longitude: 106},
      {latitude: 10.01, longitude: 106},
      {latitude: 10.01, longitude: 106.01},
      {latitude: 10, longitude: 106.01},
    ],
  },
};

function makeZone(input: SafeZoneFormInput): SafeZone {
  return {
    zoneId: 'zone-1',
    childId: 'child-1',
    createdByParentId: 'parent-1',
    zoneName: input.name,
    zoneType: input.geometry.type === 'circle' ? 'CIRCLE' : 'POLYGON',
    zoneStatus: 'ACTIVE',
    configurationVersion: 1,
    circle:
      input.geometry.type === 'circle'
        ? {center: input.geometry.center, radiusMeters: input.geometry.radiusMeters}
        : null,
    vertices: input.geometry.type === 'polygon' ? input.geometry.vertices : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('safe-zone geometry', () => {
  it('accepts zero coordinates and radius boundaries', () => {
    expect(validateZone(circleInput)).toEqual({});
    for (const radiusMeters of [10, 5000]) {
      expect(
        validateZone({
          ...circleInput,
          geometry: {type: 'circle', center: {latitude: 0, longitude: 0}, radiusMeters},
        }),
      ).toEqual({});
    }
  });

  it.each([0, -1, 9, 5001, NaN, Infinity])('rejects invalid radius %s', (radiusMeters) => {
    expect(
      validateZone({
        ...circleInput,
        geometry: {type: 'circle', center: {latitude: 0, longitude: 0}, radiusMeters},
      }),
    ).toHaveProperty('radius');
  });

  it('rejects blank coordinates rather than coercing them to zero', () => {
    const draft = zoneDraft(null);
    draft.name = 'Test';
    draft.latitude = '';
    expect(validateZone(draftInput(draft))).toHaveProperty('center');
  });

  it('validates name and coordinate limits', () => {
    expect(validateZone({...circleInput, name: ' '})).toHaveProperty('name');
    expect(validateZone({...circleInput, name: 'x'.repeat(81)})).toHaveProperty('name');
    expect(
      validateZone({
        ...circleInput,
        geometry: {
          type: 'circle',
          center: {latitude: 91, longitude: 181},
          radiusMeters: 100,
        },
      }),
    ).toHaveProperty('center');
  });

  it('accepts valid convex and concave quadrilaterals', () => {
    expect(validateZone(polygonInput)).toEqual({});
    expect(
      validateZone({
        name: 'Concave',
        geometry: {
          type: 'polygon',
          vertices: [
            {latitude: 0, longitude: 0},
            {latitude: 0, longitude: 0.02},
            {latitude: 0.005, longitude: 0.005},
            {latitude: 0.02, longitude: 0},
          ],
        },
      }),
    ).toEqual({});
  });

  it('rejects duplicate, incomplete, and crossing vertices', () => {
    if (polygonInput.geometry.type !== 'polygon') {
      throw new Error('Expected polygon');
    }
    const pts = polygonInput.geometry.vertices;
    expect(
      validateZone({
        ...polygonInput,
        geometry: {type: 'polygon', vertices: [pts[0], pts[1], pts[0], pts[3]]},
      }),
    ).toHaveProperty('vertices');
    expect(
      validateZone({
        name: 'Bad',
        geometry: {type: 'polygon', vertices: pts.slice(0, 3)},
      }),
    ).toHaveProperty('vertices');
    expect(
      validateZone({
        ...polygonInput,
        geometry: {type: 'polygon', vertices: [pts[0], pts[2], pts[1], pts[3]]},
      }),
    ).toHaveProperty('vertices');
  });

  it('rejects a zero-area polygon', () => {
    expect(
      validateZone({
        name: 'Line',
        geometry: {
          type: 'polygon',
          vertices: [
            {latitude: 0, longitude: 0},
            {latitude: 1, longitude: 1},
            {latitude: 2, longitude: 2},
            {latitude: 3, longitude: 3},
          ],
        },
      }),
    ).toHaveProperty('vertices');
  });

  it('treats uncertain accuracy and boundary margin as unknown', () => {
    const zone = makeZone(circleInput);
    expect(classifyMembership(zone, {latitude: 0, longitude: 0}, 5)).toBe('inside');
    expect(classifyMembership(zone, {latitude: 1, longitude: 1}, 5)).toBe('outside');
    expect(classifyMembership(zone, {latitude: 0, longitude: 0}, null)).toBe('unknown');
    expect(classifyMembership(zone, {latitude: 0, longitude: 0.00089932}, 5)).toBe('unknown');
  });

  it('handles a small polygon crossing the antimeridian', () => {
    const input: SafeZoneFormInput = {
      name: 'Dateline',
      geometry: {
        type: 'polygon',
        vertices: [
          {latitude: 1, longitude: 179.99},
          {latitude: 1.01, longitude: 179.99},
          {latitude: 1.01, longitude: -179.99},
          {latitude: 1, longitude: -179.99},
        ],
      },
    };
    expect(validateZone(input)).toEqual({});
    expect(classifyMembership(makeZone(input), {latitude: 1.005, longitude: 180}, 1)).toBe(
      'inside',
    );
  });
});
