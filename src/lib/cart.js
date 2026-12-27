// Pure cart helpers. Totals here are for DISPLAY only; the server recalculates every price and total.
export const MAX_QTY = 9999;
export const addProduct = (cart, p) => {
  const unitsPerSale = p.sale_mode === 'bundle' ? p.pack_size : 1;
  const available = Math.floor(p.stock_qty / unitsPerSale);
  if (!Number.isInteger(unitsPerSale) || unitsPerSale < 1 || available < 1) return cart;
  const i = cart.findIndex((l) => l.product_id === p.id);
  if (i >= 0) return setQty(cart, p.id, cart[i].qty + 1);
  return [...cart, {
    product_id: p.id, name: p.name, price_centavos: p.price_centavos, qty: 1,
    stock: available, sale_mode: p.sale_mode ?? 'individual', units_per_sale: unitsPerSale,
  }];
};
/** `price` is for one; the line total is price x quantity. Custom items have no stock to run out of. */
export const addCustomItem = (cart, name, price, qty = 1) => [
  ...cart,
  {
    product_id: `custom:${crypto.randomUUID()}`,
    name,
    price_centavos: price,
    qty,
    stock: MAX_QTY,
    sale_mode: 'individual',
    units_per_sale: 1,
    custom: true,
  },
];

/** Sets a quantity, capped at known stock; 0 or less removes the line. */
export const setQty = (cart, id, qty) => {
  if (!Number.isInteger(qty)) return cart;
  if (qty <= 0) return removeLine(cart, id);
  return cart.map((l) => (l.product_id === id ? { ...l, qty: Math.min(qty, l.custom ? MAX_QTY : l.stock, MAX_QTY) } : l));
};
/** Brings a kept order up to date with today's prices and stock. `gone` lists what can no longer be sold. */
export function refreshCart(cart, products) {
  const byId = new Map(products.map((product) => [product.id, product]));
  const gone = [];
  let changed = false;
  const lines = cart.flatMap((line) => {
    if (line.custom) return [line];
    const product = byId.get(line.product_id);
    const units = product?.sale_mode === 'bundle' ? product.pack_size : 1;
    const stock = product ? Math.floor(product.stock_qty / units) : 0;
    if (stock < 1) { gone.push(line.name); return []; }
    if (product.price_centavos !== line.price_centavos || units !== line.units_per_sale || line.qty > stock) changed = true;
    return [{ ...line, name: product.name, price_centavos: product.price_centavos, qty: Math.min(line.qty, stock), stock, sale_mode: product.sale_mode ?? 'individual', units_per_sale: units }];
  });
  return { cart: lines, gone, changed };
}
/** Puts a removed line back where it was. */
export const restoreLine = (cart, line, index) => (cart.some((l) => l.product_id === line.product_id)
  ? cart : [...cart.slice(0, index), line, ...cart.slice(index)]);
export const removeLine = (cart, id) => cart.filter((l) => l.product_id !== id);
export const cartTotal = (cart) => cart.reduce((sum, l) => sum + l.price_centavos * l.qty, 0);
export const cartCount = (cart) => cart.reduce((sum, l) => sum + l.qty, 0);
/** Exactly what is sent to the server: ids and quantities only, plus the price of one for custom items. No totals. */
export const toCheckoutItems = (cart) => cart.map((line) => line.custom
  ? { custom_name: line.name, custom_amount_centavos: line.price_centavos, ...(line.qty > 1 && { custom_qty: line.qty }) }
  : { product_id: line.product_id, qty: line.qty });
