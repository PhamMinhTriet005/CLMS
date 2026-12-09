import type {Locale} from '../i18n/translations';
import type {Coordinate} from '../types/clms';

export interface GeocodingResult {
  id: string;
  shortName: string;
  displayName: string;
  latitude: number;
  longitude: number;
}

interface NominatimItem {
  place_id: number | string;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
}

const COORD_PATTERN = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/;

/**
 * Parse direct `lat, lng` coordinates if entered in the map search bar so users
 * can jump to exact GPS positions even offline.
 */
export function parseDirectCoordinates(query: string): GeocodingResult | null {
  const match = COORD_PATTERN.exec(query);
  if (!match) {
    return null;
  }
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }
  const label = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
  return {
    id: `coord-${label}`,
    shortName: label,
    displayName: label,
    latitude,
    longitude,
  };
}

/**
 * Query OpenStreetMap Nominatim for matching places or schools, gently biased
 * around the user's current position or active map view without strictly excluding
 * wider results.
 */
export async function searchPlaces(
  query: string,
  options: {
    locale?: Locale;
    biasCenter?: Coordinate | null;
    signal?: AbortSignal;
  } = {},
): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const direct = parseDirectCoordinates(trimmed);
  if (direct) {
    return [direct];
  }
  if (trimmed.length < 2) {
    return [];
  }

  const params = new URLSearchParams({
    format: 'jsonv2',
    limit: '5',
    addressdetails: '1',
    q: trimmed,
  });

  if (options.biasCenter) {
    const delta = 0.25;
    const west = (options.biasCenter.longitude - delta).toFixed(5);
    const east = (options.biasCenter.longitude + delta).toFixed(5);
    const north = (options.biasCenter.latitude + delta).toFixed(5);
    const south = (options.biasCenter.latitude - delta).toFixed(5);
    params.set('viewbox', `${west},${north},${east},${south}`);
    params.set('bounded', '0');
  }

  const acceptLang = options.locale === 'vi' ? 'vi,en' : 'en,vi';
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'Accept-Language': acceptLang,
    },
    signal: options.signal,
  });

  if (!response.ok) {
    throw new Error(`Geocoding failed with status ${response.status}`);
  }

  const rows = (await response.json()) as NominatimItem[];
  return rows
    .map((item) => {
      const latitude = Number(item.lat);
      const longitude = Number(item.lon);
      const parts = item.display_name
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      const shortName = item.name?.trim() || parts.slice(0, 2).join(', ') || item.display_name;
      return {
        id: String(item.place_id),
        shortName,
        displayName: item.display_name,
        latitude,
        longitude,
      };
    })
    .filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude));
}
