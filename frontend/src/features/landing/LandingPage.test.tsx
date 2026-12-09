import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it} from 'vitest';
import {AppRoot} from '../../app/App';

describe('LandingPage and Auth navigation', () => {
  it('renders editorial landing page in English, switches preview modes, and toggles to Vietnamese', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoot />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Real-time safety visibility for every school day\./i)).toBeTruthy();
    expect(screen.getAllByRole('link', {name: /Sign in/i}).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', {name: /Get started/i}).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', {name: 'Safe Zones'}));
    expect(screen.getByText('4-Point Polygon')).toBeTruthy();

    await user.click(screen.getByRole('button', {name: 'Priority Alerts'}));
    expect(screen.getByText('Outside Boundary')).toBeTruthy();

    await user.click(screen.getByRole('button', {name: 'VI'}));
    expect(screen.getByText(/Theo dõi an toàn cho trẻ theo thời gian thực\./i)).toBeTruthy();

    await user.click(screen.getByRole('button', {name: 'EN'}));
    expect(screen.getByText(/Real-time safety visibility for every school day\./i)).toBeTruthy();
  });

  it('validates matching password confirmation on Sign Up page', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/register']}>
        <AppRoot />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/Full name/i), 'Parent Demo');
    await user.type(screen.getByLabelText(/Username/i), 'parent.demo');
    await user.type(screen.getByLabelText(/^Password/i), 'StrongPass123!');
    await user.type(screen.getByLabelText(/Confirm password/i), 'Mismatch123!');
    await user.click(screen.getByRole('button', {name: /Create account/i}));

    expect(screen.getByRole('alert').textContent).toContain('Passwords do not match');
  });
});
