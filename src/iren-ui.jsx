import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Headphones, Home, Mail, Menu, MessageCircle, Moon, Phone, Search, ShoppingBag, Sun, User, X } from 'lucide-react';
import { formatIrenPrice, useIren } from './iren-store.jsx';
import { irenColorPalette } from './iren-data.js';
import { irenAsset, safeIrenExternalUrl } from './iren-woo-api.js';
import { IrenPicture } from './iren-picture.jsx';

export function IrenLogo({ gold = false, footer = false }) {
  const { settings, theme } = useIren();
  const src = irenAsset(theme === 'dark'
    ? '/images/iren-belt-logo-dark.png'
    : settings.logoImage || '/images/iren-belt-logo-emblem.png');
  return <Link to="/" className={`iren-logo nx-logo ${footer ? 'nx-logo-footer' : ''}`} aria-label={settings.tagline}>
    <span className="nx-logo-mark"><IrenPicture src={src} alt="" width="768" height="512" /></span>
    <span className="nx-logo-copy"><b>{settings.siteName}</b><small>{settings.tagline}</small></span>
  </Link>;
}

export function IrenHeader() {
  const { settings, cartCount, shopper, theme, toggleTheme } = useIren();
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location.pathname]);
  const links = [
    ['/', 'خانه'], ['/shop', 'فروشگاه'], ['/#categories', 'دسته‌بندی‌ها'],
    ['/register?type=colleague', 'همکاری عمده'], ['/support', 'پشتیبانی'], ['/#about', 'درباره ایرن'],
  ];
  const submitSearch = (event) => {
    event.preventDefault();
    navigate(`/shop${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ''}`);
    setMenuOpen(false);
  };
  const renderLink = ([to, label]) => to.includes('#')
    ? <Link key={to} to={to} onClick={() => setMenuOpen(false)}>{label}</Link>
    : <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenuOpen(false)}>{label}</NavLink>;
  return <>
    <a className="nx-skip-link" href="#iren-main">رفتن به محتوای اصلی</a>
    <header className="nx-header">
      <div className="nx-announcement"><div className="nx-container nx-announcement-inner"><span>{settings.announcement}</span><Link to="/register?type=colleague">همکاری با ایرن <ArrowLeft size={14} /></Link></div></div>
      <div className="nx-container nx-nav">
        <button type="button" className="nx-icon-button nx-menu-button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'بستن منو' : 'باز کردن منو'} aria-expanded={menuOpen} aria-controls="iren-primary-nav">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        <IrenLogo />
        <nav id="iren-primary-nav" className={`nx-nav-links ${menuOpen ? 'is-open' : ''}`} aria-label="منوی اصلی">{links.map(renderLink)}</nav>
        <div className="nx-nav-actions">
          <form className="nx-search" onSubmit={submitSearch}><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجو در ایرن" aria-label="جستجو" /></form>
          <button type="button" className="nx-icon-button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
          <Link className="nx-icon-button nx-account-link" to={shopper.isAuthenticated ? '/my-account' : '/login'} aria-label="حساب کاربری"><User size={19} /><span>{shopper.isAuthenticated ? shopper.name.split(' ')[0] : 'ورود'}</span></Link>
          <Link className="nx-icon-button nx-cart-link" to="/cart" aria-label="سبد خرید"><ShoppingBag size={19} />{cartCount > 0 && <b>{cartCount}</b>}</Link>
        </div>
      </div>
    </header>
    {menuOpen && <button type="button" className="nx-menu-backdrop" aria-label="بستن منو" onClick={() => setMenuOpen(false)} />}
  </>;
}

export function IrenMobileTabBar() {
  const { cartCount, shopper } = useIren();
  const location = useLocation();
  const items = [
    { to: '/', label: 'خانه', Icon: Home, end: true },
    { to: '/shop', label: 'فروشگاه', Icon: Search },
    { to: '/cart', label: 'سبد', Icon: ShoppingBag },
    { to: '/support', label: 'پشتیبانی', Icon: Headphones },
    { to: shopper.isAuthenticated ? '/my-account' : '/login', label: shopper.isAuthenticated ? 'حساب' : 'ورود', Icon: User },
  ];
  return <nav className="nx-tabbar" aria-label="دسترسی سریع موبایل">{items.map(({ to, label, Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => isActive || (to === '/shop' && location.pathname.startsWith('/product')) ? 'active' : ''}><span className="nx-tab-icon"><Icon size={20} strokeWidth={1.8} />{to === '/cart' && cartCount > 0 && <b>{cartCount}</b>}</span><small>{label}</small></NavLink>)}</nav>;
}

export function IrenFooter() {
  const { settings } = useIren();
  return <footer className="nx-footer" id="contact"><div className="nx-container nx-footer-grid">
    <div className="nx-footer-brand"><IrenLogo gold footer /><p>{settings.footerText}</p><span className="nx-footer-note">کیفیت، جزئیات و استایل؛ سه اصل ایرن.</span></div>
    <div><h2>دسترسی سریع</h2><ul className="nx-footer-links"><li><Link to="/shop">فروشگاه</Link></li><li><Link to="/register?type=colleague">همکاری عمده</Link></li><li><Link to="/my-account">حساب کاربری</Link></li><li><Link to="/cart">سبد خرید</Link></li><li><Link to="/support">پشتیبانی آنلاین و تیکت</Link></li></ul></div>
    <div><h2>ارتباط با ایرن</h2><ul className="nx-footer-contact">{settings.phone && <li><Phone size={15} /><a href={`tel:${settings.phone}`} dir="ltr">{settings.phone}</a></li>}{settings.email && <li><Mail size={15} /><a href={`mailto:${settings.email}`} dir="ltr">{settings.email}</a></li>}{settings.address && <li>{settings.address}</li>}{!settings.phone && !settings.email && !settings.address && <li>برای هماهنگی سفارش و همکاری با ایرن در ارتباط باشید.</li>}</ul><div className="nx-footer-social">{safeIrenExternalUrl(settings.instagram) && <a href={safeIrenExternalUrl(settings.instagram)} target="_blank" rel="noreferrer">اینستاگرام</a>}{safeIrenExternalUrl(settings.telegram) && <a href={safeIrenExternalUrl(settings.telegram)} target="_blank" rel="noreferrer">تلگرام</a>}{safeIrenExternalUrl(settings.rubika) && <a href={safeIrenExternalUrl(settings.rubika)} target="_blank" rel="noreferrer">روبیکا</a>}<Link to="/support"><MessageCircle size={13} /> چت داخل سایت</Link><Link to="/register?type=colleague">درخواست همکاری</Link></div></div>
  </div><div className="nx-container nx-footer-bottom"><span>© ۱۴۰۵ {settings.siteName} — تمامی حقوق محفوظ است.</span><span>{settings.tagline}</span></div></footer>;
}

export function IrenProductCard({ product }) {
  const { addToCart, priceFor, retailPriceFor, wholesalePriceFor, isWholesale } = useIren();
  const price = priceFor(product);
  const retailPrice = retailPriceFor(product);
  const wholesalePrice = wholesalePriceFor(product);
  const variable = (product.variations || []).length > 0;
  const hasOptions = variable || (product.colors || []).length > 0;
  const hasWholesale = isWholesale && wholesalePrice > 0 && wholesalePrice !== retailPrice;
  const inStock = product.inStock !== false && product.stockQuantity !== 0;
  return <article className="nx-product-card">
    <Link to={`/product/${product.slug}`} className="nx-product-media"><IrenPicture src={product.image} alt={product.name} loading="lazy" decoding="async" width="600" height="800" />{product.badge && <span className="nx-badge">{product.badge}</span>}{!inStock && <span className="nx-badge nx-badge-muted">ناموجود</span>}</Link>
    <div className="nx-product-body"><div className="nx-product-meta"><span>{product.categories?.[0] || 'ایرن'}</span><small dir="ltr">{product.code}</small></div><h3><Link to={`/product/${product.slug}`}>{product.name}</Link></h3>
      <div className="nx-swatches" aria-label={`رنگ‌های موجود: ${(product.colors || []).join('، ')}`}>{(product.colors || []).map((color) => <span key={color} className="nx-swatch" style={{ '--swatch-color': irenColorPalette[color] || (color.startsWith('#') ? color : '#a8a8a8') }} title={color} aria-label={color} />)}<small>{(product.colors || []).length} رنگ</small></div>
      <div className="nx-product-bottom"><div className="nx-price"><strong>{formatIrenPrice(price)}</strong>{isWholesale && <small>قیمت عمده</small>}{hasWholesale && <span className="nx-retail-price">تکی: {formatIrenPrice(retailPrice)}</span>}</div>{hasOptions ? <Link className="nx-button nx-button-dark nx-button-small" to={`/product/${product.slug}`}>انتخاب گزینه <ArrowLeft size={15} /></Link> : <button className="nx-button nx-button-dark nx-button-small" disabled={!inStock} onClick={() => addToCart(product)}>{inStock ? 'افزودن به سبد' : 'ناموجود'}</button>}</div>
    </div>
  </article>;
}

export function IrenProductGrid({ items }) {
  return <div className="nx-product-grid">{items.map((product) => <IrenProductCard key={product.id} product={product} />)}</div>;
}

export function IrenEmpty({ title = 'چیزی یافت نشد', text = '', action = true, heading = 'h2' }) {
  const Heading = heading;
  return <div className="nx-empty"><span className="nx-empty-icon"><Search size={25} /></span><Heading>{title}</Heading>{text && <p>{text}</p>}{action && <Link className="nx-button nx-button-dark" to="/shop">بازگشت به فروشگاه</Link>}</div>;
}

export function IrenToast() {
  const { toast } = useIren();
  if (!toast) return null;
  return <div className={`nx-toast ${toast.type}`} role="status">{toast.message}</div>;
}
