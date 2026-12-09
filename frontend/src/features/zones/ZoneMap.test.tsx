import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ZoneMap from './ZoneMap';
import type { SafeZoneInput } from '../../../contracts';
const input:SafeZoneInput={name:'School',geometry:{type:'circle',center:{latitude:10.772,longitude:106.658},radiusMeters:300}};
describe('zone placement map',()=>{
  it('renders the preview and emits real geographic coordinates on a map click',()=>{
    const onPoint=vi.fn();const {container,rerender}=render(<ZoneMap input={input} points={[{latitude:10.772,longitude:106.658}]} onPoint={onPoint} disabled={false}/>);
    expect(container.querySelectorAll('.leaflet-overlay-pane path')).toHaveLength(2);expect(container.querySelectorAll('img.leaflet-tile')).toHaveLength(0);
    fireEvent.click(container.querySelector('.leaflet-container')!,{clientX:100,clientY:100});expect(onPoint).toHaveBeenCalledOnce();expect(Number.isFinite(onPoint.mock.calls[0][0].latitude)).toBe(true);
    onPoint.mockClear();rerender(<ZoneMap input={input} points={[]} onPoint={onPoint} disabled/>);fireEvent.click(container.querySelector('.leaflet-container')!,{clientX:100,clientY:100});expect(onPoint).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'Vừa khung vùng an toàn'}).hasAttribute('disabled')).toBe(true);
  });
});
