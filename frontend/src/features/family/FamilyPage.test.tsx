import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';
import type {ClmsContextValue} from '../../app/ClmsProvider';
import {I18nProvider} from '../../i18n/I18nContext';
import type {ClmsApiClient} from '../../services/apiClient';
import {FamilyPage} from './FamilyPage';

const mockUpdateChild = vi.fn(async () => ({
  childId: 'child-1',
  fullName: 'Minh An Updated',
  birthDate: null,
  childStatus: 'ACTIVE',
  accessRole: 'GUARDIAN',
  createdAt: '2026-12-09T10:00:00Z',
  updatedAt: '2026-12-09T10:00:00Z',
}));

const mockUpdateDevice = vi.fn(async () => ({
  deviceId: 'dev-unassigned',
  childId: 'child-1',
  childName: 'Minh An',
  deviceType: 'PHONE',
  deviceName: 'Pixel 8',
  deviceStatus: 'ACTIVE',
  registeredAt: '2026-12-09T10:00:00Z',
  lastSeenAt: null,
}));
const mockRefreshAll = vi.fn(async () => undefined);

vi.mock('../../app/ClmsProvider', () => ({
  useClms: (): Partial<ClmsContextValue> => ({
    api: {
      listEmergencyContacts: vi.fn(async () => []),
      listChildAccess: vi.fn(async () => []),
      updateChild: mockUpdateChild,
      updateDevice: mockUpdateDevice,
      revokeDeviceById: vi.fn(async () => ({message: 'Device revoked'})),
    } as unknown as ClmsApiClient,
    childrenList: [
      {
        childId: 'child-1',
        fullName: 'Minh An',
        birthDate: null,
        childStatus: 'ACTIVE',
        accessRole: 'GUARDIAN',
        createdAt: '2026-12-09T10:00:00Z',
        updatedAt: '2026-12-09T10:00:00Z',
      },
    ],
    invitations: [],
    allDevices: [
      {
        deviceId: 'dev-unassigned',
        childId: null,
        childName: null,
        deviceType: 'PHONE',
        deviceName: 'Pixel 8',
        deviceStatus: 'ACTIVE',
        registeredAt: '2026-12-09T10:00:00Z',
        lastSeenAt: null,
      },
    ],
    refreshAll: mockRefreshAll,
  }),
}));

describe('FamilyPage mobile-first child & device management', () => {
  it('removes Add child form, allows editing a child, and lets parent link devices', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <FamilyPage />
      </I18nProvider>,
    );

    expect(screen.queryByLabelText('Child full name')).toBeNull();
    expect(screen.queryByRole('button', {name: 'Add child'})).toBeNull();

    await user.click(screen.getByRole('button', {name: 'Edit Minh An'}));
    const nameInput = screen.getByLabelText('Edit child full name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Minh An Updated');
    await user.click(screen.getByRole('button', {name: 'Save Minh An'}));
    await waitFor(() =>
      expect(mockUpdateChild).toHaveBeenCalledWith('child-1', {
        fullName: 'Minh An Updated',
        birthDate: null,
      }),
    );

    await user.click(screen.getByRole('tab', {name: /Devices & Pairing/i}));
    expect(screen.getByText('How child & device registration works')).toBeTruthy();
    expect(screen.queryByLabelText('Unique device identifier / serial')).toBeNull();
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThanOrEqual(2);

    const childSelect = screen.getByLabelText('Assign child for Pixel 8');
    await user.selectOptions(childSelect, 'child-1');
    await user.click(screen.getByRole('button', {name: 'Link child'}));

    await waitFor(() =>
      expect(mockUpdateDevice).toHaveBeenCalledWith('dev-unassigned', {childId: 'child-1'}),
    );
    expect(mockRefreshAll).toHaveBeenCalled();
  });
});
