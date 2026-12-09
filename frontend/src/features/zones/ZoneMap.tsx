import { useEffect, useState } from 'react';
import { circle, latLngBounds } from 'leaflet';
import { Circle, CircleMarker, MapContainer, Polygon, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import type { Coordinate, SafeZoneInput } from '../../../contracts';
import {Crosshair} from 'lucide-react';
const pair = (p: Coordinate): [number, number] => [p.latitude, p.longitude];
function Placement({ onPoint, input, points, frame }: { onPoint: (p: Coordinate) => void; input: SafeZoneInput|null; points: Coordinate[]; frame: number }) {
  const map = useMap();
  useMapEvents({ click: e => onPoint({latitude:e.latlng.lat,longitude:((e.latlng.lng+540)%360)-180}) });
  useEffect(() => {
    if (!frame) {return;}
    if(input?.geometry.type==='circle') {map.fitBounds(circle(pair(input.geometry.center),{radius:input.geometry.radiusMeters}).getBounds(),{padding:[35,35],maxZoom:17});}
    else if(points.length) {map.fitBounds(latLngBounds(points.map(pair)),{padding:[35,35],maxZoom:17});}
    // Framing is explicit. Typing coordinates does not move the viewport.
  },[frame,map]);
  useEffect(()=>{const observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(map.getContainer());return()=>observer.disconnect();},[map]);
  return null;
}
export default function ZoneMap({input,points,onPoint,disabled}:{input:SafeZoneInput|null;points:Coordinate[];onPoint:(p:Coordinate)=>void;disabled:boolean}){
  const [tiles,setTiles]=useState(false),[failed,setFailed]=useState(false),[frame,setFrame]=useState(0);
  const [initial]=useState<[number,number]>(()=>points[0]?pair(points[0]):[10.772,106.658]);
  return <><div className="leaflet-frame"><MapContainer center={initial} zoom={16} scrollWheelZoom={false} className="tracking-map zone-map" aria-label="Bản đồ xem trước vùng an toàn">
    {tiles&&<TileLayer url={import.meta.env.VITE_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png'} attribution={import.meta.env.VITE_TILE_ATTRIBUTION||'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'} eventHandlers={{tileerror:()=>{setFailed(true);setTiles(false);}}}/>}
    {input?.geometry.type==='circle'&&<Circle center={pair(input.geometry.center)} radius={input.geometry.radiusMeters} pathOptions={{color:'#087c78',fillOpacity:.12}}/>}
    {input?.geometry.type==='polygon'&&<Polygon positions={input.geometry.vertices.map(pair)} pathOptions={{color:'#087c78',fillOpacity:.12}}/>}
    {points.map((p,i)=><CircleMarker key={i} center={pair(p)} radius={7} pathOptions={{color:'#fff',fillColor:'#087c78',fillOpacity:1,weight:2}}><Tooltip permanent direction="top">{input?.geometry.type==='circle'?'Tâm':points.length===4?'ABCD'[i]:`Điểm ${i+1}`}</Tooltip></CircleMarker>)}
    <Placement input={input} points={points} frame={frame} onPoint={p=>{if(!disabled){onPoint(p);}}}/>
  </MapContainer><button className="icon-button recenter" type="button" onClick={()=>setFrame(n=>n+1)} disabled={!points.length} aria-label="Vừa khung vùng an toàn"><Crosshair size={16} /></button><div className="map-label">Xem trước vùng an toàn</div>{!tiles&&<div className="map-background-note">{failed?'Không tải được bản đồ nền.':'Lưới tọa độ'}<button type="button" onClick={()=>{setFailed(false);setTiles(true);}}>Tải bản đồ đường phố</button></div>}</div><p className="tile-disclosure">Có thể nhập tọa độ bằng số để thiết lập vùng bằng bàn phím.</p></>;
}
