import { parsePesos } from './money.js';
import { todayYmd } from './format.js';

/** Philippine coins and bills, in centavos. ₱20 is both a coin and a bill. */
export const MONEY = [
  { value: 25, label: '25¢', coin: true }, { value: 100, label: '₱1', coin: true }, { value: 500, label: '₱5', coin: true },
  { value: 1000, label: '₱10', coin: true }, { value: 2000, label: '₱20' }, { value: 5000, label: '₱50' }, { value: 10_000, label: '₱100' },
  { value: 20_000, label: '₱200' }, { value: 50_000, label: '₱500' }, { value: 100_000, label: '₱1,000' },
];

const amountText = (centavos) => (centavos % 100 ? (centavos / 100).toFixed(2) : String(centavos / 100));

/** A row is what was typed: the pieces, or the amount. The other one is worked out from it. */
export const fromPieces = (value, text) => ({ pieces: text, amount: text === '' ? '' : amountText(Number(text) * value) });
export function fromAmount(value, text) {
  const centavos = parsePesos(text);
  const fits = centavos != null && centavos % value === 0;
  return { pieces: fits ? String(centavos / value) : '', amount: text };
}
/** An amount that these coins or bills cannot make, such as ₱12 in ₱5 coins. */
export const isWrong = (row) => Boolean(row?.amount) && row.pieces === '';

/** The total in centavos, or null when nothing was counted or a row is wrong. */
export function countTotal(rows) {
  const counted = MONEY.filter(({ value }) => rows[value]?.pieces);
  if (!counted.length || MONEY.some(({ value }) => isWrong(rows[value]))) return null;
  return counted.reduce((sum, { value }) => sum + value * Number(rows[value].pieces), 0);
}

// A count takes time, so closing the window by accident does not lose it. It is forgotten the next day.
const keyOf = (name) => `tindahan.money-count:${name}`;
export function readCount(name) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(keyOf(name)));
    if (saved?.day !== todayYmd()) return {};
    return Object.fromEntries(MONEY.filter(({ value }) => /^\d{1,6}$/.test(saved.pieces?.[value]))
      .map(({ value }) => [value, fromPieces(value, saved.pieces[value])]));
  } catch { return {}; }
}
export function saveCount(name, rows) {
  const pieces = Object.fromEntries(MONEY.filter(({ value }) => rows[value]?.pieces).map(({ value }) => [value, rows[value].pieces]));
  try { window.localStorage.setItem(keyOf(name), JSON.stringify({ day: todayYmd(), pieces })); } catch { /* it is still on the screen */ }
}
