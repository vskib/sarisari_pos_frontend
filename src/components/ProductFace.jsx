import { CategoryIcon } from './icons.jsx';

/** What a product card shows: its category colour, photo or picture, and name. The children are its price and stock. */
export default function ProductFace({ name, category, photo, children }) {
  return (
    <>
      <span className="pos-product-details">
        <span className="pos-product-name" title={name}>{name}</span>
        <span className="pos-product-footer">{children}</span>
      </span>
      <span className={`pos-product-band${photo ? ' has-photo' : ''}`}>
        {photo ? <img className="pos-product-image" src={photo} alt="" loading="lazy" /> : <CategoryIcon category={category} />}
        <span className="pos-product-category">{category || 'No category'}</span>
      </span>
    </>
  );
}
