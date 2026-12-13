import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }));
vi.mock('../lib/api.js', () => ({ api: apiMock }));

import NotificationBell, { describe as words } from './NotificationBell.jsx';

const voided = { id: 'void:s1', type: 'sale_voided', at: '2026-12-13T02:00:00Z', sale_id: 's1', name: 'Ana Reyes', reason: 'Wrong item', total_centavos: 12_000 };
const out = { id: 'out:p1', type: 'out_of_stock', at: '2026-12-13T01:00:00Z', product_name: 'Salted Peanuts' };
function Where() { const { pathname, state } = useLocation(); return <output>{pathname} {JSON.stringify(state)}</output>; }
const show = () => render(<MemoryRouter><NotificationBell profile={{ id: 'o' }} /><Where /></MemoryRouter>);
beforeEach(() => { window.localStorage.clear(); apiMock.mockReset(); apiMock.mockResolvedValue({ data: [voided, out], now: '2026-12-13T02:05:00Z' }); });

it('counts what is new, and clears the number once the list was opened', async () => {
  const user = userEvent.setup();
  const first = show();
  await user.click(await screen.findByRole('button', { name: 'Notifications, 2 new' }));
  expect(screen.getByText('Ana Reyes voided a ₱120.00 sale')).toBeInTheDocument();
  expect(screen.getAllByText('New')).toHaveLength(2);
  expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  first.unmount();
  apiMock.mockResolvedValue({ data: [{ ...out, id: 'out:p2', at: '2026-12-13T03:00:00Z' }, voided, out], now: '2026-12-13T03:01:00Z' });
  show();
  await user.click(await screen.findByRole('button', { name: 'Notifications, 1 new' }));
  expect(screen.getAllByText('New')).toHaveLength(1);
});

it('opens the sale or product it is about, then closes', async () => {
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Notifications, 2 new' }));
  await user.click(screen.getByRole('link', { name: /voided/ }));
  expect(screen.getByRole('status')).toHaveTextContent('/sales {"saleId":"s1"}');
  expect(screen.queryByText('Salted Peanuts ran out')).not.toBeInTheDocument();
});

it('says whether the cash is short or over, and skips kinds it does not know', () => {
  const cash = { type: 'cash_difference', date: '2026-12-10', counted_centavos: 8000, expected_centavos: 10_000 };
  expect(words(cash)).toMatchObject({ title: 'Cash is short by ₱20.00', to: '/sales', state: { day: '2026-12-10' } });
  expect(words({ ...cash, counted_centavos: 10_500 }).title).toBe('Cash is over by ₱5.00');
  expect(words({ type: 'wrong_pins', name: 'Ana', count: 4, purpose: 'void' })).toMatchObject({ title: '4 wrong PIN tries on Ana’s account', detail: 'Someone typed your PIN wrong to void a sale' });
  expect(words({ type: 'after_hours_opened', name: 'Ana' }).title).toBe('Ana’s account was opened after hours');
  const offline = { sale_id: 's9', name: 'Ana', total_centavos: 2000 };
  expect(words({ ...offline, type: 'offline_price' })).toMatchObject({ title: 'Check a ₱20.00 offline sale by Ana', to: '/sales', state: { saleId: 's9' } });
  expect(words({ ...offline, type: 'offline_limit' }).title).toBe('Ana’s offline Utang sale went over the limit');
  expect(words({ type: 'something_new' })).toBeNull();
});
