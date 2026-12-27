import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AccountIcon, CartIcon, CashIcon, DashboardIcon, InventoryIcon, MoreIcon, ProductIcon, SalesIcon, StoreIcon, UtangIcon } from './icons.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import DemoBar from '../demo/DemoBar.jsx';
import { DEMO } from '../demo/mode.js';
import { useCloseRequest } from '../lib/closeRequest.js';
import { slideTo } from '../lib/motion.js';
import { useKeepShift } from '../lib/shift.js';
import NotificationBell from './NotificationBell.jsx';
import OfflineBar from './OfflineBar.jsx';
import { StoreHoursBar } from './StoreHours.jsx';
import SwitchCashier from './SwitchCashier.jsx';

export const navItemsFor = (role) => {
  const owner = role === 'owner';
  const utang = { to: '/utang', label: 'Credit (Utang)', shortLabel: 'Utang', icon: 'utang' };
  const products = { to: '/products', label: 'Products', shortLabel: 'Products', icon: 'products' };
  return [
    ...(owner ? [{ to: '/', label: 'Dashboard', shortLabel: 'Dashboard', icon: 'dashboard', end: true }] : []),
    { to: '/pos', label: 'Sell (POS)', shortLabel: 'Sell', icon: 'pos' },
    ...(owner ? [products, utang] : [utang, products]),   // Products comes first for the owner
    ...(owner ? [{ to: '/inventory', label: 'Inventory', shortLabel: 'Inventory', icon: 'inventory' }] : []),
    { to: '/sales', label: 'Sales history', shortLabel: 'Sales', icon: 'sales' },
    { to: '/cash', label: owner ? 'Cash and expenses' : 'Cash drawer', shortLabel: 'Cash', icon: 'cash' },
    { to: '/account', label: 'My account', shortLabel: 'Account', icon: 'account' },
  ];
};

const navIcons = {
  dashboard: DashboardIcon,
  pos: CartIcon,
  utang: UtangIcon,
  products: ProductIcon,
  inventory: InventoryIcon,
  sales: SalesIcon,
  cash: CashIcon,
  account: AccountIcon,
};

function NavIcon({ name }) {
  const Icon = navIcons[name] ?? ProductIcon;
  return <Icon className="size-[1.375rem] shrink-0" aria-hidden="true" />;
}

/** The green mark behind the current page. It slides from the last page to this one. */
function NavPill({ path }) {
  const pill = useRef(null);
  const last = useRef(null);
  useLayoutEffect(() => {
    const top = pill.current.parentElement.querySelector('[aria-current="page"]')?.offsetTop ?? null;
    pill.current.hidden = top === null;
    pill.current.style.transform = `translateY(${top ?? 0}px)`;
    if (top !== null && last.current !== null && last.current !== top) slideTo(pill.current, last.current, top);
    last.current = top;
  }, [path]);
  // The menu is hidden on narrow screens, where nothing can be measured. Measure again when it appears.
  useEffect(() => {
    if (!window.ResizeObserver) return undefined;
    const watcher = new ResizeObserver(() => {
      const top = pill.current?.parentElement.querySelector('[aria-current="page"]')?.offsetTop;
      if (top === undefined || top === last.current) return;
      last.current = top;
      pill.current.style.transform = `translateY(${top}px)`;
    });
    watcher.observe(pill.current.parentElement);
    return () => watcher.disconnect();
  }, []);
  return <span className="app-nav-pill" ref={pill} aria-hidden="true" />;
}

export default function Layout() {
  const { profile } = useAuth();
  useKeepShift(profile);
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  useCloseRequest(() => setMoreOpen(false), moreOpen);
  const navItems = navItemsFor(profile.role);
  const sidebarNavItems = navItems.filter((item) => item.to !== '/account');
  const activeItem = navItems.find((item) => item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
  const primaryPaths = profile.role === 'owner'
    ? ['/', '/pos', '/products']
    : ['/pos', '/utang', '/products'];
  const primaryItems = primaryPaths.map((to) => navItems.find((item) => item.to === to)).filter(Boolean);
  const moreItems = navItems.filter((item) => item.to !== '/account' && !primaryPaths.includes(item.to));
  const moreActive = moreItems.some((item) => item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  // Keeps a copy of the app on this device, so it opens without internet. Visitors who never sign in skip the download.
  useEffect(() => {
    if (!DEMO && import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  return (
    <div className="app-shell min-h-screen lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)]">
      <header className="app-topbar sticky top-0 z-30 px-4 sm:px-6 lg:col-start-2 lg:row-start-1">
        <div className="flex min-h-[58px] items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <img className="size-9 shrink-0 lg:hidden" src="/icon.svg" alt="TindaFlow" />
            <span className="truncate font-semibold">{activeItem?.label ?? 'Store'}</span>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden max-w-56 items-center gap-2 truncate text-sm font-medium sm:flex">
              <StoreIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />{profile.store_name}
            </span>
            <span className="hidden lg:contents"><SwitchCashier /></span>
            {profile.role === 'owner' && <NotificationBell profile={profile} />}
            <NavLink to="/account" className="app-account-link flex min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-sm transition hover:bg-base-200 lg:hidden" aria-label={`Open account for ${profile.full_name}`}>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><NavIcon name="account" /></span>
              <span className="hidden max-w-36 truncate md:inline">{profile.full_name}</span>
            </NavLink>
          </div>
        </div>
      </header>
      <aside className="app-sidebar hidden flex-col p-3 lg:sticky lg:top-0 lg:row-span-2 lg:row-start-1 lg:flex lg:h-dvh">
        <img className="app-wordmark mx-2 mb-5 mt-1 self-start" src="/logo-white.svg" alt="TindaFlow" />
        <nav className="app-nav grid gap-1" aria-label="Main navigation">
          <NavPill path={location.pathname} />
          {sidebarNavItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="app-nav-link">
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <NavLink to="/account" className="app-sidebar-account mt-auto flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5" aria-label="My account">
          <span className="person-mark"><NavIcon name="account" /></span>
          <span className="grid min-w-0 leading-tight"><strong className="truncate text-sm">{profile.full_name}</strong><small className="text-xs text-white/75">{profile.role === 'owner' ? 'Owner' : 'Cashier'}</small></span>
        </NavLink>
      </aside>
      <div className="app-content min-w-0 lg:col-start-2 lg:row-start-2">
        <main className="app-main mx-auto w-full max-w-screen-2xl px-4 pb-24 pt-5 sm:px-6 sm:pt-6 lg:pb-8 xl:px-8">{DEMO ? <DemoBar /> : <><OfflineBar /><StoreHoursBar /></>}<Outlet /></main>
      </div>
      {moreOpen && (
        <div className="app-more-backdrop fixed inset-0 z-30 lg:hidden" aria-hidden="true" onClick={() => setMoreOpen(false)} />
      )}
      {moreOpen && (
        <nav className="app-more-menu fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-3 right-3 z-50 rounded-xl border border-base-300 bg-base-100 p-2 shadow-xl lg:hidden" aria-label="More navigation">
          <div className="grid grid-cols-2 gap-1">
            {moreItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMoreOpen(false)} className={({ isActive }) => `app-more-link flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${isActive ? 'bg-primary/10 font-semibold text-primary' : 'text-base-content/75'}`}>
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}
      <nav className="app-mobile-nav fixed inset-x-0 bottom-0 z-40 border-t border-base-300 bg-base-100 px-2 pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main navigation">
        <div className="mx-auto flex max-w-3xl items-stretch justify-around">
          {primaryItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} aria-label={item.label} className={({ isActive }) => `app-mobile-link${item.to === '/pos' ? ' is-sell' : ''} flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium leading-tight transition${isActive ? ' text-primary' : ' text-base-content/65 hover:text-base-content'}`}>
              {({ isActive }) => (
                <>
                  <NavIcon name={item.icon} />
                  <span className={`max-w-full truncate${isActive ? ' font-bold' : ''}`}>{item.shortLabel}</span>
                </>
              )}
            </NavLink>
          ))}
          <button type="button" className={`app-mobile-link flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium leading-tight transition ${moreOpen || moreActive ? 'text-primary' : 'text-base-content/65'}`} aria-label="More navigation" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>
            <MoreIcon className="size-[1.375rem] shrink-0" aria-hidden="true" />
            <span className={moreOpen || moreActive ? 'font-bold' : ''}>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
