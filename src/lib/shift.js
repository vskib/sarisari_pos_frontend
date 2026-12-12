import { useEffect } from 'react';
import { DEMO } from '../demo/mode.js';
import { api } from './api.js';
import { isOffline, subscribeConnection } from './connection.js';
import { todayYmd } from './format.js';

const SEEN_MS = 60_000;   // the server calls a cashier active for 3 minutes after the last one
const keyOf = (id) => `tindahan.shift:${id}`;
const memory = new Map();   // when the browser does not let the app save

function read(id) {
  try { return JSON.parse(window.localStorage.getItem(keyOf(id))) ?? memory.get(id) ?? null; } catch { return memory.get(id) ?? null; }
}
function save(id, shift) {
  memory.set(id, shift);
  try { window.localStorage.setItem(keyOf(id), JSON.stringify(shift)); } catch { /* kept in memory */ }
}

export const startedToday = (id) => read(id)?.day === todayYmd();

/** Tells the server, which emails the owner. Safe to repeat: there is only one email a day. */
async function send(id) {
  const shift = read(id);
  const { data } = await api('/api/shift', { method: 'POST', body: { started_at: shift.started_at } });
  save(id, { ...shift, sent: true });
  return data.owner_notified;
}

/** Saved on the device first, so selling never waits for the internet. Answers whether the owner was emailed. */
export function startShift(id) {
  save(id, { day: todayYmd(), started_at: new Date().toISOString(), sent: false });
  return send(id);
}

async function keepShift(id) {
  const shift = read(id);
  if (!shift || isOffline() || document.visibilityState === 'hidden') return;
  try {
    if (shift.sent) await api('/api/shift/seen', { method: 'POST' });
    else if (shift.day === todayYmd()) await send(id);
  } catch { /* tried again in a minute */ }
}

/** While a cashier has the app open: shows the owner they are active, and reports a start made without internet. */
export function useKeepShift(profile) {
  const id = !DEMO && profile.role === 'cashier' ? profile.id : null;
  useEffect(() => {
    if (!id) return undefined;
    const keep = () => { keepShift(id); };
    keep();
    const timer = window.setInterval(keep, SEEN_MS);
    const unsubscribe = subscribeConnection(keep);
    document.addEventListener('visibilitychange', keep);
    return () => { window.clearInterval(timer); unsubscribe(); document.removeEventListener('visibilitychange', keep); };
  }, [id]);
}
