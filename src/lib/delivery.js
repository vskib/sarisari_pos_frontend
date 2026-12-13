const THIN_MARGIN = 0.1;   // earning less than 10% of the price

/** The cost of one piece, rounded the way the database does it. Never 0, which means "not known". */
export const unitCost = (totalPaid, pieces) => Math.max(1, Math.round(totalPaid / pieces));

/** What one sale of this product earns at this cost. A bundle is sold as a whole. Null when the cost is not known. */
export function checkMargin({ price_centavos, pack_size }, costCentavos) {
  if (!costCentavos || !price_centavos) return null;
  const profit = price_centavos - costCentavos * (pack_size ?? 1);
  const share = profit / price_centavos;
  return { profit, percent: Math.floor(share * 100), level: profit <= 0 ? 'none' : share < THIN_MARGIN ? 'thin' : 'ok' };
}
