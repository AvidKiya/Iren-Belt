import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, Check, CheckCircle, ChevronLeft, ChevronRight, Eye, EyeOff, Gem, Headphones, Minus, Plus, Search, ShieldCheck, ShoppingBag, Trash2, Truck, User, Users } from 'lucide-react';
import { formatIrenPrice, getIrenPackQuantity, getIrenWholesaleMinimumInvoice, IrenProvider, useIren } from './iren-store.jsx';
import { irenColorPalette } from './iren-data.js';
import { IrenEmpty, IrenFooter, IrenHeader, IrenLogo, IrenMobileTabBar, IrenProductGrid, IrenToast } from './iren-ui.jsx';
import { AdminRoutes } from './iren-admin.jsx';
import PaymentPage from './iren-payment.jsx';
import { SupportPage, SupportWidget } from './iren-support.jsx';

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      window.setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname, hash]);
  return null;
}

function HomePage() {
  const { products, settings, categories } = useIren();
  const featured = products.filter((product) => product.featured).slice(0, 8);
  return <div className="nx-page nx-home">
    <section className="nx-container nx-hero">
      <div className="nx-hero-image" style={{ backgroundImage: `url(${settings.heroImage || '/images/iren-hero-banner-logo.png'})` }} />
      <div className="nx-hero-shade" />
      <div className="nx-hero-content"><span className="nx-kicker"><Gem size={15} /> کلکسیون اختصاصی ایرن</span><h1>کمربندهایی که<br /><em>استایل تو</em> را کامل می‌کنند.</h1><p>{settings.heroText}</p><div className="nx-hero-actions"><Link className="nx-button nx-button-gold" to="/shop">مشاهده کلکسیون <ArrowLeft size={17} /></Link><Link className="nx-button nx-button-glass" to="/register?type=colleague">همکاری عمده</Link></div><div className="nx-hero-features"><span><ShieldCheck size={16} /> چرم باکیفیت</span><span><Truck size={16} /> ارسال هماهنگ</span></div></div>
      <div className="nx-hero-sticker"><span>new</span><b>۱۴۰۵</b><small>کلکسیون ایرن</small></div>
    </section>

    <section className="nx-container nx-benefits"><div><span className="nx-benefit-icon"><Gem size={21} /></span><div><h2>کیفیت چرم</h2><p>انتخاب مواد اولیه و بررسی دقیق قبل از ارسال.</p></div></div><div><span className="nx-benefit-icon"><ShoppingBag size={21} /></span><div><h2>تکی و عمده</h2><p>قیمت مناسب برای مصرف شخصی و همکاری تجاری.</p></div></div><div><span className="nx-benefit-icon"><ShieldCheck size={21} /></span><div><h2>پشتیبانی ایرن</h2><p>هماهنگی سفارش و پاسخ‌گویی در مسیر خرید.</p></div></div></section>

    <section className="nx-container nx-section" id="categories"><div className="nx-section-heading"><div><span className="nx-kicker">دسته‌بندی‌ها</span><h2>محصول را پیدا کنید</h2></div><Link to="/shop">همه محصولات <ArrowLeft size={15} /></Link></div><div className="nx-category-grid">{categories.map((category) => <Link className="nx-category-card" key={category.id} to={`/shop?category=${category.slug}`}><img src={`/images/category-${category.id}.jpg`} alt={category.name} loading="lazy" /><span><b>{category.name}</b><small>{products.filter((product) => product.category === category.slug).length} محصول</small></span><ArrowLeft size={16} /></Link>)}</div></section>

    <section className="nx-container nx-section"><div className="nx-section-heading"><div><span className="nx-kicker">کلکسیون ایرن</span><h2>محصولات ویژه</h2></div><Link to="/shop">مشاهده همه <ArrowLeft size={15} /></Link></div><IrenProductGrid items={featured} /></section>

    <section className="nx-container nx-partner-banner"><div><span className="nx-kicker">برای کسب‌وکارها</span><h2>همکار ایرن شوید</h2><p>درخواست شما توسط مدیریت بررسی می‌شود؛ پس از تایید، قیمت عمده و سفارش عمده در حساب شما فعال می‌گردد.</p><Link className="nx-button nx-button-gold" to="/register?type=colleague">ارسال درخواست همکاری <ArrowLeft size={16} /></Link></div><div className="nx-partner-mark"><img src="/images/iren-belt-logo-emblem.png" alt="نشان کمربند ایرن" /><span>Iren Belt <small>Partner</small></span></div></section>

    <section className="nx-container nx-section nx-about" id="about"><div className="nx-about-image"><img src="/images/iren-auth-banner-logo.png" alt="چرم و یراق ایرن با نشان کمربند" loading="lazy" /><span><Gem size={18} /> detail matters</span></div><div className="nx-about-copy"><span className="nx-kicker">درباره ایرن</span><h2>استایل تو، با امضای ایرن</h2><p>{settings.footerText} ما به جزئیات، دوام و تجربه خرید ساده اعتقاد داریم؛ از انتخاب چرم تا تحویل سفارش.</p><div className="nx-about-points"><span><Check size={16} /> انتخاب دقیق متریال</span><span><Check size={16} /> طراحی اختصاصی</span><span><Check size={16} /> خرید آسان</span></div><Link className="nx-text-link" to="/register?type=colleague">آشنایی با همکاری با ایرن <ArrowLeft size={15} /></Link></div></section>
  </div>;
}

function ShopPage() {
  const { products, categories } = useIren();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || 'featured';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const [search, setSearch] = useState(query);
  useEffect(() => setSearch(query), [query]);
  const update = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };
  const filtered = useMemo(() => {
    const result = products.filter((product) => {
      const matchesQuery = !query || `${product.name} ${product.code} ${(product.categories || []).join(' ')}`.toLowerCase().includes(query.toLowerCase());
      return matchesQuery && (!category || product.category === category);
    });
    if (sort === 'price-asc') return [...result].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') return [...result].sort((a, b) => b.price - a.price);
    if (sort === 'newest') return [...result].reverse();
    return result;
  }, [products, query, category, sort]);
  const perPage = 8;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);
  return <div className="nx-page nx-shop"><section className="nx-container nx-shop-hero"><span className="nx-kicker">فروشگاه ایرن</span><h1>{category ? categories.find((item) => item.slug === category)?.name || 'فروشگاه' : query ? `جستجوی «${query}»` : 'همه محصولات'}</h1><p>خرید تکی و همکاری عمده با قیمت‌های شفاف</p><form className="nx-shop-search" onSubmit={(event) => { event.preventDefault(); update('search', search); }}><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جستجوی نام یا کد محصول" /><button className="nx-button nx-button-dark">جستجو</button></form></section>
    <div className="nx-container nx-shop-body"><div className="nx-filter-chips"><button className={!category ? 'active' : ''} onClick={() => update('category', '')}>همه محصولات <span>{products.length}</span></button>{categories.map((item) => <button key={item.id} className={category === item.slug ? 'active' : ''} onClick={() => update('category', item.slug)}>{item.name}<span>{products.filter((product) => product.category === item.slug).length}</span></button>)}</div><div className="nx-shop-toolbar"><span>{filtered.length} نتیجه</span><label>مرتب‌سازی <select value={sort} onChange={(event) => update('sort', event.target.value)}><option value="featured">پیشنهاد ویژه</option><option value="newest">جدیدترین</option><option value="price-asc">ارزان‌ترین</option><option value="price-desc">گران‌ترین</option></select></label></div>{visible.length ? <IrenProductGrid items={visible} /> : <IrenEmpty title="محصولی یافت نشد" text="فیلتر یا عبارت جستجو را تغییر دهید." />}{totalPages > 1 && <div className="nx-pagination"><button disabled={currentPage === 1} onClick={() => update('page', String(currentPage - 1))}><ChevronRight size={16} /></button>{Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => <button key={number} className={currentPage === number ? 'active' : ''} onClick={() => update('page', String(number))}>{number}</button>)}<button disabled={currentPage === totalPages} onClick={() => update('page', String(currentPage + 1))}><ChevronLeft size={16} /></button></div>}</div>
  </div>;
}

function ProductPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { products, priceFor, retailPriceFor, wholesalePriceFor, addToCart, isWholesale, settings } = useIren();
  const product = products.find((item) => item.slug === slug);
  const [color, setColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  useEffect(() => {
    const requested = searchParams.get('color');
    setColor(requested && product?.colors?.includes(requested) ? requested : product?.colors?.[0] || '');
    setQuantity(1);
    setSelectedImage(0);
  }, [product?.id]);
  const variation = product?.variations?.find((item) => item.color === color) || null;
  const packQuantity = getIrenPackQuantity(product);
  const minimum = packQuantity;
  const step = packQuantity;
  useEffect(() => { setQuantity(minimum); }, [minimum, color, product?.id]);
  if (!product) return <NotFound />;
  const price = priceFor(product, variation);
  const regularPrice = retailPriceFor(product, variation);
  const wholesalePrice = wholesalePriceFor(product, variation);
  const hasWholesale = isWholesale && wholesalePrice > 0 && wholesalePrice !== regularPrice;
  const productGallery = product.gallery?.length ? product.gallery : [product.image];
  const gallery = variation?.image ? [variation.image, ...productGallery.filter((image) => image !== variation.image)] : productGallery;
  const safeImage = Math.min(selectedImage, Math.max(0, gallery.length - 1));
  const outOfStock = product.inStock === false || variation?.inStock === false;
  const belowMinimum = quantity < minimum || quantity % step !== 0;
  return <div className="nx-page nx-product-page"><div className="nx-container nx-breadcrumb"><Link to="/shop">فروشگاه</Link><ChevronLeft size={14} /><span>{product.name}</span></div><section className="nx-container nx-product-detail"><div className="nx-product-gallery"><div className="nx-main-image"><img src={gallery[safeImage] || product.image} alt={product.name} />{product.badge && <span className="nx-badge">{product.badge}</span>}</div><div className="nx-thumbnails">{gallery.map((image, index) => <button key={image} className={safeImage === index ? 'active' : ''} onClick={() => setSelectedImage(index)} aria-label={`تصویر ${index + 1}`}><img src={image} alt="" /></button>)}</div></div><div className="nx-product-summary"><span className="nx-kicker">{product.code} · {(product.categories || []).join(' / ')}</span><h1>{product.name}</h1><div className="nx-detail-price"><strong>{formatIrenPrice(price)}</strong>{isWholesale && <span>قیمت عمده</span>}{hasWholesale && <span className="nx-retail-price">قیمت تکی: {formatIrenPrice(regularPrice)}</span>}</div><p className="nx-detail-description">{product.description}</p>{product.colors?.length > 0 && <div className="nx-variant-field"><label>رنگ: <b>{color}</b></label><div className="nx-color-options">{product.colors.map((item) => <button key={item} className={color === item ? 'active' : ''} onClick={() => setColor(item)}><span className="nx-swatch" style={{ '--swatch-color': irenColorPalette[item] || (item.startsWith('#') ? item : '#a8a8a8') }} />{item}</button>)}</div></div>}{isWholesale && <div className="nx-wholesale-notice">حداقل فاکتور عمده {formatIrenPrice(getIrenWholesaleMinimumInvoice(settings))} است؛ رنگ و تعداد آزاد است. {settings.wholesaleNotice}</div>}{product.gender === 'men' && <div className="nx-wholesale-notice">فروش محصولات مردانه فقط به‌صورت پک {packQuantity} عددی است.</div>}<div className="nx-detail-buy"><div className="nx-quantity"><button onClick={() => setQuantity(Math.max(minimum, quantity - step))} disabled={quantity <= minimum} aria-label="کاهش تعداد"><Minus size={16} /></button><span>{quantity}</span><button onClick={() => setQuantity(quantity + step)} aria-label="افزایش تعداد"><Plus size={16} /></button></div><button className="nx-button nx-button-dark" disabled={outOfStock || belowMinimum} onClick={() => addToCart(product, quantity, color, variation)}><ShoppingBag size={17} />{outOfStock ? 'ناموجود' : belowMinimum ? (product.gender === 'men' ? `حداقل یک پک (${minimum} عدد)` : `حداقل ${minimum} عدد`) : 'افزودن به سبد خرید'}</button></div><div className="nx-detail-assurance"><span><Truck size={18} /> ارسال و پیگیری سفارش</span><span><ShieldCheck size={18} /> کیفیت و اصالت کالا</span></div><div className="nx-accordion"><details open><summary>توضیحات محصول <Plus size={15} /></summary><p>{product.description}</p></details><details><summary>ارسال و مرجوعی <Plus size={15} /></summary><p>{settings.shippingNote}</p></details></div></div></section><section className="nx-container nx-section"><div className="nx-section-heading"><div><span className="nx-kicker">پیشنهاد ایرن</span><h2>محصولات مرتبط</h2></div><Link to="/shop">همه محصولات <ArrowLeft size={15} /></Link></div><IrenProductGrid items={products.filter((item) => item.id !== product.id && item.category === product.category).slice(0, 4)} /></section></div>;
}

function CartPage() {
  const { cart, cartTotal, cartRetailTotal, updateQuantity, removeFromCart, isWholesale, settings } = useIren();
  if (!cart.length) return <div className="nx-container nx-page"><IrenEmpty title="سبد خرید شما خالی است" text="محصول موردنظر را انتخاب کنید." /></div>;
  const minimumInvoice = getIrenWholesaleMinimumInvoice(settings);
  return <div className="nx-container nx-page nx-cart-page">
    <div className="nx-page-heading"><span className="nx-kicker">سبد خرید</span><h1>سبد خرید ایرن</h1></div>
    <div className="nx-cart-layout"><div className="nx-cart-list">{cart.map((item) => {
      const packQuantity = getIrenPackQuantity(item.product);
      return <div className="nx-cart-row" key={item.key}>
        <Link to={`/product/${item.product.slug}`}><img src={item.variation?.image || item.product.image} alt={item.product.name} /></Link>
        <div className="nx-cart-row-info"><Link to={`/product/${item.product.slug}`}><strong>{item.product.name}</strong></Link>{item.variant && <small>گزینه: {item.variant}</small>}{packQuantity > 1 && <small>فروش به‌صورت پک {packQuantity} عددی</small>}<button onClick={() => removeFromCart(item.key)}><Trash2 size={14} /> حذف</button></div>
        <div className="nx-quantity"><button onClick={() => updateQuantity(item.key, item.quantity - packQuantity)} disabled={item.quantity <= packQuantity} aria-label="کاهش تعداد"><Minus size={14} /></button><span>{item.quantity}</span><button onClick={() => updateQuantity(item.key, item.quantity + packQuantity)} aria-label="افزایش تعداد"><Plus size={14} /></button></div>
        <b>{formatIrenPrice(item.price * item.quantity)}{isWholesale && item.retailPrice !== item.price && <small>تکی: {formatIrenPrice(item.retailPrice * item.quantity)}</small>}</b>
      </div>;
    })}</div><aside className="nx-summary"><h2>جمع سبد خرید</h2>{isWholesale && <div><span>جمع قیمت تکی</span><strong>{formatIrenPrice(cartRetailTotal)}</strong></div>}<div><span>جمع محصولات</span><strong>{formatIrenPrice(cartTotal)}</strong></div><div><span>هزینه ارسال</span><span>هماهنگ می‌شود</span></div><div className="nx-summary-total"><span>مبلغ قابل پرداخت</span><strong>{formatIrenPrice(cartTotal)}</strong></div>{isWholesale && <div className="nx-wholesale-notice">حداقل فاکتور عمده {formatIrenPrice(minimumInvoice)} است؛ رنگ و تعداد آزاد است.</div>}<p>قیمت عمده فقط برای همکاران تاییدشده اعمال می‌شود.</p><Link className="nx-button nx-button-dark full-width" to="/checkout">ادامه و تسویه <ArrowLeft size={16} /></Link><Link className="nx-text-link" to="/shop">← بازگشت به خرید</Link></aside></div>
  </div>;
}

function CheckoutPage() {
  const { cart, cartTotal, cartRetailTotal, placeOrder, isWholesale, settings, shopper } = useIren();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState({ name: shopper.name === 'مهمان' ? '' : shopper.name, phone: '', address: '' });
  if (!cart.length) return <div className="nx-container nx-page"><IrenEmpty title="برای تسویه، سبد خرید خالی است" /></div>;
  const minimumInvoice = getIrenWholesaleMinimumInvoice(settings);
  const belowMinimumInvoice = isWholesale && cartTotal < minimumInvoice;
  const submit = (event) => { event.preventDefault(); if (belowMinimumInvoice) return; const order = placeOrder(customer); if (order) navigate(`/payment/${order.id}`); };
  return <div className="nx-container nx-page nx-checkout-page"><div className="nx-page-heading"><span className="nx-kicker">تکمیل سفارش</span><h1>تسویه حساب</h1></div><form className="nx-checkout-layout" onSubmit={submit}><div className="nx-checkout-form"><h2>اطلاعات گیرنده</h2><label>نام و نام خانوادگی *<input required value={customer.name} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} /></label><label>شماره موبایل *<input required type="tel" value={customer.phone} onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} /></label><label>آدرس *<textarea required value={customer.address} onChange={(event) => setCustomer({ ...customer, address: event.target.value })} /></label><div className="nx-demo-warning">پرداخت کارت‌به‌کارت و رسید به‌صورت نمایشی و محلی است؛ اتصال واقعی به درگاه یا حساب بانکی برقرار نیست.</div></div><aside className="nx-summary"><h2>خلاصه سفارش</h2>{cart.map((item) => <div className="nx-checkout-item" key={item.key}><span>{item.product.name} × {item.quantity}{getIrenPackQuantity(item.product) > 1 && <small> (پک {getIrenPackQuantity(item.product)} عددی)</small>}</span><b>{formatIrenPrice(item.price * item.quantity)}{isWholesale && item.retailPrice !== item.price && <small>تکی: {formatIrenPrice(item.retailPrice * item.quantity)}</small>}</b></div>)}{isWholesale && <div><span>جمع قیمت تکی</span><strong>{formatIrenPrice(cartRetailTotal)}</strong></div>}<div className="nx-summary-total"><span>مبلغ</span><strong>{formatIrenPrice(cartTotal)}</strong></div>{isWholesale && <div className={`nx-wholesale-notice ${belowMinimumInvoice ? 'is-error' : ''}`}>حداقل فاکتور عمده {formatIrenPrice(minimumInvoice)} است؛ رنگ و تعداد آزاد است.{belowMinimumInvoice && ` مبلغ فعلی برای تسویه کافی نیست.`}</div>}<button className="nx-button nx-button-gold full-width" type="submit" disabled={belowMinimumInvoice}>{belowMinimumInvoice ? 'حداقل فاکتور عمده را تکمیل کنید' : 'ثبت سفارش و ادامه پرداخت'}<ArrowLeft size={16} /></button></aside></form></div>;
}

function AuthPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { loginUser, registerUser, shopper } = useIren();
  const [mode, setMode] = useState(location.pathname === '/register' || searchParams.get('mode') === 'register' ? 'register' : 'login');
  const [accountType, setAccountType] = useState(searchParams.get('type') === 'colleague' ? 'colleague' : 'customer');
  const [form, setForm] = useState({ name: '', username: '', email: '', phone: '', business: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    setMode(location.pathname === '/register' || searchParams.get('mode') === 'register' ? 'register' : 'login');
    setAccountType(searchParams.get('type') === 'colleague' ? 'colleague' : 'customer');
  }, [location.pathname, searchParams]);
  const next = searchParams.get('next')?.startsWith('/') ? searchParams.get('next') : '/my-account';
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const switchMode = (nextMode) => { setMode(nextMode); setError(''); setPending(false); };
  const switchType = (type) => { setAccountType(type); setError(''); };
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (mode === 'login') {
      const result = await loginUser(form.username, form.password, accountType);
      if (!result.ok) setError(result.message); else navigate(next);
      return;
    }
    const result = await registerUser({ ...form, accountType });
    if (!result.ok) setError(result.message);
    else if (result.pending) setPending(true);
    else navigate(next);
  };
  const fillDemo = (type) => { setMode('login'); setAccountType(type); setForm((current) => ({ ...current, username: type === 'colleague' ? 'partner' : 'customer', password: type === 'colleague' ? 'partner123' : 'customer123' })); setError(''); };
  return <div className="nx-container nx-auth-page"><div className="nx-auth-banner"><img src="/images/iren-auth-banner-wide.png" alt="کمربند چرم ایرن با یراق طلایی" /><div className="nx-auth-banner-copy"><span>همراه ایرن</span><h2>برای پیگیری سفارش و دیدن محصولات جدید ثبت نام کنید</h2><p>و همکاران محترم هم برای خرید عمده از بخش همکاری ثبت نام کنید</p></div></div><div className="nx-auth-card"><div className="nx-auth-card-head"><span className="nx-kicker">{shopper.isAuthenticated ? 'حساب ایرن' : 'خوش آمدید'}</span><h1>{mode === 'login' ? 'ورود به ایرن' : 'ساخت حساب ایرن'}</h1><p>{mode === 'login' ? 'برای ادامه خرید و مدیریت سفارش‌ها وارد شوید.' : 'حساب خود را در کمتر از یک دقیقه بسازید.'}</p></div><div className="nx-auth-tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>ورود</button><button className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>ثبت‌نام</button></div><div className="nx-account-type"><button className={accountType === 'customer' ? 'active' : ''} onClick={() => switchType('customer')}><User size={17} /> کاربر عادی</button><button className={accountType === 'colleague' ? 'active' : ''} onClick={() => switchType('colleague')}><Briefcase size={17} /> همکار</button></div>{pending ? <div className="nx-auth-success"><CheckCircle size={42} /><h2>درخواست همکاری ثبت شد</h2><p>حساب شما در انتظار تایید مدیریت ایرن است. پس از تایید، قیمت عمده فعال می‌شود.</p><Link className="nx-button nx-button-dark" to="/my-account">مشاهده حساب</Link></div> : <form className="nx-auth-form" onSubmit={submit}>{mode === 'register' && <label>نام و نام خانوادگی *<input required value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="نام شما" /></label>}<label>نام کاربری یا ایمیل *<input required dir="ltr" autoComplete="username" value={form.username} onChange={(event) => update('username', event.target.value)} placeholder={mode === 'login' ? 'username یا email' : 'نام کاربری'} /></label>{mode === 'register' && <><label>ایمیل *<input required type="email" dir="ltr" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="you@example.com" /></label><label>شماره موبایل *<input required type="tel" dir="ltr" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="09..." /></label>{accountType === 'colleague' && <label>نام کسب‌وکار<input value={form.business} onChange={(event) => update('business', event.target.value)} placeholder="نام فروشگاه یا کارگاه" /></label>}</>}<label>گذرواژه *<span className="nx-password-field"><input required type={showPassword ? 'text' : 'password'} minLength="8" dir="ltr" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={(event) => update('password', event.target.value)} placeholder="حداقل ۸ کاراکتر" /><button type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label="نمایش گذرواژه">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>{mode === 'register' && <label>تکرار گذرواژه *<input required type={showPassword ? 'text' : 'password'} minLength="8" dir="ltr" autoComplete="new-password" value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} /></label>}{error && <div className="nx-form-error" role="alert">{error}</div>}<button className="nx-button nx-button-dark full-width" type="submit">{mode === 'login' ? 'ورود به حساب' : accountType === 'colleague' ? 'ارسال درخواست همکاری' : 'ساخت حساب کاربری'} <ArrowLeft size={16} /></button></form>}<div className="nx-demo-credentials"><span>برای تست سریع پیش‌نمایش</span><div><button type="button" onClick={() => fillDemo('customer')}>کاربر: customer / customer123</button><button type="button" onClick={() => fillDemo('colleague')}>همکار: partner / partner123</button></div><small>حساب همکار نمایشی تاییدشده است؛ ثبت‌نام همکار جدید به تایید مدیر نیاز دارد.</small></div>{mode === 'login' && <p className="nx-auth-switch">حساب ندارید؟ <button type="button" onClick={() => switchMode('register')}>ثبت‌نام کنید</button></p>}</div></div>;
}

function AccountPage() {
  const { shopper, orders, logoutUser } = useIren();
  const navigate = useNavigate();
  if (!shopper.isAuthenticated) return <div className="nx-container nx-page"><div className="nx-account-guest"><span><User size={28} /></span><h1>به حساب ایرن خوش آمدید</h1><p>برای دیدن سفارش‌ها و فعال شدن قیمت همکار، وارد شوید یا حساب بسازید.</p><div><Link className="nx-button nx-button-dark" to="/login">ورود به حساب</Link><Link className="nx-button nx-button-soft" to="/register">ثبت‌نام</Link></div></div></div>;
  const myOrders = orders.filter((order) => (shopper.username && order.owner === shopper.username) || order.customer === shopper.name);
  const roleLabel = shopper.role === 'colleague' ? 'همکار تاییدشده' : shopper.role === 'pending' ? 'در انتظار تایید' : shopper.role === 'rejected' ? 'رد شده' : 'کاربر عادی';
  const logout = () => { logoutUser(); navigate('/'); };
  return <div className="nx-container nx-page nx-account-page"><div className="nx-page-heading"><span className="nx-kicker">حساب کاربری</span><h1>حساب من</h1></div><section className="nx-profile-card"><div className="nx-profile-avatar">{shopper.name?.charAt(0) || 'ا'}</div><div className="nx-profile-info"><span className="nx-kicker">{roleLabel}</span><h2>{shopper.name}</h2><p dir="ltr">{shopper.email || shopper.username}</p>{shopper.role === 'pending' && <div className="nx-status-note">درخواست همکاری شما در انتظار تایید مدیریت است.</div>}{shopper.role === 'rejected' && <div className="nx-status-note nx-status-error">درخواست همکاری شما رد شده است؛ برای پیگیری با پشتیبانی تماس بگیرید.</div>}{shopper.role === 'colleague' && <div className="nx-status-note nx-status-success">قیمت عمده برای شما فعال است.</div>}</div><button className="nx-button nx-button-soft" onClick={logout}>خروج از حساب</button></section><div className="nx-account-grid"><section className="nx-account-panel"><div className="nx-panel-heading"><h2>سفارش‌های من</h2><Link to="/shop">خرید جدید <ArrowLeft size={14} /></Link></div>{myOrders.length ? myOrders.map((order) => <div className="nx-order-row" key={order.id}><div><strong>{order.id}</strong><small>{order.date}</small></div><span>{order.type === 'wholesale' ? 'عمده' : 'تکی'}{order.paymentStatus && <em className={`nx-account-payment ${order.paymentStatus}`}>{order.paymentStatus === 'approved' ? 'پرداخت تأیید شده' : order.paymentStatus === 'rejected' ? 'رسید رد شده' : order.paymentStatus === 'reviewing' ? 'رسید در بررسی' : 'در انتظار پرداخت'}</em>}</span><b>{formatIrenPrice(order.total)}</b></div>) : <p className="nx-muted">سفارشی ثبت نشده است.</p>}{myOrders.length > 0 && <div className="nx-account-order-actions">{myOrders.map((order) => <Link key={order.id} to={`/payment/${order.id}`}>پرداخت و رسید <b dir="ltr">{order.id}</b> <ArrowLeft size={14} /></Link>)}</div>}</section><section className="nx-account-panel"><h2>دسترسی سریع</h2><Link className="nx-support-quick-link" to="/support"><Headphones size={18} /> پشتیبانی آنلاین و چت <ArrowLeft size={15} /></Link><div className="nx-account-links"><Link to="/shop"><ShoppingBag size={18} /> مشاهده محصولات <ArrowLeft size={15} /></Link>{shopper.role === 'colleague' && <Link to="/shop"><Briefcase size={18} /> قیمت‌های عمده <ArrowLeft size={15} /></Link>}<Link to="/register?type=colleague"><Users size={18} /> همکاری با ایرن <ArrowLeft size={15} /></Link></div></section></div></div>;
}

function ColleaguePage() {
  const { shopper } = useIren();
  return <Navigate to={shopper.isAuthenticated ? '/my-account' : '/register?type=colleague'} replace />;
}

function NotFound() {
  return <div className="nx-container nx-page"><IrenEmpty title="صفحه پیدا نشد" text="آدرس موردنظر وجود ندارد." /></div>;
}

function PublicRoutes() {
  return <><IrenHeader /><main id="iren-main"><Routes><Route path="/" element={<HomePage />} /><Route path="/shop" element={<ShopPage />} /><Route path="/product/:slug" element={<ProductPage />} /><Route path="/cart" element={<CartPage />} /><Route path="/checkout" element={<CheckoutPage />} /><Route path="/payment/:orderId" element={<PaymentPage />} /><Route path="/support" element={<SupportPage />} /><Route path="/login" element={<AuthPage />} /><Route path="/register" element={<AuthPage />} /><Route path="/colleague-request" element={<ColleaguePage />} /><Route path="/my-account" element={<AccountPage />} /><Route path="*" element={<NotFound />} /></Routes></main><IrenFooter /><IrenMobileTabBar /><SupportWidget /></>;
}

function AppContent() {
  const { pathname } = useLocation();
  return pathname.startsWith('/admin') ? <AdminRoutes /> : <PublicRoutes />;
}

export default function IrenApp() {
  return <IrenProvider><ScrollToTop /><AppContent /><IrenToast /></IrenProvider>;
}
