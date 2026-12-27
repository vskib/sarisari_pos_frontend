// Back and Esc must not close a dialog that is saving: a failed save would go unseen.
import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ isOwner: true, profile: { id: 'me', role: 'owner', full_name: 'Ana', store_name: 'Store' } }) }));

import ManageCashiers from '../components/ManageCashiers.jsx';
import Products from './Products.jsx';
import Utang from './Utang.jsx';

const cola = { id: 'p1', name: 'Cola', barcode: null, category: null, price_centavos: 2000, cost_centavos: 1500, pack_size: null, sale_mode: 'individual', stock_qty: 4, low_stock_threshold: 1, expiry_date: null, is_active: true };
let refuse;
beforeEach(() => {
  refuse = undefined;
  apiMock.mockReset();
  apiMock.mockImplementation((path, options = {}) => {
    if (options.method) return new Promise((_, reject) => { refuse = () => reject(Object.assign(new Error('Not saved'), { status: 422 })); });
    if (path.startsWith('/api/products?')) return Promise.resolve({ data: [cola], total: 1 });
    return Promise.resolve({ data: [] });
  });
});
const type = (label, value) => fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(label), { target: { value } });
const press = (user, name) => user.click(within(screen.getByRole('dialog')).getByRole('button', { name }));

it.each([
  ['the product form', <Products />, 'Edit', async (user) => press(user, 'Save')],
  ['archiving a product', <Products />, 'Sell Cola', async (user) => press(user, 'Archive')],
  ['a new category', <Products />, 'Manage categories', async (user) => { type('New category name', 'Drinks'); await press(user, 'Add'); }],
  ['a new cashier', <ManageCashiers />, 'Add cashier', async (user) => { type('Full name', 'Ben'); type(/^Email/, 'ben@example.com'); type('First password', 'long-enough-1'); await press(user, 'Add cashier'); }],
  ['a new customer', <Utang />, 'Add customer', async (user) => { type('Name', 'Ben'); await press(user, 'Save customer'); }],
])('keeps %s open until the save is answered', async (_, page, opener, submit) => {
  const user = userEvent.setup();
  render(<MemoryRouter>{page}</MemoryRouter>);
  await user.click(await screen.findByRole(opener === 'Sell Cola' ? 'switch' : 'button', { name: opener }));
  await submit(user);
  await waitFor(() => expect(refuse).toBeTypeOf('function'));
  await user.keyboard('{Escape}');
  for (const button of screen.getByRole('dialog').querySelectorAll('.modal-action button')) if (/^(Cancel|Close)$/.test(button.textContent)) await user.click(button);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await act(async () => refuse());
  expect(within(screen.getByRole('dialog')).getByText('Not saved')).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
