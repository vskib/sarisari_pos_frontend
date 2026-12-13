import { useEffect } from 'react';
import { api } from './api.js';
import { todayYmd } from './format.js';
import { useFetch } from './hooks.js';

// The opening cash belongs to the whole store, so one person records it and nobody else is asked that day.
const RECORDED_KEY = 'tindahan.opening-cash';
const skippedKey = (profileId) => `tindahan.opening-cash-skipped:${profileId}`;
const memory = new Map();   // when the browser does not let the app save
const isToday = (key) => {
  try { return (window.localStorage.getItem(key) ?? memory.get(key)) === todayYmd(); } catch { return memory.get(key) === todayYmd(); }
};
const setToday = (key) => {
  try { window.localStorage.setItem(key, todayYmd()); } catch { memory.set(key, todayYmd()); }
};

export const openingDone = () => isToday(RECORDED_KEY);
export const openingSkipped = (profileId) => isToday(skippedKey(profileId));
export const skipOpening = (profileId) => setToday(skippedKey(profileId));

const loadDrawer = async () => (await api(`/api/cash-drawer?date=${todayYmd()}`)).data;
const isRecorded = (day) => day.opening_recorded || Number(day.opening_cash_centavos) > 0;
// After the closing count it is too late to ask.
const isNeeded = (day) => !isRecorded(day) && day.counted_cash_centavos == null;

/** Whether today's opening cash is still missing: true, false, or null while that is not known. */
export function useOpeningNeeded() {
  const drawer = useFetch(async () => {
    if (openingDone()) return false;
    const day = await loadDrawer();
    if (isRecorded(day)) setToday(RECORDED_KEY);
    return isNeeded(day);
  }, []);
  const { reload } = drawer;
  useEffect(() => {
    window.addEventListener('cash-drawer-update', reload);
    return () => window.removeEventListener('cash-drawer-update', reload);
  }, [reload]);
  return { needed: drawer.data, failed: Boolean(drawer.error) };
}

/** Saves it, unless another device did first. Answers the amount that is now recorded. */
export async function saveOpening(amount) {
  const day = await loadDrawer();
  if (!isRecorded(day)) await api(`/api/cash-drawer?date=${todayYmd()}`, { method: 'PUT', body: { opening_cash_centavos: amount } });
  setToday(RECORDED_KEY);
  return isRecorded(day) ? Number(day.opening_cash_centavos) : amount;
}
