import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { useFetchMock, apiMock } = vi.hoisted(() => ({ useFetchMock: vi.fn(), apiMock: vi.fn() }));
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ profile: { id: 'test-user' } }) }));
vi.mock('../lib/hooks.js', () => ({
  useDebounced: (value) => value,
  useFetch: useFetchMock,
}));
vi.mock('../lib/api.js', () => ({ api: apiMock }));

import POS from './POS.jsx';

describe('POS order', () => {
  const product = { id: 'p1', name: 'Canned Milk', category: 'Dairy', price_centavos: 5500, stock_qty: 50, low_stock_threshold: 1, sale_mode: 'individual' };
  const people = [{ id: 'c1', name: 'Aling Nena', outstanding_centavos: 0 }, { id: 'c2', name: 'Cora Santos', outstanding_centavos: 0 }];
  const state = (rows) => ({ data: { data: rows }, loading: false, error: null, reload: vi.fn() });

  beforeEach(() => {
    window.localStorage.clear();
    useFetchMock.mockReset();
    apiMock.mockReset();
    const states = [state([product]), state([]), state(people)];
    useFetchMock.mockImplementation(() => states[(useFetchMock.mock.calls.length - 1) % states.length]);
  });

  it('charges Utang only to a chosen customer, then starts the next sale on Cash', async () => {
    apiMock.mockResolvedValue({ data: {
      sale_id: 's1', txn_no: 'TXN-1', created_at: '2026-12-12T01:00:00Z', cashier_name: 'Ana', store_name: 'Store',
      total_centavos: 5500, cash_received_centavos: 5500, change_centavos: 0, payment_method: 'utang', customer_name: 'Cora Santos', items: [],
    } });
    const user = userEvent.setup();
    render(<POS />);
    const card = screen.getByText('Canned Milk').closest('button');
    await user.click(card);
    await user.click(screen.getByRole('button', { name: 'Charge to Utang' }));
    expect(screen.getByLabelText('Utang customer')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Complete sale' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add customer' })).toBeEnabled();

    await user.selectOptions(screen.getByLabelText('Utang customer'), 'c2');
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    expect(apiMock).toHaveBeenCalledWith('/api/checkout', expect.objectContaining({
      body: expect.objectContaining({ payment_method: 'utang', customer_id: 'c2' }),
    }));

    await user.click(await screen.findByRole('button', { name: 'Next customer' }));
    expect(screen.getByRole('button', { name: 'Cash' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(card);
    await user.click(screen.getByRole('button', { name: 'Charge to Utang' }));
    expect(screen.getByLabelText('Utang customer')).toHaveValue('');
  });

  it('sells several of a custom item and lets the quantity be changed in the order', async () => {
    apiMock.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByRole('button', { name: 'Custom item' }));
    fireEvent.change(screen.getByLabelText('Item name'), { target: { value: 'Ice' } });
    fireEvent.change(screen.getByLabelText('Price each (₱)'), { target: { value: '5' } });
    expect(screen.getByLabelText('Quantity')).toHaveValue(1);
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '3' } });
    await user.click(screen.getByRole('button', { name: 'Add to order' }));
    expect(screen.getByTestId('total')).toHaveTextContent('₱15.00');
    await user.click(screen.getByRole('button', { name: 'Increase Ice' }));
    expect(screen.getByTestId('total')).toHaveTextContent('₱20.00');
    fireEvent.change(screen.getByLabelText('Quantity of Ice'), { target: { value: '12' } });
    expect(screen.getByTestId('total')).toHaveTextContent('₱60.00');
    await user.click(screen.getByRole('button', { name: 'Exact' }));
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    expect(apiMock.mock.calls[0][1].body).toMatchObject({
      items: [{ custom_name: 'Ice', custom_amount_centavos: 500, custom_qty: 12 }], cash_received_centavos: 6000,
    });
  });

  it('keeps the phone order open while a sale is saving, and closes it after', async () => {
    let refuse;
    apiMock.mockReturnValue(new Promise((_, reject) => { refuse = () => reject(Object.assign(new Error('Not enough stock'), { status: 422 })); }));
    const user = userEvent.setup();
    render(<POS />);
    const order = screen.getByRole('complementary', { name: 'Current order' });
    await user.click(screen.getByText('Canned Milk').closest('button'));
    await user.click(screen.getByRole('button', { name: /View order/ }));
    expect(order).toHaveClass('is-open');
    await user.click(screen.getByRole('button', { name: 'Exact' }));
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    await user.keyboard('{Escape}');
    await user.click(document.querySelector('.pos-order-backdrop'));
    expect(order).toHaveClass('is-open');
    refuse();
    expect((await screen.findAllByText('Not enough stock')).length).toBeGreaterThan(0);
    await user.keyboard('{Escape}');
    expect(order).not.toHaveClass('is-open');
  });

  it('keeps an unfinished order when the person leaves the page, with today’s price', async () => {
    const user = userEvent.setup();
    const first = render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    await user.click(screen.getByText('Canned Milk', { selector: 'button *' }).closest('button'));
    first.unmount();
    product.price_centavos = 6000;
    const second = render(<POS />);
    product.price_centavos = 5500;
    expect((await screen.findAllByText(/A price or the stock changed/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('₱120.00').length).toBeGreaterThan(0);
    second.unmount();
    const other = JSON.parse(window.localStorage.getItem('tindahan.order:test-user'));
    window.localStorage.setItem('tindahan.order:test-user', JSON.stringify({ ...other, day: '2020-01-01' }));
    render(<POS />);
    expect(screen.queryByText('₱120.00')).not.toBeInTheDocument();
  });

  it('finishes the sale on this device when there is no internet', async () => {
    apiMock.mockRejectedValue(Object.assign(new Error('No internet'), { status: 0 }));
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    fireEvent.change(screen.getByLabelText('Cash received (₱)'), { target: { value: '100' } });
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    expect(await screen.findByText(/Saved on this device/)).toBeInTheDocument();
    expect(screen.getByTestId('final-change')).toHaveTextContent('₱45.00');
    const kept = Object.keys(window.localStorage).filter((key) => key.startsWith('tindahan.offline-sale:'));
    expect(kept).toHaveLength(1);
    // The same key as the request that got no answer, so the server can never record the sale twice.
    expect(kept[0]).toContain(apiMock.mock.calls[0][1].body.idempotency_key);
    expect(Object.keys(window.localStorage).some((key) => key.includes('pending-checkout'))).toBe(false);
  });

  it('asks to check the sale instead of calling it complete when this device cannot keep it', async () => {
    apiMock.mockRejectedValue(Object.assign(new Error('No internet'), { status: 0 }));
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    fireEvent.change(screen.getByLabelText('Cash received (₱)'), { target: { value: '100' } });
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    expect(await screen.findByRole('button', { name: 'Retry the same sale' })).toBeInTheDocument();
    expect(screen.queryByTestId('receipt')).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it('lets a quantity be erased and retyped, and restores it when left blank', async () => {
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    const qty = screen.getByLabelText('Quantity of Canned Milk');
    await user.type(qty, '{Backspace}');
    expect(qty).toHaveValue('');
    await user.type(qty, '5');
    expect(qty).toHaveValue('5');
    expect(screen.getByTestId('total')).toHaveTextContent('₱275.00');
    await user.type(qty, '{Backspace}');
    await user.tab();
    expect(qty).toHaveValue('5');
  });
});

describe('POS typing and scanning', () => {
  const milk = { id: 'p1', name: 'Canned Milk', category: 'Dairy', barcode: '48001234', price_centavos: 5500, stock_qty: 50, low_stock_threshold: 1, sale_mode: 'individual' };
  const soap = { ...milk, id: 'p2', name: 'Soap', barcode: '99887766', price_centavos: 1000 };
  const state = (rows) => ({ data: { data: rows }, loading: false, error: null, reload: vi.fn() });
  const scan = (user, code) => user.keyboard(`${code}{Enter}`);   // no pause between keys, like a scanner

  beforeEach(() => {
    window.localStorage.clear();
    useFetchMock.mockReset();
    apiMock.mockReset();
    apiMock.mockResolvedValue({ data: soap });
    const states = [state([milk, soap]), state([]), state([])];
    useFetchMock.mockImplementation(() => states[(useFetchMock.mock.calls.length - 1) % states.length]);
  });

  it('keeps every key of fast typing', async () => {
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByRole('button', { name: 'Custom item' }));
    await user.type(screen.getByLabelText('Item name'), 'Ice candy');
    await user.type(screen.getByLabelText('Price each (₱)'), '12.50');
    await user.clear(screen.getByLabelText('Quantity'));
    await user.type(screen.getByLabelText('Quantity'), '10');
    await user.click(screen.getByRole('button', { name: 'Add to order' }));
    expect(screen.getByTestId('total')).toHaveTextContent('₱125.00');
    const qty = screen.getByLabelText('Quantity of Ice candy');
    await user.clear(qty);
    await user.type(qty, '12');
    expect(qty).toHaveValue('12');
    await user.type(screen.getByLabelText('Cash received (₱)'), '1000');
    expect(screen.getByLabelText('Cash received (₱)')).toHaveValue('1000');
    expect(apiMock).not.toHaveBeenCalled();
  });

  it('does not take a person typing fast and pressing Enter for a scanner', async () => {
    const user = userEvent.setup({ delay: 70 });
    render(<POS />);
    const cash = screen.getByLabelText('Cash received (₱)');
    await user.type(cash, '1000{Enter}');
    expect(cash).toHaveValue('1000');
    expect(apiMock).not.toHaveBeenCalled();
  });

  it.each([['filled', '7'], ['empty', '']])('adds a scanned product and leaves the %s quantity box as it was', async (_, text) => {
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    const qty = screen.getByLabelText('Quantity of Canned Milk');
    await user.clear(qty);
    await user.type(qty, '7');
    if (!text) await user.clear(qty);
    await new Promise((resolve) => { setTimeout(resolve, 80); });
    await scan(user, '99887766');
    expect(await screen.findByLabelText('Quantity of Soap')).toHaveValue('1');
    expect(apiMock).toHaveBeenCalledWith('/api/products/by-barcode?barcode=99887766');
    expect(screen.getByLabelText('Quantity of Canned Milk')).toHaveValue('7');
    expect(screen.getByTestId('total')).toHaveTextContent('₱395.00');
  });

  it('adds one more when the product whose quantity is being edited is scanned', async () => {
    apiMock.mockResolvedValue({ data: milk });
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByText('Canned Milk').closest('button'));
    await user.click(screen.getByLabelText('Quantity of Canned Milk'));
    await scan(user, '48001234');
    await vi.waitFor(() => expect(screen.getByLabelText('Quantity of Canned Milk')).toHaveValue('2'));
  });

  it('does not submit a form or leave the barcode in it', async () => {
    const user = userEvent.setup();
    render(<POS />);
    await user.click(screen.getByRole('button', { name: 'Custom item' }));
    fireEvent.change(screen.getByLabelText('Price each (₱)'), { target: { value: '5' } });
    await user.click(screen.getByLabelText('Item name'));
    await scan(user, '99887766');
    expect(await screen.findByLabelText('Quantity of Soap')).toHaveValue('1');
    expect(screen.getByLabelText('Item name')).toHaveValue('');
    expect(screen.getByTestId('total')).toHaveTextContent('₱10.00');
  });

  it('adds a product once when scanned into the search box', async () => {
    const user = userEvent.setup();
    render(<POS />);
    const search = screen.getByLabelText('Search products by name or barcode');
    await user.click(search);
    await scan(user, '99887766');
    expect(await screen.findByLabelText('Quantity of Soap')).toHaveValue('1');
    expect(search).toHaveValue('');
    expect(apiMock).toHaveBeenCalledTimes(1);
  });
});

describe('POS product cards', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useFetchMock.mockReset();
    apiMock.mockReset();
  });

  it('shows product name, category, price, and stock together when a barcode is also present', () => {
    const product = {
      id: 'product-1',
      name: 'Mahabang Pangalan ng Produktong Dapat Buong Makita',
      image_path: 'products/product-1.jpg',
      barcode: '123456789',
      category: 'Meryenda',
      price_centavos: 4000,
      stock_qty: 3,
      low_stock_threshold: 1,
      sale_mode: 'individual',
    };
    const fetchStates = [
      { data: { data: [product] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: [] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: [] }, loading: false, error: null, reload: vi.fn() },
    ];
    useFetchMock.mockImplementation(() => fetchStates[(useFetchMock.mock.calls.length - 1) % fetchStates.length]);

    render(<POS />);

    const name = screen.getByText(product.name);
    const card = name.closest('.pos-product-card');
    expect(card).toHaveTextContent('Meryenda');
    expect(card).toHaveTextContent('₱40.00');
    expect(card).toHaveTextContent('3 in stock');
    expect(card).not.toHaveTextContent('SKU 123456789');
    expect(card.querySelector('.pos-product-image')).toHaveAttribute('src', expect.stringContaining('product-1.jpg'));
    fireEvent.click(screen.getByRole('button', { name: /Add .* to favorites/ }));
    expect(screen.getByRole('button', { name: /Remove .* from favorites/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(card);
    expect(card).toHaveTextContent('1 in this order');
  });

  it('captures a HID scan and adds the matched product to the cart', async () => {
    const product = {
      id: 'product-2',
      name: 'Canned Milk',
      barcode: '12345678',
      category: 'Dairy',
      price_centavos: 5500,
      stock_qty: 5,
      low_stock_threshold: 1,
      sale_mode: 'individual',
    };
    const fetchStates = [
      { data: { data: [product] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: [] }, loading: false, error: null, reload: vi.fn() },
      { data: { data: [] }, loading: false, error: null, reload: vi.fn() },
    ];
    useFetchMock.mockImplementation(() => fetchStates[(useFetchMock.mock.calls.length - 1) % fetchStates.length]);
    apiMock.mockResolvedValue({ data: product });

    render(<POS />);
    for (const key of '12345678') fireEvent.keyDown(document, { key });
    fireEvent.keyDown(document, { key: 'Enter' });

    expect(await screen.findByRole('status')).toHaveTextContent(/Success: Canned Milk|Processing/);
    expect(await screen.findByLabelText('Quantity of Canned Milk')).toHaveValue('1');
    expect(apiMock).toHaveBeenCalledWith('/api/products/by-barcode?barcode=12345678');
  });
});

describe('POS undo', () => {
  const milk = { id: 'p1', name: 'Canned Milk', barcode: '48001234', category: 'Dairy', price_centavos: 5500, stock_qty: 50, low_stock_threshold: 1, sale_mode: 'individual' };
  const cola = { ...milk, id: 'p2', name: 'Cola', barcode: '99887766', price_centavos: 2000 };
  const state = (rows) => ({ data: { data: rows }, loading: false, error: null, reload: vi.fn() });
  let user;
  const tap = (name) => user.click(screen.getByRole('button', { name }));
  const add = (name) => user.click(screen.getByText(name, { selector: '.pos-product-name' }).closest('button'));
  const lines = () => screen.queryAllByLabelText(/^Quantity of /).map((box) => [box.getAttribute('aria-label').slice(12), box.value]);
  const undo = () => screen.queryByRole('button', { name: 'Undo' });
  beforeEach(async () => {
    window.localStorage.clear(); useFetchMock.mockReset(); apiMock.mockReset();
    const states = [state([milk, cola]), state([]), state([{ id: 'c2', name: 'Cora Santos', outstanding_centavos: 0 }])];
    useFetchMock.mockImplementation(() => states[(useFetchMock.mock.calls.length - 1) % states.length]);
    user = userEvent.setup();
    render(<POS />);
    await add('Canned Milk'); await tap('Increase Canned Milk'); await tap('Increase Canned Milk');
    await add('Cola');
  });

  it('brings back a removed item in its place with its quantity', async () => {
    await tap('Remove Canned Milk');
    expect(screen.getByText('Removed Canned Milk')).toBeInTheDocument();
    expect(lines()).toEqual([['Cola', '1']]);
    await tap('Undo');
    expect(lines()).toEqual([['Canned Milk', '3'], ['Cola', '1']]);
    expect(undo()).not.toBeInTheDocument();
  });

  it('offers Undo when the quantity goes from 1 to 0', async () => {
    await tap('Decrease Cola');
    expect(screen.getByText('Removed Cola')).toBeInTheDocument();
    await tap('Undo');
    expect(lines()).toEqual([['Canned Milk', '3'], ['Cola', '1']]);
  });

  it('brings back a cleared order with the customer', async () => {
    await tap('Charge to Utang');
    await user.selectOptions(screen.getByLabelText('Utang customer'), 'c2');
    await tap('Clear all items');
    expect(screen.getByText('Order cleared')).toBeInTheDocument();
    expect(lines()).toEqual([]);
    await tap('Undo');
    expect(lines()).toEqual([['Canned Milk', '3'], ['Cola', '1']]);
    expect(screen.getByLabelText('Utang customer')).toHaveValue('c2');
  });

  it('brings back a cleared order with the cash typed', async () => {
    fireEvent.change(screen.getByLabelText('Cash received (₱)'), { target: { value: '500' } });
    await tap('Clear all items');
    expect(screen.getByLabelText('Cash received (₱)')).toHaveValue('');
    await tap('Undo');
    expect(screen.getByLabelText('Cash received (₱)')).toHaveValue('500');
  });

  it('undoes only the latest removal', async () => {
    await tap('Remove Canned Milk'); await tap('Remove Cola');
    await tap('Undo');
    expect(lines()).toEqual([['Cola', '1']]);
    expect(undo()).not.toBeInTheDocument();
  });

  it.each([
    ['adding a product', () => add('Cola')],
    ['adding a custom item', async () => {
      await tap('Custom item');
      fireEvent.change(screen.getByLabelText('Item name'), { target: { value: 'Ice' } });
      fireEvent.change(screen.getByLabelText('Price each (₱)'), { target: { value: '5' } });
      await tap('Add to order');
    }],
    ['changing a quantity', () => tap('Increase Cola')],
    ['completing the sale', async () => { apiMock.mockReturnValue(new Promise(() => {})); await tap('Exact'); await tap('Complete sale'); }],
  ])('stops offering Undo after %s', async (_, move) => {
    await tap('Remove Canned Milk');
    expect(undo()).toBeInTheDocument();
    await move();
    expect(undo()).not.toBeInTheDocument();
  });

  it('lets a scan through while Undo shows, and then stops offering it', async () => {
    apiMock.mockResolvedValue({ data: cola });
    await tap('Remove Canned Milk');
    await user.keyboard('99887766{Enter}');
    expect(await screen.findByLabelText('Quantity of Cola')).toHaveValue('2');
    expect(undo()).not.toBeInTheDocument();
  });

  it('gives each removal its own 6 seconds, then keeps the space so the buttons below stay put', async () => {
    vi.useFakeTimers();
    try {
      const remove = (name) => fireEvent.click(screen.getByRole('button', { name: `Remove ${name}` }));
      const wait = (ms) => act(() => vi.advanceTimersByTime(ms));
      remove('Canned Milk'); wait(4000);
      remove('Cola'); wait(5999);
      expect(undo()).toBeInTheDocument();
      wait(1);
      expect(undo()).not.toBeInTheDocument();
      expect(document.querySelector('.undo-place')).toHaveClass('keeps-space');
      fireEvent.click(screen.getByText('Cola', { selector: '.pos-product-name' }).closest('button'));
      expect(document.querySelector('.undo-place')).not.toHaveClass('keeps-space');
    } finally { vi.useRealTimers(); }
  });

  it('does not offer Undo after a finished sale', async () => {
    apiMock.mockResolvedValue({ data: {
      sale_id: 's1', txn_no: 'TXN-1', created_at: '2026-12-12T01:00:00Z', cashier_name: 'Ana', store_name: 'Store',
      total_centavos: 18500, cash_received_centavos: 18500, change_centavos: 0, payment_method: 'cash', items: [],
    } });
    await tap('Exact'); await tap('Complete sale');
    await user.click(await screen.findByRole('button', { name: 'Next customer' }));
    expect(undo()).not.toBeInTheDocument();
  });
});
