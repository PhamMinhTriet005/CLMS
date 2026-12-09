import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type SyntheticEvent,
} from 'react';
import {Loader2, MapPin, Search, X} from 'lucide-react';
import {useOptionalI18n} from '../i18n/I18nContext';
import {searchPlaces, type GeocodingResult} from '../services/geocoding';
import type {Coordinate} from '../types/clms';

export type GeolocationFailureReason = 'unsupported' | 'denied' | 'unavailable';

export interface GeolocationFix {
  coord: Coordinate;
  accuracyMeters: number | null;
}

/**
 * Request the browser's current device position with high accuracy.
 */
export function requestCurrentPosition(): Promise<GeolocationFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('unsupported' satisfies GeolocationFailureReason));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          coord: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
          accuracyMeters: Number.isFinite(position.coords.accuracy)
            ? position.coords.accuracy
            : null,
        });
      },
      (err) => {
        const reason: GeolocationFailureReason =
          err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable';
        reject(new Error(reason));
      },
      {enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000},
    );
  });
}

function stopMapEventPropagation(event: SyntheticEvent): void {
  event.stopPropagation();
}

interface MapSearchControlProps {
  biasCenter?: Coordinate | null;
  onSelect: (result: GeocodingResult) => void;
}

/**
 * Floating Google Maps-style address, school, and coordinate search overlay
 * that stops click propagation so selections never place unintended zone pins.
 */
export function MapSearchControl({biasCenter, onSelect}: MapSearchControlProps) {
  const {locale, t} = useOptionalI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const biasRef = useRef<Coordinate | null | undefined>(biasCenter);

  useEffect(() => {
    biasRef.current = biasCenter;
  }, [biasCenter]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setStatusMessage('');
      try {
        const found = await searchPlaces(trimmed, {
          locale,
          biasCenter: biasRef.current,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setResults(found);
          setOpen(true);
          if (found.length === 0) {
            setStatusMessage(t.monitoring.noResults);
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
          setResults([]);
          setOpen(true);
          setStatusMessage(t.monitoring.searchFailed);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 350);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, locale, t.monitoring.noResults, t.monitoring.searchFailed]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    if (results.length > 0) {
      pickResult(results[0]);
      return;
    }
    setSearching(true);
    setStatusMessage('');
    try {
      const found = await searchPlaces(trimmed, {locale, biasCenter: biasRef.current});
      setResults(found);
      setOpen(true);
      if (found.length > 0) {
        pickResult(found[0]);
      } else {
        setStatusMessage(t.monitoring.noResults);
      }
    } catch {
      setResults([]);
      setOpen(true);
      setStatusMessage(t.monitoring.searchFailed);
    } finally {
      setSearching(false);
    }
  }

  function pickResult(item: GeocodingResult) {
    setQuery(item.shortName);
    setOpen(false);
    setStatusMessage('');
    onSelect(item);
  }

  return (
    <div
      ref={containerRef}
      className="map-search-control"
      onClick={stopMapEventPropagation}
      onMouseDown={stopMapEventPropagation}
      onDoubleClick={stopMapEventPropagation}
      onWheel={stopMapEventPropagation}
    >
      <form className="map-search-input-wrap" onSubmit={handleSubmit} role="search">
        <Search size={15} className="map-search-leading" aria-hidden="true" />
        <input
          type="text"
          className="map-search-input"
          value={query}
          placeholder={t.monitoring.searchPlaceholder}
          aria-label={t.monitoring.searchPlaceholder}
          onFocus={() => {
            if (results.length > 0 || statusMessage) {
              setOpen(true);
            }
          }}
          onChange={(event) => {
            const nextValue = event.target.value;
            setQuery(nextValue);
            if (nextValue.trim().length < 2) {
              setResults([]);
              setSearching(false);
              setStatusMessage('');
              setOpen(false);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
        {searching ? (
          <Loader2 size={15} className="spin map-search-spinner" aria-hidden="true" />
        ) : (
          query && (
            <button
              type="button"
              className="map-search-clear"
              aria-label={t.common.close}
              onClick={() => {
                setQuery('');
                setResults([]);
                setStatusMessage('');
                setOpen(false);
              }}
            >
              <X size={14} />
            </button>
          )
        )}
      </form>

      {open && (results.length > 0 || statusMessage) && (
        <div className="map-search-results" role="listbox" aria-label="Search suggestions">
          {results.length > 0 ? (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                className="map-search-item"
                role="option"
                onClick={() => pickResult(item)}
              >
                <MapPin size={15} className="map-search-pin" aria-hidden="true" />
                <span className="map-search-item-text">
                  <strong>{item.shortName}</strong>
                  {item.displayName !== item.shortName && (
                    <small>{item.displayName}</small>
                  )}
                </span>
              </button>
            ))
          ) : (
            <div className="map-search-empty">{statusMessage}</div>
          )}
        </div>
      )}
    </div>
  );
}
