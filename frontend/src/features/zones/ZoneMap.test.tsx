import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import type {SafeZoneFormInput} from '../../types/clms';
import ZoneMap from './ZoneMap';

const sampleInput: SafeZoneFormInput = {
  name: 'School',
  geometry: {
    type: 'circle',
    center: {latitude: 10.772, longitude: 106.658},
    radiusMeters: 300,
  },
};

describe('ZoneMap', () => {
  it('renders preview geometry and emits geographic coordinates on map click', () => {
    const onPoint = vi.fn();
    const {container, rerender} = render(
      <ZoneMap
        input={sampleInput}
        points={[{latitude: 10.772, longitude: 106.658}]}
        onPoint={onPoint}
        disabled={false}
      />,
    );

    expect(container.querySelectorAll('.leaflet-overlay-pane path')).toHaveLength(2);
    expect(container.querySelectorAll('img.leaflet-tile')).toHaveLength(0);

    fireEvent.click(container.querySelector('.leaflet-container')!, {
      clientX: 100,
      clientY: 100,
    });
    expect(onPoint).toHaveBeenCalledOnce();
    expect(Number.isFinite(onPoint.mock.calls[0][0].latitude)).toBe(true);

    onPoint.mockClear();
    rerender(<ZoneMap input={sampleInput} points={[]} onPoint={onPoint} disabled />);
    fireEvent.click(container.querySelector('.leaflet-container')!, {
      clientX: 100,
      clientY: 100,
    });
    expect(onPoint).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', {name: 'Fit safe zone to view'}).hasAttribute('disabled'),
    ).toBe(true);
  });
});
