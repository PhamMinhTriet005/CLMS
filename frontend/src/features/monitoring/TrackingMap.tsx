import { useEffect, useState } from 'react';
import { Circle, CircleMarker, MapContainer, Polygon, TileLayer, Tooltip, useMap, useMapEvent } from 'react-leaflet';
import type { Coordinate, MonitoringSnapshot } from '../../../contracts';
import { Icon } from '../../components/Icon';
import { formatTime } from './presentation';

const pair = (p: Coordinate): [number, number] => [p.latitude, p.longitude];
function Follow({ position, follow, onPan }: { position: Coordinate | null; follow: boolean; onPan: () => void }) {
  const map = useMap();
  useMapEvent('dragstart', onPan);
  useEffect(() => { if (position && follow) map.setView(pair(position), map.getZoom(), { animate: false }); }, [map, position, follow]);
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer()); return () => observer.disconnect();
  }, [map]);
  return null;
}

export default function TrackingMap({ snapshot, live }: { snapshot: MonitoringSnapshot; live: boolean }) {
  const [follow, setFollow] = useState(true);
  const [tiles, setTiles] = useState(false);
  const [tileError, setTileError] = useState(false);
  const location = snapshot.location;
  const zone = snapshot.activeZone;
  const fallback = zone?.geometry.type === 'circle' ? pair(zone.geometry.center) : [10.772, 106.658] as [number, number];
  const tileUrl = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution = import.meta.env.VITE_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
  return <>
    <div className="leaflet-frame">
      <MapContainer center={location ? pair(location.position) : fallback} zoom={16} scrollWheelZoom={false} className="tracking-map" aria-label={`Bản đồ của ${snapshot.child.displayName}`}>
        {tiles && <TileLayer url={tileUrl} attribution={attribution} maxZoom={19} eventHandlers={{ tileerror: () => { setTileError(true); setTiles(false); } }} />}
        {zone?.geometry.type === 'circle' && <Circle center={pair(zone.geometry.center)} radius={zone.geometry.radiusMeters} pathOptions={{ color: '#087c78', fillOpacity: .1, dashArray: '7 5', weight: 2 }}><Tooltip>{zone.name}</Tooltip></Circle>}
        {zone?.geometry.type === 'polygon' && <Polygon positions={zone.geometry.vertices.map(pair)} pathOptions={{ color: '#087c78', fillOpacity: .1, dashArray: '7 5', weight: 2 }}><Tooltip>{zone.name}</Tooltip></Polygon>}
        {location && <>
          {location.accuracyMeters !== null && <Circle center={pair(location.position)} radius={location.accuracyMeters} pathOptions={{ color: live ? '#087c78' : '#71818a', weight: 1, fillOpacity: .12 }} />}
          <CircleMarker center={pair(location.position)} radius={12} pathOptions={{ color: '#fff', fillColor: live ? '#087c78' : '#71818a', fillOpacity: 1, weight: 3 }}>
            <Tooltip direction="top" permanent>{snapshot.child.displayName} · {live ? 'Vị trí mẫu mới' : 'Vị trí cuối'} · {formatTime(location.measuredAt)}</Tooltip>
          </CircleMarker>
        </>}
        <Follow position={location?.position ?? null} follow={follow} onPan={() => setFollow(false)} />
      </MapContainer>
      <div className="map-label"><span className="legend-zone" />{zone ? 'Vùng an toàn' : 'Chưa có vùng hợp lệ'}</div>
      <button className="icon-button recenter" onClick={() => setFollow(true)} disabled={!location} aria-label="Căn giữa vị trí của trẻ"><Icon name="target" /></button>
      {!location && <div className="map-empty">Chưa có điểm vị trí hợp lệ</div>}
      {!tiles && <div className="map-background-note">{tileError ? 'Không tải được bản đồ nền. Vị trí và cảnh báo vẫn được giữ.' : 'Lưới tọa độ · Vị trí mô phỏng'}<button onClick={() => { setTileError(false); setTiles(true); }}>Tải bản đồ đường phố</button></div>}
    </div>
    {!tiles && <p className="tile-disclosure">Bản đồ đường phố được tải từ {import.meta.env.VITE_TILE_URL ? 'nhà cung cấp được cấu hình' : 'OpenStreetMap'} khi bạn bật.</p>}
  </>;
}
