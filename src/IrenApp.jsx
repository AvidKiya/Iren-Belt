import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, Check, CheckCircle, ChevronLeft, ChevronRight, Eye, EyeOff, Gem, Headphones, Minus, Plus, Search, ShieldCheck, ShoppingBag, Trash2, Truck, User, Users } from 'lucide-react';
import { formatIrenPrice, getIrenPackQuantity, getIrenWholesaleMinimumInvoice, IrenProvider, useIren } from './iren-store.jsx';
import { irenColorPalette } from './iren-data.js';
import { IrenEmpty, IrenFooter, IrenHeader, IrenLogo, IrenMobileTabBar, IrenProductGrid, IrenToast } from './iren-ui.jsx';
import { SupportWidget } from './iren-support-widget.jsx';
import { WooCommerceBridge } from './iren-woo.jsx';
import { irenAsset } from './iren-woo-api.js';
import { IrenPicture } from './iren-picture.jsx';
import IrenSeo from './iren-seo.jsx';
import IrenErrorBoundary from './iren-error-boundary.jsx';

// The admin panel, the payment page and the support desk are separate routes.
// Loading them on demand keeps the storefront bundle small for shoppers.
const AdminRoutes = lazy(() => import('./iren-admin.jsx').then((module) => ({ default: module.AdminRoutes })));
const PaymentPage = lazy(() => import('./iren-payment.jsx'));
const SupportPage = lazy(() => import('./iren-support.jsx').then((module) => ({ default: module.SupportPage })));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash && /^#[A-Za-z][\w-]*$/.test(hash)) {
      window.setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname, hash]);
  return null;
}

const categoryImageNumbers = { leather: 1, suede: 2, woven: 3, elastic: 4, accessories: 5 };

function HomePage() {
  const { products, settings, categories } = useIren();
  const featuredProducts = products.filter((product) => product.featured);
  const featured = (featuredProducts.length ? featuredProducts : products).slice(0, 8);
  return <div className="nx-page nx-home">
    <section className="nx-container nx-hero">
      <div className="nx-hero-image"><IrenPicture src={settings.heroImage || '/images/iren-hero-banner-logo.jpg'} alt="" fetchPriority="high" decoding="async" width="1600" height="640" /></div>
      <div className="nx-hero-shade" />
      <div className="nx-hero-content"><span className="nx-kicker"><Gem size={15} /> کلکسیون اختصاصی ایرن</span><h1>کمربندهایی که<br /><em>استایل تو</em> را کامل می‌کنند.</h1><p>{settings.heroText}</p><div className="nx-hero-actions"><Link className="nx-button nx-button-gold" to="/shop">مشاهده کلکسیون <ArrowLeft size={17} /></Link><Link className="nx-button nx-button-glass" to="/register?type=colleague">همکاری عمده</Link></div><div className="nx-hero-features"><span><ShieldCheck size={16} /> چرم باکیفیت</span><span><Truck size={16} /> ارسال هماهنگ</span></div></div>
      <div className="nx-hero-sticker"><span>new</span><b>۱۴۰۵</b><small>کلکسیون ایرن</small></div>
    </section>

    <section className="nx-container nx-benefits"><div><span className="nx-benefit-icon"><Gem size={21} /></span><div><h2>کیفیت چرم</h2><p>انتخاب مواد اولیه و بررسی دقیق قبل از ارسال.</p></div></div><div><span className="nx-benefit-icon"><ShoppingBag size={21} /></span><div><h2>تکی و عمده</h2><p>قیمت مناسب برای مصرف شخصی و همکاری تجاری.</p></div></div><div><span className="nx-benefit-icon"><ShieldCheck size={21} /></span><div><h2>پشتیبانی ایرن</h2><p>هماهنگی سفارش و پاسخ‌گویی در مسیر خرید.</p></div></div></section>

    <section className="nx-container nx-section" id="categories"><div className="nx-section-heading"><div><span className="nx-kicker">دسته‌بندی‌ها</span><h2>محصول را پیدا کنید</h2></div><Link to="/shop">همه محصولات <ArrowLeft size={15} /></Link></div><div className="nx-category-grid">{categories.map((category, index) => <Link className="nx-category-card" key={category.id} to={`/shop?category=${category.slug}`}><IrenPicture src={category.image || `/images/category-${categoryImageNumbers[category.slug] || ((index % 5) + 1)}.jpg`} alt={category.name} loading="lazy" decoding="async" width="736" height="736" /><span><b>{category.name}</b><small>{products.filter((product) => product.category === category.slug || product.categorySlugs?.includes(category.slug)).length} محصول</small></span><ArrowLeft size={16} /></Link>)}</div></section>

    <section className="nx-container nx-section"><div className="nx-section-heading"><div><span className="nx-kicker">کلکسیون ایرن</span><h2>محصولات ویژه</h2></div><Link to="/shop">مشاهده همه <ArrowLeft size={15} /></Link></div><IrenProductGrid items={featured} /></section>

    <section className="nx-container nx-partner-banner"><div><span className="nx-kicker">برای کسب‌وکارها</span><h2>همکار ایرن شوید</h2><p>درخواست شما توسط مدیریت بررسی می‌شود؛ پس از تایید، قیمت عمده و سفارش عمده در حساب شما فعال می‌گردد.</p><Link className="nx-button nx-button-gold" to="/register?type=colleague">ارسال درخواست همکاری <ArrowLeft size={16} /></Link></div><div className="nx-partner-mark"><IrenPicture src="/images/iren-belt-logo-emblem.png" alt="نشان کمربند ایرن" width="768" height="512" /><span>Iren Belt <small>Partner</small></span></div></section>

    <section className="nx-container nx-section nx-about" id="about"><div className="nx-about-image"><IrenPicture src="/images/iren-auth-banner-logo.jpg" alt="چرم و یراق ایرن با نشان کمربند" loading="lazy" decoding="async" width="1024" height="1536" /><span><Gem size={18} /> detail matters</span></div><div className="nx-about-copy"><span className="nx-kicker">درباره ایرن</span><h2>استایل تو، با امضای ایرن</h2><p>{settings.footerText} ما به جزئیات، دوام و تجربه خرید ساده اعتقاد داریم؛ از انتخاب چرم تا تحویل سفارش.</p><div className="nx-about-points"><span><Check size={16} /> انتخاب دقیق متریال</span><span><Check size={16} /> طراحی اختصاصی</span><span><Check size={16} /> خرید آسان</span></div><Link className="nx-text-link" to="/register?type=colleague">آشنایی با همکاری با ایرن <ArrowLeft size={15} /></Link></div></section>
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
      return matchesQuery && (!category || product.category === category || product.categorySlugs?.includes(category));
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
    <div className="nx-container nx-shop-body"><div className="nx-filter-chips"><button className={!category ? 'active' : ''} onClick={() => update('category', '')}>همه محصولات <span>{products.length}</span></button>{categories.map((item) => <button key={item.id} className={category === item.slug ? 'active' : ''} onClick={() => update('category', item.slug)}>{item.name}<span>{products.filter((product) => product.category === item.slug || product.categorySlugs?.includes(item.slug)).length}</span></button>)}</div><div className="nx-shop-toolbar"><span>{filtered.length} نتیجه</span><label>مرتب‌سازی <select value={sort} onChange={(event) => update('sort', event.target.value)}><option value="featured">پیشنهاد ویژه</option><option value="newest">جدیدترین</option><option value="price-asc">ارزان‌ترین</option><option value="price-desc">گران‌ترین</option></select></label></div>{visible.length ? <IrenProductGrid items={visible} /> : <IrenEmpty title="محصولی یافت نشد" text="فیلتر یا عبارت جستجو را تغییر دهید." />}{totalPages > 1 && <div className="nx-pagination"><button disabled={currentPage === 1} onClick={() => update('page', String(currentPage - 1))}><ChevronRight size={16} /></button>{Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => <button key={number} className={currentPage === number ? 'active' : ''} onClick={() => update('page', String(number))}>{number}</button>)}<button disabled={currentPage === totalPages} onClick={() => update('page', String(currentPage + 1))}><ChevronLeft size={16} /></button></div>}</div>
  </div>;
}

function ProductPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { products, priceFor, retailPriceFor, wholesalePriceFor, addToCart, isWholesale, settings, wooMode } = useIren();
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
  const variation = product?.variations?.find((item) => item.color === color)
    || (product?.variations?.length === 1 ? product.variations[0] : null);
  const packQuantity = getIrenPackQuantity(product);
  const minimum = packQuantity;
  const step = packQuantity;
  const minimumInvoice = getIrenWholesaleMinimumInvoice(settings);
  useEffect(() => { setQuantity(minimum); }, [minimum, color, product?.id]);
  if (!product) return <NotFound />;
  const price = priceFor(product, variation);
  const regularPrice = retailPriceFor(product, variation);
  const wholesalePrice = wholesalePriceFor(product, variation);
  const hasWholesale = isWholesale && wholesalePrice > 0 && wholesalePrice !== regularPrice;
  const productGallery = product.gallery?.length ? product.gallery : [product.image];
  const gallery = variation?.image ? [variation.image, ...productGallery.filter((image) => image !== variation.image)] : productGallery;
  const safeImage = Math.min(selectedImage, Math.max(0, gallery.length - 1));
  const outOfStock = product.inStock === false || product.stockQuantity === 0
    || variation?.inStock === false || variation?.stockQuantity === 0;
  const belowMinimum = quantity < minimum || quantity % step !== 0;
  return <div className="nx-page nx-product-page"><div className="nx-container nx-breadcrumb"><Link to="/shop">فروشگاه</Link><ChevronLeft size={14} /><span>{product.name}</span></div><section className="nx-container nx-product-detail"><div className="nx-product-gallery"><div className="nx-main-image"><IrenPicture src={gallery[safeImage] || product.image} alt={product.name} width="600" height="800" />{product.badge && <span className="nx-badge">{product.badge}</span>}</div><div className="nx-thumbnails">{gallery.map((image, index) => <button key={image} className={safeImage === index ? 'active' : ''} onClick={() => setSelectedImage(index)} aria-label={`تصویر ${index + 1}`}><IrenPicture src={image} alt="" width="200" height="200" /></button>)}</div></div><div className="nx-product-summary"><span className="nx-kicker">{product.code} · {(product.categories || []).join(' / ')}</span><h1>{product.name}</h1><div className="nx-detail-price"><strong>{formatIrenPrice(price)}</strong>{isWholesale && <span>قیمت عمده</span>}{hasWholesale && <span className="nx-retail-price">قیمت تکی: {formatIrenPrice(regularPrice)}</span>}</div><p className="nx-detail-description">{product.description}</p>{product.colors?.length > 0 && <div className="nx-variant-field"><label>رنگ: <b>{color}</b></label><div className="nx-color-options">{product.colors.map((item) => <button key={item} className={color === item ? 'active' : ''} onClick={() => setColor(item)}><span className="nx-swatch" style={{ '--swatch-color': irenColorPalette[item] || (item.startsWith('#') ? item : '#a8a8a8') }} />{item}</button>)}</div></div>}{isWholesale && minimumInvoice > 0 && <div className="nx-wholesale-notice">حداقل فاکتور عمده {formatIrenPrice(minimumInvoice)} است؛ رنگ و تعداد آزاد است. {settings.wholesaleNotice}</div>}{isWholesale && wooMode && <div className="nx-wholesale-notice">حداقل تعداد عمده عمومی {settings.wholesaleMinQuantity || 10} عدد است؛ مقدار اختصاصی هر محصول و variation توسط WooCommerce بررسی می‌شود. {settings.wholesaleNotice}</div>}{product.gender === 'men' && <div className="nx-wholesale-notice">فروش محصولات مردانه فقط به‌صورت پک {packQuantity} عددی است.</div>}<div className="nx-detail-buy"><div className="nx-quantity"><button onClick={() => setQuantity(Math.max(minimum, quantity - step))} disabled={quantity <= minimum} aria-label="کاهش تعداد"><Minus size={16} /></button><span>{quantity}</span><button onClick={() => setQuantity(quantity + step)} aria-label="افزایش تعداد"><Plus size={16} /></button></div><button className="nx-button nx-button-dark" disabled={outOfStock || belowMinimum} onClick={() => addToCart(product, quantity, color, variation)}><ShoppingBag size={17} />{outOfStock ? 'ناموجود' : belowMinimum ? (product.gender === 'men' ? `حداقل یک پک (${minimum} عدد)` : `حداقل ${minimum} عدد`) : 'افزودن به سبد خرید'}</button></div><div className="nx-detail-assurance"><span><Truck size={18} /> ارسال و پیگیری سفارش</span><span><ShieldCheck size={18} /> کیفیت و اصالت کالا</span></div><div className="nx-accordion"><details open><summary>توضیحات محصول <Plus size={15} /></summary><p>{product.description}</p></details><details><summary>ارسال و مرجوعی <Plus size={15} /></summary><p>{settings.shippingNote}</p></details></div></div></section><section className="nx-container nx-section"><div className="nx-section-heading"><div><span className="nx-kicker">پیشنهاد ایرن</span><h2>محصولات مرتبط</h2></div><Link to="/shop">همه محصولات <ArrowLeft size={15} /></Link></div><IrenProductGrid items={products.filter((item) => item.id !== product.id && item.category === product.category).slice(0, 4)} /></section></div>;
}

function CartPage() {
  const { cart, cartTotal, cartRetailTotal, updateQuantity, removeFromCart, isWholesale, settings, wooMode } = useIren();
  if (!cart.length) return <div className="nx-container nx-page"><IrenEmpty heading="h1" title="سبد خرید شما خالی است" text="محصول موردنظر را انتخاب کنید." /></div>;
  const minimumInvoice = getIrenWholesaleMinimumInvoice(settings);
  return <div className="nx-container nx-page nx-cart-page">
    <div className="nx-page-heading"><span className="nx-kicker">سبد خرید</span><h1>سبد خرید ایرن</h1></div>
    <div className="nx-cart-layout"><div className="nx-cart-list">{cart.map((item) => {
      const packQuantity = getIrenPackQuantity(item.product);
      return <div className="nx-cart-row" key={item.key}>
        <Link to={`/product/${item.product.slug}`}><IrenPicture src={item.variation?.image || item.product.image} alt={item.product.name} width="200" height="200" /></Link>
        <div className="nx-cart-row-info"><Link to={`/product/${item.product.slug}`}><strong>{item.product.name}</strong></Link>{item.variant && <small>گزینه: {item.variant}</small>}{packQuantity > 1 && <small>فروش به‌صورت پک {packQuantity} عددی</small>}<button onClick={() => removeFromCart(item.key)}><Trash2 size={14} /> حذف</button></div>
        <div className="nx-quantity"><button onClick={() => updateQuantity(item.key, item.quantity - packQuantity)} disabled={item.quantity <= packQuantity} aria-label="کاهش تعداد"><Minus size={14} /></button><span>{item.quantity}</span><button onClick={() => updateQuantity(item.key, item.quantity + packQuantity)} aria-label="افزایش تعداد"><Plus size={14} /></button></div>
        <b>{formatIrenPrice(item.lineTotal ?? item.price * item.quantity)}{isWholesale && item.retailPrice !== item.price && <small>تکی: {formatIrenPrice(item.retailPrice * item.quantity)}</small>}</b>
      </div>;
    })}</div><aside className="nx-summary"><h2>جمع سبد خرید</h2>{isWholesale && <div><span>جمع قیمت تکی</span><strong>{formatIrenPrice(cartRetailTotal)}</strong></div>}<div><span>جمع محصولات</span><strong>{formatIrenPrice(cartTotal)}</strong></div><div><span>هزینه ارسال</span><span>هماهنگ می‌شود</span></div><div className="nx-summary-total"><span>مبلغ قابل پرداخت</span><strong>{formatIrenPrice(cartTotal)}</strong></div>{isWholesale && minimumInvoice > 0 && <div className="nx-wholesale-notice">حداقل فاکتور عمده {formatIrenPrice(minimumInvoice)} است؛ رنگ و تعداد آزاد است.</div>}{isWholesale && wooMode && <div className="nx-wholesale-notice">حداقل تعداد عمده عمومی {settings.wholesaleMinQuantity || 10} عدد است؛ مقدار اختصاصی هر محصول توسط WooCommerce بررسی می‌شود.</div>}<p>قیمت عمده فقط برای همکاران تاییدشده اعمال می‌شود.</p><Link className="nx-button nx-button-dark full-width" to="/checkout">ادامه و تسویه <ArrowLeft size={16} /></Link><Link className="nx-text-link" to="/shop">← بازگشت به خرید</Link></aside></div>
  </div>;
}

function CheckoutPage() {
  const {
    cart, cartTotal, cartRetailTotal, placeOrder, isWholesale, settings, shopper,
    wooMode, wooCheckoutUrl, wooCartUrl, wooCartLoading, paymentMethods = [], checkoutBusy, refreshCart,
  } = useIren();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState({
    name: shopper.name === 'مهمان' ? '' : shopper.name,
    email: shopper.email || '', phone: shopper.phone || '', address: '', city: '', state: '', postcode: '', country: 'IR',
    sameShipping: true, shippingAddress: '', shippingCity: '', shippingPostcode: '', paymentMethod: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  useEffect(() => {
    setCustomer((current) => ({
      ...current,
      name: current.name || (shopper.name === 'مهمان' ? '' : shopper.name),
      email: current.email || shopper.email || '',
      phone: current.phone || shopper.phone || '',
    }));
  }, [shopper.email, shopper.name, shopper.phone]);
  const methods = paymentMethods || [];
  if (wooMode && wooCartLoading) return <div className="nx-container nx-page" role="status">در حال بارگذاری سبد WooCommerce…</div>;
  if (!cart.length) {
    if (success) return <div className="nx-container nx-page"><IrenEmpty heading="h1" title="سفارش در WooCommerce ثبت شد" text={success} action={false} /><p><a href={wooCheckoutUrl}>مشاهده در تسویه WooCommerce</a></p></div>;
    return <div className="nx-container nx-page"><IrenEmpty heading="h1" title="برای تسویه، سبد خرید خالی است" />{wooMode && !methods.length && <div className="nx-form-error" role="alert"><p>هیچ روش پرداخت فعالی در WooCommerce در دسترس نیست. روش پرداخت را در پنل WooCommerce فعال کنید.</p><p><a href={wooCartUrl}>سبد WooCommerce</a> · <a href={wooCheckoutUrl}>تسویه WooCommerce</a></p></div>}</div>;
  }
  const minimumInvoice = getIrenWholesaleMinimumInvoice(settings);
  const belowMinimumInvoice = isWholesale && minimumInvoice > 0 && cartTotal < minimumInvoice;
  const selectedPaymentMethod = customer.paymentMethod || methods[0]?.id || '';
  const update = (key, value) => setCustomer((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (belowMinimumInvoice) return;
    if (wooMode) {
      if (!selectedPaymentMethod) {
        setError('هیچ روش پرداخت فعالی در WooCommerce موجود نیست. روش پرداخت را فعال کنید یا از تسویه ووکامرس استفاده کنید.');
        return;
      }
      const result = await placeOrder({
        ...customer,
        shipping: customer.sameShipping ? undefined : {
          address_1: customer.shippingAddress,
          city: customer.shippingCity,
          state: customer.state,
          postcode: customer.shippingPostcode,
          country: customer.country,
          phone: customer.phone,
        },
      }, selectedPaymentMethod);
      if (result?.redirectUrl) { window.location.assign(result.redirectUrl); return; }
      if (result?.ok) {
        setSuccess(result.message || 'سفارش در WooCommerce ثبت شد.');
        if (refreshCart) await refreshCart().catch(() => {});
      } else setError(result?.message || 'تسویه WooCommerce انجام نشد.');
      return;
    }
    const order = placeOrder(customer);
    if (order) navigate(`/payment/${order.id}`);
  };
  return <div className="nx-container nx-page nx-checkout-page">
    <div className="nx-page-heading"><span className="nx-kicker">تکمیل سفارش</span><h1>تسویه حساب</h1></div>
    <form className="nx-checkout-layout" onSubmit={submit}>
      <div className="nx-checkout-form">
        <h2>اطلاعات گیرنده</h2>
        <label>نام و نام خانوادگی *<input required value={customer.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label>ایمیل *<input required type="email" dir="ltr" value={customer.email} onChange={(event) => update('email', event.target.value)} /></label>
        <label>شماره موبایل *<input required type="tel" dir="ltr" value={customer.phone} onChange={(event) => update('phone', event.target.value)} /></label>
        <label>آدرس فاکتور *<textarea required value={customer.address} onChange={(event) => update('address', event.target.value)} /></label>
        <label>شهر *<input required value={customer.city} onChange={(event) => update('city', event.target.value)} /></label>
        <label>استان {wooMode ? '*' : ''}<input required={wooMode} value={customer.state} onChange={(event) => update('state', event.target.value)} /></label>
        <label>کد پستی {wooMode ? '*' : ''}<input required={wooMode} dir="ltr" value={customer.postcode} onChange={(event) => update('postcode', event.target.value)} /></label>
        <label>کشور <input required dir="ltr" value={customer.country} onChange={(event) => update('country', event.target.value)} /></label>
        {wooMode && <label>روش پرداخت *<select required value={selectedPaymentMethod} onChange={(event) => update('paymentMethod', event.target.value)}><option value="" disabled>انتخاب روش پرداخت</option>{methods.map((method) => <option key={method.id} value={method.id}>{method.title}</option>)}</select></label>}
        {wooMode && <label className="nx-checkbox-row"><input type="checkbox" checked={customer.sameShipping} onChange={(event) => update('sameShipping', event.target.checked)} /> آدرس ارسال همان آدرس فاکتور است</label>}
        {wooMode && !customer.sameShipping && <><label>آدرس ارسال *<textarea required value={customer.shippingAddress} onChange={(event) => update('shippingAddress', event.target.value)} /></label><label>شهر ارسال *<input required value={customer.shippingCity} onChange={(event) => update('shippingCity', event.target.value)} /></label><label>کد پستی ارسال {wooMode ? '*' : ''}<input required={wooMode} dir="ltr" value={customer.shippingPostcode} onChange={(event) => update('shippingPostcode', event.target.value)} /></label></>}
        <div className="nx-demo-warning">{wooMode ? 'پرداخت از طریق روش‌های فعال WooCommerce انجام می‌شود؛ در صورت نبود درگاه، لینک تسویه ووکامرس نمایش داده می‌شود.' : 'پرداخت کارت‌به‌کارت و رسید به‌صورت نمایشی و محلی است؛ اتصال واقعی به درگاه یا حساب بانکی برقرار نیست.'}</div>
        {wooMode && !methods.length && <div className="nx-form-error" role="alert"><p>هیچ روش پرداخت فعالی در WooCommerce در دسترس نیست. روش پرداخت را در پنل WooCommerce فعال کنید.</p><p><a href={wooCartUrl}>سبد WooCommerce</a> · <a href={wooCheckoutUrl}>رفتن به تسویه WooCommerce</a></p></div>}
        {error && <div className="nx-form-error" role="alert"><p>{error}</p>{wooMode && <p><a href={wooCartUrl}>سبد WooCommerce</a> · <a href={wooCheckoutUrl}>رفتن به تسویه WooCommerce</a></p>}</div>}
        {success && <div className="nx-status-note nx-status-success" role="status">{success} <a href={wooCheckoutUrl}>مشاهده در WooCommerce</a></div>}
      </div>
      <aside className="nx-summary">
        <h2>خلاصه سفارش</h2>
        {cart.map((item) => <div className="nx-checkout-item" key={item.key}><span>{item.product.name} × {item.quantity}{getIrenPackQuantity(item.product) > 1 && <small> (پک {getIrenPackQuantity(item.product)} عددی)</small>}</span><b>{formatIrenPrice(item.lineTotal ?? item.price * item.quantity)}{isWholesale && item.retailPrice !== item.price && <small>تکی: {formatIrenPrice(item.retailPrice * item.quantity)}</small>}</b></div>)}
        {isWholesale && <div><span>جمع قیمت تکی</span><strong>{formatIrenPrice(cartRetailTotal)}</strong></div>}
        <div className="nx-summary-total"><span>مبلغ</span><strong>{formatIrenPrice(cartTotal)}</strong></div>
        {isWholesale && minimumInvoice > 0 && <div className={`nx-wholesale-notice ${belowMinimumInvoice ? 'is-error' : ''}`}>حداقل فاکتور عمده {formatIrenPrice(minimumInvoice)} است؛ رنگ و تعداد آزاد است.{belowMinimumInvoice && ' مبلغ فعلی برای تسویه کافی نیست.'}</div>}{isWholesale && wooMode && <div className="nx-wholesale-notice">حداقل تعداد عمده عمومی {settings.wholesaleMinQuantity || 10} عدد است؛ اعتبارسنجی تعداد هر محصول در WooCommerce انجام می‌شود.</div>}
        <button className="nx-button nx-button-gold full-width" type="submit" disabled={belowMinimumInvoice || checkoutBusy || (wooMode && !methods.length)}>{checkoutBusy ? 'در حال ثبت سفارش…' : belowMinimumInvoice ? 'حداقل فاکتور عمده را تکمیل کنید' : wooMode && !methods.length ? 'روش پرداخت فعال نیست' : 'ثبت سفارش و ادامه پرداخت'}<ArrowLeft size={16} /></button>
      </aside>
    </form>
  </div>;
}

function AuthPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { loginUser, registerUser, shopper, wooMode, wooConfig } = useIren();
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
  const requestedNext = searchParams.get('next') || '';
  const next = requestedNext.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/my-account';
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const switchMode = (nextMode) => { setMode(nextMode); setError(''); setPending(false); };
  const switchType = (type) => { setAccountType(type); setError(''); };
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (mode === 'login') {
      const result = await loginUser(form.username, form.password, accountType);
      setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
      if (!result.ok) setError(result.message);
      else if (wooMode && result.user?.role === 'admin') window.location.assign(wooConfig.adminUrl);
      else navigate(next);
      return;
    }
    const result = await registerUser({ ...form, accountType });
    setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
    if (!result.ok) setError(result.message);
    else if (wooMode && result.user?.role === 'admin') window.location.assign(wooConfig.adminUrl);
    else if (result.pending) setPending(true);
    else navigate(next);
  };
  const fillDemo = (type) => { setMode('login'); setAccountType(type); setForm((current) => ({ ...current, username: type === 'colleague' ? 'partner' : 'customer', password: type === 'colleague' ? 'partner123' : 'customer123' })); setError(''); };
  return <div className="nx-container nx-auth-page"><div className="nx-auth-banner"><IrenPicture src="/images/iren-auth-banner-wide.jpg" alt="کمربند چرم ایرن با یراق طلایی" width="1600" height="640" /><div className="nx-auth-banner-copy"><span>همراه ایرن</span><h2>برای پیگیری سفارش و دیدن محصولات جدید ثبت نام کنید</h2><p>و همکاران محترم هم برای خرید عمده از بخش همکاری ثبت نام کنید</p></div></div><div className="nx-auth-card"><div className="nx-auth-card-head"><span className="nx-kicker">{shopper.isAuthenticated ? 'حساب ایرن' : 'خوش آمدید'}</span><h1>{mode === 'login' ? 'ورود به ایرن' : 'ساخت حساب ایرن'}</h1><p>{mode === 'login' ? 'برای ادامه خرید و مدیریت سفارش‌ها وارد شوید.' : 'حساب خود را در کمتر از یک دقیقه بسازید.'}</p></div><div className="nx-auth-tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>ورود</button><button className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>ثبت‌نام</button></div><div className="nx-account-type"><button className={accountType === 'customer' ? 'active' : ''} onClick={() => switchType('customer')}><User size={17} /> کاربر عادی</button><button className={accountType === 'colleague' ? 'active' : ''} onClick={() => switchType('colleague')}><Briefcase size={17} /> همکار</button></div>{pending ? <div className="nx-auth-success"><CheckCircle size={42} /><h2>درخواست همکاری ثبت شد</h2><p>حساب شما در انتظار تایید مدیریت ایرن است. پس از تایید، قیمت عمده فعال می‌شود.</p><Link className="nx-button nx-button-dark" to="/my-account">مشاهده حساب</Link></div> : <form className="nx-auth-form" onSubmit={submit}>{mode === 'register' && <label>نام و نام خانوادگی *<input required value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="نام شما" /></label>}<label>نام کاربری یا ایمیل *<input required dir="ltr" autoComplete="username" value={form.username} onChange={(event) => update('username', event.target.value)} placeholder={mode === 'login' ? 'username یا email' : 'نام کاربری'} /></label>{mode === 'register' && <><label>ایمیل *<input required type="email" dir="ltr" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="you@example.com" /></label><label>شماره موبایل *<input required type="tel" dir="ltr" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="09..." /></label>{accountType === 'colleague' && <label>نام کسب‌وکار<input value={form.business} onChange={(event) => update('business', event.target.value)} placeholder="نام فروشگاه یا کارگاه" /></label>}</>}<label>گذرواژه *<span className="nx-password-field"><input required type={showPassword ? 'text' : 'password'} minLength="8" dir="ltr" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={(event) => update('password', event.target.value)} placeholder="حداقل ۸ کاراکتر" /><button type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label="نمایش گذرواژه">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>{mode === 'register' && <label>تکرار گذرواژه *<input required type={showPassword ? 'text' : 'password'} minLength="8" dir="ltr" autoComplete="new-password" value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} /></label>}{error && <div className="nx-form-error" role="alert">{error}</div>}<button className="nx-button nx-button-dark full-width" type="submit">{mode === 'login' ? 'ورود به حساب' : accountType === 'colleague' ? 'ارسال درخواست همکاری' : 'ساخت حساب کاربری'} <ArrowLeft size={16} /></button></form>}{!wooMode && <div className="nx-demo-credentials"><span>برای تست سریع پیش‌نمایش</span><div><button type="button" onClick={() => fillDemo('customer')}>کاربر: customer / customer123</button><button type="button" onClick={() => fillDemo('colleague')}>همکار: partner / partner123</button></div><small>حساب همکار نمایشی تاییدشده است؛ ثبت‌نام همکار جدید به تایید مدیر نیاز دارد.</small></div>}{wooMode && <div className="nx-demo-warning">ورود و ثبت‌نام با حساب وردپرس انجام می‌شود.</div>}{mode === 'login' && <p className="nx-auth-switch">حساب ندارید؟ <button type="button" onClick={() => switchMode('register')}>ثبت‌نام کنید</button></p>}</div></div>;
}

function AccountPage() {
  const { shopper, orders, logoutUser, wooMode, wooConfig, wooOrdersError } = useIren();
  const navigate = useNavigate();
  if (!shopper.isAuthenticated) return <div className="nx-container nx-page"><div className="nx-account-guest"><span><User size={28} /></span><h1>به حساب ایرن خوش آمدید</h1><p>برای دیدن سفارش‌ها و فعال شدن قیمت همکار، وارد شوید یا حساب بسازید.</p><div><Link className="nx-button nx-button-dark" to="/login">ورود به حساب</Link><Link className="nx-button nx-button-soft" to="/register">ثبت‌نام</Link></div></div></div>;
  const myOrders = wooMode ? orders : orders.filter((order) => (shopper.username && order.owner === shopper.username) || order.customer === shopper.name);
  const roleLabel = shopper.role === 'admin' ? 'مدیر وردپرس' : shopper.role === 'colleague' ? 'همکار تاییدشده' : shopper.role === 'pending' ? 'در انتظار تایید' : shopper.role === 'rejected' ? 'رد شده' : 'کاربر عادی';
  const logout = async () => { await logoutUser(); navigate('/'); };
  return <div className="nx-container nx-page nx-account-page"><div className="nx-page-heading"><span className="nx-kicker">حساب کاربری</span><h1>حساب من</h1></div><section className="nx-profile-card"><div className="nx-profile-avatar">{shopper.name?.charAt(0) || 'ا'}</div><div className="nx-profile-info"><span className="nx-kicker">{roleLabel}</span><h2>{shopper.name}</h2><p dir="ltr">{shopper.email || shopper.username}</p>{shopper.role === 'pending' && <div className="nx-status-note">درخواست همکاری شما در انتظار تایید مدیریت است.</div>}{shopper.role === 'rejected' && <div className="nx-status-note nx-status-error">درخواست همکاری شما رد شده است؛ برای پیگیری با پشتیبانی تماس بگیرید.</div>}{shopper.role === 'colleague' && <div className="nx-status-note nx-status-success">قیمت عمده برای شما فعال است.</div>}</div><button className="nx-button nx-button-soft" onClick={logout}>خروج از حساب</button></section><div className="nx-account-grid"><section className="nx-account-panel"><div className="nx-panel-heading"><h2>سفارش‌های من</h2><Link to="/shop">خرید جدید <ArrowLeft size={14} /></Link></div>{wooMode && wooOrdersError && <div className="nx-form-error" role="alert">{wooOrdersError}</div>}{myOrders.length ? myOrders.map((order) => <div className="nx-order-row" key={order.id}><div><strong>{order.id}</strong><small>{order.date}</small></div><span>{order.type === 'wholesale' ? 'عمده' : 'تکی'}{order.paymentStatus && <em className={`nx-account-payment ${order.paymentStatus}`}>{order.paymentStatus === 'approved' ? 'پرداخت تأیید شده' : order.paymentStatus === 'rejected' ? 'رسید رد شده' : order.paymentStatus === 'reviewing' ? 'رسید در بررسی' : 'در انتظار پرداخت'}</em>}</span><b>{formatIrenPrice(order.total)}</b></div>) : <p className="nx-muted">سفارشی ثبت نشده است.</p>}{!wooMode && myOrders.length > 0 && <div className="nx-account-order-actions">{myOrders.map((order) => <Link key={order.id} to={`/payment/${order.id}`}>پرداخت و رسید <b dir="ltr">{order.id}</b> <ArrowLeft size={14} /></Link>)}</div>}</section><section className="nx-account-panel"><h2>دسترسی سریع</h2><Link className="nx-support-quick-link" to="/support"><Headphones size={18} /> پشتیبانی آنلاین و چت <ArrowLeft size={15} /></Link><div className="nx-account-links">{wooMode && shopper.role === 'admin' && <a href={wooConfig.adminUrl}>پنل مدیریت وردپرس <ArrowLeft size={15} /></a>}<Link to="/shop"><ShoppingBag size={18} /> مشاهده محصولات <ArrowLeft size={15} /></Link>{shopper.role === 'colleague' && <Link to="/shop"><Briefcase size={18} /> قیمت‌های عمده <ArrowLeft size={15} /></Link>}<Link to="/register?type=colleague"><Users size={18} /> همکاری با ایرن <ArrowLeft size={15} /></Link></div></section></div></div>;
}

function ColleaguePage() {
  const { shopper } = useIren();
  return <Navigate to={shopper.isAuthenticated ? '/my-account' : '/register?type=colleague'} replace />;
}

function NotFound() {
  return <div className="nx-container nx-page"><IrenEmpty heading="h1" title="صفحه پیدا نشد" text="آدرس موردنظر وجود ندارد." /></div>;
}

function RouteFallback() {
  return <div className="nx-container nx-page" role="status" aria-live="polite">در حال بارگذاری…</div>;
}

function PublicRoutes() {
  return <><IrenHeader /><main id="iren-main"><Routes><Route path="/" element={<HomePage />} /><Route path="/index.html" element={<HomePage />} /><Route path="/shop" element={<ShopPage />} /><Route path="/product/:slug" element={<ProductPage />} /><Route path="/cart" element={<CartPage />} /><Route path="/checkout" element={<CheckoutPage />} /><Route path="/payment/:orderId" element={<PaymentPage />} /><Route path="/support" element={<SupportPage />} /><Route path="/login" element={<AuthPage />} /><Route path="/register" element={<AuthPage />} /><Route path="/colleague-request" element={<ColleaguePage />} /><Route path="/my-account" element={<AccountPage />} /><Route path="*" element={<NotFound />} /></Routes></main><IrenFooter /><IrenMobileTabBar /><SupportWidget /></>;
}

function WooAdminRedirect() {
  const { wooConfig } = useIren();
  const destination = wooConfig?.adminUrl || `${wooConfig?.homeUrl || '/'}wp-admin/`;
  useEffect(() => { window.location.replace(destination); }, [destination]);
  return <div className="nx-container nx-page"><IrenEmpty heading="h1" title="انتقال به پنل وردپرس" text="برای مدیریت فروشگاه به پنل WordPress هدایت می‌شوید." action={false} /><p><a className="nx-button nx-button-dark" href={destination}>ورود به پنل وردپرس</a></p></div>;
}

function AppContent() {
  const { pathname } = useLocation();
  const { wooMode, wooRuntime } = useIren();
  const hashAdmin = window.location.hash === '#/admin' || window.location.hash.startsWith('#/admin/');
  if ((wooMode || wooRuntime) && (pathname.startsWith('/admin') || hashAdmin)) return <WooAdminRedirect />;
  if (pathname.startsWith('/admin')) {
    return <Suspense fallback={<RouteFallback />}><AdminRoutes /></Suspense>;
  }
  // The key resets the error boundary when the visitor moves to another route.
  return <PublicRoutes key={pathname} />;
}

export default function IrenApp() {
  return <IrenProvider><WooCommerceBridge><ScrollToTop /><IrenSeo />
    <IrenErrorBoundary><AppContent /></IrenErrorBoundary>
    <IrenToast />
  </WooCommerceBridge></IrenProvider>;
}
