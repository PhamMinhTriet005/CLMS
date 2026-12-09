import {useEffect} from 'react';
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import {latLngBounds} from 'leaflet';
import type {LocationPoint} from '../../types/clms';
import {formatTime} from '../monitoring/freshness';

function FitRoute({points}: {points: LocationPoint[]}) {
  const map = useMap();

  useEffect(() => {
    if (!points.length) {
      return;
    }
    const coords = points.map((pt) => [pt.latitude, pt.longitude] as [number, number]);
    if (coords.length === 1) {
      map.setView(coords[0], 16, {animate: false});
    } else {
      map.fitBounds(latLngBounds(coords), {padding: [36, 36], maxZoom: 17});
    }
  }, [map, points]);

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return null;
}

/** Leaflet route replay map rendering historical movement paths from MongoDB Atlas. */
export default function HistoryMap({
  points,
  activeIndex,
}: {
  points: LocationPoint[];
  activeIndex: number;
}) {
  const ordered = [...points].reverse();
  const activePoint = ordered[activeIndex] ?? ordered[ordered.length - 1] ?? null;
  const center: [number, number] = activePoint
    ? [activePoint.latitude, activePoint.longitude]
    : [10.7721, 106.6578];

  const tileUrl =
    (import.meta.env.VITE_TILE_URL as string | undefined) ||
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution =
    (import.meta.env.VITE_TILE_ATTRIBUTION as string | undefined) ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  return (
    <div className="leaflet-frame">
      <MapContainer center={center} zoom={15} scrollWheelZoom aria-label="Location history map">
        <TileLayer url={tileUrl} attribution={attribution} maxZoom={19} />
        {ordered.length > 1 && (
          <Polyline
            positions={ordered.map((pt) => [pt.latitude, pt.longitude])}
            pathOptions={{color: '#1488D8', weight: 4, opacity: 0.75}}
          />
        )}
        {activePoint && (
          <CircleMarker
            center={[activePoint.latitude, activePoint.longitude]}
            radius={10}
            pathOptions={{color: '#FFFFFF', fillColor: '#D81445', fillOpacity: 1, weight: 3}}
          >
            <Tooltip permanent direction="top">
              {formatTime(activePoint.timestamp)}
            </Tooltip>
          </CircleMarker>
        )}
        <FitRoute points={ordered} />
      </MapContainer>
    </div>
  );
}
