import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it, vi} from 'vitest';
import {I18nProvider} from '../../i18n/I18nContext';
import type {ClmsContextValue} from '../../app/ClmsProvider';
import {AlertsPage} from './AlertsPage';

const mockAcknowledge = vi.fn(async () => undefined);
const mockResolve = vi.fn(async () => undefined);

vi.mock('../../app/ClmsProvider', () => ({
  useClms: (): Partial<ClmsContextValue> => ({
    childrenList: [
      {
        childId: 'child-1',
        fullName: 'Minh An',
        birthDate: null,
        childStatus: 'ACTIVE',
        createdAt: '2026-12-09T10:00:00Z',
        updatedAt: '2026-12-09T10:00:00Z',
      },
    ],
    allDevices: [],
    alerts: [
      {
        alertId: 'alert-sos',
        childId: 'child-1',
        deviceId: 'dev-1',
        zoneId: null,
        alertType: 'SOS',
        alertStatus: 'OPEN',
        occurredAt: '2026-12-09T10:05:00Z',
        details: {latitude: 10.7721, longitude: 106.6578},
      },
      {
        alertId: 'alert-exit',
        childId: 'child-1',
        deviceId: 'dev-1',
        zoneId: 'zone-1',
        alertType: 'ZONE_EXIT',
        alertStatus: 'RESOLVED',
        occurredAt: '2026-12-09T09:05:00Z',
        details: null,
      },
    ],
    acknowledgeAlert: mockAcknowledge,
    resolveAlert: mockResolve,
  }),
}));

describe('AlertsPage', () => {
  it('filters alerts by status and triggers acknowledge/resolve actions', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <MemoryRouter initialEntries={['/alerts']}>
          <AlertsPage />
        </MemoryRouter>
      </I18nProvider>,
    );

    expect(screen.getByText(/SOS · Minh An/)).toBeTruthy();
    expect(screen.getByText(/ZONE_EXIT · Minh An/)).toBeTruthy();

    await user.click(screen.getByRole('button', {name: 'Open'}));
    expect(screen.queryByText(/ZONE_EXIT · Minh An/)).toBeNull();

    await user.click(screen.getByRole('button', {name: 'Details'}));
    await user.click(screen.getByRole('button', {name: 'Acknowledge'}));
    expect(mockAcknowledge).toHaveBeenCalledWith('alert-sos');

    await user.click(screen.getByRole('button', {name: 'Mark resolved'}));
    expect(mockResolve).toHaveBeenCalledWith('alert-sos');
  });
});
