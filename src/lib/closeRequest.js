import { useEffect, useRef, useState } from 'react';

// For browsers without CloseWatcher, such as Safari: Esc closes whatever was opened last.
const openOnes = [];
const onKey = (event) => { if (event.key === 'Escape') openOnes.at(-1)?.(); };

/**
 * Calls onClose when the person presses the phone's Back button or Esc while something is open on top of the page.
 * onClose may refuse, for example while saving. The next Back or Esc then asks again.
 */
export function useCloseRequest(onClose, open = true) {
  const latest = useRef(onClose);   // a new watcher on every render would change which one is on top
  latest.current = onClose;
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!open) return undefined;
    if ('CloseWatcher' in window) {
      const watcher = new window.CloseWatcher();
      // A watcher works once, so make another in case this stays open.
      watcher.onclose = () => { setRound((n) => n + 1); latest.current?.(); };
      return () => watcher.destroy();
    }
    const close = () => latest.current?.();
    if (openOnes.push(close) === 1) document.addEventListener('keydown', onKey);
    return () => {
      openOnes.splice(openOnes.indexOf(close), 1);
      if (!openOnes.length) document.removeEventListener('keydown', onKey);
    };
  }, [open, round]);
}
