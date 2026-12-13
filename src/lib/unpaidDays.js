import { todayYmd } from './format.js';

/** Days since the oldest Utang that is still unpaid, or null when nothing is owed. */
export const unpaidDays = (customer, today = todayYmd()) => (customer.oldest_unpaid_on && Number(customer.outstanding_centavos) > 0
  ? Math.max(0, Math.round((Date.parse(customer.oldest_unpaid_on) - Date.parse(today)) / -86_400_000)) : null);
export const unpaidText = (days) => (days === 0 ? 'Unpaid since today' : `Unpaid for ${days} ${days === 1 ? 'day' : 'days'}`);

const byName = (a, b) => a.name.localeCompare(b.name);
const owed = (customer) => Number(customer.outstanding_centavos);
export const UTANG_SORTS = {
  oldest: { label: 'Longest unpaid first', compare: (a, b) => (unpaidDays(b) ?? -1) - (unpaidDays(a) ?? -1) || owed(b) - owed(a) || byName(a, b) },
  most: { label: 'Owes the most first', compare: (a, b) => owed(b) - owed(a) || byName(a, b) },
  name: { label: 'Name, A to Z', compare: byName },
};
