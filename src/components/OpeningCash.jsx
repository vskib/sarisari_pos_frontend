import { useEffect, useState } from 'react';
import { Banknote, Coins } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { centavosToInput, parsePesos, pesos } from '../lib/money.js';
import { openingDone, openingSkipped, saveOpening, skipOpening, useOpeningNeeded } from '../lib/openingCash.js';
import { storeStatus } from '../lib/storeHours.js';
import Modal from './Modal.jsx';
import MoneyCounter from './MoneyCounter.jsx';
import { countTotal, readCount } from '../lib/moneyCount.js';
import { Spin } from './Ui.jsx';

const WAIT_MS = 3000;   // a slow connection must not keep a customer waiting

function OpeningForm({ saveLabel, skipLabel, onSkip, onSaved }) {
  const [text, setText] = useState('');
  const [counting, setCounting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [already, setAlready] = useState(null);   // someone recorded a different amount first
  const save = async (event) => {
    event.preventDefault();
    if (busy) return;
    const amount = parsePesos(text);
    if (amount == null) { setError('Enter the money in the drawer, such as 500. If it is empty, enter 0.'); return; }
    setBusy(true); setError(null);
    try {
      const recorded = await saveOpening(amount);
      if (recorded === amount) onSaved();
      else { setAlready(recorded); setBusy(false); }
    } catch (e) { setError(e.message); setBusy(false); }
  };
  if (already != null) return (
    <div className="grid w-full gap-4">
      <p role="alert">Someone already recorded <strong className="tabular-nums">{pesos(already)}</strong> as today’s opening cash, so yours was not saved. If that is wrong, correct it on the Cash page.</p>
      <button type="button" className="btn btn-primary h-12 w-full" autoFocus onClick={onSaved}>OK</button>
    </div>
  );
  const showTotal = (total) => setText(total == null ? '' : centavosToInput(total));
  const startCounting = () => {
    setCounting(true);
    const total = countTotal(readCount('opening'));   // a count that was started earlier today
    if (total != null) showTotal(total);
  };
  return (
    <form className="grid w-full gap-3" onSubmit={save}>
      {error && <div role="alert" className="alert alert-error">{error}</div>}
      <div>
        <label className="mb-1 block font-medium" htmlFor="start-cash">Money in the drawer now (₱)</label>
        <input id="start-cash" className="input input-bordered h-12 w-full text-lg tabular-nums" inputMode="decimal" placeholder="0.00" autoFocus autoComplete="off"
          value={text} disabled={busy} onChange={(event) => setText(event.target.value)} />
      </div>
      {counting ? <MoneyCounter name="opening" onTotal={showTotal} />
        : <button type="button" className="btn btn-outline" onClick={startCounting}><Coins className="size-4" aria-hidden="true" />Count coins and bills</button>}
      <button className="btn btn-primary h-12 w-full" disabled={busy}>{busy && <Spin />}{saveLabel}</button>
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={onSkip}>{skipLabel}</button>
    </form>
  );
}

/** A reminder while today's opening cash is missing. */
export function OpeningCashBar({ needed }) {
  const [open, setOpen] = useState(false);
  const saved = () => { setOpen(false); window.dispatchEvent(new Event('cash-drawer-update')); };
  if (!needed) return null;
  return (
    <>
      <div className="offline-bars"><p className="offline-bar is-offline"><Banknote className="size-5 shrink-0" aria-hidden="true" />
        <span><strong>Today’s opening cash is not recorded.</strong> Without it, the cash count will not match.</span>
        <button type="button" onClick={() => setOpen(true)}>Enter opening cash</button></p></div>
      {open && <Modal title="Opening cash (panukli)" onClose={() => setOpen(false)}>
        <OpeningForm saveLabel="Save opening cash" skipLabel="Cancel" onSkip={() => setOpen(false)} onSaved={saved} /></Modal>}
    </>
  );
}

export function OpeningCashReminder() {
  return <OpeningCashBar needed={useOpeningNeeded().needed} />;
}

/** Asks for the change money before the first sale of the day. Whoever sells first is asked, the owner too. */
export default function OpeningCash({ children }) {
  const { profile } = useAuth();
  const { needed, failed } = useOpeningNeeded();
  // Decided once, so the question never appears in the middle of a sale. Until it is answered, the reminder stays on top.
  const [open, setOpen] = useState(() => openingDone() || openingSkipped(profile.id) || storeStatus(profile) !== 'open');
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (open || needed === true) return undefined;
    if (needed === false || failed || waited) { setOpen(true); return undefined; }
    const timer = window.setTimeout(() => setWaited(true), WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [open, needed, failed, waited]);

  if (open) return <><OpeningCashBar needed={needed} />{children}</>;
  if (!needed) return <p className="flex items-center justify-center gap-2 p-8" role="status"><Spin />Checking the cash drawer…</p>;
  const saved = () => { window.dispatchEvent(new Event('cash-drawer-update')); setOpen(true); };
  return (
    <section className="card mx-auto mt-4 max-w-lg border border-base-300 bg-base-100 sm:mt-12" aria-labelledby="opening-title">
      <div className="card-body items-start gap-4">
        <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary"><Banknote className="size-6" aria-hidden="true" /></span>
        <div><h1 id="opening-title" className="page-title">How much change is in the drawer?</h1>
          <p className="mt-2">Count the opening cash (panukli) before the first sale. It is asked once a day for the whole store.</p></div>
        <OpeningForm saveLabel="Save and start selling" skipLabel="Skip for now" onSkip={() => { skipOpening(profile.id); setOpen(true); }} onSaved={saved} />
      </div>
    </section>
  );
}
