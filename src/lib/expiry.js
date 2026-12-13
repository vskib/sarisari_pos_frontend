import { todayYmd } from './format.js';

export const SELL_FIRST_DAYS = 30;   // the same as the list in Inventory

export const daysLeft = (product, today = todayYmd()) => (product.expiry_date
  ? Math.round((Date.parse(product.expiry_date) - Date.parse(today)) / 86_400_000) : null);
export const isExpired = (product, today) => (daysLeft(product, today) ?? 0) < 0;
export const daysLeftText = (days) => (days === 0 ? 'Expires today' : days === 1 ? 'Expires tomorrow' : `Expires in ${days} days`);

/** In stock, close to its date, and still good. Expired stock is never offered first. */
export function sellsFirst(product, today) {
  const days = daysLeft(product, today);
  return days != null && days >= 0 && days <= SELL_FIRST_DAYS
    && product.stock_qty >= (product.sale_mode === 'bundle' ? product.pack_size : 1);
}
/** The soonest to expire on top; everything else keeps its order. */
export function soonestFirst(products, today = todayYmd()) {
  const soon = products.filter((product) => sellsFirst(product, today)).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  return soon.length ? [...soon, ...products.filter((product) => !sellsFirst(product, today))] : products;
}
