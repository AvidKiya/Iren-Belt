import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getIrenPackQuantity, IrenContext, useIren } from './iren-store.jsx';
import {
  createWooClient,
  getWooRuntimeConfig,
  mapWooCart,
  mapWooCategory,
  mapWooProduct,
  mapWooVariation,
  normalizePaymentMethods,
  normalizeWooSettings,
  normalizeWooUser,
  wooMoney,
} from './iren-woo-api.js';

const guestShopper = { role: 'guest', name: 'مهمان', username: '', isAuthenticated: false, status: 'guest' };
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
const errorMessage = (error, fallback = 'اتصال به WooCommerce برقرار نشد.') => error?.message || fallback;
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
  if (accountType === 'customer' && role === 'colleague') return 'این حساب برای ورود کاربران عادی نیست؛ نوع حساب را همکار انتخاب کنید.';
  if (accountType === 'colleague' && role === 'customer') return 'این حساب برای ورود همکاران نیست؛ نوع حساب را کاربر عادی انتخاب کنید.';
  return '';
}

export function addressFrom(customer, shopper, shipping = false) {
  const source = shipping && customer?.shipping ? customer.shipping : customer?.billing || customer || {};
  const fallbackName = customer?.name || shopper?.name || '';
  const nameParts = String(fallbackName === 'مهمان' ? '' : fallbackName).trim().split(/\s+/).filter(Boolean);
  const firstName = source.first_name || source.firstName || nameParts.shift() || '';
  const lastName = source.last_name || source.lastName || nameParts.join(' ') || firstName || ' ';
  const address = {
    first_name: firstName,
    last_name: lastName,
    company: source.company || (!shipping ? shopper?.business : '') || '',
    address_1: source.address_1 || source.address || '',
    address_2: source.address_2 || '',
    city: source.city || '',
    state: source.state || '',
    postcode: source.postcode || source.postal_code || '',
    country: source.country || 'IR',
    phone: source.phone || customer?.phone || shopper?.phone || '',
  };
  // Billing requires email; ShippingAddressSchema deliberately has no email
  // property and removes it during sanitization.
  if (!shipping) address.email = source.email || customer?.email || shopper?.email || '';
  return address;
}

export function variationAttributesForRequest(variation) {
  return (variation?.attributes || []).map((attribute) => {
    if (!attribute || typeof attribute !== 'object') return null;
    const name = firstDefined(attribute.raw_attribute, attribute.attribute, attribute.name, attribute.slug, attribute.taxonomy, '');
    const value = firstDefined(attribute.value, attribute.option, attribute.term, attribute.label);
    if (!name || value === undefined || value === null || value === '') return null;
    return { attribute: String(name), value: String(value) };
  }).filter(Boolean);
}

function checkoutRedirect(result) {
  return result?.redirect_url
    || result?.redirectUrl
    || result?.payment_url
    || result?.payment_result?.redirect_url
    || result?.order?.payment_result?.redirect_url
    || result?.order?.redirect_url
    || '';
}

function WooStatusNotice({ status, error, fallback, onRetry }) {
  if (status === 'loading' && !fallback) {
    return <div className="nx-container iren-woo-notice" role="status">در حال بارگذاری محصولات و سبد از WooCommerce…</div>;
  }
  if (!error) return null;
  return <div className="nx-container iren-woo-notice nx-form-error" role="alert">
    <span>{error}{fallback ? ' نسخهٔ نمایشی محلی به‌صورت خودکار فعال شد.' : ''}</span>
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
  const [authError, setAuthError] = useState('');
  const [shopper, setShopper] = useState(guestShopper);
  const [session, setSession] = useState(null);
  const [cartBusy, setCartBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const initialSessionRef = useRef(false);

  const applyNonce = useCallback((value) => {
    if (value) client.irenNonce = value;
  }, [client]);

  const refreshCart = useCallback(async () => {
    const data = await client.getCart();
    setRawCart(data);
    setCartError('');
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
        setCartError('');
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
        setAuthError(errorMessage(meResult.reason, 'وضعیت حساب کاربری بارگذاری نشد.'));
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
    const amount = Number(quantity) || packQuantity;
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
    if (product.inStock === false || selectedVariation?.inStock === false) {
      demo.notify('این محصول در حال حاضر ناموجود است', 'error');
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
    if (quantity < 1) return false;
    const item = cartItems.find((entry) => entry.key === key);
    const packQuantity = getIrenPackQuantity(item?.product);
    if (packQuantity > 1 && (quantity < packQuantity || quantity % packQuantity !== 0)) {
      demo.notify(`تعداد ${item?.product?.name || 'این محصول'} باید مضرب پک ${packQuantity} عددی باشد`, 'error');
      return false;
    }
    return mutateCart(() => client.updateCartItem({ key, quantity }), 'سبد WooCommerce به‌روزرسانی شد');
  }, [cartItems, client, demo.notify, mutateCart]);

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
    try {
      const result = await client.login({ username: String(username || '').trim(), password, accountType });
      client.resetCartSession();
      applyNonce(result?.nonce);
      let user = normalizeWooUser(responseUser(result));
      if (!user) {
        // Some Iren REST installations authenticate the cookie and return only
        // a nonce, so read the session before declaring login failed.
        user = await refreshSession().catch(() => null);
      }
      if (!user) return { ok: false, message: 'پاسخ ورود معتبر نیست.' };
      const mismatch = roleMismatch(accountType, user.role);
      if (mismatch) return { ok: false, message: mismatch };
      setShopper(user);
      setSession(user.role === 'admin' ? user : null);
      setAuthError('');
      // Store API prices can be filtered by the logged-in colleague role.
      setReloadKey((current) => current + 1);
      await refreshCart().catch(() => {});
      return { ok: true, user, pending: user.role === 'pending' };
    } catch (error) {
      const message = errorMessage(error, 'ورود انجام نشد.');
      setAuthError(message);
      return { ok: false, message };
    }
  }, [applyNonce, client, refreshCart, refreshSession]);

  const registerUser = useCallback(async (data) => {
    if (data.password !== data.confirmPassword) return { ok: false, message: 'تکرار گذرواژه یکسان نیست.' };
    try {
      const result = await client.register({
        name: String(data.name || '').trim(),
        username: String(data.username || '').trim(),
        email: String(data.email || '').trim().toLowerCase(),
        phone: data.phone || '',
        password: data.password,
        accountType: data.accountType || 'customer',
        business: data.business || '',
      });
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
      } else if (data.accountType === 'colleague') {
        user = { role: 'pending', status: 'pending', name: data.name, username: data.username, isAuthenticated: true };
        setShopper(user);
      }
      setAuthError('');
      setReloadKey((current) => current + 1);
      await refreshCart().catch(() => {});
      return { ok: true, user, pending: user?.role === 'pending' || (!user && data.accountType === 'colleague') };
    } catch (error) {
      const message = errorMessage(error, 'ثبت‌نام انجام نشد.');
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
    const checkoutUrl = `${config.homeUrl}checkout/`;
    if (rawCart && !cartItems.length) return { ok: false, message: 'سبد WooCommerce خالی است.', checkoutUrl };
    setCheckoutBusy(true);
    try {
      let currentCart = rawCart;
      // Refresh before checkout when the initial cart/session request has not
      // completed, so payment methods and both session headers are current.
      if (!currentCart || (!client.nonce && !client.cartToken)) {
        currentCart = await client.getCart();
        setRawCart(currentCart);
      }
      if (!currentCart?.items?.length) return { ok: false, message: 'سبد WooCommerce خالی است.', checkoutUrl };
      const methods = normalizePaymentMethods(currentCart);
      const selectedMethod = typeof paymentMethod === 'object' ? paymentMethod?.id : paymentMethod || methods[0]?.id;
      if (!selectedMethod) return { ok: false, message: 'هیچ روش پرداخت فعالی در WooCommerce در دسترس نیست. روش پرداخت را در پنل WooCommerce فعال کنید یا از تسویه ووکامرس استفاده کنید.', checkoutUrl };
      if (!methods.some((method) => method.id === selectedMethod)) return { ok: false, message: 'روش پرداخت انتخاب‌شده در پاسخ سبد WooCommerce موجود نیست.', checkoutUrl };
      const billing = addressFrom(customer, shopper);
      const shipping = customer?.shipping ? addressFrom(customer, shopper, true) : { ...billing };
      // ShippingAddressSchema has no email property, even when shipping is
      // copied from billing.
      delete shipping.email;
      const result = await client.checkout({ billing, shipping, payment_method: selectedMethod });
      // Store API returns order data at the top level; payment gateways may
      // instead return a redirect URL. Never invent an order-pay URL without
      // the order id and key required by WooCommerce.
      const redirectUrl = checkoutRedirect(result)
        || (result?.order_id && result?.order_key
          ? `${checkoutUrl}?order-pay=${encodeURIComponent(result.order_id)}&key=${encodeURIComponent(result.order_key)}`
          : '');
      const nextCart = result?.cart || result?.cart_response;
      if (nextCart) setRawCart(nextCart);
      else await refreshCart().catch(() => {});
      if (redirectUrl) return { ok: true, redirectUrl, result };
      return { ok: true, order: result?.order || result, message: 'سفارش در WooCommerce ثبت شد.', result };
    } catch (error) {
      return { ok: false, message: errorMessage(error, 'تسویه WooCommerce انجام نشد.'), checkoutUrl };
    } finally { setCheckoutBusy(false); }
  }, [cartItems, client, config.homeUrl, rawCart, refreshCart, shopper]);

  const readyValue = {
    ...demo,
    settings,
    products,
    categories: categories.length ? categories : deriveCategories(products),
    cart: cartItems,
    cartCount: cartSummary.count,
    cartTotal: cartSummary.total,
    cartRetailTotal: cartSummary.retailTotal,
    orders: [],
    payments: [],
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
    refreshSession,
    setShopper,
  };

  const fallbackValue = {
    ...demo,
    settings: {
      ...settings,
      wholesaleMinimumInvoice: demo.settings.wholesaleMinimumInvoice,
      wholesaleEnabled: demo.settings.wholesaleEnabled,
      colleagueRegistration: demo.settings.colleagueRegistration,
    },
    wooMode: false,
    wooConfig: config,
    wooStatus: 'error',
    wooError: catalogError,
    wooCheckoutUrl: `${config.homeUrl}checkout/`,
    wooCartUrl: `${config.homeUrl}cart/`,
    wooCartLoading: false,
    useWooDemo: true,
    retryWoo,
  };

  return <IrenContext.Provider value={fallback ? fallbackValue : readyValue}>
    <WooStatusNotice status={catalogStatus === 'loading' || (!fallback && rawCart === null && !cartError) ? 'loading' : catalogStatus} error={catalogError || cartError || authError} fallback={fallback} onRetry={retryWoo} />
    {children}
  </IrenContext.Provider>;
}
