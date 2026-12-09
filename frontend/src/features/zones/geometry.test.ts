import { describe, expect, it } from 'vitest';
import type { SafeZone, SafeZoneInput } from '../../../contracts';
import { classifyMembership, draftInput, validateZone, zoneDraft } from './geometry';
const circle: SafeZoneInput={name:'Home',geometry:{type:'circle',center:{latitude:0,longitude:0},radiusMeters:100}};
const polygon: SafeZoneInput={name:'School',geometry:{type:'polygon',vertices:[{latitude:10,longitude:106},{latitude:10.01,longitude:106},{latitude:10.01,longitude:106.01},{latitude:10,longitude:106.01}]}};
describe('safe-zone geometry',()=>{
  it('accepts zero coordinates and the radius boundaries',()=>{
    expect(validateZone(circle)).toEqual({});
    for(const radiusMeters of [10,5000]){expect(validateZone({...circle,geometry:{...circle.geometry,type:'circle',center:{latitude:0,longitude:0},radiusMeters}})).toEqual({});}
  });
  it.each([0,-1,9,5001,NaN,Infinity])('rejects invalid radius %s',radiusMeters=>expect(validateZone({...circle,geometry:{type:'circle',center:{latitude:0,longitude:0},radiusMeters}})).toHaveProperty('radius'));
  it('rejects blank coordinates rather than coercing them to zero',()=>{const draft=zoneDraft(null);draft.name='Test';draft.latitude='';expect(validateZone(draftInput(draft))).toHaveProperty('center');});
  it('checks name and coordinate limits',()=>{
    expect(validateZone({...circle,name:' '})).toHaveProperty('name');
    expect(validateZone({...circle,name:'x'.repeat(81)})).toHaveProperty('name');
    expect(validateZone({...circle,geometry:{type:'circle',center:{latitude:91,longitude:181},radiusMeters:100}})).toHaveProperty('center');
  });
  it('accepts a valid quadrilateral and a concave quadrilateral',()=>{
    expect(validateZone(polygon)).toEqual({});
    expect(validateZone({name:'Concave',geometry:{type:'polygon',vertices:[{latitude:0,longitude:0},{latitude:0,longitude:.02},{latitude:.005,longitude:.005},{latitude:.02,longitude:0}]}})).toEqual({});
  });
  it('rejects duplicate, incomplete and crossing vertices',()=>{
    if(polygon.geometry.type!=='polygon'){throw Error();}const p=polygon.geometry.vertices;
    expect(validateZone({...polygon,geometry:{type:'polygon',vertices:[p[0],p[1],p[0],p[3]]}})).toHaveProperty('vertices');
    expect(validateZone({name:'Bad',geometry:{type:'polygon',vertices:p.slice(0,3)}})).toHaveProperty('vertices');
    expect(validateZone({...polygon,geometry:{type:'polygon',vertices:[p[0],p[2],p[1],p[3]]}})).toHaveProperty('vertices');
  });
  it('rejects a zero-area polygon',()=>expect(validateZone({name:'Line',geometry:{type:'polygon',vertices:[{latitude:0,longitude:0},{latitude:1,longitude:1},{latitude:2,longitude:2},{latitude:3,longitude:3}]}})).toHaveProperty('vertices'));
  it('treats uncertain accuracy and the boundary as unknown in the classifier',()=>{
    const zone:SafeZone={...circle,id:'z',childId:'c',revision:1,updatedAt:new Date().toISOString()};
    expect(classifyMembership(zone,{latitude:0,longitude:0},5)).toBe('inside');
    expect(classifyMembership(zone,{latitude:1,longitude:1},5)).toBe('outside');
    expect(classifyMembership(zone,{latitude:0,longitude:0},null)).toBe('unknown');
    expect(classifyMembership(zone,{latitude:0,longitude:0.00089932},5)).toBe('unknown');
  });
  it('handles a small polygon crossing the antimeridian',()=>{
    const input:SafeZoneInput={name:'Dateline',geometry:{type:'polygon',vertices:[{latitude:1,longitude:179.99},{latitude:1.01,longitude:179.99},{latitude:1.01,longitude:-179.99},{latitude:1,longitude:-179.99}]}};
    expect(validateZone(input)).toEqual({});
    expect(classifyMembership({...input,id:'z',childId:'c',revision:1,updatedAt:''},{latitude:1.005,longitude:180},1)).toBe('inside');
  });
});
