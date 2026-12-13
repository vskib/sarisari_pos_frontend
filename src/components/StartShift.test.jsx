import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ profile: globalThis.__profile }) }));

import { todayYmd } from '../lib/format.js';
import { useKeepShift } from '../lib/shift.js';
import StartShift from './StartShift.jsx';

let count = 0;
const show = () => render(<StartShift><p>The POS</p></StartShift>);
const startButton = () => screen.queryByRole('button', { name: 'Notify owner and start selling' });
const paths = () => apiMock.mock.calls.map(([path]) => path).filter((path) => path.startsWith('/api/shift'));
const reachDrawer = (drawer, rest) => apiMock.mockImplementation(async (path, options) => (
  path.startsWith('/api/cash-drawer') ? { data: drawer(options) } : rest ?? { data: { owner_notified: true } }));
const MISSING = { opening_recorded: false, opening_cash_centavos: 0, counted_cash_centavos: null };
beforeEach(() => {
  window.localStorage.clear(); apiMock.mockReset();
  window.localStorage.setItem('tindahan.opening-cash', todayYmd());   // recorded already, unless a test says otherwise
  apiMock.mockResolvedValue({ data: { started_at: '', owner_notified: true } });
  globalThis.__profile = { id: `cashier-${++count}`, role: 'cashier', full_name: 'Ana Reyes' };
});

it('asks a cashier to notify the owner before the POS opens, once a day', async () => {
  const first = show();
  expect(screen.queryByText('The POS')).not.toBeInTheDocument();
  expect(apiMock).not.toHaveBeenCalled();
  await userEvent.click(startButton());
  expect(screen.getByText('The POS')).toBeInTheDocument();
  expect(await screen.findByText('The owner was emailed that you started selling.')).toBeInTheDocument();
  expect(paths()).toEqual(['/api/shift']);
  first.unmount();
  show();
  expect(screen.getByText('The POS')).toBeInTheDocument();
  expect(apiMock).toHaveBeenCalledTimes(1);
});

it('asks again on another day', () => {
  window.localStorage.setItem(`tindahan.shift:${globalThis.__profile.id}`, JSON.stringify({ day: '2020-01-01', sent: true }));
  show();
  expect(startButton()).toBeInTheDocument();
});

it('opens the POS at once while the email is still being sent, and says when it was not sent', async () => {
  let answer;
  apiMock.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  show();
  await userEvent.click(startButton());
  expect(screen.getByText('The POS')).toBeInTheDocument();
  await act(async () => answer({ data: { owner_notified: false } }));
  expect(screen.getByRole('status')).toHaveTextContent('Please tell them yourself');
});

it('lets them sell without internet, then tells the owner the real start time later', async () => {
  apiMock.mockRejectedValueOnce(Object.assign(new Error('no internet'), { status: 0 }));
  show();
  await userEvent.click(startButton());
  expect(await screen.findByText(/will be emailed when it is back/)).toBeInTheDocument();
  expect(screen.getByText('The POS')).toBeInTheDocument();
  renderHook(() => useKeepShift(globalThis.__profile));
  await waitFor(() => expect(paths()).toEqual(['/api/shift', '/api/shift']));
  expect(apiMock.mock.calls[1][1].body).toEqual(apiMock.mock.calls[0][1].body);
  await act(async () => {});
  renderHook(() => useKeepShift(globalThis.__profile));
  await waitFor(() => expect(paths().at(-1)).toBe('/api/shift/seen'));
});

it('lets the owner straight in and never reports them as a cashier', () => {
  globalThis.__profile = { id: 'o', role: 'owner', full_name: 'Maria Cruz' };
  show();
  renderHook(() => useKeepShift(globalThis.__profile));
  expect(screen.getByText('The POS')).toBeInTheDocument();
  expect(apiMock).not.toHaveBeenCalled();
});

describe('opening cash', () => {
  beforeEach(() => window.localStorage.removeItem('tindahan.opening-cash'));
  const saved = () => apiMock.mock.calls.filter(([, options]) => options?.method === 'PUT').map(([, options]) => options.body);
  const box = () => screen.findByLabelText('Money in the drawer now (₱)');

  it('asks a cashier right after the owner is notified, counted by piece or by worth', async () => {
    reachDrawer(() => MISSING);
    show();
    expect(screen.queryByText(/How much change/)).not.toBeInTheDocument();
    await userEvent.click(startButton());
    expect(await box()).toBeInTheDocument();
    expect(screen.queryByText('The POS')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Count coins and bills' }));
    await userEvent.type(screen.getByLabelText('How many ₱1'), '250');
    await userEvent.type(screen.getByLabelText('Worth of ₱5, in pesos'), '300');
    expect(screen.getByLabelText('How many ₱5')).toHaveValue('60');
    await userEvent.click(screen.getByRole('button', { name: 'Add one ₱100' }));
    expect(await box()).toHaveValue('650.00');
    await userEvent.click(screen.getByRole('button', { name: 'Save and start selling' }));
    expect(await screen.findByText('The POS')).toBeInTheDocument();
    expect(saved()).toEqual([{ opening_cash_centavos: 65000 }]);
  });

  it('asks the owner too, and keeps a reminder after skipping', async () => {
    reachDrawer(() => MISSING);
    globalThis.__profile = { id: 'o2', role: 'owner', full_name: 'Maria Cruz' };
    const first = show();
    await userEvent.click(await screen.findByRole('button', { name: 'Skip for now' }));
    expect(screen.getByText('The POS')).toBeInTheDocument();
    first.unmount();
    show();
    expect(screen.getByText('The POS')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Enter opening cash' }));
    await userEvent.type(await box(), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save opening cash' }));
    await waitFor(() => expect(screen.queryByText(/opening cash is not recorded/)).not.toBeInTheDocument());
    expect(saved()).toEqual([{ opening_cash_centavos: 0 }]);
  });

  it.each([[{ opening_recorded: true, opening_cash_centavos: 0 }], [{ opening_cash_centavos: 50000 }], [{ ...MISSING, counted_cash_centavos: 1000 }]])('does not ask when it is not needed: %o', async (day) => {
    reachDrawer(() => day);
    globalThis.__profile = { id: 'o3', role: 'owner', full_name: 'Maria Cruz' };
    show();
    expect(await screen.findByText('The POS')).toBeInTheDocument();
    expect(screen.queryByText(/opening cash is not recorded/)).not.toBeInTheDocument();
  });

  it('never replaces the amount that someone else recorded meanwhile', async () => {
    let day = MISSING;
    reachDrawer(() => day);
    show();
    await userEvent.click(startButton());
    await userEvent.type(await box(), '300');
    day = { opening_recorded: true, opening_cash_centavos: 50000 };
    await userEvent.click(screen.getByRole('button', { name: 'Save and start selling' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('₱500.00');
    expect(saved()).toEqual([]);
    await userEvent.click(screen.getAllByRole('button', { name: 'OK' }).at(-1));
    expect(screen.getByText('The POS')).toBeInTheDocument();
  });

  it('opens the POS when the drawer cannot be reached', async () => {
    apiMock.mockRejectedValue(Object.assign(new Error('no internet'), { status: 0 }));
    show();
    await userEvent.click(startButton());
    expect(await screen.findByText('The POS')).toBeInTheDocument();
  });

  it('opens the POS after three seconds when the answer is slow', async () => {
    apiMock.mockReturnValue(new Promise(() => {}));
    globalThis.__profile = { id: 'o4', role: 'owner', full_name: 'Maria Cruz' };
    show();
    expect(screen.queryByText('The POS')).not.toBeInTheDocument();
    expect(await screen.findByText('The POS', {}, { timeout: 4000 })).toBeInTheDocument();
  });
});
