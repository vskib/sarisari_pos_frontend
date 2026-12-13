import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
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
  expect(apiMock).toHaveBeenCalledWith('/api/products/p1/stock-adjustments', { method: 'POST', body: { delta: 10, reason: 'new_delivery', expiry_date: null, total_cost_centavos: 19_000 } });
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
