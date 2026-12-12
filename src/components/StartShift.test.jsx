import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ profile: globalThis.__profile }) }));

import { useKeepShift } from '../lib/shift.js';
import StartShift from './StartShift.jsx';

let count = 0;
const show = () => render(<StartShift><p>The POS</p></StartShift>);
const startButton = () => screen.queryByRole('button', { name: 'Notify owner and start selling' });
const paths = () => apiMock.mock.calls.map(([path]) => path);
beforeEach(() => {
  window.localStorage.clear(); apiMock.mockReset();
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
