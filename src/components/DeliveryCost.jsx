import { checkMargin, unitCost } from '../lib/delivery.js';
import { parsePesos, pesos } from '../lib/money.js';

/** undefined when left empty, null when it is not a proper amount. */
export const readTotalPaid = (text) => (text.trim() ? parsePesos(text) || null : undefined);

/** Optional "how much did you pay" of a delivery. Shows the new cost of one piece and what is left to earn. */
export default function DeliveryCost({ product, pieces, text, onChange, disabled }) {
  const paid = readTotalPaid(text);
  const cost = paid && pieces > 0 ? unitCost(paid, pieces) : null;
  const margin = cost && checkMargin(product, cost);
  const sold = product.pack_size ? `bundle of ${product.pack_size}` : 'piece';
  return (
    <div className="mb-3">
      <label className="label-text block font-medium" htmlFor="total-paid">Total paid for this delivery (₱, optional)</label>
      <input id="total-paid" className={`input input-bordered w-full ${paid === null ? 'input-error' : ''}`} inputMode="decimal" placeholder="0.00"
        value={text} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      {paid === null && <div className="text-sm text-error">Enter an amount, such as 250 or 250.50.</div>}
      <div className="text-sm text-base-content/60">This updates the product’s cost, not the cash drawer. If you paid from the drawer, also record it in Cash and expenses.</div>
      {margin && <div role="status" className={`mt-2 rounded-lg p-3 text-sm ${margin.level === 'none' ? 'bg-error/10 text-error' : margin.level === 'thin' ? 'note-partial' : 'bg-primary/5'}`}>
        <p>Cost of one piece: <strong className="tabular-nums">{pesos(cost)}</strong>{product.cost_centavos > 0 && product.cost_centavos !== cost && <>, {cost > product.cost_centavos ? 'up' : 'down'} from {pesos(product.cost_centavos)}</>}.</p>
        <p>{margin.level === 'none' ? <><strong>No profit</strong> at your price of {pesos(product.price_centavos)}. Raise the price in Products.</>
          : margin.level === 'thin' ? <><strong>Small profit:</strong> only {pesos(margin.profit)} on every {sold}. You may want to raise the price of {pesos(product.price_centavos)} in Products.</>
            : <>You earn <strong>{pesos(margin.profit)}</strong> on every {sold}.</>}</p>
      </div>}
    </div>
  );
}

/** Next to a product's cost in a list. Nothing when the profit is fine. */
export function MarginNote({ product }) {
  const margin = checkMargin(product, product.cost_centavos);
  if (!margin || margin.level === 'ok') return null;
  return margin.level === 'none' ? <span className="block text-sm text-error">Check cost: no profit</span>
    : <span className="block text-sm text-[#5c3d00]">Small profit: {margin.percent}%</span>;
}
