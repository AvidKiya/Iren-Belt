import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getIrenPackQuantity, IrenContext, useIren } from './iren-store.jsx';
import {
  createWooClient,
  getWooCartErrorMessage,
  getWooRuntimeConfig,
  isWooItemOutOfStock,
  isWooPaymentMethodAllowed,
  mapWooCart,
  mapWooCategory,
  mapWooOrder,
  mapWooProduct,
  mapWooVariation,
  normalizePaymentMethods,
  normalizeWooSettings,
  normalizeWooUser,
  wooMoney,
} from './iren-woo-api.js';
import {
  cleanIrenText,
  cleanIrenUsername,
  createIrenLoginRateLimiter,
  IREN_LOGIN_ERROR,
  IREN_LOGIN_RATE_LIMIT,
  normalizeIrenDigits,
  publicIrenAuthError,
  publicIrenError,
  safeIrenRedirect,
  validateIrenCheckoutAddress,
  validateIrenLogin,
  validateIrenRegistration,
} from './iren-security.js';

const guestShopper = { role: 'guest', name: 'مهمان', username: '', isAuthenticated: false, status: 'guest' };
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
const errorMessage = (error, fallback = 'اتصال به WooCommerce برقرار نشد.') => publicIrenError(error, fallback, { exposeMessage: true });
const firstDefined = (...values) => values.find((value) => value !== undefined && value !== null && value !== '');

function responseUser(response) {
  if (!response || typeof response !== 'object') return null;
  if (hasOwn(response, 'user')) return response.user;
  const source = response.data && typeof response.data === 'object' ? response.data : response;
  if (hasOwn(source, 'user')) return source.user;
  if (source.id || source.ID || source.username || source.user_login || source.role || source.roles) return source;
  return null;
}

function deriveCategories(products) {
  const categories = new Map();
  products.forEach((product) => {
    (product.categoryDetails || []).forEach((category) => {
      if (!categories.has(category.slug)) categories.set(category.slug, { ...category, count: 0 });
    });
    (product.categorySlugs || []).forEach((slug) => {
      if (!categories.has(slug)) categories.set(slug, { id: slug, slug, name: slug, count: 0 });
      categories.get(slug).count += 1;
    });
  });
  return [...categories.values()];
}

function roleMismatch(accountType, role) {
  // Pending/rejected users still need to reach their account status, and
  // administrators must always be able to reach the WordPress admin redirect.
  if (accountType === 'customer' && role === 'colleague') return IREN_LOGIN_ERROR;
  if (accountType === 'colleague' && role === 'customer') return IREN_LOGIN_ERROR;
  return '';
}

export function addressFrom(customer, shopper, shipping = false) {
  const source = shipping && customer?.shipping ? customer.shipping : customer?.billing || customer || {};
  const clean = (value, maxLength = 240) => cleanIrenText(value, maxLength);
  const fallbackName = clean(customer?.name || shopper?.name || '', 120);
  const nameParts = String(fallbackName === 'مهمان' ? '' : fallbackName).trim().split(/\s+/).filter(Boolean);
  const firstName = clean(source.first_name || source.firstName || nameParts.shift() || '', 100);
  const lastName = clean(source.last_name || source.lastName || nameParts.join(' ') || firstName || ' ', 100);
  const address = {
    first_name: firstName,
    last_name: lastName,
    company: clean(source.company || (!shipping ? shopper?.business : '') || '', 160),
    address_1: clean(source.address_1 || source.address || '', 240),
    address_2: clean(source.address_2 || '', 240),
    city: clean(source.city || '', 120),
    state: clean(source.state || '', 120),
    postcode: normalizeIrenDigits(clean(source.postcode || source.postal_code || '', 20)),
    country: clean(source.country || 'IR', 10).toUpperCase(),
    phone: normalizeIrenDigits(clean(source.phone || customer?.phone || shopper?.phone || '', 40)),
  };
  // Billing requires email; ShippingAddressSchema deliberately has no email
  // property and removes it during sanitization.
  if (!shipping) address.email = clean(source.email || customer?.email || shopper?.email || '', 254).toLowerCase();
  return address;
}

export function variationAttributesForRequest(variation) {
  return (variation?.attributes || []).map((attribute) => {
    if (!attribute || typeof attribute !== 'object') return null;
    const name = firstDefined(attribute.raw_attribute, attribute.attribute, attribute.name, attribute.slug, attribute.taxonomy, '');
    const value = firstDefined(attribute.value, attribute.option, attribute.term, attribute.label);
    if (!name || value === undefined || value === null || value === '') return null;
    const cleanName = cleanIrenText(name, 200);
    const cleanValue = cleanIrenText(value, 200);
    if (!cleanName || !cleanValue) return null;
    return { attribute: cleanName, value: cleanValue };
  }).filter(Boolean);
}

function checkoutRedirect(result) {
  const candidates = [
    result?.redirect_url,
    result?.redirectUrl,
    result?.payment_url,
    result?.payment_result?.redirect_url,
    result?.order?.payment_result?.redirect_url,
    result?.order?.redirect_url,
  ];
  for (const candidate of candidates) {
    const safe = safeIrenRedirect(candidate);
    if (safe) return safe;
  }
  return '';
}

function WooStatusNotice({ status, error, fallback, onRetry }) {
  if (status === 'loading' && !fallback) {
    return <div className="nx-container iren-woo-notice" role="status">در حال بارگذاری محصولات و سبد از WooCommerce…</div>;
  }
  if (!error) return null;
  return <div className="nx-container iren-woo-notice nx-form-error" role="alert">
    <span>{error}{fallback ? ' نسخهٔ فقط‌خواندنی نمایشی نمایش داده می‌شود؛ خرید و احراز هویت غیرفعال است.' : ''}</span>
    <button type="button" onClick={onRetry}>تلاش مجدد</button>
  </div>;
}

export function WooCommerceBridge({ children }) {
  const config = getWooRuntimeConfig();
  if (!config.enabled) return children;
  return <WooCommerceProvider config={config}>{children}</WooCommerceProvider>;
}

function WooCommerceProvider({ config, children }) {
  const demo = useIren();
  const clientRef = useRef(null);
  if (!clientRef.current) clientRef.current = createWooClient(config);
  const client = clientRef.current;
  const [reloadKey, setReloadKey] = useState(0);
  const [fallback, setFallback] = useState(false);
  const [catalogStatus, setCatalogStatus] = useState('loading');
  const [catalogError, setCatalogError] = useState('');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [remoteSettings, setRemoteSettings] = useState({});
  const [rawCart, setRawCart] = useState(null);
  const [cartError, setCartError] = useState('');
  const [remoteOrders, setRemoteOrders] = useState([]);
  const [ordersError, setOrdersError] = useState('');
  const [authError, setAuthError] = useState('');
  const [shopper, setShopper] = useState(guestShopper);
  const [session, setSession] = useState(null);
  const [cartBusy, setCartBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const initialSessionRef = useRef(false);
  const loginRateLimiterRef = useRef(null);
  if (!loginRateLimiterRef.current) loginRateLimiterRef.current = createIrenLoginRateLimiter();

  const applyNonce = useCallback((value) => {
    if (value) client.irenNonce = value;
  }, [client]);

  const refreshCart = useCallback(async () => {
    const data = await client.getCart();
    setRawCart(data);
    setCartError(getWooCartErrorMessage(data));
    return data;
  }, [client]);

  const refreshSession = useCallback(async () => {
    const data = await client.getMe();
    const user = normalizeWooUser(responseUser(data));
    setShopper(user || guestShopper);
    setSession(user?.role === 'admin' ? user : null);
    setAuthError('');
    return user;
  }, [client]);

  const refreshOrders = useCallback(async () => {
    if (!shopper.isAuthenticated) {
      setRemoteOrders([]);
      setOrdersError('');
      return [];
    }
    try {
      const orders = await client.getOrders();
      setRemoteOrders(orders);
      setOrdersError('');
      return orders;
    } catch (error) {
      setRemoteOrders([]);
      setOrdersError(publicIrenError(error, 'سفارش‌ها از سرور دریافت نشد. مسیر orders افزونه را بررسی کنید.'));
      return [];
    }
  }, [client, shopper.isAuthenticated, shopper.id, shopper.username]);

  useEffect(() => {
    if (fallback || !shopper.isAuthenticated) {
      setRemoteOrders([]);
      setOrdersError('');
      return undefined;
    }
    let active = true;
    client.getOrders().then((orders) => {
      if (active) {
        setRemoteOrders(orders);
        setOrdersError('');
      }
    }).catch((error) => {
      if (active) {
        setRemoteOrders([]);
        setOrdersError(publicIrenError(error, 'سفارش‌ها از سرور دریافت نشد. مسیر orders افزونه را بررسی کنید.'));
      }
    });
    return () => { active = false; };
  }, [client, fallback, reloadKey, shopper.isAuthenticated, shopper.id, shopper.username]);

  useEffect(() => {
    let active = true;
    setCatalogStatus('loading');
    setCatalogError('');
    const load = async () => {
      try {
        const rawProducts = await client.getProducts();
        let rawCategories = [];
        try { rawCategories = await client.getCategories(); } catch { /* Derive categories from products if this endpoint is unavailable. */ }
        let settings;
        try { settings = normalizeWooSettings(await client.getSettings()); } catch { /* Keep the last valid settings if this optional endpoint is unavailable. */ }
        const mapped = await Promise.all(rawProducts.map(async (rawProduct) => {
          const product = mapWooProduct(rawProduct);
          // Current Store API responses contain only variation IDs/attributes;
          // older responses may embed prices. Fetch the full variation records
          // whenever possible so stock and variation-specific prices are right.
          if (product.variationIds.length || rawProduct?.type === 'variable') {
            try {
              const variations = await client.getProductVariations(product.id);
              if (variations.length) {
                const fullVariations = variations.map((variation) => mapWooVariation(variation, product));
                product.variations = fullVariations.map((variation) => {
                  const embedded = product.variations.find((entry) => entry.id === variation.id);
                  if (!embedded) return variation;
                  const embeddedAttributes = embedded.attributes || [];
                  const hasCompleteAttributes = variation.attributes.length >= embeddedAttributes.length
                    && variation.attributes.every((attribute) => [attribute.value, attribute.option, attribute.slug, attribute.term]
                      .some((value) => value !== undefined && value !== null && value !== ''));
                  return {
                    ...embedded,
                    ...variation,
                    color: variation.color || embedded.color,
                    attributes: hasCompleteAttributes ? variation.attributes : embeddedAttributes,
                    image: variation.image || embedded.image,
                  };
                });
                product.colors = [...new Set([
                  ...fullVariations.map((variation) => variation.color),
                  ...product.variations.map((variation) => variation.color),
                ].filter(Boolean))];
              }
            } catch { /* Keep embedded variations if the variations endpoint is unavailable. */ }
          }
          return product;
        }));
        if (!active) return;
        const mappedCategories = rawCategories.map(mapWooCategory);
        setProducts(mapped);
        setCategories(mappedCategories.length ? mappedCategories : deriveCategories(mapped));
        if (settings !== undefined) setRemoteSettings(settings);
        setCatalogStatus('ready');
        setCatalogError('');
        setFallback(false);
      } catch (error) {
        if (!active) return;
        setCatalogError(errorMessage(error, 'محصولات از WooCommerce بارگذاری نشد.'));
        setCatalogStatus('error');
        setFallback(true);
      }
    };
    load();
    return () => { active = false; };
  }, [client, reloadKey]);

  useEffect(() => {
    if (fallback) return undefined;
    let active = true;
    setCartError('');
    setAuthError('');
    Promise.allSettled([client.getCart(), client.getMe()]).then(([cartResult, meResult]) => {
      if (!active) return;
      if (cartResult.status === 'fulfilled') {
        setRawCart(cartResult.value);
        setCartError(getWooCartErrorMessage(cartResult.value));
      } else setCartError(errorMessage(cartResult.reason, 'سبد WooCommerce بارگذاری نشد.'));
      if (meResult.status === 'fulfilled') {
        const user = normalizeWooUser(responseUser(meResult.value));
        setShopper(user || guestShopper);
        setSession(user?.role === 'admin' ? user : null);
        setAuthError('');
        if (!initialSessionRef.current) {
          initialSessionRef.current = true;
          // The catalog and /me requests start together; reload once when a
          // existing login may have changed the prices returned by products.
          if (user) setReloadKey((current) => current + 1);
        }
      } else {
        setShopper(guestShopper);
        setSession(null);
        const status = Number(meResult.reason?.status);
        // A guest is normally unauthenticated; this is not a storefront error.
        setAuthError([401, 403].includes(status)
          ? ''
          : publicIrenError(meResult.reason, 'وضعیت حساب کاربری بارگذاری نشد.'));
      }
    });
    return () => { active = false; };
  }, [client, fallback, reloadKey]);

  const retryWoo = useCallback(() => {
    setFallback(false);
    setCatalogStatus('loading');
    setCatalogError('');
    setCartError('');
    setAuthError('');
    setReloadKey((current) => current + 1);
  }, []);

  const cartSummary = useMemo(() => mapWooCart(rawCart, products), [rawCart, products]);
  const cartItems = cartSummary.items;
  const settings = useMemo(() => ({
    ...demo.settings,
    ...remoteSettings,
    // The local prototype's minimum-invoice rule is not a WooCommerce
    // setting. Do not accidentally inherit it in the production provider.
    wholesaleMinimumInvoice: Object.prototype.hasOwnProperty.call(remoteSettings, 'wholesaleMinimumInvoice')
      ? remoteSettings.wholesaleMinimumInvoice
      : 0,
    wholesaleEnabled: remoteSettings.wholesaleEnabled === true,
    colleagueRegistration: remoteSettings.colleagueRegistration === true,
  }), [demo.settings, remoteSettings]);
  const isWholesale = Boolean(shopper.isAuthenticated && shopper.role === 'colleague' && shopper.status === 'approved' && settings.wholesaleEnabled);
  const retailPriceFor = useCallback((product, variation = null) => wooMoney(firstDefined(
    variation?.retailPrice,
    variation?.regularPrice,
    product?.retailPrice,
    product?.regularPrice,
    variation?.price,
    product?.price,
    0,
  )), []);
  const wholesalePriceFor = useCallback((product, variation = null) => wooMoney(firstDefined(
    variation?.wholesalePrice,
    product?.wholesalePrice,
    variation?.price,
    product?.price,
    0,
  )), []);
  const priceFor = useCallback((product, variation = null) => isWholesale
    ? wholesalePriceFor(product, variation)
    : retailPriceFor(product, variation), [isWholesale, retailPriceFor, wholesalePriceFor]);

  const mutateCart = useCallback(async (operation, successMessage) => {
    setCartBusy(true);
    setCartError('');
    try {
      const result = await operation();
      const nextCart = result?.cart || (Array.isArray(result?.items) ? result : await client.getCart());
      setRawCart(nextCart);
      const nextCartError = getWooCartErrorMessage(nextCart);
      if (nextCartError) {
        setCartError(nextCartError);
        demo.notify(nextCartError, 'error');
        return false;
      }
      setCartError('');
      if (successMessage) demo.notify(successMessage);
      return true;
    } catch (error) {
      const message = errorMessage(error, 'عملیات سبد خرید انجام نشد.');
      setCartError(message);
      demo.notify(message, 'error');
      return false;
    } finally { setCartBusy(false); }
  }, [client, demo.notify]);

  const addToCart = useCallback(async (product, quantity = getIrenPackQuantity(product), variant = '', variation = null) => {
    if (fallback || catalogStatus !== 'ready') return false;
    const packQuantity = getIrenPackQuantity(product);
    const amount = Number(quantity);
    if (!Number.isInteger(amount) || amount < 1) {
      demo.notify('تعداد محصول معتبر نیست', 'error');
      return false;
    }
    if (packQuantity > 1 && (amount < packQuantity || amount % packQuantity !== 0)) {
      demo.notify(`محصولات مردانه فقط به‌صورت پک ${packQuantity} عددی فروخته می‌شوند`, 'error');
      return false;
    }
    const selectedVariation = variation
      || product.variations?.find((entry) => entry.color === variant)
      || (product.variations?.length === 1 ? product.variations[0] : null);
    if ((product.hasOptions || product.variations?.length || product.variationIds?.length) && !selectedVariation) {
      demo.notify('لطفاً رنگ یا گزینه محصول را انتخاب کنید', 'error');
      return false;
    }
    const selected = selectedVariation || product;
    if (isWooItemOutOfStock(selected, product) || isWooItemOutOfStock(product)) {
      demo.notify('این محصول در حال حاضر ناموجود است', 'error');
      return false;
    }
    const available = firstDefined(selected?.stockQuantity, product?.stockQuantity);
    if (available !== undefined && available !== null && amount > Number(available)) {
      demo.notify(`موجودی این محصول کافی نیست؛ حداکثر ${available} عدد در دسترس است.`, 'error');
      return false;
    }
    // Use the canonical parent + attributes form when the response exposes
    // them. Some Store API versions only embed display labels; the server also
    // accepts those labels. Fall back to a variation ID when no attributes exist.
    const variationAttributes = variationAttributesForRequest(selectedVariation);
    const payload = selectedVariation?.id && variationAttributes.length
      ? { id: product.id || selectedVariation.id, quantity: amount, variation: variationAttributes }
      : { id: selectedVariation?.id || product.id, quantity: amount };
    return mutateCart(() => client.addCartItem(payload), 'محصول به سبد WooCommerce اضافه شد');
  }, [catalogStatus, client, demo.notify, fallback, mutateCart]);

  const updateQuantity = useCallback(async (key, quantity) => {
    const amount = Number(quantity);
    if (fallback || catalogStatus !== 'ready' || !Number.isInteger(amount) || amount < 1) return false;
    const item = cartItems.find((entry) => entry.key === key);
    if (!item) return false;
    const packQuantity = getIrenPackQuantity(item.product);
    if (packQuantity > 1 && (amount < packQuantity || amount % packQuantity !== 0)) {
      demo.notify(`تعداد ${item.product?.name || 'این محصول'} باید مضرب پک ${packQuantity} عددی باشد`, 'error');
      return false;
    }
    const selected = item.variation || item.product;
    if (isWooItemOutOfStock(selected, item.product)) {
      demo.notify('این محصول ناموجود شده است؛ سبد را بازبینی کنید.', 'error');
      return false;
    }
    const available = firstDefined(selected?.stockQuantity, item.product?.stockQuantity);
    if (available !== undefined && available !== null && amount > Number(available)) {
      demo.notify(`موجودی کافی نیست؛ حداکثر ${available} عدد در دسترس است.`, 'error');
      return false;
    }
    return mutateCart(() => client.updateCartItem({ key, quantity: amount }), 'سبد WooCommerce به‌روزرسانی شد');
  }, [cartItems, catalogStatus, client, demo.notify, fallback, mutateCart]);

  const removeFromCart = useCallback((key) => mutateCart(
    () => client.removeCartItem({ key }),
    'محصول از سبد WooCommerce حذف شد',
  ), [client, mutateCart]);

  const clearCart = useCallback(async () => {
    if (!cartItems.length) return true;
    setCartBusy(true);
    setCartError('');
    try {
      for (const item of cartItems) await client.removeCartItem({ key: item.key });
      await refreshCart();
      demo.notify('سبد WooCommerce خالی شد');
      return true;
    } catch (error) {
      const message = errorMessage(error, 'خالی کردن سبد انجام نشد.');
      setCartError(message);
      demo.notify(message, 'error');
      return false;
    } finally { setCartBusy(false); }
  }, [cartItems, client, demo.notify, refreshCart]);

  const loginUser = useCallback(async (username, password, accountType = '') => {
    const normalizedUsername = cleanIrenUsername(username);
    if (validateIrenLogin(normalizedUsername, password)) {
      setAuthError(IREN_LOGIN_ERROR);
      return { ok: false, message: IREN_LOGIN_ERROR };
    }
    const limiter = loginRateLimiterRef.current;
    const rateCheck = limiter.check(normalizedUsername);
    if (!rateCheck.allowed) {
      setAuthError(rateCheck.message);
      return { ok: false, message: rateCheck.message };
    }
    const fail = (error) => {
      const locked = limiter.fail(normalizedUsername);
      const message = locked ? IREN_LOGIN_RATE_LIMIT : publicIrenAuthError(error);
      setAuthError(message);
      return { ok: false, message };
    };
    try {
      const result = await client.login({ username: normalizedUsername, password, accountType });
      client.resetCartSession();
      applyNonce(result?.nonce);
      let user = normalizeWooUser(responseUser(result));
      if (!user) {
        // Some Iren REST installations authenticate the cookie and return only
        // a nonce, so read the session before declaring login failed.
        user = await refreshSession().catch(() => null);
      }
      if (!user) return fail({ status: 401 });
      const mismatch = roleMismatch(accountType, user.role);
      if (mismatch) return fail({ status: 403 });
      limiter.reset(normalizedUsername);
      setShopper(user);
      setSession(user.role === 'admin' ? user : null);
      setAuthError('');
      // Store API prices can be filtered by the logged-in colleague role.
      setReloadKey((current) => current + 1);
      await refreshCart().catch(() => {});
      return { ok: true, user, pending: user.role === 'pending' };
    } catch (error) {
      return fail(error);
    }
  }, [applyNonce, client, refreshCart, refreshSession]);

  const registerUser = useCallback(async (data) => {
    const validationError = validateIrenRegistration(data);
    if (validationError) return { ok: false, message: validationError };
    const payload = {
      name: cleanIrenText(data.name, 120),
      username: cleanIrenUsername(data.username),
      email: cleanIrenText(data.email, 254).toLowerCase(),
      phone: cleanIrenText(data.phone, 40),
      password: data.password,
      accountType: data.accountType || 'customer',
      business: cleanIrenText(data.business, 160),
    };
    try {
      const result = await client.register(payload);
      client.resetCartSession();
      applyNonce(result?.nonce);
      let user = normalizeWooUser(responseUser(result));
      if (!user) {
        // Some Iren REST installations create the account but return only a
        // nonce; read the newly authenticated session instead of losing it.
        user = await refreshSession().catch(() => null);
      }
      if (user) {
        setShopper(user);
        setSession(user.role === 'admin' ? user : null);
      } else if (payload.accountType === 'colleague') {
        user = { role: 'pending', status: 'pending', name: payload.name, username: payload.username, isAuthenticated: true };
        setShopper(user);
      }
      setAuthError('');
      setReloadKey((current) => current + 1);
      await refreshCart().catch(() => {});
      return { ok: true, user, pending: user?.role === 'pending' || (!user && payload.accountType === 'colleague') };
    } catch (error) {
      const message = publicIrenError(error, 'ثبت‌نام انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید.');
      setAuthError(message);
      return { ok: false, message };
    }
  }, [applyNonce, client, refreshCart, refreshSession]);

  const logoutUser = useCallback(async () => {
    try {
      await client.logout();
      client.resetCartSession();
      setShopper(guestShopper);
      setSession(null);
      setAuthError('');
      setReloadKey((current) => current + 1);
      await refreshCart().catch(() => {});
      return { ok: true };
    } catch (error) {
      client.resetCartSession();
      setShopper(guestShopper);
      setSession(null);
      setReloadKey((current) => current + 1);
      const message = errorMessage(error, 'خروج از حساب انجام نشد.');
      setAuthError(message);
      return { ok: false, message };
    }
  }, [client, refreshCart]);

  const loginAdmin = useCallback(async (username, password) => {
    const result = await loginUser(username, password, 'admin');
    return Boolean(result.ok && result.user?.role === 'admin');
  }, [loginUser]);

  const checkoutWoo = useCallback(async (customer = {}, paymentMethod) => {
    const checkoutUrl = safeIrenRedirect(`${config.homeUrl}checkout/`) || `${config.homeUrl}checkout/`;
    setCheckoutBusy(true);
    try {
      // Always use the latest server cart: another user may have bought the
      // last item while this browser was open.
      const currentCart = await client.getCart();
      setRawCart(currentCart);
      const currentCartError = getWooCartErrorMessage(currentCart);
      if (currentCartError) {
        setCartError(currentCartError);
        return { ok: false, message: currentCartError, checkoutUrl };
      }
      if (!currentCart?.items?.length) return { ok: false, message: 'سبد WooCommerce خالی است.', checkoutUrl };
      if (currentCart.items.some((item) => isWooItemOutOfStock(item))) {
        const message = 'موجودی یکی از محصولات تمام شده است. سبد را بازبینی کنید.';
        setCartError(message);
        return { ok: false, message, checkoutUrl };
      }
      const methods = normalizePaymentMethods(currentCart).filter(isWooPaymentMethodAllowed);
      const selectedMethod = typeof paymentMethod === 'object' ? paymentMethod?.id : paymentMethod || methods[0]?.id;
      if (!selectedMethod) return { ok: false, message: 'هیچ روش پرداخت آنلاین فعالی در WooCommerce در دسترس نیست. درگاه را در پنل WooCommerce فعال کنید.', checkoutUrl };
      if (!methods.some((method) => method.id === selectedMethod) || !isWooPaymentMethodAllowed(selectedMethod)) {
        return { ok: false, message: 'این روش پرداخت در پاسخ سبد WooCommerce مجاز نیست یا کارت‌به‌کارت است.', checkoutUrl };
      }
      const billing = addressFrom(customer, shopper);
      const shipping = customer?.shipping ? addressFrom(customer, shopper, true) : { ...billing };
      // ShippingAddressSchema has no email property, even when shipping is
      // copied from billing.
      delete shipping.email;
      const billingError = validateIrenCheckoutAddress(billing);
      const shippingError = validateIrenCheckoutAddress(shipping, { shipping: true });
      if (billingError || shippingError) {
        return { ok: false, message: billingError || shippingError, checkoutUrl };
      }
      // Store API's CheckoutSchema uses these exact request property names.
      const result = await client.checkout({
        billing_address: billing,
        shipping_address: shipping,
        payment_method: selectedMethod,
      });
      const resultError = getWooCartErrorMessage(result);
      if (resultError) return { ok: false, message: resultError, checkoutUrl };
      const paymentStatus = String(result?.payment_result?.payment_status || result?.payment_status || '').toLowerCase();
      if (['failure', 'failed', 'error'].includes(paymentStatus) || ['failed', 'cancelled'].includes(String(result?.status || '').toLowerCase())) {
        const message = 'پرداخت توسط درگاه WooCommerce ناموفق بود یا سفارش ثبت نشد. سبد را بازبینی کنید و دوباره تلاش کنید.';
        setCartError(message);
        await refreshCart().catch(() => {});
        return { ok: false, message, checkoutUrl };
      }
      // Store API returns order data at the top level; payment gateways may
      // instead return a redirect URL. Never invent an order-pay URL without
      // the order id and key required by WooCommerce.
      const orderPayUrl = result?.order_id && result?.order_key
        ? `${checkoutUrl}?order-pay=${encodeURIComponent(result.order_id)}&key=${encodeURIComponent(result.order_key)}`
        : '';
      const redirectUrl = checkoutRedirect(result) || safeIrenRedirect(orderPayUrl);
      const nextCart = result?.cart || result?.cart_response || result?.__experimentalCart;
      if (nextCart) setRawCart(nextCart);
      else await refreshCart().catch(() => {});
      await refreshOrders().catch(() => {});
      const order = mapWooOrder(result?.order || result);
      if (redirectUrl) return { ok: true, redirectUrl, order };
      return { ok: true, order, message: 'سفارش در WooCommerce ثبت شد.' };
    } catch (error) {
      await refreshCart().catch(() => {});
      return { ok: false, message: errorMessage(error, 'تسویه WooCommerce انجام نشد. سبد و موجودی را بازبینی کنید.'), checkoutUrl };
    } finally { setCheckoutBusy(false); }
  }, [client, config.homeUrl, refreshCart, refreshOrders, shopper]);

  const readyValue = {
    ...demo,
    settings,
    products,
    categories: categories.length ? categories : deriveCategories(products),
    cart: cartItems,
    cartCount: cartSummary.count,
    cartTotal: cartSummary.total,
    cartRetailTotal: cartSummary.retailTotal,
    orders: remoteOrders,
    payments: [],
    wooOrdersError: ordersError,
    shopper,
    session,
    supportOwner: shopper.isAuthenticated && shopper.username ? shopper.username : demo.supportOwner,
    isWholesale,
    priceFor,
    retailPriceFor,
    wholesalePriceFor,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    loginAdmin,
    logoutAdmin: logoutUser,
    loginUser,
    registerUser,
    logoutUser,
    requestColleague: (data) => registerUser({ ...data, accountType: 'colleague' }),
    placeOrder: checkoutWoo,
    // Receipt uploads belong to the demo flow only; WooCommerce handles payments.
    submitPaymentReceipt: () => null,
    wooMode: true,
    wooConfig: config,
    wooStatus: catalogStatus,
    wooError: catalogError || cartError || authError,
    wooCheckoutUrl: `${config.homeUrl}checkout/`,
    wooCartUrl: `${config.homeUrl}cart/`,
    wooCartLoading: rawCart === null && !cartError,
    paymentMethods: cartSummary.paymentMethods,
    cartBusy,
    checkoutBusy,
    cartError,
    authError,
    retryWoo,
    refreshCart,
    refreshOrders,
    refreshSession,
    setShopper,
  };

  const fallbackValue = {
    ...demo,
    settings: {
      ...settings,
      wholesaleMinimumInvoice: 0,
      wholesaleEnabled: false,
      colleagueRegistration: false,
    },
    paymentSettings: { ...demo.paymentSettings, enabled: false },
    cart: [],
    cartCount: 0,
    cartTotal: 0,
    cartRetailTotal: 0,
    orders: [],
    payments: [],
    shopper: guestShopper,
    session: null,
    isWholesale: false,
    paymentMethods: [],
    // Keep the production runtime closed even when the remote catalog fails.
    wooMode: true,
    wooRuntime: true,
    wooConfig: config,
    wooStatus: 'error',
    wooError: catalogError || cartError || authError,
    wooOrdersError: ordersError,
    wooCheckoutUrl: safeIrenRedirect(`${config.homeUrl}checkout/`) || `${config.homeUrl}checkout/`,
    wooCartUrl: safeIrenRedirect(`${config.homeUrl}cart/`) || `${config.homeUrl}cart/`,
    wooCartLoading: false,
    useWooDemo: true,
    addToCart: async () => {
      demo.notify('خرید در حالت اتصال ناموفق WooCommerce غیرفعال است', 'error');
      return false;
    },
    updateQuantity: async () => false,
    removeFromCart: async () => false,
    clearCart: async () => true,
    loginAdmin: async () => false,
    loginUser: async () => ({ ok: false, message: 'اتصال به سرور احراز هویت برقرار نیست.' }),
    registerUser: async () => ({ ok: false, message: 'اتصال به سرور ثبت‌نام برقرار نیست.' }),
    requestColleague: async () => ({ ok: false, message: 'اتصال به سرور ثبت‌نام برقرار نیست.' }),
    logoutUser: async () => ({ ok: true }),
    placeOrder: async () => ({ ok: false, message: 'پرداخت در حالت اتصال ناموفق WooCommerce غیرفعال است.' }),
    submitPaymentReceipt: () => null,
    retryWoo,
  };

  return <IrenContext.Provider value={fallback ? fallbackValue : readyValue}>
    <WooStatusNotice status={catalogStatus === 'loading' || (!fallback && rawCart === null && !cartError) ? 'loading' : catalogStatus} error={catalogError || cartError || authError} fallback={fallback} onRetry={retryWoo} />
    {children}
  </IrenContext.Provider>;
}
