import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ profile: globalThis.__profile, logout: vi.fn() }) }));

import { hourText, setServerTime, setUnlock, storeStatus } from '../lib/storeHours.js';
import StartShift from './StartShift.jsx';
import StoreHours, { StoreHoursBar } from './StoreHours.jsx';

const at = (time) => Date.parse(`2026-12-14T${time}:00+08:00`);
const cashier = { id: 'c', role: 'cashier', full_name: 'Ana Reyes', cashier_hours: { open: 5, close: 24 } };
const show = () => render(<StoreHours><StoreHoursBar /><StartShift><p>The POS</p></StartShift></StoreHours>);
const go = async (time) => { vi.setSystemTime(at(time)); await act(async () => { vi.advanceTimersByTime(10_000); }); };
beforeEach(() => {
  vi.useFakeTimers({ now: at('02:00') });
  setServerTime(new Date().toISOString()); setUnlock(null);
  window.localStorage.clear(); apiMock.mockReset(); globalThis.__profile = cashier;
});
afterEach(() => vi.useRealTimers());

it('knows the hours of cashiers, and never locks the owner or an older backend', () => {
  expect(['04:59', '05:00', '23:59', '00:14', '00:15'].map((time) => storeStatus(cashier, at(time)))).toEqual(['locked', 'open', 'open', 'closing', 'locked']);
  expect(storeStatus({ ...cashier, role: 'owner' }, at('02:00'))).toBe('open');
  expect(storeStatus({ ...cashier, cashier_hours: undefined }, at('02:00'))).toBe('open');
  expect([hourText(5), hourText(24), hourText(24, 15), hourText(22), hourText(12)]).toEqual(['5:00 AM', '12:00 midnight', '12:15 AM', '10:00 PM', '12:00 noon']);
});

it('opens for the owner’s PIN without telling them about a new shift, then locks again', async () => {
  show();
  expect(screen.getByRole('heading', { name: 'The store is closed' })).toBeInTheDocument();
  expect(screen.queryByText('The POS')).not.toBeInTheDocument();
  apiMock.mockResolvedValue({ data: { token: 't', until: new Date(at('03:00')).toISOString() } });
  fireEvent.change(screen.getByLabelText('Owner’s PIN'), { target: { value: '2468' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open account' })));
  expect(apiMock).toHaveBeenCalledWith('/api/staff/unlock', { method: 'POST', body: { pin: '2468' } });
  expect(screen.getByText('The POS')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Lock now' })).toBeInTheDocument();
  await go('03:00');
  expect(screen.getByRole('heading', { name: 'The store is closed' })).toBeInTheDocument();
});

it('shows why the PIN was refused', async () => {
  show();
  apiMock.mockRejectedValue(new Error('That PIN is not correct.'));
  fireEvent.change(screen.getByLabelText('Owner’s PIN'), { target: { value: '1111' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open account' })));
  expect(screen.getByRole('alert')).toHaveTextContent('That PIN is not correct.');
});

it('asks to notify the owner at opening time, and gives time to finish at closing time', async () => {
  show();
  await go('05:00');
  expect(screen.getByRole('button', { name: 'Notify owner and start selling' })).toBeInTheDocument();
  await act(async () => { apiMock.mockResolvedValue({ data: { owner_notified: true, opening_recorded: true } }); fireEvent.click(screen.getByRole('button', { name: 'Notify owner and start selling' })); });
  vi.setSystemTime(at('00:05')); await act(async () => { vi.advanceTimersByTime(10_000); });
  expect(screen.getByText('The POS')).toBeInTheDocument();
  expect(screen.getByText(/Finish your last sale before 12:15 AM/)).toBeInTheDocument();
  await go('00:15');
  expect(screen.queryByText('The POS')).not.toBeInTheDocument();
});

it('goes by the server’s time when this device’s clock is wrong', () => {
  vi.setSystemTime(at('12:00'));
  setServerTime(new Date(at('02:00')).toISOString());
  show();
  expect(screen.getByRole('heading', { name: 'The store is closed' })).toBeInTheDocument();
});
