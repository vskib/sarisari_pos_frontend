import { useEffect, useState } from 'react';
import { BellRing, CircleCheck, LoaderCircle, TriangleAlert, WifiOff } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { DEMO } from '../demo/mode.js';
import { useOffline } from '../lib/hooks.js';
import { storeStatus } from '../lib/storeHours.js';
import { startedToday, startShift } from '../lib/shift.js';
import OpeningCash from './OpeningCash.jsx';

const NOTES = {
  sending: { icon: LoaderCircle, text: 'Telling the owner that you started…' },
  told: { icon: CircleCheck, text: 'The owner was emailed that you started selling.' },
  later: { icon: WifiOff, text: 'No internet. The owner will be emailed when it is back.' },
  failed: { icon: TriangleAlert, text: 'The email to the owner was not sent. Please tell them yourself. You can keep selling.' },
};

function Gate({ profile, children }) {
  const offline = useOffline();
  const [open, setOpen] = useState(() => startedToday(profile.id) || storeStatus(profile) !== 'open');   // not asked after closing time, and not checked again at midnight, in the middle of a sale
  const [note, setNote] = useState(null);
  useEffect(() => {
    if (note !== 'told') return undefined;
    const timer = window.setTimeout(() => setNote(null), 6000);
    return () => window.clearTimeout(timer);
  }, [note]);

  // Selling opens at once. A slow or failed email must never keep a customer waiting.
  const start = () => {
    setOpen(true); setNote('sending');
    startShift(profile.id).then((told) => setNote(told ? 'told' : 'failed'), (error) => setNote(error.status === 0 ? 'later' : 'failed'));
  };

  if (!open) return (
    <section className="card mx-auto mt-4 max-w-lg border border-base-300 bg-base-100 sm:mt-12" aria-labelledby="start-title">
      <div className="card-body items-start gap-4">
        <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary"><BellRing className="size-6" aria-hidden="true" /></span>
        <h1 id="start-title" className="page-title">Ready to sell, {profile.full_name.trim().split(/\s+/)[0]}?</h1>
        <p>Let the owner know before you start. They get an email with your name and the time, and can see when you are active in the app.</p>
        {offline && <p className="text-sm">No internet right now. You can start, and the owner will be emailed when it is back.</p>}
        <button type="button" className="btn btn-primary h-12 w-full" autoFocus onClick={start}>Notify owner and start selling</button>
        <p className="text-sm text-base-content/70">You only do this once a day.</p>
      </div>
    </section>
  );
  const shown = NOTES[note];
  const Icon = shown?.icon;
  return (
    <>
      <div className="offline-bars" role="status">{shown && <p className={`offline-bar${note === 'failed' || note === 'later' ? ' is-offline' : ''}`}>
        <Icon className={`size-5 shrink-0${note === 'sending' ? ' animate-spin' : ''}`} aria-hidden="true" /><span>{shown.text}</span>
        {note !== 'sending' && <button type="button" onClick={() => setNote(null)}>OK</button>}</p>}</div>
      <OpeningCash>{children}</OpeningCash>
    </>
  );
}

/** Before a cashier's first sale of the day, the owner is told. Then whoever sells first, the owner too, enters the opening cash. */
export default function StartShift({ children }) {
  const { profile } = useAuth();
  if (DEMO) return children;
  if (profile.role !== 'cashier') return <OpeningCash key={profile.id}>{children}</OpeningCash>;
  return <Gate key={profile.id} profile={profile}>{children}</Gate>;
}
