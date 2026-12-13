import { useState } from 'react';
import { api } from '../lib/api.js';
import { formatDay, todayYmd } from '../lib/format.js';
import { useFetch } from '../lib/hooks.js';
import { pesos } from '../lib/money.js';
import Modal from './Modal.jsx';
import SendButtons from './SendButtons.jsx';
import { ButtonsSkeleton } from './Skeletons.jsx';
import { Empty, ErrorAlert } from './Ui.jsx';

export const shoppingText = (lines, day) => [`Shopping list, ${formatDay(day)}`, ...lines.map(({ name, qty }) => `- ${name}: ${qty} ${qty === 1 ? 'pc' : 'pcs'}`)].join('\n');

export default function ShoppingList({ onClose }) {
  const list = useFetch(() => api('/api/inventory/shopping-list'), []);
  const [changed, setChanged] = useState({});   // id: the quantity as typed. Empty or 0 leaves it out.
  const rows = list.data?.data ?? [];
  const lines = rows.map((row) => ({ ...row, text: changed[row.id] ?? String(row.suggested_qty) })).map((row) => ({ ...row, qty: Number(row.text) }));
  const wanted = lines.filter((line) => line.qty > 0);
  const cost = wanted.reduce((sum, line) => sum + line.qty * (line.cost_centavos ?? 0), 0);
  const noCost = wanted.filter((line) => !line.cost_centavos).length;
  return (
    <Modal title="Shopping list" onClose={onClose}>
      <ErrorAlert error={list.error} onRetry={list.reload} />
      {list.loading && !list.data && <ButtonsSkeleton />}
      {list.data && rows.length === 0 && <Empty>Nothing is low on stock. There is nothing to buy now.</Empty>}
      {rows.length > 0 && <>
        <p className="mb-2 text-sm text-base-content/70">The quantities cover about 2 weeks, based on the last 30 days of sales. Change any of them, or type 0 to leave an item out.</p>
        <ul className="mb-3 divide-y divide-base-300 border-y border-base-300">{lines.map((line) => (
          <li key={line.id} className="flex items-center gap-3 py-2">
            <label className="min-w-0 flex-1" htmlFor={`buy-${line.id}`}><span className={`block font-medium ${line.qty > 0 ? '' : 'line-through'}`}>{line.name}</span>
              <span className="block text-sm text-base-content/70">{line.stock_qty} left, {line.sold_qty} sold{line.pack_size ? `, bundles of ${line.pack_size}` : ''}</span></label>
            <input id={`buy-${line.id}`} className="input input-bordered w-20 text-center tabular-nums" inputMode="numeric" value={line.text}
              onChange={(e) => { if (/^\d{0,6}$/.test(e.target.value)) setChanged((all) => ({ ...all, [line.id]: e.target.value })); }} />
          </li>))}</ul>
        {cost > 0 && <p className="mb-2">About <strong className="tabular-nums">{pesos(cost)}</strong> at your last costs{noCost > 0 && `, without ${noCost} ${noCost === 1 ? 'item that has' : 'items that have'} no cost yet`}.</p>}
        {wanted.length > 0 && <SendButtons text={shoppingText(wanted, todayYmd())} hint="Send the list to yourself, your supplier, or whoever is buying." />}
      </>}
    </Modal>
  );
}
