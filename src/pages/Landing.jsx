import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { NextIcon, PdfIcon, TickIcon, ViewIcon } from '../components/icons.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import Modal from '../components/Modal.jsx';
import { demoLink } from '../demo/mode.js';
import { categoryColor } from '../lib/categoryColor.js';
import { contactLinks, INQUIRY } from '../lib/contact.js';
import ProductFace from '../components/ProductFace.jsx';
import { flyTo, press } from '../lib/motion.js';
import { generateUserGuidePdf } from '../utils/generateUserGuidePdf.js';

const products = [
  { id: 'alaska', name: 'Alaska Evap', price: 40, category: 'Dairy' },
  { id: 'tuna', name: 'Century Tuna', price: 46, category: 'Canned Goods' },
  { id: 'birch-tree', name: 'Birch Tree', price: 13, category: 'Beverages' },
  { id: 'piattos', name: 'Piattos', price: 20, category: 'Snacks' },
  { id: 'canton', name: 'Pancit Canton', price: 17, category: 'Rice & Noodles' },
  { id: 'surf', name: 'Surf Powder', price: 9, category: 'Household' },
];
const quickCash = [50, 100, 500];

const more = [
  ['Tingi at bundle', 'Sell a product by the piece or as a pack with its own price.'],
  ['GCash at Maya', 'Record e-wallet payments and see them apart from cash and utang.'],
  ['Account para sa tindera', 'Give each cashier their own sign-in, so you know who made each sale.'],
  ['Sales reports', 'Review a day, a week or a month, then download or print it.'],
];

const steps = [
  ['I-lista ang paninda', 'Add your products with their price and stock. Add the cost too, so the app can estimate your profit.'],
  ['Magbenta sa counter', 'Tap or scan each item, then choose cash, GCash / Maya, or charge it to utang.'],
  ['Tingnan ang tubo', 'At the end of the day, check your sales, your estimated profit and what to restock.'],
];

const guideTopics = [
  'Paano magbenta sa counter',
  'Pag-track ng lista, utang at hulog',
  'Paano mag-restock at mag-monitor ng stock',
  'Quick tips para sa araw-araw na gamit',
];

const formatPeso = (value) => `₱${value.toFixed(2)}`;

// The app uses the address after # for its pages, so section links scroll without changing it.
function scrollToSection(event, id) {
  event.preventDefault();
  const section = document.getElementById(id);
  if (!section || typeof section.scrollIntoView !== 'function') return;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

const SectionLink = ({ to, children, ...props }) => <a href={`#${to}`} onClick={(event) => scrollToSection(event, to)} {...props}>{children}</a>;

function DemoCheckout({ onTryDemo }) {
  const [cart, setCart] = useState({});
  const [cashReceived, setCashReceived] = useState('');
  const [saleComplete, setSaleComplete] = useState(false);
  const orderRef = useRef(null);

  useEffect(() => {
    if (!saleComplete) return undefined;
    const timeout = window.setTimeout(() => setSaleComplete(false), 4000);
    return () => window.clearTimeout(timeout);
  }, [saleComplete]);

  const lines = products.filter((product) => cart[product.id]);
  const total = lines.reduce((sum, product) => sum + product.price * cart[product.id], 0);
  const received = Number.parseFloat(cashReceived) || 0;
  const canComplete = total > 0 && received >= total;

  const add = (product, tile) => {
    setSaleComplete(false);
    setCart((current) => ({ ...current, [product.id]: (current[product.id] ?? 0) + 1 }));
    press(tile);
    if (window.matchMedia?.('(min-width: 901px)').matches) flyTo(tile, orderRef.current);
  };
  const complete = () => {
    setCart({});
    setCashReceived('');
    setSaleComplete(true);
  };

  return (
    <div className="lp-demo" role="group" aria-label="Try a sample checkout">
      <div className="lp-shelf">
        <h2>Mabilis na benta</h2>
        <p>Tap a product or scan its barcode. The total and the exact sukli are on screen before you finish the sale.</p>
        <div className="lp-tiles">
          {products.map((product) => (
            <div className="pos-tile" key={product.id} style={{ '--pack': categoryColor(product.category) }}>
              <button type="button" className="pos-product-card" aria-label={`Add ${product.name}, ${formatPeso(product.price)}`} onClick={(event) => add(product, event.currentTarget.parentElement)}>
                <ProductFace name={product.name} category={product.category}><span className="price-tag">{formatPeso(product.price)}</span></ProductFace>
              </button>
              {cart[product.id] > 0 && <span className="pos-tile-count" key={cart[product.id]} aria-hidden="true">{cart[product.id]}</span>}
            </div>
          ))}
        </div>
      </div>

      <div className="lp-order" ref={orderRef}>
        <div className="lp-order-lines">
          {lines.map((product) => (
            <div key={product.id}><span>{cart[product.id]} × {product.name}</span><span>{formatPeso(product.price * cart[product.id])}</span></div>
          ))}
          {!lines.length && (saleComplete
            ? <p className="lp-order-done" role="status"><TickIcon className="size-5" aria-hidden="true" />Tapos na ang benta. Salamat!</p>
            : <p>Subukan: tap a product to start a sale.</p>)}
        </div>
        <div className="lp-order-total"><span>Total</span><strong>{formatPeso(total)}</strong></div>
        <label htmlFor="lp-cash">Cash received</label>
        <div className="lp-cash">
          <input id="lp-cash" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" value={cashReceived} onChange={(event) => setCashReceived(event.target.value)} />
          {quickCash.map((amount) => <button key={amount} type="button" onClick={() => setCashReceived(String(amount))}>₱{amount}</button>)}
        </div>
        <div className="lp-order-change" aria-live="polite"><span>Sukli</span><strong>{formatPeso(Math.max(0, received - total))}</strong></div>
        <button className="lp-btn lp-btn-leaf" type="button" disabled={!canComplete} onClick={complete}>Complete sale</button>
      </div>
      <p className="lp-demo-note">Sample only, nothing is saved. To see the whole app, <button type="button" onClick={onTryDemo}>try the demo</button>.</p>
    </div>
  );
}

function DemoChooser({ onClose }) {
  return (
    <Modal title="Try the demo" onClose={onClose}>
      <p className="mb-4">Look around a made-up store. You do not need an account, and nothing you tap is saved.</p>
      <div className="grid gap-3">
        <a className="demo-choice" href={demoLink('owner')}><span><strong>View as owner</strong>See sales, profit, stock, Utang and reports.</span><NextIcon className="size-5 shrink-0" aria-hidden="true" /></a>
        <a className="demo-choice" href={demoLink('cashier')}><span><strong>View as cashier</strong>See what a tindera uses to sell and record Utang.</span><NextIcon className="size-5 shrink-0" aria-hidden="true" /></a>
      </div>
    </Modal>
  );
}

const UTANG_LINES = [['Bigas, 2 kilo', 100], ['Century Tuna', 46], ['Surf Powder', 9]];
const UTANG_TOTAL = 155;
/** A sample customer. The button records a hulog, then the rest, then starts again. */
function UtangFeature() {
  const [paid, setPaid] = useState([]);
  const balance = UTANG_TOTAL - paid.reduce((sum, amount) => sum + amount, 0);
  const next = Math.min(balance, 100);
  return (
    <div className="lp-wrap lp-feature">
      <div>
        <h2>Malinaw na listahan ng utang</h2>
        <p>See how much each suki owes and what they bought. Record a hulog, partial or full, and the balance updates.</p>
        <button type="button" className="lp-btn lp-btn-leaf" onClick={() => setPaid(balance ? [...paid, next] : [])}>{balance ? `Record a ${formatPeso(next)} hulog` : 'Start again'}</button>
      </div>
      <div className="lp-card">
        <div className="lp-card-head"><span className="person-mark" aria-hidden="true">AN</span><strong>Aling Nena</strong><span className={`lp-pill${balance ? '' : ' is-paid'}`}>{balance ? 'May utang' : 'Bayad na'}</span></div>
        <ul>
          {UTANG_LINES.map(([name, price]) => <li key={name}><span>{name}</span><span>{formatPeso(price)}</span></li>)}
          {paid.map((amount, index) => <li key={index} className="is-paid"><span>Hulog, cash</span><span>−{formatPeso(amount)}</span></li>)}
        </ul>
        <p className="lp-balance" aria-live="polite"><span>Balance</span><strong>{formatPeso(balance)}</strong></p>
      </div>
    </div>
  );
}

const WEEK = [['Mon', 1840], ['Tue', 2120], ['Wed', 1690], ['Thu', 2460], ['Fri', 2980], ['Sat', 3650], ['Sun', 3240]];
function SalesFeature() {
  const top = (sales) => 100 - (sales / 4000) * 100;
  const line = WEEK.map(([, sales], index) => `${index ? 'L' : 'M'} ${((index + .5) / WEEK.length) * 100} ${top(sales)}`).join(' ');
  return (
    <div className="lp-wrap lp-feature is-wide">
      <div className="lp-card">
        <div className="lp-card-head"><strong>Sales this week</strong><span className="lp-sample">Sample store</span></div>
        <div className="trend" role="img" aria-label="Sample sales for one week, from ₱1,840 on Monday to a high of ₱3,650 on Saturday.">
          <div className="trend-axis"><span>₱4K</span><span>₱2K</span><span>₱0</span></div>
          <div className="trend-plot">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="trend-area" d={`${line} L ${100 - 50 / 7} 100 L ${50 / 7} 100 Z`} /><path d={line} vectorEffect="non-scaling-stroke" /></svg>
            {WEEK.map(([day, sales], index) => <span key={day} className={`trend-hit${index > 3 ? ' is-late' : ''}`}><i style={{ top: `${top(sales)}%` }} /><span className="trend-tip">{day}<strong>₱{sales.toLocaleString('en-PH')}</strong></span></span>)}
          </div>
          <div className="trend-days">{['Mon', 'Thu', 'Sun'].map((day) => <span key={day}>{day}</span>)}</div>
        </div>
      </div>
      <div>
        <h2>Alam mo ang tubo at ang paubos na</h2>
        <p>Open the dashboard to see today’s sales, estimated profit, and the products you need to restock. Profit is estimated from the product costs you record.</p>
      </div>
    </div>
  );
}

export default function Landing() {
  const { status, message, retry } = useAuth();
  const [isGeneratingGuide, setIsGeneratingGuide] = useState(false);
  const [guideError, setGuideError] = useState('');
  const [choosingDemo, setChoosingDemo] = useState(false);

  const downloadUserGuide = async () => {
    setGuideError('');
    setIsGeneratingGuide(true);
    try {
      await generateUserGuidePdf();
    } catch (error) {
      console.error('Unable to generate the user guide PDF.', error);
      setGuideError('The user guide could not be downloaded. Please try again.');
    } finally {
      setIsGeneratingGuide(false);
    }
  };

  if (status === 'loading') return null;
  if (status === 'error') {
    return (
      <main className="grid min-h-screen place-items-center px-5">
        <div className="alert alert-error max-w-lg" role="alert">
          <div><strong>Your store did not open.</strong><p>{message}</p></div>
          <button className="btn btn-primary btn-sm" onClick={retry}>Try again</button>
        </div>
      </main>
    );
  }

  const contacts = contactLinks();
  const emailAddress = contacts.find((contact) => contact.address)?.address;
  const guideLabel = isGeneratingGuide ? 'Inihahanda ang PDF…' : 'I-download ang gabay (PDF)';

  return (
    <div className="lp" id="home">
      <header className="lp-nav">
        <div className="lp-wrap">
          <SectionLink to="home" className="lp-brand" aria-label="TindaFlow home"><img src="/logo-white.svg" alt="" /></SectionLink>
          <nav aria-label="Main navigation">
            <SectionLink to="features">Features</SectionLink>
            <SectionLink to="how-it-works">How it works</SectionLink>
            <button type="button" onClick={downloadUserGuide} disabled={isGeneratingGuide}>{isGeneratingGuide ? 'Preparing…' : 'Gabay sa Tindahan (PDF)'}</button>
          </nav>
          <Link className="lp-btn lp-btn-karton" to="/login">Mag-sign in</Link>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-wrap">
            <div className="lp-hero-copy">
              <h1><span>Palaguin ang benta.</span> <span>Pasimplehin ang tindahan.</span></h1>
              <div>
                <p>TindaFlow is a POS and inventory app for sari-sari stores. Ring up sales, keep your utang list, count stock and see your daily tubo, on a phone or a laptop.</p>
                <div className="lp-actions">
                  <Link className="lp-btn lp-btn-karton" to="/login">Buksan ang Benta (POS)</Link>
                  <button className="lp-btn lp-btn-clear" type="button" onClick={() => setChoosingDemo(true)}><ViewIcon className="size-5" aria-hidden="true" />Try the demo</button>
                </div>
              </div>
            </div>
            <DemoCheckout onTryDemo={() => setChoosingDemo(true)} />
          </div>
        </section>

        <section className="lp-section" id="features">
          <UtangFeature />
          <SalesFeature />
          <div className="lp-wrap">
            <h2>Para sa araw-araw na takbo ng tindahan</h2>
            <dl className="lp-more">
              {more.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
            </dl>
          </div>
        </section>

        <section className="lp-section lp-steps" id="how-it-works">
          <div className="lp-wrap">
            <h2>Tatlong hakbang para makapagsimula</h2>
            <ol>
              {steps.map(([title, text], index) => (
                <li key={title}><span className="price-tag" aria-hidden="true">{index + 1}</span><h3>{title}</h3><p>{text}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section" id="guide">
          <div className="lp-wrap lp-guide">
            <div className="lp-booklet" aria-hidden="true"><img src="/icon.svg" alt="" /><strong>Gabay sa paggamit</strong><span>TindaFlow</span></div>
            <div>
              <h2>May gabay para sa may-ari at tindera</h2>
              <p>A short PDF manual you can print or keep on your phone.</p>
              <ul>{guideTopics.map((topic) => <li key={topic}><TickIcon className="size-5" aria-hidden="true" />{topic}</li>)}</ul>
              <button className="lp-btn lp-btn-leaf" type="button" onClick={downloadUserGuide} disabled={isGeneratingGuide}><PdfIcon className="size-5" aria-hidden="true" />{guideLabel}</button>
            </div>
          </div>
        </section>

        <section className="lp-final" id="contact">
          <div className="lp-wrap">
            <div>
              <h2>Handa na ang TindaFlow para sa iyong tindahan</h2>
              {contacts.length > 0 && <p>I-message kami at kami ang magse-set up para sa iyo. May sariling account at sariling records ang tindahan mo.</p>}
              {/* Some computers have no email app, so the button alone may do nothing there. */}
              {emailAddress && <p>Email: <strong className="select-all break-all">{emailAddress}</strong></p>}
            </div>
            {contacts.length > 0 ? (
              <div className="lp-contact">
                {contacts.map(({ type, address, ...link }, index) => (
                  <a key={type} className={`lp-btn ${index ? 'lp-btn-clear' : 'lp-btn-karton'}`} {...link}>{index ? 'O mag-email' : INQUIRY}</a>
                ))}
              </div>
            ) : <Link className="lp-btn lp-btn-karton" to="/login">Magsimula na</Link>}
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <img src="/logo-full-white.svg" alt="TindaFlow: POS at inventory para sa sari-sari store" width="320" height="80" loading="lazy" />
          <p>© {new Date().getFullYear()} TindaFlow. Gawa para sa mga suki at tindera.</p>
          <nav aria-label="Footer">
            <SectionLink to="features">Features</SectionLink>
            <SectionLink to="how-it-works">How it works</SectionLink>
            <SectionLink to="guide">Gabay</SectionLink>
            {contacts.length > 0 && <SectionLink to="contact">Para sa tindahan mo</SectionLink>}
            <Link to="/privacy">Privacy</Link>
            <Link to="/login">Mag-sign in</Link>
          </nav>
        </div>
      </footer>

      {choosingDemo && <DemoChooser onClose={() => setChoosingDemo(false)} />}
      {guideError && <p className="lp-error" role="alert">{guideError}</p>}
    </div>
  );
}
