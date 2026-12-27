import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { categoryColor } from '../lib/categoryColor.js';
import { rollUp } from '../lib/motion.js';
import ProductFace from './ProductFace.jsx';

const SHELF = [['Coke Mismo', 'Beverages', 15], ['Piattos', 'Snacks', 20], ['Alaska Evap', 'Dairy', 40], ['Century Tuna', 'Canned Goods', 46], ['Safeguard', 'Personal Care', 28], ['Pancit Canton', 'Rice & Noodles', 17]];

/** The store-front beside every signed-out form: sign in, forgot password and new password. */
export default function AuthShell({ title, intro, back = { to: '/', label: 'Back to home' }, children }) {
  const shutter = useRef(null);
  useLayoutEffect(() => { rollUp(shutter.current); }, []);
  return (
    <main className="login-page">
      <section className="login-story">
        <Link className="login-brand" to="/" aria-label="TindaFlow home page">
          <img src="/logo-white.svg" alt="" />
        </Link>
        <div className="login-shelf" aria-hidden="true">
          {SHELF.map(([name, category, price]) => (
            <div key={name} className="pos-product-card" style={{ '--pack': categoryColor(category) }}><ProductFace name={name} category={category}><span className="price-tag">₱{price}</span></ProductFace></div>
          ))}
        </div>
        <h1>Ready to open the store?</h1>
        <div className="login-shutter" ref={shutter} aria-hidden="true" />
      </section>
      <section className="login-main">
        <div className="login-main-top"><Link to={back.to}>{back.label}</Link></div>
        <div className="login-form-wrap">
          <div className="login-form-heading">
            <h2>{title}</h2>
            <p>{intro}</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
