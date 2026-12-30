import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft, Heart, Menu, Package, Search, ShoppingCart, User, X,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth, useCart, useStore } from '../lib/store.jsx';
import { money } from '../lib/format.js';

const CATEGORY_ICONS = {
  shirt: '◧', zap: '⚡', briefcase: '▣', heart: '♥', 'shopping-bag': '▤',
  'credit-card': '▦', key: '⚿', watch: '◷', gift: '❋', package: '◈',
};

export default function Header() {
  const { categories, brands, site } = useStore();
  const { user } = useAuth();
  const { count, items } = useCart();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const searchBox = useRef(null);

  useEffect(() => {
    const onClick = (event) => {
      if (searchBox.current && !searchBox.current.contains(event.target)) setSuggestions([]);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const payload = await api.products({ q: query.trim(), limit: 6 });
        setSuggestions(payload.products || []);
      } catch {
        setSuggestions([]);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const featuredCategories = useMemo(() => categories.slice(0, 8), [categories]);
  const featuredBrands = useMemo(() => brands.slice(0, 6), [brands]);

  const submitSearch = (event) => {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    setSuggestions([]);
    navigate(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <>
      <div className="nx-topbar">
        <div className="nx-container nx-topbar-inner">
          <div className="nx-topbar-links">
            <Link to="/category/leather-belts">کمربند چرم</Link>
            <Link to="/category/leather-bags">کیف چرم</Link>
            <Link to="/category/gift-sets">ست هدیه</Link>
            <Link to="/category/accessories">لوازم جانبی</Link>
          </div>
          <div className="nx-topbar-links">
            {site.supportPhone && (
              <span>پشتیبانی: <bdi dir="ltr">{site.supportPhone}</bdi></span>
            )}
            <Link to="/account/orders">پیگیری سفارش</Link>
          </div>
        </div>
      </div>

      <header className="nx-header">
        <div className="nx-container nx-header-main">
          <button
            type="button"
            className="nx-burger"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="منو"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <Link to="/" className="nx-logo">
            <img src="/images/iren-belt-logo-emblem.png" alt="کمربند ایرن" width="46" height="46" />
            <span className="nx-logo-text">
              <strong>کمربند ایرن</strong>
              <small>IREN BELT</small>
            </span>
          </Link>

          <form className="nx-search" onSubmit={submitSearch} ref={searchBox} role="search">
            <div className="nx-search-field">
              <Search size={18} />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="جستجو در کمربند، کیف، کیف پول…"
                aria-label="جستجو"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="پاک کردن">
                  <X size={16} />
                </button>
              )}
            </div>
            {suggestions.length > 0 && (
              <div className="nx-suggest">
                {suggestions.map((product) => (
                  <Link
                    key={product.id}
                    className="nx-suggest-item"
                    to={`/product/${product.slug}`}
                    onClick={() => setSuggestions([])}
                  >
                    <img src={product.image} alt="" width="34" height="34" />
                    <span style={{ marginInlineStart: 0 }}>{product.title}</span>
                    <span>{money(product.price)} تومان</span>
                  </Link>
                ))}
              </div>
            )}
          </form>

          <div className="nx-header-actions">
            <Link className="nx-header-action" to={user ? '/account' : '/auth/login'}>
              <User size={19} />
              <span>{user ? user.name.split(' ')[0] : 'ورود | ثبت‌نام'}</span>
            </Link>
            <Link className="nx-header-action" to="/account/favorites">
              <Heart size={19} />
              <span>علاقه‌مندی</span>
            </Link>
            <button type="button" className="nx-header-action" onClick={() => setDrawerOpen(true)}>
              <ShoppingCart size={19} />
              <span>سبد خرید</span>
              {count > 0 && <b>{money(count)}</b>}
            </button>
          </div>
        </div>

        <nav className="nx-mega" aria-label="دسته‌بندی‌ها">
          <div className="nx-container nx-mega-inner">
            <div className="nx-mega-col">
              <h4>دسته‌بندی کالاها</h4>
              {featuredCategories.map((category) => (
                <Link key={category.slug} to={`/category/${category.slug}`}>
                  {category.name}
                </Link>
              ))}
              <Link to="/search">همهٔ محصولات</Link>
            </div>
            <div className="nx-mega-col">
              <h4>برندها</h4>
              {featuredBrands.map((brand) => (
                <Link key={brand.slug} to={`/search?q=${encodeURIComponent(brand.name)}`}>
                  {brand.name}
                </Link>
              ))}
            </div>
            <div className="nx-mega-col">
              <h4>پیشنهادها</h4>
              <Link to="/search?sort=discount">تخفیف‌دارها</Link>
              <Link to="/search?sort=newest">جدیدترین‌ها</Link>
              <Link to="/search?sort=popular">پرفروش‌ترین‌ها</Link>
              <Link to="/category/gift-sets">ست هدیه</Link>
            </div>
            <div className="nx-mega-col">
              <h4>خدمات مشتریان</h4>
              <Link to="/account/orders">پیگیری سفارش</Link>
              <Link to="/account/favorites">علاقه‌مندی‌ها</Link>
              <Link to="/about">دربارهٔ ایرن</Link>
              <Link to="/contact">تماس با ما</Link>
            </div>
          </div>
        </nav>
      </header>

      {menuOpen && (
        <div className="nx-container" style={{ paddingBottom: 18 }}>
          <div className="nx-card" style={{ padding: 14 }}>
            {categories.map((category) => (
              <Link
                key={category.slug}
                to={`/category/${category.slug}`}
                onClick={() => setMenuOpen(false)}
                style={{ display: 'block', padding: '9px 4px', borderBottom: '1px solid var(--iren-border)' }}
              >
                {category.name}
                <span className="nx-muted" style={{ fontSize: 'var(--nx-text-2xs)', marginInlineStart: 8 }}>
                  {money(category.count)} کالا
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <CartDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} items={items} />
    </>
  );
}

function CartDrawer({ open, onClose, items }) {
  const { setQty, remove, subtotal } = useCart();
  const navigate = useNavigate();

  if (!open) return null;

  return (
    <>
      <div className="nx-overlay" onClick={onClose} aria-hidden="true" />
      <aside className="nx-drawer" role="dialog" aria-label="سبد خرید">
        <div className="nx-drawer-head">
          <h3>سبد خرید ({money(items.reduce((sum, item) => sum + item.qty, 0))})</h3>
          <button type="button" onClick={onClose} aria-label="بستن"><X size={20} /></button>
        </div>
        <div className="nx-drawer-body">
          {items.length === 0 ? (
            <div className="nx-empty">
              <Package size={40} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
              <h3>سبد خرید خالی است</h3>
              <p>میانگین کالایی که خوشتان آمده را اینجا نگه دارید.</p>
              <button type="button" className="nx-button" onClick={onClose}>مشاهدهٔ فروشگاه</button>
            </div>
          ) : (
            items.map((item) => (
              <div className="nx-line" key={`${item.productId}-${item.color}`}>
                <Link className="nx-line-media" to={`/product/${item.slug}`} onClick={onClose}>
                  <img src={item.image} alt={item.title} width="150" height="150" />
                </Link>
                <div>
                  <h4>{item.title}</h4>
                  {item.color && (
                    <p className="nx-muted" style={{ fontSize: 'var(--nx-text-2xs)' }}>رنگ: {item.color}</p>
                  )}
                  <div className="nx-line-foot">
                    <span className="nx-qty">
                      <button type="button" onClick={() => setQty(item.productId, item.color, item.qty - 1)} aria-label="کاهش">−</button>
                      <span>{money(item.qty)}</span>
                      <button type="button" onClick={() => setQty(item.productId, item.color, item.qty + 1)} aria-label="افزودن">+</button>
                    </span>
                    <strong>{money(item.price * item.qty)}</strong>
                    <button
                      type="button"
                      onClick={() => remove(item.productId, item.color)}
                      style={{ color: 'var(--iren-danger)', fontSize: 'var(--nx-text-xs)' }}
                    >
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        {items.length > 0 && (
          <div className="nx-drawer-foot">
            <div className="nx-summary-row is-total" style={{ paddingTop: 0, borderTop: 0 }}>
              <span>مبلغ قابل پرداخت</span>
              <span>{money(subtotal)} تومان</span>
            </div>
            <button
              type="button"
              className="nx-button nx-button--gold nx-button--block"
              style={{ marginTop: 12 }}
              onClick={() => { onClose(); navigate('/cart'); }}
            >
              <ChevronLeft size={16} /> مشاهدهٔ سبد و تسویه
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
