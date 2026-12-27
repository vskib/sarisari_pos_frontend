import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BackIcon, EditIcon, HistoryIcon, MessageIcon, PlusAppIcon, RemoveIcon, SearchIcon, UploadIcon, UtangIcon } from '../components/icons.jsx';
import { api } from '../lib/api.js';
import { isAmbiguous } from '../lib/checkout.js';
import { useFetch } from '../lib/hooks.js';
import { formatDateTime, formatDay } from '../lib/format.js';
import { centavosToInput, parsePesos, pesos } from '../lib/money.js';
import { loadCustomers } from '../lib/offlineCatalog.js';
import { pendingPayments, saveOfflinePayment, subscribePayments } from '../lib/offlinePayments.js';
import { UTANG_SORTS, unpaidDays, unpaidText } from '../lib/unpaidDays.js';
import { useAuth } from '../auth/AuthContext.jsx';
import CashierLimitNote from '../components/CashierLimitNote.jsx';
import OldBalance from '../components/OldBalance.jsx';
import PrivacyReminder from '../components/PrivacyReminder.jsx';
import UtangReminder from '../components/UtangReminder.jsx';
import Modal from '../components/Modal.jsx';
import { Empty, ErrorAlert, Spin } from '../components/Ui.jsx';
import { UtangDetailSkeleton, UtangSkeleton, UtangTotalSkeleton } from '../components/Skeletons.jsx';

/** Adds a customer, or changes the one given. */
function CustomerModal({ customer, isOwner, onClose, onSaved }) {
  const [name, setName] = useState(customer?.name ?? '');
  const [nickname, setNickname] = useState(customer?.nickname_address ?? '');
  const [limit, setLimit] = useState(customer?.credit_limit_centavos == null ? '' : centavosToInput(customer.credit_limit_centavos));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = async (event) => {
    event.preventDefault();
    const credit_limit_centavos = limit.trim() ? parsePesos(limit) : null;
    if (!name.trim() || (limit.trim() && credit_limit_centavos === null)) {
      setError('Enter the customer’s name. For the Utang limit, enter an amount such as 500, or leave it empty.');
      return;
    }
    setBusy(true); setError(null);
    try {
      const { data } = await api(customer ? `/api/customers/${customer.id}` : '/api/customers', {
        method: customer ? 'PATCH' : 'POST',
        body: { name: name.trim(), nickname_address: nickname.trim(), ...(isOwner && { credit_limit_centavos }) },
      });
      onSaved(data);
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal title={customer ? `Edit ${customer.name}` : 'Add customer to Utang list'} onClose={() => !busy && onClose()}
      footer={<><button className="btn btn-outline btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" form="new-customer-form" disabled={busy}>{busy && <Spin />}Save customer</button></>}>
      <form id="new-customer-form" onSubmit={save}>
        {error && <div role="alert" className="alert alert-error mb-3">{error}</div>}
        <label className="label-text mb-1 block font-medium" htmlFor="utang-customer-name">Name</label>
        <input id="utang-customer-name" className="input input-bordered mb-3 w-full" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
        <label className="label-text mb-1 block font-medium" htmlFor="utang-customer-nickname">Nickname / address</label>
        <input id="utang-customer-nickname" className="input input-bordered mb-3 w-full" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={160} />
        {isOwner ? <>
          <label className="label-text mb-1 block font-medium" htmlFor="utang-credit-limit">Optional Utang limit (₱)</label>
          <input id="utang-credit-limit" className="input input-bordered w-full" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="No limit" />
        </> : <CashierLimitNote />}
        {!customer && <PrivacyReminder />}
      </form>
    </Modal>
  );
}

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase();

export default function Utang() {
  const auth = useAuth();
  const store = auth?.profile?.store_name ?? 'tindahan';
  const [editing, setEditing] = useState(false);
  const [showPaid, setShowPaid] = useState(false);
  const [reminding, setReminding] = useState(false);
  const customers = useFetch(loadCustomers, []);
  const [sort, setSort] = useState('oldest');
  const [addingOld, setAddingOld] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);   // phones show the list or one customer, not both
  const [showNew, setShowNew] = useState(false);
  const [showRemove, setShowRemove] = useState(false);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState(null);
  const [paying, setPaying] = useState(null);   // { balance_centavos, sale: one sale, or null for everything they owe }
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [paymentUnknown, setPaymentUnknown] = useState(false);
  const paymentKey = useRef(null);
  const people = [...(customers.data?.data ?? [])].sort(UTANG_SORTS[sort].compare);
  const selected = people.find((row) => row.id === selectedId) ?? people[0] ?? null;
  // Stay with the customer on screen: paying or sorting changes who is first in the list.
  useEffect(() => { if (selected && !selectedId) setSelectedId(selected.id); }, [selected, selectedId]);
  const detail = useFetch(
    () => selected ? api(`/api/customers/${selected.id}/credit`) : Promise.resolve(null),
    [selected?.id],
  );
  // While another customer loads, or without internet, `detail` can still hold the one before.
  const history = detail.data && detail.data.data.customer.id === selected?.id ? detail.data.data : null;
  const noHistory = !history && detail.error?.status === 0;   // no internet: the balance is known, the list of sales is not
  const owed = Number(selected?.outstanding_centavos ?? 0);
  const waitingPayments = useSyncExternalStore(subscribePayments, pendingPayments).filter((row) => row.customer_id === selected?.id && !row.error);
  const reloadCustomers = customers.reload;
  const reloadDetail = detail.reload;
  useEffect(() => {
    const refresh = () => { reloadCustomers(); reloadDetail(); };
    window.addEventListener('offline-sales-uploaded', refresh);
    return () => window.removeEventListener('offline-sales-uploaded', refresh);
  }, [reloadCustomers, reloadDetail]);
  const refreshAll = () => { detail.reload(); customers.reload(); };
  const cancelOldBalance = async (row) => {
    if (!window.confirm(`Cancel this old balance? ${selected.name} will owe ${pesos(row.balance_centavos)} less. Payments already received are kept.`)) return;
    setCancelError(null);
    try { await api(`/api/customers/${selected.id}/old-balances/${row.id}`, { method: 'DELETE' }); refreshAll(); }
    catch (error) { setCancelError(error.message); }
  };
  const createCustomer = (customer) => {
    setShowNew(false);
    setSelectedId(customer.id);
    setDetailOpen(true);
    customers.reload();
  };
  const openPayment = (sale, balance_centavos) => {
    setPaying({ sale, balance_centavos });
    setAmount(centavosToInput(balance_centavos));
    setPaymentMethod('cash');
    setPaymentError(null);
    setPaymentUnknown(false);
    paymentKey.current = crypto.randomUUID();
  };
  /** False means nothing was kept, so the payment must not look saved. */
  const keepOffline = (amount_centavos) => {
    if (amount_centavos > paying.balance_centavos) return false;
    try { saveOfflinePayment({ key: paymentKey.current, customer: selected, amount: amount_centavos, paymentMethod }, auth.profile); }
    catch { return false; }
    setPaying(null);
    refreshAll();
    return true;
  };
  const recordPayment = async (event) => {
    event.preventDefault();
    const amount_centavos = parsePesos(amount);
    if (!selected || !paying || amount_centavos === null || amount_centavos < 1) {
      setPaymentError('Enter how much was paid, such as 100 or 100.50.');
      return;
    }
    if (amount_centavos > paying.balance_centavos) {
      setPaymentError(`That is more than they owe. The remaining balance is ${pesos(paying.balance_centavos)}.`);
      return;
    }
    setPaymentBusy(true); setPaymentError(null);
    try {
      await api(`/api/customers/${selected.id}/payments`, {
        method: 'POST', timeout: 12_000,
        body: { ...(paying.sale ? { sale_id: paying.sale.id } : {}), amount_centavos, payment_method: paymentMethod, idempotency_key: paymentKey.current },
      });
      setPaying(null);
      refreshAll();
      window.dispatchEvent(new Event('cash-drawer-update'));
    } catch (e) {
      // No answer: keep it here and upload it later under the same key, so it is saved once even if it did get through.
      if (e.status === 0 && !paying.sale && keepOffline(amount_centavos)) return;
      setPaymentError(e.message); setPaymentUnknown(isAmbiguous(e));
    }
    finally { setPaymentBusy(false); }
  };
  const removePaidCustomer = async () => {
    if (!selected) return;
    setRemoveBusy(true); setRemoveError(null);
    try {
      await api(`/api/customers/${selected.id}`, { method: 'DELETE' });
      setShowRemove(false);
      setSelectedId(people.find((row) => row.id !== selected.id)?.id ?? '');
      setDetailOpen(false);
      customers.reload();
    } catch (e) { setRemoveError(e.message); }
    finally { setRemoveBusy(false); }
  };
  const sales = history?.sales ?? [];
  const unpaid = sales.filter((sale) => sale.balance_centavos > 0);
  const paid = sales.filter((sale) => sale.balance_centavos <= 0);
  const query = search.trim().toLowerCase();
  const matches = query ? people.filter((row) => `${row.name} ${row.nickname_address ?? ''}`.toLowerCase().includes(query)) : people;
  const totalOwed = people.reduce((sum, row) => sum + Number(row.outstanding_centavos), 0);
  const owing = people.filter((row) => Number(row.outstanding_centavos) > 0).length;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Customer credit (Utang)</h1>
          {customers.loading && !customers.data && <UtangTotalSkeleton />}
          {people.length > 0 && <p className="mt-1">{totalOwed > 0
            ? <><strong className="text-xl text-error tabular-nums">{pesos(totalOwed)}</strong> owed by {owing} {owing === 1 ? 'customer' : 'customers'}</>
            : 'Nobody owes the store right now.'}</p>}</div>
        <button className="btn btn-primary" onClick={() => setShowNew(true)}><PlusAppIcon className="size-4" aria-hidden="true" />Add customer</button>
      </div>
      <ErrorAlert error={customers.error} onRetry={customers.reload} />
      {customers.loading && !customers.data && <UtangSkeleton />}
      {customers.data && customers.data.data.length === 0 && (
        <div className="card border border-base-300 bg-base-100 p-6 text-center">
          <UtangIcon className="mx-auto mb-2 size-8 text-primary" aria-hidden="true" />
          <strong>No customers on the Utang list yet</strong>
          <p className="mt-1 text-sm text-base-content/60">Add a customer before making a sale on Utang.</p>
          <button className="btn btn-primary mx-auto mt-2" onClick={() => setShowNew(true)}>Add your first customer</button>
        </div>
      )}
      {customers.data?.data.length > 0 && (
        <div className={`utang-layout${detailOpen ? ' is-detail' : ''}`}>
          <aside className="utang-list" aria-label="Customers">
            <div className="card border border-base-300 bg-base-100">
              <label className="search-field m-3"><SearchIcon className="size-4" aria-hidden="true" />
                <input type="search" placeholder="Search customers" aria-label="Search customers" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
              <select className="select select-bordered mx-3 mb-3 w-auto" aria-label="Sort customers" value={sort} onChange={(e) => setSort(e.target.value)}>
                {Object.entries(UTANG_SORTS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}</select>
              {matches.length === 0 && <Empty>No customer matches your search.</Empty>}
              <div className="divide-y divide-base-300 border-t border-base-300">
                {matches.map((customer) => (
                  <button key={customer.id} type="button" className={`utang-person${selected?.id === customer.id ? ' is-selected' : ''}`} aria-pressed={selected?.id === customer.id}
                    onClick={() => { setSelectedId(customer.id); setDetailOpen(true); setShowPaid(false); setCancelError(null); }}>
                    <span className="person-mark" aria-hidden="true">{initials(customer.name)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><strong className="truncate">{customer.name}</strong>
                        <span className={`font-semibold tabular-nums${customer.outstanding_centavos > 0 ? ' text-error' : ''}`}>{customer.outstanding_centavos > 0 ? pesos(customer.outstanding_centavos) : 'Paid'}</span></span>
                      {customer.nickname_address && <span className="block truncate text-sm text-base-content/70">{customer.nickname_address}</span>}
                      {unpaidDays(customer) != null && <span className="block text-sm text-base-content/70">{unpaidText(unpaidDays(customer))}</span>}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
          <section className="utang-detail" aria-label="Customer Utang history">
            <button type="button" className="btn btn-ghost mb-2 lg:hidden" onClick={() => setDetailOpen(false)}><BackIcon className="size-4" aria-hidden="true" />All customers</button>
            {detail.error && !noHistory && <ErrorAlert error={detail.error} onRetry={detail.reload} />}
            {detail.loading && !history && !noHistory && <UtangDetailSkeleton />}
            {(history || noHistory) && selected && (
              <>
                <div className="card mb-3 border border-base-300 bg-base-100">
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div><h2 className="mb-1 text-lg font-bold">{selected.name}</h2>
                      {selected.nickname_address && <p className="text-sm text-base-content/70">{selected.nickname_address}</p>}
                      <p className="mt-1 text-sm text-base-content/70">Utang limit: {selected.credit_limit_centavos == null ? 'No limit' : pesos(selected.credit_limit_centavos)}</p>
                      {unpaidDays(selected) != null && <p className="text-sm text-base-content/70">Oldest unpaid: <strong className="text-base-content">{unpaidDays(selected)} {unpaidDays(selected) === 1 ? 'day' : 'days'}</strong>, since {formatDay(selected.oldest_unpaid_on)}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="sm:text-right"><div className="text-sm text-base-content/70">Still owes</div>
                        <strong className={`text-3xl tabular-nums${owed > 0 ? ' text-error' : ''}`}>{pesos(owed)}</strong></div>
                      {owed > 0 && (
                        <button className="btn btn-primary" onClick={() => openPayment(null, owed)}><UtangIcon className="size-4" aria-hidden="true" />Record payment</button>
                      )}
                      {owed > 0 && (
                        <button className="btn btn-outline btn-primary" onClick={() => setReminding(true)}><MessageIcon className="size-4" aria-hidden="true" />Send reminder</button>
                      )}
                      {auth?.isOwner && <button className="btn btn-outline" onClick={() => setEditing(true)} aria-label={`Edit ${selected.name}`}><EditIcon className="size-4" aria-hidden="true" />Edit</button>}
                      {auth?.isOwner && <button className="btn btn-outline" onClick={() => setAddingOld(true)}><HistoryIcon className="size-4" aria-hidden="true" />Add old balance</button>}
                      {owed === 0 && (
                        <button className="btn btn-outline btn-error" onClick={() => { setRemoveError(null); setShowRemove(true); }}
                          aria-label={`Remove ${selected.name} from Utang list`}>
                          <RemoveIcon className="size-4" aria-hidden="true" />Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                {waitingPayments.map((payment) => <p key={payment.key} className="offline-bar mb-3" role="status"><UploadIcon className="size-5" aria-hidden="true" />
                  <span>Payment of <strong className="tabular-nums">{pesos(payment.amount_centavos)}</strong> is saved on this device. It will upload by itself when the internet is back.</span></p>)}
                {cancelError && <div role="alert" className="alert alert-error mb-3">{cancelError}</div>}
                {noHistory ? <p className="card border border-base-300 bg-base-100 p-4">You need internet to see the list of unpaid sales. You can still record a payment.</p> : <div className="card border border-base-300 bg-base-100">
                  <div className="border-b border-base-300 px-4 py-3"><strong>Unpaid sales</strong></div>
                  {unpaid.length === 0 && <Empty>This customer has no unpaid Utang.</Empty>}
                  {(unpaid.length > 0 || showPaid) && (
                    <div className="divide-y divide-base-300">
                      {[...unpaid, ...(showPaid ? paid : [])].map((sale) => (
                        <article key={sale.id} className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div><strong>{sale.txn_no}</strong><div className="text-sm text-base-content/70">{sale.kind === 'old_balance' ? `Owed since ${formatDay(sale.owed_since)} · added by ${sale.cashier?.full_name ?? 'owner'}` : `${formatDateTime(sale.created_at)} · ${sale.cashier?.full_name ?? 'Cashier'}`}</div></div>
                            <div className="text-right"><div className="text-sm text-base-content/70">Remaining</div>
                              <strong className={`tabular-nums ${sale.balance_centavos ? 'text-error' : 'text-success'}`}>{pesos(sale.balance_centavos)}</strong></div>
                          </div>
                          <ul className="my-3 grid gap-1 text-sm">
                            {sale.items.map((item, index) => <li key={`${item.product_id ?? item.product_name}-${index}`} className="flex justify-between gap-3">
                              <span>{item.qty} × {item.product_name}</span><span className="money">{pesos(item.line_total_centavos)}</span>
                            </li>)}
                          </ul>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-200 pt-2 text-sm">
                            <span>Total {pesos(sale.total_centavos)} · Paid {pesos(sale.paid_centavos)}</span>
                            {sale.balance_centavos > 0 && sale.kind === 'old_balance' ? auth?.isOwner && <button className="btn btn-sm btn-ghost text-error" onClick={() => cancelOldBalance(sale)}>Cancel old balance</button>
                              : sale.balance_centavos > 0 ? unpaid.length > 1 && <button className="btn btn-sm btn-outline btn-primary" onClick={() => openPayment(sale, sale.balance_centavos)}>Pay only this sale</button> : <span className="badge inventory-status-in">Paid</span>}
                          </div>
                          {sale.payments.length > 0 && <div className="mt-2 space-y-1">
                            {sale.payments.map((payment) => <div key={payment.id} className="flex justify-between text-sm text-base-content/70">
                              <span>Payment · {payment.payment_method === 'ewallet' ? 'GCash / Maya' : 'Cash'} · {formatDateTime(payment.created_at)}{payment.cashier?.full_name ? ` · ${payment.cashier.full_name}` : ''}</span>
                              <strong className="money">{pesos(payment.amount_centavos)}</strong>
                            </div>)}
                          </div>}
                        </article>
                      ))}
                    </div>
                  )}
                  {paid.length > 0 && <div className="border-t border-base-300 p-3 text-center">
                    <button type="button" className="btn btn-ghost" aria-expanded={showPaid} onClick={() => setShowPaid((shown) => !shown)}>{showPaid ? 'Hide paid sales' : `Show ${paid.length} paid ${paid.length === 1 ? 'sale' : 'sales'}`}</button></div>}
                </div>}
              </>
            )}
          </section>
        </div>
      )}
      {addingOld && selected && <OldBalance customer={selected} onClose={() => setAddingOld(false)} onSaved={() => { setAddingOld(false); refreshAll(); }} />}
      {reminding && selected && <UtangReminder customer={selected} store={store} balance={owed} onClose={() => setReminding(false)} />}
      {showNew && <CustomerModal isOwner={auth?.isOwner} onClose={() => setShowNew(false)} onSaved={createCustomer} />}
      {editing && selected && <CustomerModal customer={selected} isOwner={auth?.isOwner} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); customers.reload(); }} />}
      {showRemove && selected && (
        <Modal title="Remove customer from Utang list" onClose={() => !removeBusy && setShowRemove(false)}
          footer={<><button className="btn btn-outline btn-secondary" onClick={() => setShowRemove(false)} disabled={removeBusy}>Cancel</button>
            <button className="btn btn-error" onClick={removePaidCustomer} disabled={removeBusy}>{removeBusy && <Spin />}Remove customer</button></>}>
          <p>Remove <strong>{selected.name}</strong> from the active Utang list? Their sales and payment history will be kept. You can add them again if they owe you in the future.</p>
          {removeError && <div role="alert" className="alert alert-error">{removeError}</div>}
        </Modal>
      )}
      {paying && (
        <Modal title={`Record payment · ${selected?.name ?? ''}`} onClose={() => !paymentBusy && !paymentUnknown && setPaying(null)}
          dismissible={!paymentUnknown}
          footer={<><button className="btn btn-outline btn-secondary" onClick={() => setPaying(null)} disabled={paymentBusy || paymentUnknown}>Cancel</button>
            <button className="btn btn-primary" form="credit-payment-form" disabled={paymentBusy}>{paymentBusy && <Spin />}{paymentUnknown ? 'Retry same payment' : 'Save payment'}</button></>}>
          <form id="credit-payment-form" onSubmit={recordPayment}>
            <p className="mb-3">{paying.sale ? <>Sale {paying.sale.txn_no} still has <strong>{pesos(paying.balance_centavos)}</strong> to pay.</>
              : <>They owe <strong>{pesos(paying.balance_centavos)}</strong> in all.{unpaid.length > 1 && ' The payment goes to the oldest Utang first.'}</>}</p>
            {paymentError && <div role="alert" className="alert alert-error mb-3">{paymentError}</div>}
            {paymentUnknown && <div role="status" className="alert alert-warning mb-3">We are not sure if this payment was saved. Press “Retry same payment”. It will never be saved twice.</div>}
            <label className="label-text mb-1 block font-medium" htmlFor="hulog-amount">Payment amount (₱)</label>
            <input id="hulog-amount" className="input input-bordered w-full" inputMode="decimal" value={amount}
              disabled={paymentUnknown} onChange={(e) => { setAmount(e.target.value); paymentKey.current = crypto.randomUUID(); }} autoFocus />
            <label className="label-text mb-1 mt-3 block font-medium" htmlFor="hulog-method">Received via</label>
            <select id="hulog-method" className="select select-bordered w-full" value={paymentMethod}
              disabled={paymentUnknown} onChange={(e) => { setPaymentMethod(e.target.value); paymentKey.current = crypto.randomUUID(); }}>
              <option value="cash">Cash</option><option value="ewallet">GCash / Maya</option>
            </select>
            <button type="button" className="btn btn-sm btn-ghost mt-2" onClick={() => { setAmount(centavosToInput(paying.balance_centavos)); paymentKey.current = crypto.randomUUID(); }}>Pay full remaining balance</button>
          </form>
        </Modal>
      )}
    </>
  );
}
