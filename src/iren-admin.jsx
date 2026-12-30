import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardList, CreditCard, ExternalLink, Headphones, ImagePlus, LayoutDashboard, LogOut, Menu, Moon, Package, Pencil, Pipette, Plus, Search, Settings, ShieldCheck, Sun, Trash2, Upload, Users, X, Eye } from 'lucide-react';
import { formatIrenPrice, useIren } from './iren-store.jsx';
import { irenColorPalette } from './iren-data.js';
import { colorFromImageClick, readProductImage } from './iren-media.js';
import { IrenLogo } from './iren-ui.jsx';
import { AdminPayments, AdminSupport, PaymentSettingsPanel } from './iren-admin-support.jsx';
import { irenAsset } from './iren-woo-api.js';

const statusLabels = { pending: 'در انتظار', approved: 'تاییدشده', rejected: 'ردشده', processing: 'در حال پردازش', payment_review: 'در انتظار بررسی پرداخت', completed: 'تکمیل‌شده', cancelled: 'لغو شده' };

function focusableElements(container) {
  return [...container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((element) => element.getClientRects().length > 0);
}

function useDismissibleFocus(ref, active, onClose, initialSelector) {
  useEffect(() => {
    if (!active || !ref.current) return undefined;
    const container = ref.current;
    const previous = document.activeElement;
    const focusables = focusableElements(container);
    const initial = initialSelector ? container.querySelector(initialSelector) : focusables[0];
    (initial || container).focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const elements = focusableElements(container);
      if (!elements.length) { event.preventDefault(); container.focus(); return; }
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [active, initialSelector, ref]);
}

export function AdminLogin() {
  const { session, loginAdmin } = useIren();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: 'admin', password: '' });
  const [error, setError] = useState('');
  if (session) return <Navigate to="/admin" replace />;
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const authenticated = await loginAdmin(form.username, form.password);
    if (authenticated) navigate('/admin'); else setError('نام کاربری یا گذرواژه صحیح نیست.');
  };
  return <main className="iren-admin-login"><section className="iren-admin-login-card"><IrenLogo gold /><span className="iren-eyebrow">پنل مستقل مدیریت</span><h1>ورود مدیران ایرن</h1><p>مدیریت کاتالوگ، همکاران، سفارش‌ها و تنظیمات</p>{error && <div className="iren-form-error">{error}</div>}<form onSubmit={submit}><label>نام کاربری<input required dir="ltr" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} /></label><label>گذرواژه<input required type="password" dir="ltr" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label><button className="iren-button full-width" type="submit">ورود به پنل</button></form><div className="iren-demo-warning"><strong>فقط پیش‌نمایش:</strong> admin / iren-demo<br />ورود واقعی و تغییر گذرواژه در نسخه WordPress انجام می‌شود.</div><Link className="iren-text-link" to="/">← بازگشت به فروشگاه</Link></section></main>;
}

function AdminGuard() {
  const { session } = useIren();
  return session ? <AdminLayout /> : <Navigate to="/admin/login" replace />;
}

function AdminLayout() {
  const { session, logoutAdmin, theme, toggleTheme } = useIren();
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarRef = useRef(null);
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    document.body.classList.add('iren-admin-body');
    return () => document.body.classList.remove('iren-admin-body');
  }, []);
  const links = [
    ['/admin', 'داشبورد', LayoutDashboard, true], ['/admin/colleagues', 'همکاران', Users], ['/admin/products', 'محصولات', Package], ['/admin/orders', 'سفارش‌ها', ClipboardList], ['/admin/payments', 'رسیدهای پرداخت', CreditCard], ['/admin/support', 'پشتیبانی و تیکت', Headphones], ['/admin/settings', 'تنظیمات', Settings], ['/admin/managers', 'مدیران', ShieldCheck],
  ];
  const closeMenu = () => setMenuOpen(false);
  useDismissibleFocus(sidebarRef, menuOpen, closeMenu, 'nav a[href], nav button');
  return <div className={`iren-admin-shell ${menuOpen ? 'menu-open' : ''}`}>
    {menuOpen && <button type="button" className="iren-admin-sidebar-backdrop" aria-label="بستن منوی پنل" onClick={closeMenu} />}
    <aside className="iren-admin-sidebar" id="iren-admin-sidebar" ref={sidebarRef}><div className="iren-admin-brand"><IrenLogo gold /><span>پنل مدیریت</span></div><nav>{links.map(([to, label, Icon, end]) => <NavLink key={to} to={to} end={end} onClick={closeMenu}><Icon size={18} />{label}</NavLink>)}</nav><div className="iren-admin-sidebar-bottom"><Link to="/" target="_blank">مشاهده سایت <ExternalLink size={15} /></Link><button onClick={logoutAdmin}><LogOut size={16} /> خروج</button></div></aside>
    <div className="iren-admin-content"><header className="iren-admin-topbar"><div className="iren-admin-topbar-title"><button type="button" className="iren-admin-menu-toggle" aria-label={menuOpen ? 'بستن منوی پنل' : 'باز کردن منوی پنل'} aria-expanded={menuOpen} aria-controls="iren-admin-sidebar" onClick={() => setMenuOpen((open) => !open)}><Menu size={19} /></button><div><strong>Iren Belt</strong><span>پنل مدیریت فروشگاه</span></div></div><div className="iren-admin-topbar-actions"><button type="button" className="iren-admin-theme-toggle" aria-label={theme === 'dark' ? 'حالت روشن پنل' : 'حالت تاریک پنل'} title={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'} onClick={toggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button><span className="iren-demo-badge">پیش‌نمایش محلی</span><span className="iren-admin-user">{session?.name}</span></div></header><main className="iren-admin-main"><Outlet /></main></div>
  </div>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="iren-admin-page-heading"><div><span className="iren-eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

function AdminToolbar({ query, onQuery, placeholder, filters = [], count }) {
  return <div className="iren-admin-toolbar">
    <label className="iren-admin-search"><Search size={17} /><input type="search" value={query} onChange={(event) => onQuery(event.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>
    {filters.map((filter) => <select key={filter.label} value={filter.value} onChange={(event) => filter.onChange(event.target.value)} aria-label={filter.label}><option value="all">{filter.allLabel || 'همه'}</option>{filter.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>)}
    <span className="iren-admin-results-count">{count} نتیجه</span>
  </div>;
}

function AdminEmpty({ children = 'موردی با این فیلترها یافت نشد.' }) {
  return <div className="iren-admin-table-empty">{children}</div>;
}

function Dashboard() {
  const { colleagues, products, orders, payments, supportTickets } = useIren();
  const pending = colleagues.filter((user) => user.status === 'pending');
  const approved = colleagues.filter((user) => user.status === 'approved');
  const pendingPayments = payments.filter((payment) => payment.status === 'reviewing');
  const openTickets = supportTickets.filter((ticket) => ticket.status !== 'closed');
  const stats = [
    { label: 'درخواست همکار', value: pending.length, to: '/admin/colleagues', action: 'بررسی درخواست‌ها', Icon: Users },
    { label: 'رسید در بررسی', value: pendingPayments.length, to: '/admin/payments', action: 'بررسی پرداخت‌ها', Icon: CreditCard },
    { label: 'تیکت فعال', value: openTickets.length, to: '/admin/support', action: 'پاسخ به کاربران', Icon: Headphones },
    { label: 'محصولات', value: products.length, to: '/admin/products', action: 'مدیریت کاتالوگ', Icon: Package },
    { label: 'سفارش‌ها', value: orders.length, to: '/admin/orders', action: 'مشاهده سفارش‌ها', Icon: ClipboardList },
    { label: 'همکار فعال', value: approved.length, action: 'قیمت عمده فعال', Icon: ShieldCheck },
  ];
  const attention = pending.length + pendingPayments.length + openTickets.filter((ticket) => ticket.status === 'open').length;
  return <><PageHeading eyebrow="مدیریت ایرن" title="داشبورد" description="نمای کلی کاتالوگ، همکاران و سفارش‌ها" action={<Link className="iren-button iren-button-small" to="/admin/products"><Plus size={15} /> محصول جدید</Link>} />{attention > 0 && <div className="iren-admin-attention"><ShieldCheck size={22} /><div><strong>اولویت‌های نیازمند بررسی</strong><span>{pending.length} درخواست همکار · {pendingPayments.length} رسید در بررسی · {openTickets.filter((ticket) => ticket.status === 'open').length} تیکت در انتظار پاسخ</span></div><Link to="/admin/support">بررسی موارد ←</Link></div>}<div className="iren-admin-stats">{stats.map(({ label, value, to, action, Icon }) => <div className="iren-admin-stat" key={label}><span className="iren-admin-stat-icon"><Icon size={19} /></span><span>{label}</span><strong>{value}</strong>{to ? <Link to={to}>{action} ←</Link> : <span>{action}</span>}</div>)}</div><div className="iren-admin-dashboard-grid"><section className="iren-admin-panel"><div className="iren-panel-heading"><h2>درخواست‌های اخیر</h2><Link to="/admin/colleagues">همه ←</Link></div>{pending.length ? <div className="iren-admin-list">{pending.slice(0, 5).map((user) => <div key={user.id}><span><strong>{user.name}</strong><small>{user.business || user.email}</small></span><span className={`iren-status ${user.status}`}>{statusLabels[user.status]}</span></div>)}</div> : <p>درخواست در انتظاری وجود ندارد.</p>}</section><section className="iren-admin-panel"><h2>دسترسی سریع</h2><div className="iren-admin-shortcuts"><Link to="/admin/products">افزودن و ویرایش محصول</Link><Link to="/admin/payments">بررسی رسیدهای کارت‌به‌کارت</Link><Link to="/admin/support">پاسخ به تیکت‌های پشتیبانی</Link><Link to="/admin/settings">تنظیمات برند و همکاری</Link><Link to="/admin/managers">مدیریت مدیران</Link><Link to="/admin/orders">سفارش‌های عمده</Link></div></section></div><section className="iren-admin-panel"><div className="iren-panel-heading"><h2>سفارش‌های اخیر</h2><Link to="/admin/orders">همه سفارش‌ها ←</Link></div>{orders.length ? <div className="iren-table-wrap"><table><thead><tr><th>شماره</th><th>مشتری</th><th>نوع</th><th>مبلغ</th><th>وضعیت</th></tr></thead><tbody>{orders.slice(0, 5).map((order) => <tr key={order.id}><td>{order.id}</td><td>{order.customer}</td><td>{order.type === 'wholesale' ? 'عمده' : 'تکی'}</td><td>{formatIrenPrice(order.total)}</td><td><span className={`iren-status ${order.status}`}>{statusLabels[order.status] || order.status}</span></td></tr>)}</tbody></table></div> : <p>سفارشی ثبت نشده است.</p>}</section></>;
}

function Colleagues() {
  const { colleagues, updateColleagueStatus } = useIren();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const visible = colleagues.filter((user) => {
    const matches = !query || `${user.name} ${user.username} ${user.email} ${user.business || ''} ${user.phone || ''}`.toLowerCase().includes(query.toLowerCase());
    return matches && (status === 'all' || user.status === status);
  });
  return <><PageHeading eyebrow="همکاری تجاری" title="درخواست‌ها و همکاران" description="تایید یا رد درخواست؛ پس از تایید، قیمت عمده در فروشگاه فعال می‌شود." /><AdminToolbar query={query} onQuery={setQuery} placeholder="جستجوی نام، کسب‌وکار یا تماس" count={visible.length} filters={[{ label: 'فیلتر وضعیت همکار', value: status, onChange: setStatus, allLabel: 'همه وضعیت‌ها', options: [['pending', 'در انتظار'], ['approved', 'تاییدشده'], ['rejected', 'ردشده']] }]} /><section className="iren-admin-panel"><div className="iren-table-wrap"><table><thead><tr><th>کاربر</th><th>کسب‌وکار / تماس</th><th>تاریخ</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>{visible.map((user) => <tr key={user.id}><td><strong>{user.name}</strong><small dir="ltr">{user.username} · {user.email}</small>{user.demo && <em>نمایشی</em>}</td><td>{user.business || '—'}<small dir="ltr">{user.phone}</small></td><td>{user.requestedAt}</td><td><span className={`iren-status ${user.status}`}>{statusLabels[user.status] || user.status}</span></td><td><div className="iren-table-actions">{user.status !== 'approved' && <button className="iren-button iren-button-small" onClick={() => updateColleagueStatus(user.id, 'approved')}>تایید</button>}{user.status !== 'rejected' && <button className="iren-button iren-button-small iren-button-danger" onClick={() => updateColleagueStatus(user.id, 'rejected')}>رد</button>}{user.status !== 'pending' && <button className="iren-text-link" onClick={() => updateColleagueStatus(user.id, 'pending')}>بازگردانی</button>}</div></td></tr>)}</tbody></table></div>{!visible.length && <AdminEmpty />}</section></>;
}

function ProductForm({ product, onDone }) {
  const { categories, saveProduct, settings } = useIren();
  const blank = { id: null, slug: '', code: '', name: '', category: 'leather', categories: [], price: '', wholesalePrice: '', gender: 'unisex', packQuantity: 1, image: irenAsset('/images/belt-1.jpg'), description: '', inStock: true, badge: '', featured: false, colors: [], variations: [] };
  const [form, setForm] = useState(product ? { ...blank, ...product, gender: product.gender || 'unisex' } : blank);
  const [newColor, setNewColor] = useState('');
  const [sampling, setSampling] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const percentageMode = settings.wholesalePricingMode === 'percentage';
  const discount = Math.min(100, Math.max(0, Number(settings.wholesaleDiscountPercent) || 0));
  const calculatedWholesale = Math.round(Number(form.price || 0) * (100 - discount) / 100);
  const addColor = (value) => {
    const color = String(value || '').trim();
    if (!color) return;
    setForm((current) => ({ ...current, colors: [...new Set([...(current.colors || []), color])] }));
    setNewColor('');
    setMediaError('');
  };
  const removeColor = (color) => setForm((current) => ({ ...current, colors: (current.colors || []).filter((item) => item !== color) }));
  const pickColor = async () => {
    setMediaError('');
    if (!window.EyeDropper) {
      setSampling(true);
      return;
    }
    try {
      const result = await new window.EyeDropper().open();
      addColor(result.sRGBHex);
    } catch (error) {
      if (error?.name !== 'AbortError') setMediaError('قطره‌چکان در این مرورگر در دسترس نیست؛ از انتخاب روی تصویر استفاده کنید.');
    }
  };
  const sampleColor = (event) => {
    if (!sampling) return;
    try {
      const color = colorFromImageClick(event.currentTarget, event);
      if (color) addColor(color); else setMediaError('این نقطه شفاف است؛ یک نقطه رنگی از تصویر انتخاب کنید.');
    } catch {
      setMediaError('خواندن رنگ تصویر ممکن نشد؛ تصویر محلی یا data URL انتخاب کنید.');
    }
    setSampling(false);
  };
  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setMediaError('');
    try {
      const image = await readProductImage(file);
      setForm((current) => ({ ...current, image: image.dataUrl, gallery: [image.dataUrl, ...(current.gallery || []).filter((src) => !String(src).startsWith('data:'))] }));
    } catch (error) { setMediaError(error.message); }
  };
  const submit = (event) => {
    event.preventDefault();
    const category = categories.find((item) => item.slug === form.category);
    const saved = saveProduct({ ...form, slug: form.slug || `${form.code || 'product'}-${Date.now()}`.toLowerCase(), categories: category ? [category.name] : form.categories, packQuantity: form.gender === 'men' ? Number(form.packQuantity) : 1, gallery: form.gallery?.length ? form.gallery : [form.image] });
    if (saved !== false) onDone();
  };
  return <form className="iren-admin-panel iren-product-form" onSubmit={submit}>
    <div className="iren-panel-heading"><div><h2>{product ? 'ویرایش محصول' : 'افزودن محصول جدید'}</h2><p>قیمت، تصویر، پک و رنگ‌ها را در همین فرم مدیریت کنید.</p></div><button type="button" className="iren-text-link" onClick={onDone}>بستن</button></div>
    <div className="iren-form-grid">
      <label>نام محصول *<input required value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
      <label>کد محصول *<input required dir="ltr" value={form.code} onChange={(event) => update('code', event.target.value)} /></label>
      <label>اسلاگ<input dir="ltr" value={form.slug} onChange={(event) => update('slug', event.target.value)} placeholder="خودکار ساخته می‌شود" /></label>
      <label>دسته‌بندی<select value={form.category} onChange={(event) => update('category', event.target.value)}>{categories.map((category) => <option key={category.id} value={category.slug}>{category.name}</option>)}</select></label>
      <label>قیمت تکی (تومان) *<input required type="number" min="0" value={form.price} onChange={(event) => update('price', event.target.value)} /></label>
      {percentageMode ? <label>قیمت عمده محاسبه‌شده<input readOnly value={formatIrenPrice(calculatedWholesale)} /><small>با {discount}٪ تخفیف عمومی از قیمت تکی</small></label> : <label>قیمت عمده همان محصول (تومان)<input type="number" min="0" value={form.wholesalePrice} onChange={(event) => update('wholesalePrice', event.target.value)} /></label>}
      <label>جنس محصول<select value={form.gender} onChange={(event) => update('gender', event.target.value)}><option value="unisex">عمومی / بدون پک ثابت</option><option value="men">مردانه / فقط پک ثابت</option></select></label>
      {form.gender === 'men' && <label>تعداد هر پک *<input required type="number" min="1" step="1" value={form.packQuantity || 1} onChange={(event) => update('packQuantity', event.target.value)} /><small>فروش فقط به‌صورت مضرب این تعداد</small></label>}
      <label>برچسب<input value={form.badge} onChange={(event) => update('badge', event.target.value)} placeholder="جدید، پرفروش..." /></label>
    </div>
    <div className="iren-color-manager">
      <div className="iren-color-manager-head"><strong>رنگ‌بندی محصول</strong><span>{(form.colors || []).length} رنگ</span></div>
      <div className="iren-color-chips">{(form.colors || []).map((color) => <span className="iren-color-chip" key={color}><i style={{ background: irenColorPalette[color] || (color.startsWith('#') ? color : '#a8a8a8') }} />{color}<button type="button" onClick={() => removeColor(color)} aria-label={`حذف رنگ ${color}`} title="حذف رنگ"><X size={12} /></button></span>)}</div>
      <div className="iren-color-tools"><input value={newColor} onChange={(event) => setNewColor(event.target.value)} placeholder="نام رنگ یا #hex" /><button type="button" className="iren-button iren-button-small" onClick={() => addColor(newColor)}>افزودن رنگ</button><button type="button" className="iren-button iren-button-small" onClick={pickColor}><Pipette size={15} /> قطره‌چکان</button><button type="button" className="iren-button iren-button-small" onClick={() => setSampling(true)}><ImagePlus size={15} /> انتخاب از تصویر</button></div>
      {sampling && <p className="iren-color-sampling-note">حالت قطره‌چکان فعال است؛ روی تصویر محصول کلیک کنید.</p>}
    </div>
    <div className="iren-product-image-field">
      <div className={`iren-product-image-preview ${sampling ? 'is-sampling' : ''}`}>{form.image ? <img src={form.image} alt="پیش‌نمایش محصول" onClick={sampleColor} /> : <span>تصویر محصول</span>}{sampling && <b>برای انتخاب رنگ کلیک کنید</b>}</div>
      <div><label>آپلود تصویر از فایل<input type="file" accept="image/*" onChange={uploadImage} /></label><label>یا آدرس تصویر<input value={String(form.image || '').startsWith('data:') ? '' : form.image} onChange={(event) => setForm((current) => ({ ...current, image: event.target.value, gallery: [event.target.value] }))} placeholder="/images/product.jpg یا https://..." /></label><p>فایل تا ۸ مگابایت؛ تصویر بزرگ در مرورگر کوچک می‌شود و در پیش‌نمایش محلی ذخیره می‌گردد.</p></div>
    </div>
    {mediaError && <div className="iren-form-error" role="alert">{mediaError}</div>}
    <label>توضیحات<textarea rows="4" value={form.description} onChange={(event) => update('description', event.target.value)} /></label>
    <div className="iren-checkbox-row"><label><input type="checkbox" checked={form.inStock} onChange={(event) => update('inStock', event.target.checked)} /> موجود است</label><label><input type="checkbox" checked={form.featured} onChange={(event) => update('featured', event.target.checked)} /> در محصولات ویژه خانه</label></div>
    <button className="iren-button" type="submit">ذخیره محصول</button><p className="iren-form-note">حداقل تعداد عمده حذف شده است؛ حداقل فاکتور عمده در تنظیمات همکاری کنترل می‌شود.</p>
  </form>;
}

function Products() {
  const { products, categories, deleteProduct, wholesalePriceFor, settings } = useIren();
  const [editing, setEditing] = useState(undefined);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [stock, setStock] = useState('all');
  const visible = products.filter((product) => {
    const matches = !query || `${product.name} ${product.code} ${(product.categories || []).join(' ')}`.toLowerCase().includes(query.toLowerCase());
    return matches && (category === 'all' || product.category === category) && (stock === 'all' || (stock === 'in' ? product.inStock : product.inStock === false));
  });
  return <><PageHeading eyebrow="کاتالوگ" title="محصولات" description="افزودن، ویرایش و حذف محصولات و قیمت‌های تکی/عمده" action={<button className="iren-button iren-button-small" onClick={() => setEditing(null)}><Plus size={15} /> محصول جدید</button>} />{editing !== undefined && <ProductForm key={editing?.id || 'new'} product={editing} onDone={() => setEditing(undefined)} />}<AdminToolbar query={query} onQuery={setQuery} placeholder="جستجوی نام یا کد محصول" count={visible.length} filters={[{ label: 'فیلتر دسته‌بندی', value: category, onChange: setCategory, allLabel: 'همه دسته‌بندی‌ها', options: categories.map((item) => [item.slug, item.name]) }, { label: 'فیلتر موجودی', value: stock, onChange: setStock, allLabel: 'همه موجودی‌ها', options: [['in', 'موجود'], ['out', 'ناموجود']] }]} /><section className="iren-admin-panel"><div className="iren-table-wrap"><table><thead><tr><th>محصول</th><th>دسته</th><th>قیمت تکی</th><th>قیمت عمده</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>{visible.map((product) => <tr key={product.id}><td><div className="iren-admin-product"><img src={product.image} alt="" /><span><strong>{product.name}</strong><small dir="ltr">{product.code}</small></span></div></td><td>{product.categories?.[0]}</td><td>{formatIrenPrice(product.price)}</td><td>{formatIrenPrice(wholesalePriceFor(product))}<small>{settings.wholesalePricingMode === 'percentage' ? `با ${settings.wholesaleDiscountPercent || 0}٪ تخفیف عمومی` : 'قیمت دستی محصول'}</small></td><td><span className={`iren-status ${product.inStock ? 'approved' : 'rejected'}`}>{product.inStock ? 'موجود' : 'ناموجود'}</span></td><td><div className="iren-table-actions"><button className="iren-button iren-button-small" onClick={() => setEditing(product)}><Pencil size={14} /> ویرایش</button><button className="iren-button iren-button-small iren-button-danger" onClick={() => { if (window.confirm('این محصول حذف شود؟')) deleteProduct(product.id); }}><Trash2 size={14} /> حذف</button></div></td></tr>)}</tbody></table></div>{!visible.length && <AdminEmpty />}</section></>;
}

function OrderDetails({ order, onClose }) {
  const dialogRef = useRef(null);
  useDismissibleFocus(dialogRef, Boolean(order), onClose);
  if (!order) return null;
  const paymentLabel = order.paymentStatus === 'approved' ? 'تأیید شده' : order.paymentStatus === 'rejected' ? 'رد شده' : order.paymentStatus === 'reviewing' ? 'در انتظار بررسی مدیر' : 'منتظر واریز';
  return <div className="iren-admin-modal-backdrop" onClick={onClose}><section className="iren-admin-order-modal" ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`جزئیات سفارش ${order.id}`} onClick={(event) => event.stopPropagation()}><header><div><span className="iren-eyebrow">جزئیات سفارش</span><h2 dir="ltr">{order.id}</h2></div><button type="button" onClick={onClose} aria-label="بستن جزئیات"><X size={19} /></button></header><div className="iren-admin-order-body"><div className="iren-admin-order-meta"><div><small>مشتری</small><strong>{order.customer}</strong></div><div><small>تماس</small><strong dir="ltr">{order.phone || '—'}</strong></div><div><small>تاریخ</small><strong dir="ltr">{order.date}</strong></div><div><small>نوع سفارش</small><strong>{order.type === 'wholesale' ? 'عمده' : 'تکی'}</strong></div><div><small>مبلغ کل</small><strong>{formatIrenPrice(order.total)}</strong></div><div><small>پرداخت</small><strong>{paymentLabel}</strong></div></div><div><h3>اقلام سفارش</h3><div className="iren-admin-order-items">{order.items?.length ? order.items.map((item, index) => <div key={item.key || index}><span><strong>{item.product?.name || `محصول ${item.productId}`}</strong><small>{item.variant || 'بدون گزینه'} · تعداد {item.quantity}</small></span><b>{formatIrenPrice((item.price || item.unitPrice || 0) * item.quantity)}</b></div>) : <p>جزئیات اقلام این سفارش در داده نمایشی موجود نیست.</p>}</div></div>{order.address && <div><h3>آدرس گیرنده</h3><p>{order.address}</p></div>}</div><footer><span className={`iren-status ${order.status}`}>{statusLabels[order.status] || order.status}</span><button type="button" className="iren-button" onClick={onClose}>بستن</button></footer></section></div>;
}

function Orders() {
  const { orders, updateOrderStatus } = useIren();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [selected, setSelected] = useState(null);
  const orderStatusLabels = { ...statusLabels, payment_review: 'در انتظار بررسی پرداخت' };
  const visible = orders.filter((order) => {
    const matches = !query || `${order.id} ${order.customer} ${order.phone || ''} ${order.address || ''}`.toLowerCase().includes(query.toLowerCase());
    return matches && (status === 'all' || order.status === status);
  });
  return <><PageHeading eyebrow="فروش" title="سفارش‌ها" description="سفارش‌های تکی و عمده را پیگیری کنید؛ در نسخه تولیدی سفارش‌ها در WooCommerce مدیریت می‌شوند." /><AdminToolbar query={query} onQuery={setQuery} placeholder="جستجوی شماره، مشتری یا تلفن" count={visible.length} filters={[{ label: 'فیلتر وضعیت سفارش', value: status, onChange: setStatus, allLabel: 'همه وضعیت‌ها', options: [['pending', 'در انتظار'], ['payment_review', 'در انتظار بررسی پرداخت'], ['processing', 'در حال پردازش'], ['completed', 'تکمیل‌شده'], ['cancelled', 'لغو شده']] }]} /><section className="iren-admin-panel">{visible.length ? <div className="iren-table-wrap"><table><thead><tr><th>شماره / تاریخ</th><th>مشتری / آدرس</th><th>نوع</th><th>مبلغ</th><th>پرداخت</th><th>وضعیت سفارش</th><th>جزئیات</th></tr></thead><tbody>{visible.map((order) => <tr key={order.id}><td><strong>{order.id}</strong><small>{order.date}</small></td><td>{order.customer}<small dir="ltr">{order.phone}</small>{order.address && <small>{order.address}</small>}</td><td>{order.type === 'wholesale' ? 'عمده' : 'تکی'}</td><td>{formatIrenPrice(order.total)}</td><td>{order.paymentStatus === 'approved' ? <span className="iren-status approved">تأیید شده</span> : order.paymentStatus === 'rejected' ? <span className="iren-status rejected">رسید رد شده</span> : order.paymentStatus ? <Link className="iren-text-link" to="/admin/payments">رسید در بررسی</Link> : <span>منتظر واریز</span>}</td><td><select value={orderStatusLabels[order.status] ? order.status : 'pending'} onChange={(event) => updateOrderStatus(order.id, event.target.value)}><option value="pending">در انتظار</option><option value="payment_review">در انتظار بررسی پرداخت</option><option value="processing">در حال پردازش</option><option value="completed">تکمیل‌شده</option><option value="cancelled">لغو شده</option></select></td><td><button type="button" className="iren-button iren-button-small" onClick={() => setSelected(order)}><Eye size={14} /> جزئیات</button></td></tr>)}</tbody></table></div> : <AdminEmpty>{orders.length ? 'سفارشی با این فیلترها یافت نشد.' : 'سفارشی ثبت نشده است.'}</AdminEmpty>}</section>{selected && <OrderDetails order={selected} onClose={() => setSelected(null)} />}</>;
}

function SettingsPage() {
  const { settings, saveSettings } = useIren();
  const [form, setForm] = useState({ ...settings });
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = (event) => { event.preventDefault(); saveSettings(form); };
  const text = (key, label, type = 'text') => <label className={type === 'textarea' ? 'full-field' : ''}>{label}{type === 'textarea' ? <textarea rows="3" value={form[key] || ''} onChange={(event) => update(key, event.target.value)} /> : <input type={type} value={form[key] || ''} onChange={(event) => update(key, event.target.value)} />}</label>;
  return <><PageHeading eyebrow="تنظیمات" title="تنظیمات سایت و همکاری" description="اطلاعات برند، تماس، صفحه اصلی و قوانین قیمت عمده" /><form className="iren-admin-panel iren-settings-form" onSubmit={submit}><h2>برند و تماس</h2><div className="iren-form-grid">{text('siteName', 'نام سایت')}{text('tagline', 'نام فارسی')}{text('announcement', 'نوار اعلان')}{text('phone', 'تلفن')}{text('email', 'ایمیل', 'email')}{text('address', 'آدرس')}{text('instagram', 'اینستاگرام (لینک یا @شناسه)')}{text('telegram', 'تلگرام (لینک یا @شناسه)')}{text('rubika', 'روبیکا (لینک یا @شناسه)')}{text('supportPhone', 'شماره تماس پشتیبانی')}{text('supportWhatsApp', 'شماره واتساپ')}</div><h2>صفحه اصلی و فوتر</h2><div className="iren-form-grid">{text('heroTitle', 'عنوان hero')}{text('heroImage', 'تصویر hero (URL)')}{text('logoImage', 'لوگو سفارشی (URL)')}{text('footerText', 'متن فوتر', 'textarea')}{text('shippingNote', 'توضیح ارسال', 'textarea')}{text('seoDescription', 'توضیح سئو', 'textarea')}</div><h2>همکار و عمده</h2><div className="iren-form-grid"><label>روش تعیین قیمت عمده<select value={form.wholesalePricingMode || 'manual'} onChange={(event) => update('wholesalePricingMode', event.target.value)}><option value="manual">قیمت عمده هر محصول در فرم محصول</option><option value="percentage">درصد تخفیف عمومی از قیمت تکی</option></select></label>{(form.wholesalePricingMode || 'manual') === 'percentage' ? <label>درصد تخفیف عمومی<input type="number" min="0" max="100" value={form.wholesaleDiscountPercent ?? 20} onChange={(event) => update('wholesaleDiscountPercent', event.target.value)} /><small>مثلاً ۲۰٪ یعنی قیمت عمده ۸۰٪ قیمت تکی است.</small></label> : <p className="iren-form-note full-field">در روش دستی، قیمت عمده همان محصول را هنگام افزودن یا ویرایش محصول وارد کنید.</p>}<label>حداقل فاکتور عمده (تومان)<input type="number" min="0" step="100000" value={form.wholesaleMinimumInvoice ?? 3000000} onChange={(event) => update('wholesaleMinimumInvoice', event.target.value)} /><small>حداقل مبلغ فاکتور؛ پیش‌فرض ۳ میلیون تومان است. مقدار ۰ این قانون نمایشی را غیرفعال می‌کند.</small></label>{text('wholesaleNotice', 'توضیح قیمت عمده', 'textarea')}</div><div className="iren-checkbox-row"><label><input type="checkbox" checked={form.wholesaleEnabled} onChange={(event) => update('wholesaleEnabled', event.target.checked)} /> فعال بودن قیمت عمده</label><label><input type="checkbox" checked={form.colleagueRegistration} onChange={(event) => update('colleagueRegistration', event.target.checked)} /> فعال بودن فرم همکاری</label></div><button className="iren-button" type="submit">ذخیره تنظیمات</button></form><PaymentSettingsPanel /></>;
}

function Managers() {
  const { admins, session, addAdmin, deleteAdmin, notify } = useIren();
  const [form, setForm] = useState({ name: '', username: '', password: '', confirm: '' });
  const submit = async (event) => {
    event.preventDefault();
    if (form.password !== form.confirm) {
      notify('تکرار گذرواژه یکسان نیست', 'error');
      return;
    }
    const created = await addAdmin({ ...form, role: 'iren_admin' });
    if (created) setForm({ name: '', username: '', password: '', confirm: '' });
  };
  return <><PageHeading eyebrow="دسترسی‌ها" title="مدیران فروشگاه" description="افزودن و حذف مدیران در پیش‌نمایش؛ مدیریت واقعی کاربران در WordPress انجام می‌شود." /><div className="iren-admin-two-columns"><section className="iren-admin-panel"><h2>افزودن مدیر</h2><form className="iren-admin-form" onSubmit={submit}><label>نام نمایشی<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>نام کاربری<input required dir="ltr" autoComplete="username" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} /></label><label>گذرواژه<input required type="password" minLength="8" dir="ltr" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label><label>تکرار گذرواژه<input required type="password" minLength="8" dir="ltr" autoComplete="new-password" value={form.confirm} onChange={(event) => setForm({ ...form, confirm: event.target.value })} /></label><button className="iren-button" type="submit">ساخت مدیر</button></form><div className="iren-demo-warning">فقط پیش‌نمایش: گذرواژه به‌صورت hash در localStorage نگه می‌شود؛ برای سایت واقعی از WordPress استفاده کنید.</div></section><section className="iren-admin-panel"><h2>کاربران مدیریت</h2><div className="iren-admin-list">{admins.map((admin) => <div key={admin.id}><span><strong>{admin.name}</strong><small dir="ltr">{admin.username} · {admin.role === 'administrator' ? 'مدیر وردپرس' : 'مدیر فروشگاه'}</small></span>{admin.username !== session?.username && <button className="iren-button iren-button-small iren-button-danger" onClick={() => deleteAdmin(admin.id)}><Trash2 size={14} /> حذف</button>}</div>)}</div></section></div></>;
}

export function AdminRoutes() {
  return <Routes><Route path="/admin/login" element={<AdminLogin />} /><Route path="/admin" element={<AdminGuard />}><Route index element={<Dashboard />} /><Route path="colleagues" element={<Colleagues />} /><Route path="products" element={<Products />} /><Route path="orders" element={<Orders />} /><Route path="payments" element={<AdminPayments />} /><Route path="support" element={<AdminSupport />} /><Route path="settings" element={<SettingsPage />} /><Route path="managers" element={<Managers />} /><Route path="*" element={<Navigate to="/admin" replace />} /></Route></Routes>;
}
