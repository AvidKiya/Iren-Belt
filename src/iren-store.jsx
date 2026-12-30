import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { irenCategories, irenDemoAdmins, irenDemoColleagues, irenDemoPaymentSettings, irenDemoSupportTickets, irenProducts, irenSettings } from './iren-data.js';
import { getWooRuntimeConfig } from './iren-woo-api.js';

export const IrenContext = createContext(null);

const demoShopperAccounts = {
  customer: { username: 'customer', password: 'customer123', name: 'کاربر ایرن', role: 'customer', status: 'active', email: 'customer@example.com' },
  partner: { username: 'partner', password: 'partner123', name: 'همکار ایرن', role: 'colleague', status: 'approved', email: 'partner@example.com' },
};

const guestShopper = { role: 'guest', name: 'مهمان', username: '', isAuthenticated: false, status: 'guest' };
const wooPaymentSettings = {
  enabled: false,
  method: '',
  bankName: '',
  cardHolder: '',
  cardNumber: '',
  sheba: '',
  description: '',
  expiresMinutes: 15,
  requireApproval: true,
  demo: true,
};

function usePersistentState(key, initialValue, persist = true) {
  const [value, setValue] = useState(() => {
    // Production must never hydrate a previous demo session or password hash.
    if (!persist) return initialValue;
    try {
      const saved = window.localStorage.getItem(key);
      return saved ? JSON.parse(saved) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try {
      if (!persist) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, JSON.stringify(value));
    } catch { /* storage can be unavailable */ }
  }, [key, value, persist]);
  return [value, setValue];
}

export const formatIrenPrice = (value) => `${Number(value || 0).toLocaleString('en-US').replace(/,/g, '.')} تومان`;

export const getIrenPackQuantity = (product) => product?.gender === 'men'
  ? Math.max(1, Math.floor(Number(product.packQuantity) || 1))
  : 1;

export const IREN_WHOLESALE_MINIMUM_INVOICE = 3000000;

export const getIrenWholesaleMinimumInvoice = (settings) => {
  // WooCommerce does not expose the demo's 3,000,000-Toman invoice rule.
  // An explicit zero disables that local rule when the remote provider is used.
  if (settings?.wholesaleMinimumInvoice === 0 || settings?.wholesaleMinimumInvoice === '0') return 0;
  return Math.max(
    IREN_WHOLESALE_MINIMUM_INVOICE,
    Number(settings?.wholesaleMinimumInvoice) || IREN_WHOLESALE_MINIMUM_INVOICE,
  );
};

async function hashDemoPassword(password) {
  if (window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(password);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  // Fallback only for old demo browsers; production authentication is WordPress.
  return `demo-${window.btoa(unescape(encodeURIComponent(password)))}`;
}

export function IrenProvider({ children }) {
  const wooRuntime = Boolean(getWooRuntimeConfig().enabled);
  const persistDemo = !wooRuntime;
  const [products, setProducts] = usePersistentState('iren-products', irenProducts, persistDemo);
  const [settings, setSettings] = usePersistentState('iren-settings', irenSettings, persistDemo);
  const [colleagues, setColleagues] = usePersistentState('iren-colleagues', wooRuntime ? [] : irenDemoColleagues, persistDemo);
  const [admins, setAdmins] = usePersistentState('iren-admins', wooRuntime ? [] : irenDemoAdmins, persistDemo);
  const [users, setUsers] = usePersistentState('iren-users', [], persistDemo);
  const [theme, setTheme] = usePersistentState('iren-theme', 'light');
  const [cart, setCart] = usePersistentState('iren-cart', [], persistDemo);
  const [orders, setOrders] = usePersistentState('iren-orders', [], persistDemo);
  const [paymentSettingsState, setPaymentSettingsState] = usePersistentState('iren-payment-settings', wooRuntime ? wooPaymentSettings : irenDemoPaymentSettings, persistDemo);
  const [payments, setPayments] = usePersistentState('iren-payments', [], persistDemo);
  const [supportTickets, setSupportTickets] = usePersistentState('iren-support-tickets', wooRuntime ? [] : irenDemoSupportTickets, persistDemo);
  const paymentSettings = useMemo(() => wooRuntime
    ? {
      ...wooPaymentSettings,
      ...paymentSettingsState,
      enabled: false,
      method: '',
      bankName: '',
      cardHolder: '',
      cardNumber: '',
      sheba: '',
      description: '',
    }
    : { ...irenDemoPaymentSettings, ...paymentSettingsState }, [paymentSettingsState, wooRuntime]);
  const [session, setSession] = usePersistentState('iren-admin-session', null, persistDemo);
  const [shopper, setShopper] = usePersistentState('iren-shopper', guestShopper, persistDemo);
  const [guestOwner] = usePersistentState('iren-guest-support-owner', `guest-${Math.random().toString(36).slice(2, 10)}`, persistDemo);
  const supportOwner = shopper.isAuthenticated && shopper.username ? shopper.username : guestOwner;
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#17130f' : '#f5f0e6');
  }, [theme]);

  useEffect(() => {
    setSettings((current) => {
      const merged = { ...irenSettings, ...current };
      if (!current.logoImage || /iren-belt-logo(?:-gold)?\.svg|iren-belt-logo-premium/.test(current.logoImage)) merged.logoImage = irenSettings.logoImage;
      if (!current.heroImage || current.heroImage.includes('iren-hero-banner.png')) merged.heroImage = irenSettings.heroImage;
      return merged;
    });
  }, [setSettings]);

  const toggleTheme = useCallback(() => setTheme((current) => current === 'dark' ? 'light' : 'dark'), [setTheme]);
  const toastTimer = useRef(null);

  const notify = useCallback((message, type = 'success') => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, type, id: Date.now() });
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const isWholesale = Boolean(shopper.isAuthenticated && shopper.role === 'colleague' && shopper.status === 'approved' && settings.wholesaleEnabled);
  const retailPriceFor = useCallback((product, variation = null) => {
    const source = variation || product;
    return Number(source.price ?? product.price ?? 0);
  }, []);
  const wholesalePriceFor = useCallback((product, variation = null) => {
    const source = variation || product;
    const retailPrice = Number(source.price ?? product.price ?? 0);
    if (settings.wholesalePricingMode === 'percentage') {
      const percent = Math.min(100, Math.max(0, Number(settings.wholesaleDiscountPercent) || 0));
      return Math.round(retailPrice * (100 - percent) / 100);
    }
    const manualPrice = Number(source.wholesalePrice || product.wholesalePrice || 0);
    return manualPrice > 0 ? manualPrice : retailPrice;
  }, [settings.wholesaleDiscountPercent, settings.wholesalePricingMode]);
  const priceFor = useCallback((product, variation = null) => isWholesale
    ? wholesalePriceFor(product, variation)
    : retailPriceFor(product, variation), [isWholesale, retailPriceFor, wholesalePriceFor]);

  const addToCart = useCallback((product, quantity = getIrenPackQuantity(product), variant = '', variation = null) => {
    const selected = variation || product;
    if (selected.inStock === false || product.inStock === false) {
      notify('این محصول در حال حاضر ناموجود است', 'error');
      return false;
    }
    const packQuantity = getIrenPackQuantity(product);
    if (packQuantity > 1 && (quantity < packQuantity || quantity % packQuantity !== 0)) {
      notify(`محصولات مردانه فقط به‌صورت پک ${packQuantity} عددی فروخته می‌شوند`, 'error');
      return false;
    }
    const key = `${product.id}-${selected.id || 'default'}-${variant || 'default'}`;
    const existing = cart.find((item) => item.key === key);
    const resultingQuantity = (existing?.quantity || 0) + quantity;
    if (packQuantity > 1 && resultingQuantity % packQuantity !== 0) {
      notify(`مجموع تعداد در سبد باید مضرب پک ${packQuantity} عددی باشد`, 'error');
      return false;
    }
    const unitPrice = priceFor(product, selected);
    setCart((current) => {
      const existing = current.find((item) => item.key === key);
      if (existing) return current.map((item) => item.key === key ? { ...item, quantity: item.quantity + quantity, unitPrice } : item);
      return [...current, { key, productId: product.id, variationId: selected.id || null, variant, quantity, unitPrice }];
    });
    notify('محصول به سبد خرید اضافه شد');
    return true;
  }, [cart, notify, priceFor, setCart]);

  const updateQuantity = useCallback((key, quantity) => {
    if (quantity < 1) return;
    const item = cart.find((entry) => entry.key === key);
    if (item) {
      const product = products.find((entry) => entry.id === item.productId);
      const packQuantity = getIrenPackQuantity(product);
      if (packQuantity > 1 && (quantity < packQuantity || quantity % packQuantity !== 0)) {
        notify(`تعداد ${product?.name || 'این محصول'} باید مضرب پک ${packQuantity} عددی باشد`, 'error');
        return;
      }
    }
    setCart((current) => current.map((entry) => entry.key === key ? { ...entry, quantity } : entry));
  }, [cart, notify, products, setCart]);
  const removeFromCart = useCallback((key) => setCart((current) => current.filter((item) => item.key !== key)), [setCart]);
  const clearCart = useCallback(() => setCart([]), [setCart]);

  const cartItems = useMemo(() => cart.map((item) => {
    const product = products.find((entry) => entry.id === item.productId);
    if (!product) return null;
    const variation = (product.variations || []).find((entry) => entry.id === item.variationId);
    // Derive the price from the current role so the entire cart follows partner approval.
    return {
      ...item,
      product,
      variation,
      price: priceFor(product, variation),
      retailPrice: retailPriceFor(product, variation),
      wholesalePrice: wholesalePriceFor(product, variation),
    };
  }).filter(Boolean), [cart, products, priceFor, retailPriceFor, wholesalePriceFor]);
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartTotal = useMemo(() => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0), [cartItems]);
  const cartRetailTotal = useMemo(() => cartItems.reduce((sum, item) => sum + item.retailPrice * item.quantity, 0), [cartItems]);

  const loginAdmin = useCallback(async (username, password) => {
    if (wooRuntime) return false;
    // Demo-only credentials for the React preview. Production authentication is in WordPress.
    if (username === 'admin' && password === 'iren-demo') {
      setSession({ username: 'admin', name: 'مدیر ایرن', demo: true });
      return true;
    }
    const admin = admins.find((entry) => entry.username === username && entry.passwordHash);
    if (!admin) return false;
    const hash = await hashDemoPassword(password);
    if (hash !== admin.passwordHash) return false;
    setSession({ username: admin.username, name: admin.name, demo: true });
    return true;
  }, [admins, setSession, wooRuntime]);
  const logoutAdmin = useCallback(() => setSession(null), [setSession]);

  const loginUser = useCallback(async (username, password, accountType = '') => {
    if (wooRuntime) return { ok: false, message: 'احراز هویت در حالت WooCommerce فقط از سرور انجام می‌شود.' };
    const normalizedUsername = username.trim();
    const roleMismatch = (role) => {
      if (accountType === 'customer' && role !== 'customer') return 'این حساب برای ورود کاربران عادی نیست؛ نوع حساب را همکار انتخاب کنید.';
      if (accountType === 'colleague' && role === 'customer') return 'این حساب برای ورود همکاران نیست؛ نوع حساب را کاربر عادی انتخاب کنید.';
      return '';
    };
    const demo = demoShopperAccounts[normalizedUsername];
    if (demo && demo.password === password) {
      const mismatch = roleMismatch(demo.role === 'colleague' ? 'colleague' : 'customer');
      if (mismatch) return { ok: false, message: mismatch };
      const user = { ...demo, isAuthenticated: true };
      delete user.password;
      setShopper(user);
      return { ok: true, user, pending: false };
    }
    const user = users.find((entry) => entry.username === normalizedUsername || entry.email === normalizedUsername);
    if (!user || !user.passwordHash) {
      return { ok: false, message: 'نام کاربری یا گذرواژه صحیح نیست.' };
    }
    const hash = await hashDemoPassword(password);
    if (hash !== user.passwordHash) {
      return { ok: false, message: 'نام کاربری یا گذرواژه صحیح نیست.' };
    }
    const role = user.status === 'approved' || user.role === 'iren_colleague' ? 'colleague' : user.status === 'rejected' ? 'rejected' : user.role === 'customer' ? 'customer' : 'pending';
    const mismatch = roleMismatch(role);
    if (mismatch) return { ok: false, message: mismatch };
    const sessionUser = { ...user, role, isAuthenticated: true };
    setShopper(sessionUser);
    return { ok: true, user: sessionUser, pending: role === 'pending' };
  }, [users, setShopper, wooRuntime]);

  const registerUser = useCallback(async (data) => {
    if (wooRuntime) return { ok: false, message: 'ثبت‌نام در حالت WooCommerce فقط از سرور انجام می‌شود.' };
    const username = (data.username || '').trim();
    const email = (data.email || '').trim().toLowerCase();
    if (!(data.name || '').trim() || !username || !email || !data.password || data.password.length < 8) {
      return { ok: false, message: 'نام، نام کاربری، ایمیل و گذرواژه حداقل ۸ کاراکتری را کامل کنید.' };
    }
    if (data.password !== data.confirmPassword) {
      return { ok: false, message: 'تکرار گذرواژه یکسان نیست.' };
    }
    if (demoShopperAccounts[username] || users.some((entry) => entry.username === username || entry.email === email) || colleagues.some((entry) => entry.username === username)) {
      return { ok: false, message: 'این نام کاربری یا ایمیل قبلاً ثبت شده است.' };
    }
    const isColleague = data.accountType === 'colleague';
    if (isColleague && !settings.colleagueRegistration) {
      return { ok: false, message: 'دریافت درخواست همکاری در حال حاضر غیرفعال است.' };
    }
    const passwordHash = await hashDemoPassword(data.password);
    const user = {
      id: Date.now(), name: data.name.trim(), username, email,
      phone: data.phone || '', business: data.business || '',
      role: isColleague ? 'iren_pending' : 'customer', status: isColleague ? 'pending' : 'active',
      passwordHash, createdAt: new Date().toISOString(),
    };
    setUsers((current) => [...current, user]);
    if (isColleague) {
      setColleagues((current) => [{ ...user, requestedAt: new Date().toLocaleDateString('fa-IR'), demo: false }, ...current]);
    }
    const sessionUser = { ...user, role: isColleague ? 'pending' : 'customer', isAuthenticated: true };
    setShopper(sessionUser);
    return { ok: true, user: sessionUser, pending: isColleague };
  }, [colleagues, settings.colleagueRegistration, setColleagues, setShopper, setUsers, users, wooRuntime]);

  const logoutUser = useCallback(() => setShopper(guestShopper), [setShopper]);

  const requestColleague = useCallback((data) => {
    if (!settings.colleagueRegistration) return { ok: false, message: 'دریافت درخواست همکاری غیرفعال است.' };
    const request = {
      id: Date.now(), name: data.name, username: data.username, email: data.email, phone: data.phone || '',
      business: data.business || '', message: data.message || '', status: 'pending',
      requestedAt: new Date().toLocaleDateString('fa-IR'), demo: false,
    };
    setColleagues((current) => [request, ...current]);
    setShopper({ role: 'pending', name: data.name, username: data.username, isAuthenticated: true, status: 'pending' });
    return { ok: true, request };
  }, [settings.colleagueRegistration, setColleagues, setShopper]);

  const updateColleagueStatus = useCallback((id, status) => {
    const target = colleagues.find((user) => user.id === id);
    setColleagues((current) => current.map((user) => user.id === id ? { ...user, status } : user));
    setUsers((current) => current.map((user) => user.username === target?.username
      ? { ...user, status, role: status === 'approved' ? 'iren_colleague' : 'iren_pending' }
      : user));
    if (target) {
      setShopper((current) => current.username === target.username
        ? { ...current, status, role: status === 'approved' ? 'colleague' : status === 'rejected' ? 'rejected' : 'pending' }
        : current);
    }
    notify(status === 'approved' ? 'همکار تایید شد' : status === 'rejected' ? 'درخواست رد شد' : 'وضعیت به‌روزرسانی شد');
  }, [colleagues, notify, setColleagues, setShopper, setUsers]);

  const saveProduct = useCallback((product) => {
    if (product.gender === 'men' && (!Number(product.packQuantity) || Number(product.packQuantity) < 1)) {
      notify('برای محصول مردانه تعداد هر پک را مشخص کنید', 'error');
      return false;
    }
    const normalized = {
      ...product,
      id: product.id || Date.now(),
      price: Number(product.price) || 0,
      wholesalePrice: Number(product.wholesalePrice) || 0,
      gender: product.gender || 'unisex',
      packQuantity: product.gender === 'men' ? Math.max(1, Math.floor(Number(product.packQuantity) || 1)) : 1,
      inStock: product.inStock !== false,
      colors: product.colors || [],
      variations: product.variations || [],
      gallery: product.gallery?.length ? product.gallery : [product.image],
    };
    // Do not carry the retired per-product wholesale minimum through edits.
    delete normalized.wholesaleMinQuantity;
    setProducts((current) => {
      const exists = current.some((item) => item.id === normalized.id);
      return exists ? current.map((item) => item.id === normalized.id ? normalized : item) : [normalized, ...current];
    });
    notify(product.id ? 'محصول به‌روزرسانی شد' : 'محصول اضافه شد');
    return true;
  }, [notify, setProducts]);
  const deleteProduct = useCallback((id) => {
    setProducts((current) => current.filter((product) => product.id !== id));
    setCart((current) => current.filter((item) => item.productId !== id));
    notify('محصول حذف شد');
  }, [notify, setProducts, setCart]);

  const saveSettings = useCallback((next) => {
    setSettings((current) => ({ ...current, ...next }));
    notify('تنظیمات سایت ذخیره شد');
  }, [notify, setSettings]);

  const addAdmin = useCallback(async (admin) => {
    if (!admin.password || admin.password.length < 8 || admins.some((entry) => entry.username === admin.username)) {
      notify('نام کاربری تکراری است یا گذرواژه حداقل ۸ کاراکتر دارد', 'error');
      return false;
    }
    const passwordHash = await hashDemoPassword(admin.password);
    const { password, confirm, ...record } = admin;
    setAdmins((current) => [...current, { ...record, passwordHash, id: Date.now(), demo: false }]);
    notify('مدیر فروشگاه اضافه شد');
    return true;
  }, [admins, notify, setAdmins]);
  const deleteAdmin = useCallback((id) => {
    setAdmins((current) => current.filter((admin) => admin.id !== id));
    notify('مدیر حذف شد');
  }, [notify, setAdmins]);

  const placeOrder = useCallback((customer = {}) => {
    if (wooRuntime) {
      notify('پرداخت کارت‌به‌کارت در حالت WooCommerce غیرفعال است', 'error');
      return null;
    }
    if (!cartItems.length) return null;
    if (!paymentSettings.enabled) {
      notify('پرداخت کارت‌به‌کارت در حال حاضر غیرفعال است', 'error');
      return null;
    }
    for (const item of cartItems) {
      const packQuantity = getIrenPackQuantity(item.product);
      if (packQuantity > 1 && (item.quantity < packQuantity || item.quantity % packQuantity !== 0)) {
        notify(`برای ${item.product.name} باید تعداد پک ${packQuantity} عددی رعایت شود`, 'error');
        return null;
      }
      const selected = item.variation || item.product;
      if (item.product.inStock === false || selected.inStock === false) {
        notify(`${item.product.name} ناموجود است`, 'error');
        return null;
      }
    }
    const minimumInvoice = getIrenWholesaleMinimumInvoice(settings);
    if (isWholesale && cartTotal < minimumInvoice) {
      notify(`حداقل فاکتور عمده ${formatIrenPrice(minimumInvoice)} است`, 'error');
      return null;
    }
    const order = {
      id: `IR-${String(Date.now()).slice(-6)}`,
      date: new Date().toLocaleString('fa-IR'),
      items: cartItems,
      total: cartTotal,
      status: 'pending',
      type: isWholesale ? 'wholesale' : 'retail',
      customer: customer.name || shopper.name || 'مهمان',
      owner: shopper.isAuthenticated && shopper.username ? shopper.username : 'guest',
      phone: customer.phone || '',
      address: customer.address || '',
      paymentMethod: 'card_to_card',
      paymentStatus: 'awaiting_payment',
      paymentReference: `IREN-${String(Date.now()).slice(-8)}`,
      paymentExpiresAt: Date.now() + Number(paymentSettings.expiresMinutes || 15) * 60000,
    };
    setOrders((current) => [order, ...current]);
    setCart([]);
    notify('سفارش ثبت شد؛ برای کارت‌به‌کارت و ارسال رسید ادامه دهید');
    return order;
  }, [cartItems, cartTotal, isWholesale, notify, paymentSettings.enabled, paymentSettings.expiresMinutes, setCart, setOrders, shopper.name, settings.wholesaleMinimumInvoice, wooRuntime]);
  const updateOrderStatus = useCallback((id, status) => {
    setOrders((current) => current.map((order) => order.id === id ? { ...order, status } : order));
    notify('وضعیت سفارش به‌روزرسانی شد');
  }, [notify, setOrders]);

  const savePaymentSettings = useCallback((next) => {
    setPaymentSettingsState((current) => ({ ...current, ...next }));
    notify('تنظیمات پرداخت کارت‌به‌کارت ذخیره شد');
  }, [notify, setPaymentSettingsState]);

  const submitPaymentReceipt = useCallback((orderId, data = {}) => {
    if (wooRuntime) return null;
    const order = orders.find((entry) => entry.id === orderId);
    if (!order) return null;
    const latest = payments.find((entry) => entry.orderId === orderId);
    if (latest && ['reviewing', 'approved'].includes(latest.status)) {
      notify('این رسید قبلاً ارسال یا تأیید شده است', 'error');
      return null;
    }
    const requiresApproval = paymentSettings.requireApproval !== false;
    const now = new Date().toISOString();
    const submission = {
      id: `PAY-${String(Date.now()).slice(-8)}`,
      orderId,
      customer: order.customer,
      amount: order.total,
      receiptName: data.name || 'receipt.jpg',
      receiptData: data.dataUrl || '',
      receiptType: data.type || 'image/jpeg',
      receiptSize: Number(data.size) || 0,
      status: requiresApproval ? 'reviewing' : 'approved',
      createdAt: now,
      reviewedAt: requiresApproval ? null : now,
    };
    setPayments((current) => [submission, ...current]);
    setOrders((current) => current.map((entry) => entry.id === orderId ? {
      ...entry,
      status: requiresApproval ? 'payment_review' : 'processing',
      paymentStatus: submission.status,
      receiptName: submission.receiptName,
    } : entry));
    notify(requiresApproval ? 'رسید برای بررسی مدیر ارسال شد' : 'رسید ثبت و پرداخت تأیید شد');
    return submission;
  }, [notify, orders, payments, paymentSettings.requireApproval, setOrders, setPayments, wooRuntime]);

  const reviewPayment = useCallback((id, status) => {
    const target = payments.find((entry) => entry.id === id);
    if (!target || !['approved', 'rejected', 'reviewing'].includes(status)) return;
    const latest = payments.find((entry) => entry.orderId === target.orderId);
    if (latest?.id !== id) {
      notify('فقط آخرین رسید این سفارش قابل بررسی است', 'error');
      return;
    }
    const now = new Date().toISOString();
    setPayments((current) => current.map((entry) => entry.id === id ? { ...entry, status, reviewedAt: now } : entry));
    setOrders((current) => current.map((order) => order.id === target.orderId ? {
      ...order,
      status: status === 'approved' ? 'processing' : status === 'rejected' ? 'pending' : 'payment_review',
      paymentStatus: status,
    } : order));
    notify(status === 'approved' ? 'پرداخت تأیید شد' : status === 'rejected' ? 'رسید رد شد؛ کاربر می‌تواند دوباره ارسال کند' : 'وضعیت پرداخت به‌روزرسانی شد');
  }, [notify, payments, setOrders, setPayments]);

  const createSupportTicket = useCallback((data = {}) => {
    const owner = data.owner || supportOwner;
    const now = new Date().toLocaleString('fa-IR');
    const message = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: (data.message || '').trim(),
      attachments: data.attachments || [],
      createdAt: now,
    };
    const ticket = {
      id: `T-${String(Date.now()).slice(-6)}`,
      owner,
      customer: data.name || shopper.name || 'مهمان',
      phone: data.phone || '',
      subject: data.subject || 'درخواست پشتیبانی',
      status: 'open',
      createdAt: now,
      updatedAt: now,
      messages: [message],
    };
    setSupportTickets((current) => [ticket, ...current]);
    notify('تیکت پشتیبانی ثبت شد');
    return ticket;
  }, [notify, setSupportTickets, shopper.name, supportOwner]);

  const sendSupportMessage = useCallback((ticketId, data = {}) => {
    const text = (data.text || '').trim();
    const attachments = data.attachments || [];
    if (!text && !attachments.length) return null;
    const message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user', text, attachments, createdAt: new Date().toLocaleString('fa-IR'),
    };
    setSupportTickets((current) => current.map((ticket) => ticket.id === ticketId ? {
      ...ticket,
      status: 'open',
      updatedAt: message.createdAt,
      messages: [...(ticket.messages || []), message],
    } : ticket));
    return message;
  }, [setSupportTickets]);

  const replySupportTicket = useCallback((ticketId, data = {}) => {
    const text = (data.text || '').trim();
    const attachments = data.attachments || [];
    if (!text && !attachments.length) return null;
    const message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'support', text, attachments, createdAt: new Date().toLocaleString('fa-IR'),
    };
    setSupportTickets((current) => current.map((ticket) => ticket.id === ticketId ? {
      ...ticket,
      status: data.status || 'pending',
      updatedAt: message.createdAt,
      messages: [...(ticket.messages || []), message],
    } : ticket));
    notify('پاسخ پشتیبانی ارسال شد');
    return message;
  }, [notify, setSupportTickets]);

  const updateSupportTicketStatus = useCallback((ticketId, status) => {
    setSupportTickets((current) => current.map((ticket) => ticket.id === ticketId ? { ...ticket, status, updatedAt: new Date().toLocaleString('fa-IR') } : ticket));
    notify('وضعیت تیکت به‌روزرسانی شد');
  }, [notify, setSupportTickets]);

  const disableWooDemoAction = (message) => {
    notify(message, 'error');
    return null;
  };
  const value = {
    products, categories: wooRuntime ? [] : irenCategories, settings, colleagues, admins, users, cart: cartItems, orders, session, shopper, theme, wooRuntime,
    paymentSettings, payments, supportTickets, supportOwner,
    isWholesale, priceFor, retailPriceFor, wholesalePriceFor, cartCount, cartTotal, cartRetailTotal, toast, notify, toggleTheme, addToCart, updateQuantity, removeFromCart, clearCart,
    loginAdmin, logoutAdmin, loginUser, registerUser, logoutUser, requestColleague, updateColleagueStatus, saveProduct, deleteProduct, saveSettings,
    savePaymentSettings, submitPaymentReceipt, reviewPayment, createSupportTicket, sendSupportMessage, replySupportTicket, updateSupportTicketStatus,
    addAdmin, deleteAdmin, placeOrder, updateOrderStatus, setShopper,
    ...(wooRuntime ? {
      requestColleague: () => disableWooDemoAction('درخواست همکاری در حالت WooCommerce از سرور انجام می‌شود.'),
      updateColleagueStatus: () => disableWooDemoAction('تایید همکار باید در پنل مدیریت WordPress انجام شود.'),
      saveProduct: () => disableWooDemoAction('مدیریت محصولات در WooCommerce انجام می‌شود.'),
      deleteProduct: () => disableWooDemoAction('مدیریت محصولات در WooCommerce انجام می‌شود.'),
      saveSettings: () => disableWooDemoAction('تنظیمات سایت در WordPress ذخیره می‌شود.'),
      savePaymentSettings: () => disableWooDemoAction('تنظیمات پرداخت در درگاه WooCommerce انجام می‌شود.'),
      reviewPayment: () => disableWooDemoAction('بررسی پرداخت در WooCommerce و درگاه انجام می‌شود.'),
      updateOrderStatus: () => disableWooDemoAction('وضعیت سفارش در WooCommerce مدیریت می‌شود.'),
      addAdmin: () => disableWooDemoAction('مدیریت کاربران در WordPress انجام می‌شود.'),
      deleteAdmin: () => disableWooDemoAction('مدیریت کاربران در WordPress انجام می‌شود.'),
      createSupportTicket: () => disableWooDemoAction('تیکت پشتیبانی باید از سرویس متصل به سرور ارسال شود.'),
      sendSupportMessage: () => disableWooDemoAction('ارسال پیام پشتیبانی در حالت WooCommerce از سرور انجام می‌شود.'),
      replySupportTicket: () => disableWooDemoAction('پاسخ پشتیبانی در پنل مدیریت WordPress انجام می‌شود.'),
      updateSupportTicketStatus: () => disableWooDemoAction('وضعیت تیکت در پنل مدیریت WordPress انجام می‌شود.'),
    } : {}),
  };

  return <IrenContext.Provider value={value}>{children}</IrenContext.Provider>;
}

export function useIren() {
  const context = useContext(IrenContext);
  if (!context) throw new Error('useIren must be used inside IrenProvider');
  return context;
}
