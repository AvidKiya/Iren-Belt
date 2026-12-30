import { Heart, Plus, ShoppingCart, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart, useToast } from '../lib/store.jsx';
import { discountPercent, money } from '../lib/format.js';

/**
 * The product card used by every grid and carousel in the shop.
 */
export default function ProductCard({ product, compact = false }) {
  const { add } = useCart();
  const toast = useToast();
  const off = discountPercent(product.price, product.oldPrice);

  const handleAdd = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (product.stock <= 0) {
      toast.error('این کالا موجود نیست.');
      return;
    }
    add(product, 1, (product.colors && product.colors[0]) || '');
    toast.success(`«${product.title}» به سبد اضافه شد.`);
  };

  return (
    <article className="nx-product">
      <Link className="nx-product-media" to={`/product/${product.slug}`} aria-label={product.title}>
        <img src={product.image} alt={product.title} loading="lazy" decoding="async" width="400" height="400" />
        <span className="nx-product-tags">
          {off > 0 && <span className="nx-badge nx-badge--danger">{money(off)}٪ تخفیف</span>}
          {product.isNew && <span className="nx-badge">جدید</span>}
          {product.featured && !product.isNew && <span className="nx-badge nx-badge--dark">ویژه</span>}
        </span>
      </Link>

      <div className="nx-product-body">
        {!compact && product.category && (
          <span className="nx-product-cat">{product.category.name}</span>
        )}
        <Link className="nx-product-title" to={`/product/${product.slug}`}>{product.title}</Link>

        {product.rating > 0 && (
          <span className="nx-product-meta">
            <span className="nx-rating">
              <Star size={13} fill="currentColor" strokeWidth={0} />
              {money(product.rating)}
            </span>
            <span>({money(product.ratingCount)} دیدگاه)</span>
          </span>
        )}

        <div className="nx-price">
          <strong>{money(product.price)}</strong>
          {product.oldPrice > product.price && <del>{money(product.oldPrice)}</del>}
          <small>تومان</small>
        </div>

        <button
          type="button"
          className="nx-product-add"
          onClick={handleAdd}
          disabled={product.stock <= 0}
        >
          {product.stock > 0 ? (
            <>
              <ShoppingCart size={15} /> افزودن به سبد
            </>
          ) : (
            <>
              <Plus size={15} /> ناموجود
            </>
          )}
        </button>
      </div>
    </article>
  );
}

/** A compact row used by the cart drawer and the wishlist. */
export function ProductLine({ product, qty, color, onQty, onRemove }) {
  return (
    <div className="nx-line">
      <Link className="nx-line-media" to={`/product/${product.slug}`}>
        <img src={product.image} alt={product.title} loading="lazy" width="150" height="150" />
      </Link>
      <div>
        <Link to={`/product/${product.slug}`}>
          <h4>{product.title}</h4>
        </Link>
        {color && <p className="nx-muted" style={{ fontSize: 'var(--nx-text-2xs)' }}>رنگ: {color}</p>}
        <div className="nx-line-foot">
          <span className="nx-qty">
            <button type="button" onClick={() => onQty(qty - 1)} aria-label="کاهش">−</button>
            <span>{money(qty)}</span>
            <button type="button" onClick={() => onQty(qty + 1)} aria-label="افزایش">+</button>
          </span>
          <strong>{money(product.price * qty)}</strong>
          <button type="button" onClick={onRemove} aria-label="حذف" style={{ color: 'var(--iren-danger)' }}>
            <Heart size={0} style={{ display: 'none' }} />
            حذف
          </button>
        </div>
      </div>
    </div>
  );
}
