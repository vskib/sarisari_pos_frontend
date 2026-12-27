import { useEffect, useState } from 'react';
import { ClockAppIcon, LockIcon, PasswordIcon } from './icons.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { subscribeConnection } from '../lib/connection.js';
import { formatTime } from '../lib/format.js';
import { uploadOfflineSales } from '../lib/offlineSales.js';
import { hourText, LATE_MINUTES, setUnlock, unlockedUntil, useStoreStatus } from '../lib/storeHours.js';
import PinInput, { pinOk } from './PinInput.jsx';
import { Spin } from './Ui.jsx';

function StoreClosed({ profile }) {
  const { logout } = useAuth();
  const { open, close } = profile.cashier_hours;
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Sales made without internet just before closing must not wait until morning.
  useEffect(() => {
    const upload = () => { uploadOfflineSales(profile.id); };
    upload();
    return subscribeConnection(upload);
  }, [profile.id]);
  const submit = async (event) => {
    event.preventDefault();
    if (busy || !pinOk(pin)) return;
    setBusy(true); setError(null);
    try {
      const { data } = await api('/api/staff/unlock', { method: 'POST', body: { pin } });
      setUnlock({ ...data, profileId: profile.id });
    } catch (e) { setError(e.message); setPin(''); setBusy(false); }
  };
  return (
    <main className="app-shell grid min-h-screen place-items-center p-4">
      <section className="card w-full max-w-md border border-base-300 bg-base-100" aria-labelledby="closed-title">
        <div className="card-body gap-4">
          <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary"><LockIcon className="size-6" aria-hidden="true" /></span>
          <div><h1 id="closed-title" className="page-title">The store is closed</h1>
            <p className="mt-2">Hi {profile.full_name.trim().split(/\s+/)[0]}! You can use your account from <strong>{hourText(open)}</strong> to <strong>{hourText(close)}</strong>.</p></div>
          <form className="grid gap-3 border-t border-base-300 pt-4" onSubmit={submit}>
            <div><label className="block font-medium" htmlFor="unlock-pin">Owner’s PIN</label>
              <p className="text-sm text-base-content/70">Only the owner can open this account now. It stays open for 1 hour on this device.</p></div>
            {error && <div role="alert" className="alert alert-error">{error}</div>}
            <PinInput id="unlock-pin" value={pin} onChange={setPin} disabled={busy} />
            <button className="btn btn-primary h-12" disabled={busy || !pinOk(pin)}>{busy ? <Spin /> : <PasswordIcon className="size-4" aria-hidden="true" />}Open account</button>
          </form>
          <button type="button" className="btn btn-ghost" onClick={() => logout()}>Sign out</button>
        </div>
      </section>
    </main>
  );
}

/** Outside the store's hours a cashier sees only this, until the owner types their PIN. The owner is never locked out. */
export default function StoreHours({ children }) {
  const { profile } = useAuth();
  return useStoreStatus(profile) === 'locked' ? <StoreClosed key={profile.id} profile={profile} /> : children;
}

export function StoreHoursBar() {
  const { profile } = useAuth();
  const status = useStoreStatus(profile);
  if (status !== 'closing' && status !== 'unlocked') return null;
  return (
    <div className="offline-bars" role="status"><p className="offline-bar is-offline">
      {status === 'closing'
        ? <><ClockAppIcon className="size-5" aria-hidden="true" /><span><strong>The store is closed.</strong> Finish your last sale before {hourText(profile.cashier_hours.close, LATE_MINUTES)}.</span></>
        : <><PasswordIcon className="size-5" aria-hidden="true" /><span><strong>Opened by the owner</strong> until {formatTime(unlockedUntil())}.</span><button type="button" onClick={() => setUnlock(null)}>Lock now</button></>}
    </p></div>
  );
}
