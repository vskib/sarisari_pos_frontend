import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ isOwner: true }) }));
vi.mock('../components/CashDrawer.jsx', () => ({ default: () => null }));

import Cash from './Cash.jsx';

let answers;
const failure = (fields) => Object.assign(new Error(fields.message ?? 'No internet'), fields);
const ids = () => apiMock.mock.calls.filter(([, options]) => options?.method === 'POST').map(([, options]) => options.body.id);
const listLoads = () => apiMock.mock.calls.filter(([path]) => path.startsWith('/api/expenses?')).length;
const description = () => screen.getByLabelText('What was it for?');
const amount = () => screen.getByLabelText('Amount (₱)');
const fill = async (user, what, pesos) => { await user.type(description(), what); await user.type(amount(), pesos); };
const add = (user) => user.click(screen.getByRole('button', { name: 'Add expense' }));

beforeEach(() => {
  answers = [];
  apiMock.mockReset();
  apiMock.mockImplementation(async (path, options = {}) => {
    if (options.method) { const answer = answers.shift(); if (answer) throw answer; return { data: {} }; }
    return { data: [] };
  });
});

it('keeps the id until an expense is saved, then uses a new one', async () => {
  const user = userEvent.setup(); answers = [failure({ status: 0 })];
  render(<Cash />);
  await fill(user, 'Kuryente', '150');
  await add(user);
  expect(await screen.findByRole('alert')).toHaveTextContent('We are not sure if this was saved. Press Add expense again. It will never be saved twice.');
  await add(user);
  await waitFor(() => expect(description()).toHaveValue(''));
  await fill(user, 'Tubig', '80');
  await add(user);
  await waitFor(() => expect(ids()).toHaveLength(3));
  expect(ids()[0]).toEqual(expect.any(String));
  expect(ids()[1]).toBe(ids()[0]);
  expect(ids()[2]).not.toBe(ids()[1]);
});

it('clears the form when the first try was already saved', async () => {
  const user = userEvent.setup(); answers = [failure({ status: 409, code: 'IDEMPOTENCY_KEY_REUSED', message: 'Already saved.' })];
  render(<Cash />);
  await fill(user, 'Kuryente', '150');
  const before = listLoads();
  await add(user);
  expect(await screen.findByRole('alert')).toHaveTextContent('Already saved.');
  expect([description().value, amount().value]).toEqual(['', '']);
  await waitFor(() => expect(listLoads()).toBe(before + 1));
  await fill(user, 'Tubig', '80');
  await add(user);
  await waitFor(() => expect(ids()).toHaveLength(2));
  expect(ids()[0]).toEqual(expect.any(String));
  expect(ids()[1]).not.toBe(ids()[0]);
});
