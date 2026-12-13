import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Banknote, Bell, KeyRound, PackageX, ReceiptText, TriangleAlert, UserRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDateTime, formatDay, formatTime, todayYmd } from '../lib/format.js';
import { useFetch } from '../lib/hooks.js';
import { pesos } from '../lib/money.js';

const REFRESH_MS = 3 * 60_000;
const keyOf = (id) => `tindahan.bell-seen:${id}`;
const readSeen = (id) => { try { return window.localStorage.getItem(keyOf(id)) ?? ''; } catch { return ''; } };
const isNewer = (at, seen) => !seen || Date.parse(at) > Date.parse(seen);

const PIN_USE = {
  void: 'Someone typed your PIN wrong to void a sale',
  after_hours: 'Someone typed your PIN wrong to open this account after hours',
  switch: 'Someone typed a cashier’s PIN wrong to switch accounts',
};

/** What each kind says, and the page it opens. */
export function describe(row) {
  switch (row.type) {
    case 'shift_started': return { icon: UserRound, title: `${row.name} started selling`, detail: `Started at ${formatTime(row.started_at)}`, to: '/account' };
    case 'sale_voided': return { icon: ReceiptText, title: `${row.name} voided a ${pesos(row.total_centavos)} sale`, detail: `Reason: ${row.reason}`, to: '/sales', state: { saleId: row.sale_id } };
    case 'out_of_stock': return { icon: PackageX, title: `${row.product_name} ran out`, detail: 'Restock it to keep selling', to: '/inventory', state: { search: row.product_name } };
    case 'cash_difference': {
      const difference = row.counted_centavos - row.expected_centavos;
      return {
        icon: Banknote, title: `Cash is ${difference < 0 ? 'short' : 'over'} by ${pesos(Math.abs(difference))}`,
        detail: `${formatDay(row.date)}: counted ${pesos(row.counted_centavos)}, expected ${pesos(row.expected_centavos)}`,
        ...(row.date === todayYmd() ? { to: '/cash' } : { to: '/sales', state: { day: row.date } }),   // the Cash page only shows today
      };
    }
    case 'wrong_pins': return { icon: TriangleAlert, title: `${row.count} wrong PIN tries on ${row.name}’s account`, detail: PIN_USE[row.purpose], to: '/account' };
    case 'after_hours_opened': return { icon: KeyRound, title: `${row.name}’s account was opened after hours`, detail: 'If this was not you, change your PIN now', to: '/account' };
    case 'offline_price': return { icon: TriangleAlert, title: `Check a ${pesos(row.total_centavos)} offline sale by ${row.name}`, detail: 'A price or bundle size does not match your product list', to: '/sales', state: { saleId: row.sale_id } };
    case 'offline_limit': return { icon: TriangleAlert, title: `${row.name}’s offline Utang sale went over the limit`, detail: `${pesos(row.total_centavos)} sale made without internet`, to: '/sales', state: { saleId: row.sale_id } };
    default: return null;   // a kind that this version of the app does not know yet
  }
}

export default function NotificationBell({ profile }) {
  const list = useFetch(() => api('/api/notifications'), []);
  const { reload } = list;
  const location = useLocation();
  const box = useRef(null);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => readSeen(profile.id));
  const [newSince, setNewSince] = useState('');   // keeps the new ones marked while the list is open

  useEffect(() => {
    const refresh = () => { if (document.visibilityState !== 'hidden') reload(); };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [reload]);
  useEffect(() => { setOpen(false); }, [location.key]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    const onPress = (event) => { if (!box.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPress); };
  }, [open]);
  // Seen means shown in the open list. The server's time is used, so a wrong clock on this device does not hide anything.
  const answeredAt = list.data?.now;
  useEffect(() => {
    if (!open || !answeredAt) return;
    setSeen(answeredAt);
    try { window.localStorage.setItem(keyOf(profile.id), answeredAt); } catch { /* the number comes back next time */ }
  }, [open, answeredAt, profile.id]);

  const rows = (list.data?.data ?? []).map((row) => ({ ...row, text: describe(row) })).filter((row) => row.text);
  const unread = rows.filter((row) => isNewer(row.at, seen)).length;
  const toggle = () => {
    if (!open) { setNewSince(seen); reload(); }
    setOpen(!open);
  };
  return (
    <div className="relative" ref={box}>
      <button type="button" className="app-bell" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} onClick={toggle}>
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 && <span className="app-bell-count" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && <section className="app-bell-list" aria-label="Notifications">
        <h2 className="border-b border-base-300 px-4 py-3 font-semibold">Notifications</h2>
        {list.error && <p role="alert" className="px-4 py-3 text-sm text-error">{list.error.message}</p>}
        {!list.data && list.loading && <p className="px-4 py-6 text-center text-sm text-base-content/70">Loading…</p>}
        {list.data && rows.length === 0 && <p className="px-4 py-6 text-center text-sm text-base-content/70">Nothing in the last 7 days.</p>}
        <ul className="divide-y divide-base-300">{rows.map(({ id, at, text: { icon: Icon, title, detail, to, state } }) => {
          const fresh = isNewer(at, newSince);
          return (
            <li key={id}><Link to={to} state={state} className={`flex gap-3 px-4 py-3 hover:bg-base-200${fresh ? ' bg-primary/5' : ''}`}>
              <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-sm"><strong className="block break-words font-semibold">{title}</strong>
                <span className="block break-words text-base-content/70">{detail}</span>
                <span className="block text-xs text-base-content/70">{formatDateTime(at)}</span></span>
              {fresh && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">New</span></span>}
            </Link></li>);
        })}</ul>
      </section>}
    </div>
  );
}
