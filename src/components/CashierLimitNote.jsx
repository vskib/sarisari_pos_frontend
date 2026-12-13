import { useAuth } from '../auth/AuthContext.jsx';
import { pesos } from '../lib/money.js';

/** Shown to cashiers in place of the limit box: the store decides the limit of the customers they add. */
export default function CashierLimitNote() {
  const limit = useAuth()?.profile?.cashier_utang_limit_centavos;
  return <p className="text-sm">{limit == null ? 'The store sets the Utang limit.' : <>Utang limit: <strong className="tabular-nums">{pesos(limit)}</strong>.</>} Only the owner can change it.</p>;
}
