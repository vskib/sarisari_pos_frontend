import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));

import { checkMargin, unitCost } from '../lib/delivery.js';
import { shoppingText } from '../components/ShoppingList.jsx';
import Inventory from './Inventory.jsx';

const cola = { id: 'p1', name: 'Cola', barcode: null, category: 'Drinks', price_centavos: 2000, cost_centavos: 1500, pack_size: null, stock_qty: 4, low_stock_threshold: 12, expiry_date: null };
const list = [
  { id: 'p1', name: 'Cola', pack_size: null, stock_qty: 4, sold_qty: 60, suggested_qty: 36, cost_centavos: 1500 },
  { id: 'p2', name: 'Peanuts', pack_size: null, stock_qty: 0, sold_qty: 0, suggested_qty: 10, cost_centavos: null },
];
beforeEach(() => {
  apiMock.mockReset();
  apiMock.mockImplementation(async (path, options = {}) => {
    if (options.method) return { data: {} };
    if (path === '/api/inventory/shopping-list') return { data: list };
    if (path === '/api/inventory/expiring') return { data: [] };
    if (path === '/api/products/p1') return { data: cola };
    return { data: [cola], total: 1 };
  });
});
const open = () => render(<MemoryRouter><Inventory /></MemoryRouter>);

it('works out the cost of one piece and what is left to earn', () => {
  expect([unitCost(9000, 12), unitCost(1000, 3), unitCost(1, 100)]).toEqual([750, 333, 1]);
  const price = (price_centavos, pack_size = null) => ({ price_centavos, pack_size });
  expect(checkMargin(price(1000), 900)).toMatchObject({ profit: 100, level: 'ok' });
  expect(checkMargin(price(1000), 901)).toMatchObject({ percent: 9, level: 'thin' });
  expect(checkMargin(price(1000), 1000)).toMatchObject({ level: 'none' });
  expect(checkMargin(price(500, 3), 150)).toMatchObject({ profit: 50, level: 'ok' });
  expect(checkMargin(price(1000), 0)).toBeNull();
});

it('records what a delivery cost and warns when little is left to earn', async () => {
  const user = userEvent.setup();
  open();
  await user.click(await screen.findByRole('button', { name: 'Add / adjust stock' }));
  const dialog = within(screen.getByRole('dialog'));
  await user.type(await dialog.findByLabelText('Quantity received'), '10');
  const paid = dialog.getByLabelText(/Total paid/);
  await user.type(paid, '160');
  expect(dialog.getByRole('status')).toHaveTextContent('Cost of one piece: ₱16.00, up from ₱15.00.You earn ₱4.00 on every piece.');
  await user.clear(paid); await user.type(paid, '190');
  expect(dialog.getByRole('status')).toHaveTextContent('Small profit: only ₱1.00');
  await user.clear(paid); await user.type(paid, '200');
  expect(dialog.getByRole('status')).toHaveTextContent('No profit');
  await user.clear(paid); await user.type(paid, 'abc');
  expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
  await user.clear(paid); await user.type(paid, '190');
  await user.click(dialog.getByRole('button', { name: 'Save' }));
  expect(apiMock).toHaveBeenCalledWith('/api/products/p1/stock-adjustments', { method: 'POST', body: { id: expect.any(String), delta: 10, reason: 'new_delivery', expiry_date: null, total_cost_centavos: 19_000 } });
});

it('makes a shopping list that can be changed before it is sent', async () => {
  const user = userEvent.setup();
  open();
  await user.click(await screen.findByRole('button', { name: 'Shopping list' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(await dialog.findByText(/without 1 item that has no cost yet/)).toHaveTextContent('₱540.00');
  await user.clear(dialog.getByLabelText(/Cola/)); await user.type(dialog.getByLabelText(/Cola/), '24');
  await user.clear(dialog.getByLabelText(/Peanuts/));
  const text = decodeURIComponent(dialog.getByRole('link', { name: 'Text' }).href);
  expect(text).toContain('- Cola: 24 pcs');
  expect(text).not.toContain('Peanuts');
  expect(shoppingText([{ name: 'Cola', qty: 1 }], '2026-12-13')).toBe('Shopping list, Dec 13, 2026\n- Cola: 1 pc');
});

describe('sending a stock change again', () => {
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const failure = (fields) => Object.assign(new Error(fields.message ?? 'No internet'), fields);
  let answers; let stock;
  const sent = () => apiMock.mock.calls.filter(([, options]) => options?.method === 'POST').map(([, options]) => options.body);
  const listLoads = () => apiMock.mock.calls.filter(([path]) => path.startsWith('/api/products?page=')).length;
  beforeEach(() => {
    answers = []; stock = 4;
    const usual = apiMock.getMockImplementation();
    apiMock.mockImplementation(async (path, options = {}) => {
      if (options.method) { const answer = answers.shift(); if (answer) throw answer; return { data: {} }; }
      if (path === '/api/products/p1') return { data: { ...cola, stock_qty: stock } };
      return usual(path, options);
    });
  });
  const adjust = async (user) => {
    open();
    await user.click(await screen.findByRole('button', { name: 'Add / adjust stock' }));
    return within(screen.getByRole('dialog'));
  };
  const save = (dialog) => dialog.getByRole('button', { name: 'Save' });

  it('sends a delivery again with the same id after a lost answer', async () => {
    const user = userEvent.setup(); answers = [failure({ status: 0 })];
    const dialog = await adjust(user);
    await user.type(await dialog.findByLabelText('Quantity received'), '10');
    await user.click(save(dialog));
    expect(await dialog.findByText('We are not sure if this was saved. Press Save again. It will never be saved twice.')).toBeInTheDocument();
    await user.click(save(dialog));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const [first, second] = sent();
    expect(first.id).toMatch(UUID);
    expect(second).toEqual(first);
  });

  it('does the same when unpacking', async () => {
    const user = userEvent.setup(); answers = [failure({ status: 0 })];
    open();
    await user.click(await screen.findByRole('button', { name: /Unpack/ }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Retail units per pack'), '24');
    const add = dialog.getByRole('button', { name: 'Add converted stock' });
    await user.click(add);
    expect(await dialog.findByRole('alert')).toHaveTextContent('We are not sure if this was saved. Press Add converted stock again. It will never be saved twice.');
    await user.click(add);
    await waitFor(() => expect(sent()).toHaveLength(2));
    const [first, second] = sent();
    expect(first.id).toMatch(UUID);
    expect(second).toEqual(first);
  });

  const count = async (user, dialog, text) => {
    const box = await dialog.findByLabelText('Actual count');
    await user.clear(box); await user.type(box, text);
    await user.click(save(dialog));
  };
  it('uses a new id once a stock count has been refreshed', async () => {
    const user = userEvent.setup(); answers = [failure({ status: 0 })];
    const dialog = await adjust(user);
    await user.selectOptions(dialog.getByLabelText('Reason'), 'stock_count_correction');
    await count(user, dialog, '9');
    await dialog.findByText(/We are not sure/);
    stock = 7;
    await user.click(save(dialog));
    await dialog.findByText(/Please count again/);
    await count(user, dialog, '6');
    await waitFor(() => expect(sent()).toHaveLength(2));
    const [first, second] = sent();
    expect([first.delta, second.delta]).toEqual([5, -1]);
    expect(second.id).not.toBe(first.id);
  });

  it('sees that a count was saved by the first try', async () => {
    const user = userEvent.setup(); answers = [failure({ status: 0 })];
    const dialog = await adjust(user);
    await user.selectOptions(dialog.getByLabelText('Reason'), 'stock_count_correction');
    await count(user, dialog, '9');
    await dialog.findByText(/We are not sure/);
    stock = 9;
    await user.click(save(dialog));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent()).toHaveLength(1);
  });

  it('keeps the open form when another product is scanned', async () => {
    const user = userEvent.setup(); answers = [failure({ status: 0 })];
    const usual = apiMock.getMockImplementation();
    apiMock.mockImplementation(async (path, options) => (path.includes('by-barcode') ? { data: { ...cola, id: 'p2', name: 'Peanuts' } } : usual(path, options)));
    const dialog = await adjust(user);
    const box = await dialog.findByLabelText('Quantity received');
    await user.type(box, '10');
    await user.click(save(dialog));
    await dialog.findByText(/We are not sure/);
    await user.click(box);
    await user.keyboard('48001234{Enter}');
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    expect(screen.getByRole('dialog', { name: 'Adjust stock: Cola' })).toBeInTheDocument();
    expect(box).toHaveValue('10');
  });

  it('refreshes the list on closing after an unsure save, even if a later try is refused', async () => {
    const user = userEvent.setup(); answers = [failure({ status: 0 }), failure({ status: 429, message: 'Too many tries.' })];
    const dialog = await adjust(user);
    await user.type(await dialog.findByLabelText('Quantity received'), '10');
    await user.click(save(dialog));
    await dialog.findByText(/We are not sure/);
    await user.click(save(dialog));
    await dialog.findByText('Too many tries.');
    const before = listLoads();
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(listLoads()).toBe(before + 1));
  });

  it('stops when the first try was saved with other details', async () => {
    const user = userEvent.setup(); answers = [failure({ status: 409, code: 'IDEMPOTENCY_KEY_REUSED', message: 'Already saved.' })];
    const dialog = await adjust(user);
    await user.type(await dialog.findByLabelText('Quantity received'), '10');
    await user.click(save(dialog));
    expect(await dialog.findByText('Already saved.')).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Quantity received'), '1');
    expect(save(dialog)).toBeDisabled();
    const before = listLoads();
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(listLoads()).toBe(before + 1));
  });
});
