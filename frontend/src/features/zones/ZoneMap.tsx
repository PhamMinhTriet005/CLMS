import {useEffect, useRef, useState} from 'react';
import {Crosshair, Layers} from 'lucide-react';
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
import type {Coordinate, SafeZoneFormInput} from '../../types/clms';

const toLatLng = (coord: Coordinate): [number, number] => [coord.latitude, coord.longitude];

function PlacementController({
  onPoint,
  input,
  points,
  frameCount,
}: {
  onPoint: (coord: Coordinate) => void;
  input: SafeZoneFormInput | null;
  points: Coordinate[];
  frameCount: number;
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
}

/**
 * Interactive Leaflet safe-zone editor supporting click-to-place centers/vertices
 * and explicit bounding-box reframing.
 */
export default function ZoneMap({
  input,
  points,
  onPoint,
  disabled,
  defaultTiles = false,
}: ZoneMapProps) {
  const [showTiles, setShowTiles] = useState(defaultTiles);
  const [tileFailed, setTileFailed] = useState(false);
  const [frameCount, setFrameCount] = useState(0);
  const [initialCenter] = useState<[number, number]>(() =>
    points[0] ? toLatLng(points[0]) : [10.7721, 106.6578],
  );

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
          onPoint={(coord) => {
            if (!disabled) {
              onPoint(coord);
            }
          }}
        />
      </MapContainer>

      <div className="map-overlay-controls">
        <button
          type="button"
          className="map-chip"
          onClick={() => {
            setTileFailed(false);
            setShowTiles((prev) => !prev);
          }}
        >
          <Layers size={14} />
          {showTiles ? 'Grid' : 'Street map'}
        </button>

        <button
          type="button"
          className="map-chip"
          disabled={!points.length}
          aria-label="Fit safe zone to view"
          onClick={() => setFrameCount((count) => count + 1)}
        >
          <Crosshair size={14} />
          Fit zone
        </button>
      </div>

      {tileFailed && !showTiles && (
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
          Street map tiles unavailable.
        </div>
      )}
    </div>
  );
}
