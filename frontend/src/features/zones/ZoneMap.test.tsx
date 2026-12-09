import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

  it('centers circle zone using browser My location and coordinate search', async () => {
    const user = userEvent.setup();
    const onPoint = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success: PositionCallback) =>
          success({
            coords: {
              latitude: 10.7765,
              longitude: 106.7009,
              accuracy: 12,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
            },
            timestamp: Date.now(),
          } as GeolocationPosition),
        ),
      },
    });

    render(
      <ZoneMap
        input={sampleInput}
        points={[{latitude: 10.772, longitude: 106.658}]}
        onPoint={onPoint}
        disabled={false}
        mode="circle"
      />,
    );

    await user.click(screen.getByRole('button', {name: 'My location'}));
    await waitFor(() =>
      expect(onPoint).toHaveBeenCalledWith({latitude: 10.7765, longitude: 106.7009}),
    );

    const searchInput = screen.getByRole('textbox', {
      name: 'Search address, school, or coordinates',
    });
    await user.type(searchInput, '10.7626, 106.6822{enter}');
    await waitFor(() =>
      expect(onPoint).toHaveBeenCalledWith({latitude: 10.7626, longitude: 106.6822}),
    );
  });
});
