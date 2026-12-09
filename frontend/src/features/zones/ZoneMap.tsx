import {useEffect, useRef, useState, type SyntheticEvent} from 'react';
import {Crosshair, Layers, Loader2, LocateFixed, X} from 'lucide-react';
import {circle, latLngBounds} from 'leaflet';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Polygon,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  MapSearchControl,
  requestCurrentPosition,
  type GeolocationFix,
} from '../../components/MapSearchControl';
import {useOptionalI18n} from '../../i18n/I18nContext';
import type {Coordinate, SafeZoneFormInput} from '../../types/clms';

const toLatLng = (coord: Coordinate): [number, number] => [coord.latitude, coord.longitude];

interface FlyTarget {
  coord: Coordinate;
  zoom: number;
  nonce: number;
}

interface SearchPin {
  coord: Coordinate;
  label: string;
}

function stopOverlayClick(event: SyntheticEvent): void {
  event.stopPropagation();
}

function PlacementController({
  onPoint,
  input,
  points,
  frameCount,
  flyTarget,
}: {
  onPoint: (coord: Coordinate) => void;
  input: SafeZoneFormInput | null;
  points: Coordinate[];
  frameCount: number;
  flyTarget: FlyTarget | null;
}) {
  const map = useMap();
  const latestRef = useRef({input, points});

  useEffect(() => {
    latestRef.current = {input, points};
  }, [input, points]);

  useMapEvents({
    click: (event) =>
      onPoint({
        latitude: event.latlng.lat,
        longitude: ((event.latlng.lng + 540) % 360) - 180,
      }),
  });

  useEffect(() => {
    if (!frameCount) {
      return;
    }
    const current = latestRef.current;
    if (current.input?.geometry.type === 'circle') {
      map.fitBounds(
        circle(toLatLng(current.input.geometry.center), {
          radius: current.input.geometry.radiusMeters,
        }).getBounds(),
        {padding: [35, 35], maxZoom: 17},
      );
    } else if (current.points.length) {
      map.fitBounds(latLngBounds(current.points.map(toLatLng)), {
        padding: [35, 35],
        maxZoom: 17,
      });
    }
  }, [frameCount, map]);

  useEffect(() => {
    if (!flyTarget) {
      return;
    }
    map.setView(toLatLng(flyTarget.coord), flyTarget.zoom, {animate: true});
  }, [flyTarget, map]);

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return null;
}

interface ZoneMapProps {
  input: SafeZoneFormInput | null;
  points: Coordinate[];
  onPoint: (coord: Coordinate) => void;
  disabled: boolean;
  defaultTiles?: boolean;
  mode?: 'circle' | 'polygon';
  autoLocate?: boolean;
  onAutoLocate?: (coord: Coordinate) => void;
}

/**
 * Interactive Leaflet safe-zone editor supporting Google Maps-style place search,
 * browser geolocation ("My location"), and click-to-place centers/vertices.
 */
export default function ZoneMap({
  input,
  points,
  onPoint,
  disabled,
  defaultTiles = false,
  mode = 'circle',
  autoLocate = false,
  onAutoLocate,
}: ZoneMapProps) {
  const {t} = useOptionalI18n();
  const [showTiles, setShowTiles] = useState(defaultTiles);
  const [tileFailed, setTileFailed] = useState(false);
  const [frameCount, setFrameCount] = useState(0);
  const [flyTarget, setFlyTarget] = useState<FlyTarget | null>(null);
  const [userFix, setUserFix] = useState<GeolocationFix | null>(null);
  const [searchPin, setSearchPin] = useState<SearchPin | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [initialCenter] = useState<[number, number]>(() =>
    points[0] ? toLatLng(points[0]) : [10.7721, 106.6578],
  );

  const onAutoLocateRef = useRef(onAutoLocate);
  useEffect(() => {
    onAutoLocateRef.current = onAutoLocate;
  }, [onAutoLocate]);

  useEffect(() => {
    if (!autoLocate) {
      return;
    }
    let cancelled = false;
    const locateInitial = async () => {
      try {
        const fix = await requestCurrentPosition();
        if (cancelled) {
          return;
        }
        setUserFix(fix);
        setFlyTarget({coord: fix.coord, zoom: 16, nonce: Date.now()});
        onAutoLocateRef.current?.(fix.coord);
      } catch {
        // Silent fallback on automatic startup check when permission is not yet granted.
      }
    };
    void locateInitial();
    return () => {
      cancelled = true;
    };
  }, [autoLocate]);

  async function handleMyLocation() {
    setGeoError('');
    setLocating(true);
    try {
      const fix = await requestCurrentPosition();
      setUserFix(fix);
      setFlyTarget({coord: fix.coord, zoom: 16, nonce: Date.now()});
      if (!disabled && mode === 'circle') {
        onPoint(fix.coord);
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'unavailable';
      if (reason === 'denied') {
        setGeoError(t.monitoring.geoDenied);
      } else if (reason === 'unsupported') {
        setGeoError(t.monitoring.geoUnsupported);
      } else {
        setGeoError(t.monitoring.geoUnavailable);
      }
    } finally {
      setLocating(false);
    }
  }

  const tileUrl =
    (import.meta.env.VITE_TILE_URL as string | undefined) ||
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution =
    (import.meta.env.VITE_TILE_ATTRIBUTION as string | undefined) ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  return (
    <div className="leaflet-frame">
      <MapContainer
        center={initialCenter}
        zoom={16}
        scrollWheelZoom
        aria-label="Safe zone preview map"
      >
        {showTiles && (
          <TileLayer
            url={tileUrl}
            attribution={attribution}
            eventHandlers={{
              tileerror: () => {
                setTileFailed(true);
                setShowTiles(false);
              },
            }}
          />
        )}

        {input?.geometry.type === 'circle' && (
          <Circle
            center={toLatLng(input.geometry.center)}
            radius={input.geometry.radiusMeters}
            pathOptions={{color: '#1488D8', fillColor: '#1488D8', fillOpacity: 0.14}}
          />
        )}

        {input?.geometry.type === 'polygon' && (
          <Polygon
            positions={input.geometry.vertices.map(toLatLng)}
            pathOptions={{color: '#1488D8', fillColor: '#1488D8', fillOpacity: 0.14}}
          />
        )}

        {userFix && (
          <>
            {userFix.accuracyMeters !== null && (
              <Circle
                center={toLatLng(userFix.coord)}
                radius={Math.min(userFix.accuracyMeters, 250)}
                pathOptions={{
                  color: '#1A73E8',
                  weight: 1,
                  fillColor: '#1A73E8',
                  fillOpacity: 0.1,
                }}
              />
            )}
            <CircleMarker
              center={toLatLng(userFix.coord)}
              radius={6}
              pathOptions={{color: '#FFFFFF', fillColor: '#1A73E8', fillOpacity: 1, weight: 2}}
            >
              <Tooltip direction="bottom">{t.monitoring.yourLocation}</Tooltip>
            </CircleMarker>
          </>
        )}

        {searchPin && (
          <CircleMarker
            center={toLatLng(searchPin.coord)}
            radius={6}
            pathOptions={{color: '#FFFFFF', fillColor: '#D93025', fillOpacity: 1, weight: 2}}
          >
            <Tooltip direction="top">{searchPin.label}</Tooltip>
          </CircleMarker>
        )}

        {points.map((point, index) => (
          <CircleMarker
            key={`${index}-${point.latitude}-${point.longitude}`}
            center={toLatLng(point)}
            radius={7}
            pathOptions={{color: '#FFFFFF', fillColor: '#1488D8', fillOpacity: 1, weight: 2}}
          >
            <Tooltip permanent direction="top">
              {input?.geometry.type === 'circle'
                ? 'Center'
                : points.length === 4
                  ? 'ABCD'[index]
                  : `P${index + 1}`}
            </Tooltip>
          </CircleMarker>
        ))}

        <PlacementController
          input={input}
          points={points}
          frameCount={frameCount}
          flyTarget={flyTarget}
          onPoint={(coord) => {
            if (!disabled) {
              onPoint(coord);
            }
          }}
        />
      </MapContainer>

      <MapSearchControl
        biasCenter={userFix?.coord ?? points[0] ?? null}
        onSelect={(item) => {
          const coord = {latitude: item.latitude, longitude: item.longitude};
          setGeoError('');
          setSearchPin({coord, label: item.shortName});
          setFlyTarget({coord, zoom: 16, nonce: Date.now()});
          if (!disabled && mode === 'circle') {
            onPoint(coord);
          }
        }}
      />

      <div
        className="map-overlay-controls"
        onClick={stopOverlayClick}
        onMouseDown={stopOverlayClick}
      >
        <button
          type="button"
          className="map-chip"
          disabled={locating}
          aria-label={t.monitoring.myLocation}
          onClick={() => void handleMyLocation()}
        >
          {locating ? <Loader2 size={14} className="spin" /> : <LocateFixed size={14} />}
          {locating ? t.monitoring.locating : t.monitoring.myLocation}
        </button>

        <button
          type="button"
          className="map-chip"
          onClick={() => {
            setTileFailed(false);
            setShowTiles((prev) => !prev);
          }}
        >
          <Layers size={14} />
          {showTiles ? t.monitoring.toggleGrid : t.monitoring.toggleStreet}
        </button>

        <button
          type="button"
          className="map-chip"
          disabled={!points.length}
          aria-label="Fit safe zone to view"
          onClick={() => setFrameCount((count) => count + 1)}
        >
          <Crosshair size={14} />
          {t.zones.fitZone}
        </button>
      </div>

      {geoError && (
        <div className="map-status-toast map-status-toast-error" role="status">
          <span>{geoError}</span>
          <button
            type="button"
            className="map-search-clear"
            aria-label={t.common.close}
            onClick={() => setGeoError('')}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {tileFailed && !showTiles && (
        <div className="map-status-toast">Street map tiles unavailable.</div>
      )}
    </div>
  );
}
