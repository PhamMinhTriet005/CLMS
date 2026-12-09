import {describe, expect, it, vi} from 'vitest';
import {parseDirectCoordinates, searchPlaces} from './geocoding';

describe('geocoding service', () => {
  it('parses direct coordinate strings without calling external fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const parsed = parseDirectCoordinates('10.772100, 106.657800');
    expect(parsed).not.toBeNull();
    expect(parsed?.latitude).toBeCloseTo(10.7721, 5);
    expect(parsed?.longitude).toBeCloseTo(106.6578, 5);

    const results = await searchPlaces('10.7721, 106.6578');
    expect(results).toHaveLength(1);
    expect(fetchSpy).not.toHaveBeenCalled();

    expect(parseDirectCoordinates('95.0, 106.0')).toBeNull();
    fetchSpy.mockRestore();
  });

  it('queries Nominatim with viewbox bias around user location', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          place_id: 123,
          lat: '10.7725',
          lon: '106.6598',
          name: 'HCMUT',
          display_name: 'HCMUT, District 10, Ho Chi Minh City, Vietnam',
        },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await searchPlaces('HCMUT', {
      locale: 'en',
      biasCenter: {latitude: 10.7721, longitude: 106.6578},
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const calledUrl = String(fetchMock.mock.calls[0][0]);
    expect(calledUrl).toContain('viewbox=');
    expect(calledUrl).toContain('q=HCMUT');
    expect(results[0]).toMatchObject({
      id: '123',
      shortName: 'HCMUT',
      latitude: 10.7725,
      longitude: 106.6598,
    });
    vi.unstubAllGlobals();
  });
});
