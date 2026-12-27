import { useEffect, useRef, useState } from 'react';

const UNDO_MS = 6000;

/** Offers to take back the last step for 6 seconds. Pointing at it or focusing it stops the clock. Give each step its own `key`. */
export default function UndoBar({ text, onUndo, onExpire }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const left = useRef(UNDO_MS);
  const expire = useRef(onExpire);
  expire.current = onExpire;
  const waiting = hovered || focused;
  useEffect(() => {
    if (waiting) return undefined;
    const started = Date.now();
    const timer = setTimeout(() => expire.current(), left.current);
    return () => { clearTimeout(timer); left.current -= Date.now() - started; };
  }, [waiting]);
  return (
    <div className="undo-bar" onPointerEnter={(e) => { if (e.pointerType !== 'touch') setHovered(true); }} onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      <span className="min-w-0 truncate">{text}</span>
      <button type="button" className="undo-button" onClick={onUndo}>Undo</button>
    </div>
  );
}
