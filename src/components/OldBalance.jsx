import { useState } from 'react';
import { api } from '../lib/api.js';
import { todayYmd } from '../lib/format.js';
import { parsePesos } from '../lib/money.js';
import Modal from './Modal.jsx';
import { Spin } from './Ui.jsx';

/** Copies what a customer owes from the paper notebook. It is not a sale, so today's sales stay right. */
export default function OldBalance({ customer, onClose, onSaved }) {
  const [id, setId] = useState(() => crypto.randomUUID());   // the same for every try of the same details, so it is never saved twice
  const [amount, setAmount] = useState('');
  const [since, setSince] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const change = (set) => (event) => { set(event.target.value); setId(crypto.randomUUID()); };
  const save = async (event) => {
    event.preventDefault();
    if (busy) return;
    const amount_centavos = parsePesos(amount);
    if (!amount_centavos || !since) { setError('Enter how much they owe, such as 350 or 350.50, and since when.'); return; }
    setBusy(true); setError(null);
    try { await api(`/api/customers/${customer.id}/old-balances`, { method: 'POST', body: { id, amount_centavos, owed_since: since } }); onSaved(); }
    catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={`Add old balance: ${customer.name}`} onClose={() => !busy && onClose()}
      footer={<><button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" form="old-balance-form" disabled={busy}>{busy && <Spin />}Save old balance</button></>}>
      <form id="old-balance-form" onSubmit={save}>
        {error && <div role="alert" className="alert alert-error mb-3">{error}</div>}
        <p className="mb-3 text-sm text-base-content/70">For Utang from before you used this app, such as from your notebook. It adds to what they owe, but not to your sales or profit.</p>
        <label className="mb-1 block font-medium" htmlFor="old-balance-amount">How much do they still owe? (₱)</label>
        <input id="old-balance-amount" className="input input-bordered mb-3 w-full" inputMode="decimal" placeholder="0.00" value={amount} disabled={busy} onChange={change(setAmount)} />
        <label className="mb-1 block font-medium" htmlFor="old-balance-since">Since when? A close guess is fine.</label>
        <input id="old-balance-since" type="date" className="input input-bordered w-full" max={todayYmd()} value={since} disabled={busy} onChange={change(setSince)} />
      </form>
    </Modal>
  );
}
