import { useState } from 'react';
import { pesos } from '../lib/money.js';
import { MONEY, countTotal, fromAmount, fromPieces, isWrong, readCount, saveCount } from '../lib/moneyCount.js';

const MOST_PIECES = 999_999;

/** Adds up coins and bills. Tap one to put in a piece, or type how many pieces or how much they are worth. */
export default function MoneyCounter({ name, onTotal }) {
  const [rows, setRows] = useState(() => readCount(name));
  const change = (next) => { setRows(next); saveCount(name, next); onTotal(countTotal(next)); };
  const set = (value, row) => change({ ...rows, [value]: row });
  const total = countTotal(rows);
  const wrong = MONEY.find(({ value }) => isWrong(rows[value]));
  return (
    <div className="money-counter">
      <p className="text-sm text-base-content/70">Tap a coin or bill to add one. If you have many, type how many pieces, or how much they are worth.</p>
      <div className="money-rows">
        <span className="money-head" aria-hidden="true"><span /><span>Pieces</span><span /><span>Worth (₱)</span></span>
        {MONEY.map(({ value, label, coin }) => {
          const row = rows[value] ?? { pieces: '', amount: '' };
          return (
            <div className="money-row" key={value}>
              <button type="button" className={`money-piece${coin ? ' is-coin' : ''}`} data-value={value} aria-label={`Add one ${label}`}
                onClick={() => set(value, fromPieces(value, String(Math.min(MOST_PIECES, Number(row.pieces) + 1))))}>{label}</button>
              <input className="input input-bordered" inputMode="numeric" placeholder="0" aria-label={`How many ${label}`} value={row.pieces}
                onChange={(event) => { if (/^\d{0,6}$/.test(event.target.value)) set(value, fromPieces(value, event.target.value)); }} />
              <span aria-hidden="true">=</span>
              <input className="input input-bordered" inputMode="decimal" placeholder="0" aria-label={`Worth of ${label}, in pesos`} aria-invalid={isWrong(row)} value={row.amount}
                onChange={(event) => { if (/^[\d,]{0,9}(\.\d{0,2})?$/.test(event.target.value)) set(value, fromAmount(value, event.target.value)); }} />
            </div>
          );
        })}
      </div>
      {wrong && <p role="alert" className="text-sm text-error">₱{rows[wrong.value].amount} cannot be all {wrong.label}. Check that amount.</p>}
      <div className="money-total">
        <span>Total <strong aria-live="polite">{pesos(total ?? 0)}</strong></span>
        {Object.values(rows).some((row) => row.pieces || row.amount) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => change({})}>Clear count</button>}
      </div>
    </div>
  );
}
