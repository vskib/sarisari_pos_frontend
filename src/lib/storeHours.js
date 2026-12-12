import { useEffect, useReducer } from 'react';

// When cashier accounts work. The server decides and refuses everything else; this only shows the right screen.
const DAY = 1440;
export const LATE_MINUTES = 15;   // to finish the last customer; the server allows a few minutes more
const listeners = new Set();
const changed = () => listeners.forEach((listener) => listener());
let clockError = 0;   // how far this device's clock is from the server's
let unlock = null;    // { profileId, token, until }: kept in memory, so closing or refreshing the app locks it again

export const storeNow = () => Date.now() + clockError;
export function setServerTime(iso) {
  const time = Date.parse(iso ?? '');
  if (Number.isNaN(time)) return;
  clockError = time - Date.now();
  changed();
}
export const unlockToken = () => unlock?.token ?? null;
export function setUnlock(value) { unlock = value; changed(); }

/** open, closing (the last minutes after closing time), unlocked (by the owner) or locked. */
export function storeStatus(profile, now = storeNow()) {
  const hours = profile.role === 'cashier' ? profile.cashier_hours : null;
  if (!hours) return 'open';
  const minutes = Math.floor((now / 60_000 + 8 * 60) % DAY);   // Philippine time
  if (minutes >= hours.open * 60 && minutes < hours.close * 60) return 'open';
  if (unlock?.profileId === profile.id && Date.parse(unlock.until) > now) return 'unlocked';
  return (minutes - hours.close * 60 + DAY) % DAY < LATE_MINUTES ? 'closing' : 'locked';
}
export const unlockedUntil = () => unlock?.until ?? null;

export function useStoreStatus(profile) {
  const [, check] = useReducer((count) => count + 1, 0);
  useEffect(() => {
    listeners.add(check);
    const timer = window.setInterval(check, 10_000);
    return () => { listeners.delete(check); window.clearInterval(timer); };
  }, []);
  return storeStatus(profile);
}

/** 5 is "5:00 AM", 24 is "12:00 midnight". */
export function hourText(hour, minutes = 0) {
  if (!minutes && hour % 24 === 0) return '12:00 midnight';
  if (!minutes && hour === 12) return '12:00 noon';
  return `${hour % 12 || 12}:${String(minutes).padStart(2, '0')} ${hour % 24 < 12 ? 'AM' : 'PM'}`;
}
