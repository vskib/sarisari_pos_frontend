/**
 * Records that wait on this device until they are uploaded. Each one has its own storage entry, so two open tabs can
 * never overwrite each other's records. `time` is the field they are sorted by, oldest first.
 */
export function createQueue(prefix, time) {
  const listeners = new Set();
  let snapshot = null;
  const changed = () => { snapshot = null; listeners.forEach((listener) => listener()); };
  if (typeof window !== 'undefined') window.addEventListener('storage', (event) => { if (!event.key || event.key.startsWith(prefix)) changed(); });
  return {
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    list() {
      if (snapshot) return snapshot;
      const found = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (!key.startsWith(prefix)) continue;
        try { found.push(JSON.parse(window.localStorage.getItem(key))); } catch { /* not one of ours */ }
      }
      snapshot = found.sort((a, b) => a[time].localeCompare(b[time]));
      return snapshot;
    },
    has: (key) => window.localStorage.getItem(prefix + key) !== null,
    /** Throws when the device refuses to store it. */
    put(row) { window.localStorage.setItem(prefix + row.key, JSON.stringify(row)); changed(); },
    remove(key) { window.localStorage.removeItem(prefix + key); changed(); },
  };
}

/** Asks the browser not to clear this device's records when space runs low. */
export const keepStorage = () => { navigator.storage?.persist?.().catch(() => {}); };
