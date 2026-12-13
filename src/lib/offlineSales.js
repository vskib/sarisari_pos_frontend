import { api } from './api.js';
import { applyOfflineSale } from './offlineCatalog.js';
import { pendingPayments, refusePayment, removeOfflinePayment } from './offlinePayments.js';
import { createQueue, keepStorage } from './offlineQueue.js';

// Sales made without internet wait here until they are uploaded. The server saves a sale once, however often it is sent.
const queue = createQueue('tindahan.offline-sale:', 'sold_at');
let running = null;
/** Every sale waiting on this device, oldest first. */
export const pendingSales = queue.list;
export const subscribeSales = queue.subscribe;
export const removeOfflineSale = queue.remove;

/** Saves a finished checkout on this device. Throws when the device refuses to store it. */
export function saveOfflineSale({ key, cart, cash, paymentMethod, customerId, soldAt }, { profile, customer }) {
  const total = cart.reduce((sum, line) => sum + line.price_centavos * line.qty, 0);
  const sale = {
    key, cashier_id: profile.id, cashier_name: profile.full_name, sold_at: soldAt ?? new Date().toISOString(),
    items: cart.map((line) => ({
      product_id: line.custom ? null : line.product_id, name: line.name,
      unit_price_centavos: line.price_centavos, qty: line.qty, units_per_sale: line.units_per_sale ?? 1,
    })),
    cash_received_centavos: cash, payment_method: paymentMethod, customer_id: customerId, error: null,
  };
  sale.receipt = {
    txn_no: 'Given after upload', created_at: sale.sold_at, cashier_name: profile.full_name, store_name: profile.store_name,
    total_centavos: total, cash_received_centavos: cash, change_centavos: cash - total,
    payment_method: paymentMethod, customer_name: customer?.name ?? null, offline: true,
    items: sale.items.map((item) => ({
      product_id: item.product_id, product_name: item.name, qty: item.qty, unit_price_centavos: item.unit_price_centavos,
      line_total_centavos: item.unit_price_centavos * item.qty, sale_unit: item.units_per_sale > 1 ? 'pack' : 'piece', units_per_sale: item.units_per_sale,
    })),
  };
  const isNew = !queue.has(key);
  queue.put(sale);
  keepStorage();
  if (isNew) applyOfflineSale(sale);
  return sale.receipt;
}

const sendSale = ({ key, sold_at, items, cash_received_centavos, payment_method, customer_id }) => api('/api/checkout/offline', {
  method: 'POST', body: { idempotency_key: key, sold_at, items, cash_received_centavos, payment_method, customer_id },
});
const sendPayment = ({ key, customer_id, amount_centavos, payment_method, paid_at }) => api(`/api/customers/${customer_id}/payments/offline`, {
  method: 'POST', body: { idempotency_key: key, amount_centavos, payment_method, paid_at },
});

async function upload(cashierId, retryRefused) {
  let uploaded = 0;
  /** Sends one kind of record. False means stop: the rest has to wait too. */
  const sendAll = async (rows, send, remove, refuse) => {
    for (const row of rows.filter((one) => one.cashier_id === cashierId && (retryRefused || !one.error))) {
      try {
        await send(row);
        remove(row.key);
        uploaded += 1;
      } catch (error) {
        // Only a clear "no" about this record needs a person. No internet, a busy server or an ended sign-in: try again later.
        if (![400, 404, 409, 422].includes(error.status)) return false;
        refuse(row, error.message);
      }
    }
    return true;
  };
  // Sales first: a payment may be for Utang that is still waiting here.
  if (await sendAll(pendingSales(), sendSale, removeOfflineSale, (sale, error) => queue.put({ ...sale, error }))) {
    await sendAll(pendingPayments(), sendPayment, removeOfflinePayment, refusePayment);
  }
  if (uploaded) {
    window.dispatchEvent(new Event('offline-sales-uploaded'));
    window.dispatchEvent(new Event('cash-drawer-update'));
  }
  return uploaded;
}

const count = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : null);
/** "2 sales and 1 Utang payment", or an empty text when there is nothing. */
export const describeWaiting = (sales, payments) => [count(sales, 'sale', 'sales'), count(payments, 'Utang payment', 'Utang payments')].filter(Boolean).join(' and ');
/** What this person still has waiting on this device, in words. */
export const waitingFor = (cashierId) => describeWaiting(...[pendingSales(), pendingPayments()].map((rows) => rows.filter((row) => row.cashier_id === cashierId).length));

/** Uploads this person's waiting sales and Utang payments, one at a time. */
export function uploadOfflineSales(cashierId, { retryRefused = false } = {}) {
  running ??= upload(cashierId, retryRefused).finally(() => { running = null; });
  return running;
}
