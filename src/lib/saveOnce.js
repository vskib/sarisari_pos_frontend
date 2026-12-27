import { useCallback, useState } from 'react';
import { isAmbiguous } from './checkout.js';

/**
 * An id sent with a new record, so the server recognizes the same one sent again and saves it once.
 * Keep it until the save succeeds, even if the form is edited. Renew it for the next record.
 */
export function useSaveId() {
  const [id, setId] = useState(() => crypto.randomUUID());
  const renew = useCallback(() => setId(crypto.randomUUID()), []);
  return [id, renew];
}
/** `button` is what the form's own save button says. */
export const saveError = (error, button = 'Save') => (isAmbiguous(error)
  ? `We are not sure if this was saved. Press ${button} again. It will never be saved twice.` : error.message);
/** The first try did get through, but the form was changed before it was sent again. */
export const alreadySaved = (error) => error.code === 'IDEMPOTENCY_KEY_REUSED';
