import { expect, it } from 'vitest';
import { daysLeft, daysLeftText, isExpired, sellsFirst, soonestFirst } from './expiry.js';

const today = '2026-12-13';
const product = (name, expiry_date, more) => ({ name, expiry_date, stock_qty: 5, sale_mode: 'individual', ...more });

it('puts what expires soonest first and leaves everything else in its order', () => {
  const list = [
    product('Any', null), product('Expired', '2026-12-12'), product('Later', '2027-01-12'), product('Too far', '2027-01-13'),
    product('Today', '2026-12-13'), product('None left', '2026-12-14', { stock_qty: 0 }),
    product('No full bundle', '2026-12-14', { sale_mode: 'bundle', pack_size: 6 }),
  ];
  expect(soonestFirst(list, today).map((row) => row.name)).toEqual(['Today', 'Later', 'Any', 'Expired', 'Too far', 'None left', 'No full bundle']);
  expect(isExpired(list[1], today)).toBe(true);
  expect(sellsFirst(list[1], today)).toBe(false);
  expect(isExpired(list[0], today)).toBe(false);
  expect([0, 1, 2].map(daysLeftText)).toEqual(['Expires today', 'Expires tomorrow', 'Expires in 2 days']);
  expect(daysLeft(list[2], today)).toBe(30);
});
