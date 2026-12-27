import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useCloseRequest } from '../lib/closeRequest.js';
import { openDialog } from '../lib/motion.js';
import { CloseIcon } from './icons.jsx';

/** Esc and the phone's Back button close the dialog unless dismissible={false}. */
export default function Modal({ title, onClose, children, footer, size = '', dismissible = true }) {
  const titleId = useId();
  const ref = useRef(null);
  useCloseRequest(() => { if (dismissible) onClose?.(); });
  useLayoutEffect(() => openDialog(ref.current, ref.current.firstElementChild), []);
  // Once, when it opens: focusing again on every change would pull the cursor out of the field being typed in.
  useEffect(() => {
    if (ref.current?.contains(document.activeElement)) return;
    ref.current?.querySelector('input:not([disabled]), select, textarea, button.btn-primary')?.focus();
  }, []);
  return createPortal(
    <div className="modal modal-open" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
      <div className={`modal-box max-h-[calc(100dvh-2rem-var(--safe-top)-var(--safe-bottom))] p-0 ${size}`}>
        <div className="flex items-center justify-between border-b border-base-300 px-5 py-4">
          <h2 className="text-xl font-bold" id={titleId}>{title}</h2>
          {dismissible && <button type="button" className="tap-area btn btn-sm btn-circle btn-ghost" aria-label="Close" onClick={onClose}><CloseIcon className="size-4" aria-hidden="true" /></button>}
        </div>
        <div className="max-h-[calc(100dvh-12rem-var(--safe-top)-var(--safe-bottom))] overflow-y-auto p-5">{children}</div>
        {footer && <div className="modal-action mt-0 border-t border-base-300 px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
