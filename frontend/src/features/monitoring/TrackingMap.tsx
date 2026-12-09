import {useEffect, useState} from 'react';
import {Crosshair, Layers, Loader2, LocateFixed, X} from 'lucide-react';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Polygon,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvent,
} from 'react-leaflet';
import {
  MapSearchControl,
  requestCurrentPosition,
  type GeolocationFix,
} from '../../components/MapSearchControl';
import {useOptionalI18n} from '../../i18n/I18nContext';
import type {Coordinate, LocationPoint, SafeZone} from '../../types/clms';
import {formatTime} from './freshness';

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

function MapAutoFollow({
  position,
  follow,
  flyTarget,
  onUserPan,
}: {
  position: Coordinate | null;
  follow: boolean;
  flyTarget: FlyTarget | null;
  onUserPan: () => void;
}) {
  const map = useMap();
  useMapEvent('dragstart', onUserPan);

  useEffect(() => {
    if (position && follow) {
      map.setView(toLatLng(position), map.getZoom(), {animate: false});
    }
  }, [map, position, follow]);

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

interface TrackingMapProps {
  childName: string;
  location: LocationPoint | null;
  activeZone: SafeZone | null;
  trail: Coordinate[];
  isFresh: boolean;
  geofenceStatus: string;
}

/**
 * Interactive Leaflet monitoring map displaying OpenStreetMap tiles (with
 * graceful coordinate-grid fallback), active safe zone, place search, and
 * parent geolocation.
 */
export default function TrackingMap({
  childName,
  location,
  activeZone,
  trail,
  isFresh,
  geofenceStatus,
}: TrackingMapProps) {
  const {t} = useOptionalI18n();
  const [follow, setFollow] = useState(true);
  const [showTiles, setShowTiles] = useState(true);
  const [tileError, setTileError] = useState(false);
  const [flyTarget, setFlyTarget] = useState<FlyTarget | null>(null);
  const [userFix, setUserFix] = useState<GeolocationFix | null>(null);
  const [searchPin, setSearchPin] = useState<SearchPin | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const currentCoord = location
    ? {latitude: location.latitude, longitude: location.longitude}
    : null;

  const fallbackCenter: [number, number] =
    activeZone?.circle
      ? toLatLng(activeZone.circle.center)
      : activeZone?.vertices?.[0]
        ? toLatLng(activeZone.vertices[0])
        : [10.7721, 106.6578];

  const zoneColor = geofenceStatus === 'OUTSIDE' ? '#D81445' : '#1488D8';
  const markerColor = !isFresh ? '#64748B' : geofenceStatus === 'OUTSIDE' ? '#D81445' : '#15803D';

  const tileUrl =
    (import.meta.env.VITE_TILE_URL as string | undefined) ||
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution =
    (import.meta.env.VITE_TILE_ATTRIBUTION as string | undefined) ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  async function handleMyLocation() {
    setGeoError('');
    setLocating(true);
    try {
      const fix = await requestCurrentPosition();
      setUserFix(fix);
      setFollow(false);
      setFlyTarget({coord: fix.coord, zoom: 16, nonce: Date.now()});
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

  return (
    <div className="leaflet-frame">
      <MapContainer
        center={currentCoord ? toLatLng(currentCoord) : fallbackCenter}
        zoom={16}
        scrollWheelZoom
        aria-label={`Map for ${childName}`}
      >
        {showTiles && (
          <TileLayer
            url={tileUrl}
            attribution={attribution}
            maxZoom={19}
            eventHandlers={{
              tileerror: () => {
                setTileError(true);
                setShowTiles(false);
              },
            }}
          />
        )}

        {activeZone?.zoneType === 'CIRCLE' && activeZone.circle && (
          <Circle
            center={toLatLng(activeZone.circle.center)}
            radius={activeZone.circle.radiusMeters}
            pathOptions={{
              color: zoneColor,
              fillColor: zoneColor,
              fillOpacity: 0.12,
              dashArray: '6 5',
              weight: 2,
            }}
          >
            <Tooltip>{activeZone.zoneName}</Tooltip>
          </Circle>
        )}

        {activeZone?.zoneType === 'POLYGON' && activeZone.vertices && (
          <Polygon
            positions={activeZone.vertices.map(toLatLng)}
            pathOptions={{
              color: zoneColor,
              fillColor: zoneColor,
              fillOpacity: 0.12,
              dashArray: '6 5',
              weight: 2,
            }}
          >
            <Tooltip>{activeZone.zoneName}</Tooltip>
          </Polygon>
        )}

        {trail.length > 1 && (
          <Polyline
            positions={trail.map(toLatLng)}
            pathOptions={{color: '#1488D8', weight: 3, opacity: 0.65}}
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

        {location && currentCoord && (
          <>
            <Circle
              center={toLatLng(currentCoord)}
              radius={location.accuracyMeters}
              pathOptions={{color: markerColor, weight: 1, fillOpacity: 0.12}}
            />
            <CircleMarker
              center={toLatLng(currentCoord)}
              radius={11}
              pathOptions={{
                color: '#FFFFFF',
                fillColor: markerColor,
                fillOpacity: 1,
                weight: 3,
              }}
            >
              <Tooltip direction="top" permanent>
                {childName} · {isFresh ? 'Live' : 'Last known'} · {formatTime(location.timestamp)}
              </Tooltip>
            </CircleMarker>
          </>
        )}

        <MapAutoFollow
          position={currentCoord}
          follow={follow}
          flyTarget={flyTarget}
          onUserPan={() => setFollow(false)}
        />
      </MapContainer>

      <MapSearchControl
        biasCenter={currentCoord ?? userFix?.coord ?? null}
        onSelect={(item) => {
          const coord = {latitude: item.latitude, longitude: item.longitude};
          setGeoError('');
          setFollow(false);
          setSearchPin({coord, label: item.shortName});
          setFlyTarget({coord, zoom: 16, nonce: Date.now()});
        }}
      />

      <div className="map-overlay-controls">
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
            setTileError(false);
            setShowTiles((prev) => !prev);
          }}
        >
          <Layers size={14} />
          {showTiles ? t.monitoring.toggleGrid : t.monitoring.toggleStreet}
        </button>

        <button
          type="button"
          className="map-chip"
          disabled={!currentCoord}
          onClick={() => {
            if (currentCoord) {
              setFlyTarget({coord: currentCoord, zoom: 16, nonce: Date.now()});
            }
            setFollow(true);
          }}
        >
          <Crosshair size={14} />
          {t.monitoring.recenter}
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

      {tileError && !showTiles && (
        <div className="map-status-toast">
          Street map tiles unavailable; showing coordinate grid.
        </div>
      )}
    </div>
  );
}
