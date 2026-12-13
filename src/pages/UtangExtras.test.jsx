import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiMock, auth } = vi.hoisted(() => ({ apiMock: vi.fn(), auth: { current: null } }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => auth.current }));

import { addDays, todayYmd } from '../lib/format.js';
import { pendingPayments, removeOfflinePayment } from '../lib/offlinePayments.js';
import { unpaidDays, unpaidText } from '../lib/unpaidDays.js';
import Utang from './Utang.jsx';

const today = todayYmd();
const noInternet = () => Object.assign(new Error('No internet'), { status: 0 });
const person = (id, name, outstanding_centavos, days) => ({ id, name, nickname_address: '', credit_limit_centavos: null, outstanding_centavos, oldest_unpaid_on: days == null ? null : addDays(today, -days) });
let people; let sales; let online;
const signIn = (isOwner) => { auth.current = { isOwner, profile: { id: 'me', full_name: 'Ana', store_name: 'Store', cashier_utang_limit_centavos: 50_000 } }; };

beforeEach(() => {
  window.localStorage.clear();
  pendingPayments().slice().forEach((row) => removeOfflinePayment(row.key));
  signIn(true); online = true;
  people = [person('a', 'Ana', 9000, 3), person('b', 'Ben', 5000, 45), person('c', 'Cora', 0, null)];
  sales = [];
  apiMock.mockReset();
  apiMock.mockImplementation(async (path, options = {}) => {
    if (!online) throw noInternet();
    if (options.method) return { data: { id: 'new' } };
    if (path === '/api/customers') return { data: people };
    const id = path.split('/')[3];
    return { data: { customer: people.find((row) => row.id === id), sales } };
  });
});
const names = () => within(screen.getByRole('complementary', { name: 'Customers' })).getAllByRole('button').map((button) => button.querySelector('strong').textContent);

it('puts whoever has been unpaid the longest first, and can sort another way', async () => {
  const user = userEvent.setup();
  render(<Utang />);
  expect(await screen.findByRole('heading', { name: 'Ben' })).toBeInTheDocument();
  expect(names()).toEqual(['Ben', 'Ana', 'Cora']);
  expect(screen.getByText('Unpaid for 45 days')).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Sort customers'), 'most');
  expect(names()).toEqual(['Ana', 'Ben', 'Cora']);
  expect(screen.getByRole('heading', { name: 'Ben' })).toBeInTheDocument();   // still the same customer on screen
});

it('counts unpaid days', () => {
  expect(unpaidDays({ outstanding_centavos: 1, oldest_unpaid_on: '2026-11-01' }, '2026-12-13')).toBe(42);
  expect(unpaidDays({ outstanding_centavos: 0, oldest_unpaid_on: '2026-11-01' }, '2026-12-13')).toBeNull();
  expect([0, 1, 2].map(unpaidText)).toEqual(['Unpaid since today', 'Unpaid for 1 day', 'Unpaid for 2 days']);
});

describe('without internet', () => {
  it('keeps a payment, lowers the balance, and refuses more than is owed', async () => {
    const user = userEvent.setup();
    const first = render(<Utang />);
    await screen.findByRole('heading', { name: 'Ben' });
    first.unmount();
    online = false;
    render(<Utang />);
    await user.click(await screen.findByRole('button', { name: 'Record payment' }));
    const amount = screen.getByLabelText('Payment amount (₱)');
    await user.clear(amount); await user.type(amount, '50.01');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    expect(screen.getByRole('alert')).toHaveTextContent('more than they owe');
    await user.clear(amount); await user.type(amount, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    expect(await screen.findByText(/is saved on this device/)).toHaveTextContent('₱20.00');
    expect(pendingPayments()).toMatchObject([{ customer_id: 'b', amount_centavos: 2000, payment_method: 'cash', cashier_id: 'me', error: null }]);
    expect((await screen.findAllByText('₱30.00')).length).toBeGreaterThan(0);
    expect(screen.getByText(/need internet to see the list/)).toBeInTheDocument();
  });

  it('uses the same key when the connection drops while saving', async () => {
    const user = userEvent.setup();
    render(<Utang />);
    await user.click(await screen.findByRole('button', { name: 'Record payment' }));
    online = false;
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await waitFor(() => expect(pendingPayments()).toHaveLength(1));
    const sent = apiMock.mock.calls.find(([path]) => path.endsWith('/payments'))[1].body;
    expect(pendingPayments()[0].key).toBe(sent.idempotency_key);
  });
});

describe('old balances', () => {
  it('are added by the owner with a date', async () => {
    const user = userEvent.setup();
    render(<Utang />);
    await user.click(await screen.findByRole('button', { name: 'Add old balance' }));
    await user.click(screen.getByRole('button', { name: 'Save old balance' }));
    expect(screen.getByRole('alert')).toHaveTextContent('how much they owe');
    await user.type(screen.getByLabelText(/How much do they still owe/), '350');
    await user.type(screen.getByLabelText(/Since when/), '2026-11-01');
    await user.click(screen.getByRole('button', { name: 'Save old balance' }));
    expect(apiMock).toHaveBeenCalledWith('/api/customers/b/old-balances', { method: 'POST', body: { id: expect.any(String), amount_centavos: 35_000, owed_since: '2026-11-01' } });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('are shown with their date, and only the owner can cancel one', async () => {
    sales = [{ id: 'old', kind: 'old_balance', txn_no: 'Old balance', created_at: '2026-10-29T00:00:00+08:00', owed_since: '2026-10-29', total_centavos: 5000, paid_centavos: 0, balance_centavos: 5000, cashier: { full_name: 'Rosa' }, items: [], payments: [] }];
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    const view = render(<Utang />);
    expect(await screen.findByText(/Owed since Oct 29, 2026/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel old balance' }));
    expect(apiMock).toHaveBeenCalledWith('/api/customers/b/old-balances/old', { method: 'DELETE' });
    view.unmount();
    signIn(false);
    render(<Utang />);
    expect(await screen.findByText(/Owed since/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /old balance/i })).not.toBeInTheDocument();
  });
});

it('shows a cashier the store’s limit instead of a box', async () => {
  signIn(false);
  const user = userEvent.setup();
  render(<Utang />);
  await user.click(await screen.findByRole('button', { name: 'Add customer' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText(/Only the owner can change it/)).toHaveTextContent('₱500.00');
  expect(dialog.queryByLabelText(/limit/i)).not.toBeInTheDocument();
  await user.type(dialog.getByLabelText('Name'), 'Dina');
  await user.click(dialog.getByRole('button', { name: 'Save customer' }));
  expect(apiMock).toHaveBeenCalledWith('/api/customers', { method: 'POST', body: { name: 'Dina', nickname_address: '' } });
});
