import type { Coordinate, SafeZone, SafeZoneInput } from '../../../contracts';
export interface ZoneDraft { name: string; type: 'circle' | 'polygon'; latitude: string; longitude: string; radius: string; vertices: [string, string][] }
export type ValidationErrors = Record<string, string>;
type Point = [number, number];
const EPS = 1e-12, RAD = Math.PI / 180, EARTH = 6371008.8;
const delta = (x: number) => ((x + 540) % 360) - 180;
const valid = (p: Coordinate | null | undefined): p is Coordinate => !!p && Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90 && Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180;
const plane = (p: Coordinate, origin: Coordinate): Point => [delta(p.longitude - origin.longitude), p.latitude - origin.latitude];
const cross = (a: Point, b: Point, c: Point) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const on = (p: Point, a: Point, b: Point) => Math.abs(cross(a,b,p)) <= EPS && p[0] >= Math.min(a[0],b[0])-EPS && p[0] <= Math.max(a[0],b[0])+EPS && p[1] >= Math.min(a[1],b[1])-EPS && p[1] <= Math.max(a[1],b[1])+EPS;
const intersects = (a: Point,b: Point,c: Point,d: Point) => cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0 || on(c,a,b)||on(d,a,b)||on(a,c,d)||on(b,c,d);
export function validateZone(value: unknown): ValidationErrors {
  const errors: ValidationErrors = {}, input = value as SafeZoneInput | null;
  if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 80) {errors.name = 'Tên vùng phải có từ 1 đến 80 ký tự.';}
  const g = input?.geometry;
  if (!g || !['circle','polygon'].includes(g.type)) {return {...errors, geometry: 'Chọn kiểu vùng hợp lệ.'};}
  if (g.type === 'circle') {
    if (!valid(g.center)) {errors.center = 'Vĩ độ phải từ −90 đến 90; kinh độ từ −180 đến 180.';}
    if (!Number.isFinite(g.radiusMeters) || g.radiusMeters < 10 || g.radiusMeters > 5000) {errors.radius = 'Bán kính phải từ 10 đến 5.000 mét.';}
  } else if (!Array.isArray(g.vertices) || g.vertices.length !== 4 || !g.vertices.every(valid)) {errors.vertices = 'Nhập đủ bốn đỉnh với tọa độ hợp lệ.';}
  else {
    const p = g.vertices.map(v=>plane(v,g.vertices[0]));
    if (p.some((v,i)=>p.some((w,j)=>i!==j && Math.abs(v[0]-w[0])<EPS && Math.abs(v[1]-w[1])<EPS))) {errors.vertices='Bốn đỉnh phải khác nhau.';}
    else if (Math.max(...p.map(v=>v[0]))-Math.min(...p.map(v=>v[0]))>=180) {errors.vertices='Chọn một vùng địa phương, không bao quanh nửa Trái Đất.';}
    else if (intersects(p[0],p[1],p[2],p[3]) || intersects(p[1],p[2],p[3],p[0])) {errors.vertices='Các cạnh không được cắt hoặc chạm nhau ngoài đỉnh chung.';}
    else if (Math.abs(p.reduce((s,v,i)=>s+v[0]*p[(i+1)%4][1]-p[(i+1)%4][0]*v[1],0))<=EPS) {errors.vertices='Vùng phải có diện tích lớn hơn 0.';}
  }
  return errors;
}
export function zoneDraft(zone: SafeZone|null, position?: Coordinate): ZoneDraft {
  const c=zone?.geometry.type==='circle'?zone.geometry.center:position??{latitude:10.772,longitude:106.658};
  return {name:zone?.name??'',type:zone?.geometry.type??'circle',latitude:String(c.latitude),longitude:String(c.longitude),radius:zone?.geometry.type==='circle'?String(zone.geometry.radiusMeters):'300',vertices:zone?.geometry.type==='polygon'?zone.geometry.vertices.map(v=>[String(v.latitude),String(v.longitude)]):Array.from({length:4},()=>['',''])};
}
const number=(s:string)=>s.trim()===''?NaN:Number(s);
export function draftInput(d:ZoneDraft):SafeZoneInput {
  return {name:d.name.trim(),geometry:d.type==='circle'?{type:'circle',center:{latitude:number(d.latitude),longitude:number(d.longitude)},radiusMeters:number(d.radius)}:{type:'polygon',vertices:d.vertices.map(v=>({latitude:number(v[0]),longitude:number(v[1])})) as [Coordinate,Coordinate,Coordinate,Coordinate]}};
}
export function draftCoordinates(d:ZoneDraft):Coordinate[] {return (d.type==='circle'?[{latitude:number(d.latitude),longitude:number(d.longitude)}]:d.vertices.map(v=>({latitude:number(v[0]),longitude:number(v[1])}))).filter(valid);}
/** Local geometry preview only. Authoritative containment belongs to the backend. */
export function classifyMembership(zone:SafeZone,p:Coordinate,accuracy:number|null):'inside'|'outside'|'unknown' {
  if (!valid(p)||accuracy===null||!Number.isFinite(accuracy)||accuracy<0||Object.keys(validateZone(zone)).length){return 'unknown';}
  const g=zone.geometry;
  if(g.type==='circle'){
    const a=g.center, lat=(p.latitude-a.latitude)*RAD,lon=delta(p.longitude-a.longitude)*RAD;
    const h=Math.sin(lat/2)**2+Math.cos(a.latitude*RAD)*Math.cos(p.latitude*RAD)*Math.sin(lon/2)**2;
    const offset=2*EARTH*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))))-g.radiusMeters;
    return Math.abs(offset)<=accuracy?'unknown':offset<0?'inside':'outside';
  }
  const points=g.vertices.map(v=>plane(v,p));let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[j],b=points[i];
    if((a[1]>0)!==(b[1]>0)&&0<(b[0]-a[0])*(-a[1])/(b[1]-a[1])+a[0]){inside=!inside;}
    const x=a[0]*RAD*EARTH*Math.cos(p.latitude*RAD),y=a[1]*RAD*EARTH,dx=(b[0]-a[0])*RAD*EARTH*Math.cos(p.latitude*RAD),dy=(b[1]-a[1])*RAD*EARTH;
    const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
    if(Math.hypot(x+t*dx,y+t*dy)<=accuracy){return 'unknown';}
  }
  return inside?'inside':'outside';
}
