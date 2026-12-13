import { applyOfflinePayment } from './offlineCatalog.js';
import { createQueue, keepStorage } from './offlineQueue.js';

// Utang payments received without internet. offlineSales.js uploads them, after the sales.
const queue = createQueue('tindahan.offline-payment:', 'paid_at');
export const pendingPayments = queue.list;
export const subscribePayments = queue.subscribe;
export const removeOfflinePayment = queue.remove;
export const refusePayment = (payment, error) => queue.put({ ...payment, error });

/** Keeps a payment on this device. `key` is the one already used online, so it is saved once even if that try got through. */
export function saveOfflinePayment({ key, customer, amount, paymentMethod }, profile) {
  const isNew = !queue.has(key);
  queue.put({
    key, cashier_id: profile.id, cashier_name: profile.full_name, customer_id: customer.id, customer_name: customer.name,
    amount_centavos: amount, payment_method: paymentMethod, paid_at: new Date().toISOString(), error: null,
  });
  keepStorage();
  if (isNew) applyOfflinePayment(customer.id, amount);
}
