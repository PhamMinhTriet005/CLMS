import {useEffect, useState} from 'react';
import {Crosshair, Layers} from 'lucide-react';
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
import type {Coordinate, LocationPoint, SafeZone} from '../../types/clms';
import {useI18n} from '../../i18n/I18nContext';
import {formatTime} from './freshness';

const toLatLng = (coord: Coordinate): [number, number] => [coord.latitude, coord.longitude];

function MapAutoFollow({
  position,
  follow,
  onUserPan,
}: {
  position: Coordinate | null;
  follow: boolean;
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
 * graceful coordinate-grid fallback), active safe zone, accuracy ring, and trail.
 */
export default function TrackingMap({
  childName,
  location,
  activeZone,
  trail,
  isFresh,
  geofenceStatus,
}: TrackingMapProps) {
  const {t} = useI18n();
  const [follow, setFollow] = useState(true);
  const [showTiles, setShowTiles] = useState(true);
  const [tileError, setTileError] = useState(false);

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
          onUserPan={() => setFollow(false)}
        />
      </MapContainer>

      <div className="map-overlay-controls">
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
          onClick={() => setFollow(true)}
        >
          <Crosshair size={14} />
          {t.monitoring.recenter}
        </button>
      </div>

      {tileError && !showTiles && (
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            left: 12,
            zIndex: 10,
            padding: '6px 10px',
            borderRadius: 8,
            background: 'rgba(255, 255, 255, 0.94)',
            fontSize: '0.75rem',
            color: '#64748B',
          }}
        >
          Street map tiles unavailable; showing coordinate grid.
        </div>
      )}
    </div>
  );
}
