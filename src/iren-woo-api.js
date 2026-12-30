const hasWindow = typeof window !== 'undefined';
const defaultLocation = () => (hasWindow ? window.location : { pathname: '/', origin: 'http://localhost' });
const trimTrailingSlash = (value) => String(value || '').replace(/\/+$/, '');
const withTrailingSlash = (value) => `${trimTrailingSlash(value)}/`;

function absoluteUrl(value, base) {
  if (value === undefined || value === null || value === '') return '';
  try {
    const url = new URL(value, base);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

/** Return the React app's public base, including a trailing slash. */
export function getIrenAppBase(location = defaultLocation()) {
  const pathname = location?.pathname || '/';
  const match = pathname.match(/^(.*\/iren-store)(?:\/|$)/i);
  return match ? `${match[1]}/` : '/';
}

/**
 * The folder that physically holds index.html.
 *
 * A deep link such as "/product/classic-brown" must not be mistaken for the
 * install folder, so the first path segment is compared with the known routes.
 */
const IREN_ROUTE_SEGMENTS = [
  'shop', 'product', 'cart', 'checkout', 'support', 'login', 'register',
  'my-account', 'colleague-request', 'payment', 'admin', 'index.html',
];

/** Mount folder of the storefront, used for assets, router base and canonical URL. */
export function getIrenMountBase(location = defaultLocation()) {
  const pathname = location?.pathname || '/';
  const match = pathname.match(/^(.*\/iren-store)(?:\/|$)/i);
  if (match) return `${match[1]}/`;
  const first = (pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
  if (!first) return '/';
  if (IREN_ROUTE_SEGMENTS.includes(first)) return '/';
  if (/\.[a-z0-9]+$/i.test(first)) return '/';
  return `/${first}/`;
}

/** BrowserRouter basename for both /iren-store/ and WordPress subdirectories. */
export function getIrenAppBasename(location = defaultLocation()) {
  const base = getIrenMountBase(location);
  return base === '/' ? '/' : trimTrailingSlash(base);
}

/** Prefix only local /images assets; WooCommerce image URLs remain untouched. */
export function irenAsset(path, location = defaultLocation()) {
  const value = String(path || '').trim();
  if (/^(?:javascript|vbscript):/i.test(value)) return '';
  if (/^(?:https?:)?\/\//i.test(value) || /^(?:data|blob):/i.test(value)) return value;
  const match = value.match(/^\/?images\/(.*)$/i);
  return match ? `${getIrenMountBase(location)}images/${match[1]}` : value;
}

export function safeIrenExternalUrl(value) {
  const raw = String(value || '').trim();
  if (!raw || !/^(?:https?:)?\/\//i.test(raw)) return '';
  try {
    const url = new URL(raw, hasWindow ? window.location.origin : 'http://localhost');
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

/**
 * Read injected settings first, then infer a WordPress installation from /iren-store/.
 * The React directory is removed to find the WordPress home (for example
 * /~kiyaco24/iren-store/ -> https://host/~kiyaco24/).
 */
export function getWooRuntimeConfig(location = defaultLocation(), injected) {
  const loc = location || defaultLocation();
  const supplied = injected !== undefined ? injected : (hasWindow ? window.IREN_WOO : null);
  const appBase = getIrenAppBase(loc);
  const isAppPath = appBase !== '/';
  const wordpressBase = isAppPath ? appBase.replace(/iren-store\/$/i, '') : '/';
  const origin = loc.origin || (hasWindow ? window.location.origin : 'http://localhost');
  const browserWpNonce = hasWindow ? window.wpApiSettings?.nonce || '' : '';
  const inferredHome = new URL(wordpressBase, origin).href;
  const homeUrl = withTrailingSlash(absoluteUrl(supplied?.homeUrl, origin) || inferredHome);
  const storeApi = trimTrailingSlash(absoluteUrl(supplied?.storeApi, homeUrl) || `${homeUrl}wp-json/wc/store/v1`);
  const irenApi = trimTrailingSlash(absoluteUrl(supplied?.irenApi, homeUrl) || `${homeUrl}wp-json/iren/v1`);
  const adminUrl = absoluteUrl(supplied?.adminUrl, homeUrl) || `${homeUrl}wp-admin/`;
  const siteUrl = withTrailingSlash(absoluteUrl(supplied?.siteUrl || supplied?.appUrl, origin) || `${origin}${appBase}`);
  return {
    enabled: Boolean(supplied) || isAppPath,
    explicit: Boolean(supplied),
    storeApi,
    irenApi,
    homeUrl,
    adminUrl,
    siteUrl,
    // The optional irenNonce/wpNonce fields let a host supply the WordPress REST
    // nonce separately when it differs from the WooCommerce Store API nonce.
    nonce: supplied?.nonce || supplied?.storeNonce || '',
    irenNonce: supplied?.irenNonce || supplied?.wpNonce || browserWpNonce || supplied?.nonce || '',
    appBase,
  };
}

function firstDefined(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '');
}

/**
 * Return the first value that is not null/undefined. Unlike firstDefined an
 * empty string is a valid result, so `String(firstText(a, b))` never turns a
 * missing field into the literal string "undefined".
 */
function firstText(...values) {
  const found = values.find((value) => value !== undefined && value !== null);
  return found === undefined ? '' : found;
}

export function toIrenNumber(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const normalized = String(value)
    .replace(/[۰-۹]/g, (digit) => String(persianDigits.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(arabicDigits.indexOf(digit)))
    .replace(/[٬,\s]/g, '')
    .replace(/[٫،]/g, '.');
  const match = normalized.match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

/**
 * Store API money is expressed in the smallest currency unit. For this shop
 * minor_unit=0, so a value such as "890000" is already 890000 TOMAN.
 * Accept both older and current Store API field names.
 */
export function wooMoney(value) {
  if (value && typeof value === 'object') {
    const prices = value.prices && typeof value.prices === 'object' ? value.prices : value;
    value = firstDefined(
      prices?.price,
      prices?.total_price,
      prices?.line_total,
      prices?.total,
      prices?.line_subtotal,
      prices?.subtotal,
      prices?.total_items,
      prices?.regular_price,
      prices?.sale_price,
      prices?.raw_price,
      value.price,
      value.regular_price,
      value.sale_price,
      value.raw_price,
    );
  }
  return Math.round(toIrenNumber(value));
}

const htmlEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decodeEntities(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    if (entity[0] === '#') {
      const hex = entity[1]?.toLowerCase() === 'x';
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return htmlEntities[entity.toLowerCase()] ?? match;
  });
}

/** Convert rich product HTML to safe plain text for the existing React templates. */
export function sanitizeHtml(value) {
  let text = String(value ?? '');
  text = text
    .replace(/<(script|style|iframe|object|embed|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, ' ');
  return decodeEntities(text).replace(/\s+/g, ' ').trim();
}

function attributeValues(attribute) {
  if (!attribute) return [];
  const raw = firstDefined(attribute.terms, attribute.options, attribute.option, attribute.value, attribute.term, []);
  const values = Array.isArray(raw) ? raw : [raw];
  return values.flatMap((term) => {
    if (term && typeof term === 'object') return [firstDefined(term.name, term.label, term.option, term.value, term.term, term.slug)];
    return [term];
  }).map(sanitizeHtml).filter(Boolean);
}

function isColorAttribute(attribute) {
  const name = String(firstText(
    attribute?.raw_attribute,
    attribute?.attribute,
    attribute?.name,
    attribute?.slug,
    attribute?.taxonomy,
    attribute?.attribute_name,
  )).toLowerCase().replace(/^attribute_/, '');
  return name === 'رنگ' || ['color', 'colour', 'pa_color', 'pa_colour', 'pa_rang'].includes(name);
}

function colorsFromAttributes(attributes) {
  return (attributes || []).filter(isColorAttribute).flatMap(attributeValues);
}

/** Preserve raw Store API variation values while exposing human-readable labels. */
function normalizeVariationAttributes(attributes, product = {}) {
  return (Array.isArray(attributes) ? attributes : []).map((attribute) => {
    if (!attribute || typeof attribute !== 'object') return attribute;
    const displayName = String(
      attribute.raw_attribute || attribute.attribute || attribute.name || attribute.slug || attribute.taxonomy || '',
    );
    const productAttribute = (product?.attributes || []).find((candidate) => {
      const names = [candidate?.name, candidate?.taxonomy, candidate?.slug].filter(Boolean);
      if (candidate?.name) names.push(`attribute_${candidate.name}`);
      if (candidate?.taxonomy) names.push(`attribute_${candidate.taxonomy}`);
      return [displayName, attribute?.name, attribute?.raw_attribute, attribute?.attribute]
        .filter(Boolean)
        .some((name) => names.includes(name));
    });
    const rawAttributeValue = [attribute.value, attribute.option, attribute.slug, attribute.term]
      .find((value) => value !== undefined && value !== null && value !== '');
    const rawValue = String(rawAttributeValue ?? '');
    const term = rawValue
      ? (productAttribute?.terms || []).find((entry) => [entry?.slug, entry?.name, String(entry?.id || '')].includes(rawValue))
      : null;
    const displayValue = term?.name || rawValue;
    const rawAttribute = attribute.raw_attribute
      || (String(attribute.attribute || '').startsWith('attribute_') ? attribute.attribute : '')
      || (productAttribute?.taxonomy ? `attribute_${productAttribute.taxonomy}` : displayName);
    const isTaxonomy = Boolean(productAttribute?.taxonomy) || String(rawAttribute).startsWith('attribute_pa_');
    return {
      ...attribute,
      raw_attribute: rawAttribute,
      attribute: displayName,
      name: displayName,
      option: displayValue,
      // Taxonomy values are slugs; custom variation options are stored as
      // their display value rather than an arbitrary slug.
      value: isTaxonomy ? rawValue : (term?.name || rawValue),
      slug: rawValue,
    };
  });
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function imageSources(images) {
  return (images || []).map((image) => typeof image === 'string' ? image : image?.src || image?.url).filter(Boolean);
}

function stockIsAvailable(item) {
  const unavailable = [item?.is_in_stock, item?.inStock, item?.in_stock, item?.is_purchasable]
    .some((value) => value === false || value === 0 || value === '0' || value === 'false');
  if (unavailable) return false;
  const status = String(item?.stock_status || item?.stock_availability?.class || item?.stock_availability?.status || '').toLowerCase();
  return !['outofstock', 'out_of_stock', 'out-of-stock'].includes(status);
}

function hasStockData(item) {
  return ['is_in_stock', 'in_stock', 'inStock', 'is_purchasable', 'stock_status', 'stock_quantity', 'stockQuantity'].some((key) => item?.[key] !== undefined)
    || Boolean(item?.stock_availability);
}

export function getWooStockQuantity(item) {
  const value = firstDefined(item?.stock_quantity, item?.stockQuantity, item?.stock?.quantity, item?.stock?.stock_quantity);
  if (value === undefined || value === null || value === '') return null;
  const quantity = Number(value);
  return Number.isFinite(quantity) && quantity >= 0 ? quantity : null;
}

export function isWooItemOutOfStock(item, fallback = null) {
  const source = hasStockData(item) ? item : fallback;
  const quantity = firstDefined(getWooStockQuantity(item), getWooStockQuantity(fallback));
  return !stockIsAvailable(source) || quantity === 0;
}

function collectWooCartErrors(raw) {
  const messages = [];
  const codes = [];
  const visit = (value) => {
    if (value === undefined || value === null || value === '') return;
    if (typeof value === 'string' || typeof value === 'number') {
      messages.push(String(value));
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (typeof value !== 'object') return;
    const code = firstDefined(value.code, value.error_code, value.data?.code);
    const message = firstDefined(value.message, value.error_message, value.data?.message, value.error?.message);
    if (code !== undefined) codes.push(String(code));
    if (message !== undefined) messages.push(String(message));
    else if (!code) Object.values(value).forEach(visit);
    else if (value.data && typeof value.data === 'object') visit(value.data);
  };
  visit(raw);
  return { messages, codes };
}

function cartErrorSource(cart) {
  const source = cart?.cart && typeof cart.cart === 'object' ? cart.cart : cart;
  return firstDefined(source?.errors, source?.cart_errors, cart?.errors, []);
}

export function getWooCartErrors(cart) {
  return collectWooCartErrors(cartErrorSource(cart)).messages;
}

export function getWooCartErrorMessage(cart) {
  const { messages, codes } = collectWooCartErrors(cartErrorSource(cart));
  if (!messages.length && !codes.length) return '';
  const searchable = `${messages.join(' ')} ${codes.join(' ')}`;
  if (/stock|inventory|quantity|out.of.stock|موجودی|تعداد/i.test(searchable)) {
    return 'موجودی یکی از محصولات تغییر کرده یا کافی نیست. سبد خرید را بازبینی کنید.';
  }
  return sanitizeHtml(messages.join(' ')).slice(0, 240) || 'سبد خرید توسط WooCommerce پذیرفته نشد.';
}

function metaValue(product, keys) {
  const wanted = keys.map((key) => key.toLowerCase());
  const meta = Array.isArray(product?.meta_data)
    ? product.meta_data
    : (Array.isArray(product?.meta) ? product.meta : []);
  const entry = meta.find((item) => wanted.includes(String(item?.key || item?.meta_key || '').toLowerCase()));
  if (entry) return entry.value ?? entry.meta_value;
  if (product?.meta && typeof product.meta === 'object' && !Array.isArray(product.meta)) {
    const key = Object.keys(product.meta).find((candidate) => wanted.includes(candidate.toLowerCase()));
    if (key) return product.meta[key];
  }
  const directKey = Object.keys(product || {}).find((key) => wanted.includes(key.toLowerCase())
    && product[key] !== undefined && product[key] !== null && product[key] !== '');
  return directKey ? product[directKey] : undefined;
}

function retailPriceFrom(source, fallback = 0) {
  const prices = source?.prices && typeof source.prices === 'object' ? source.prices : source;
  const salePrice = source?.on_sale === false ? 0 : wooMoney(firstDefined(prices?.sale_price, source?.sale_price));
  const regularPrice = wooMoney(firstDefined(prices?.regular_price, source?.regular_price));
  const currentPrice = wooMoney(firstDefined(prices?.price, source?.price, fallback));
  // A sale price is the normal retail price; regular_price is also the
  // non-wholesale price when the Iren plugin filters the current price.
  return salePrice > 0 ? salePrice : regularPrice || currentPrice || salePrice;
}

export function mapWooCategory(category) {
  return {
    id: Number(category?.id) || 0,
    slug: sanitizeHtml(String(category?.slug || category?.name || '')).toLowerCase(),
    name: sanitizeHtml(category?.name) || 'دسته‌بندی',
    count: toIrenNumber(category?.count),
    description: sanitizeHtml(category?.description),
    image: typeof category?.image === 'string' ? category.image : category?.image?.src || category?.image?.url || '',
  };
}

/** Map the public Iren settings response without discarding demo-only defaults. */
export function normalizeWooSettings(settings) {
  const source = settings?.settings && typeof settings.settings === 'object' ? settings.settings : settings;
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {};
  const result = {};
  // The deployed Iren endpoint uses camelCase, while the checked-in WordPress
  // settings use their native snake_case option names. Accept both so a host
  // can expose either representation without changing the React storefront.
  const textKeys = {
    siteName: ['siteName', 'site_name'],
    tagline: ['tagline', 'site_tagline'],
    announcement: ['announcement'],
    phone: ['phone'], whatsapp: ['whatsapp'], email: ['email'], address: ['address'],
    instagram: ['instagram'], telegram: ['telegram'],
    supportPhone: ['supportPhone', 'support_phone'],
    supportWhatsApp: ['supportWhatsApp', 'support_whatsapp'],
    rubika: ['rubika'], logoImage: ['logoImage', 'logo_image'],
    heroImage: ['heroImage', 'hero_image'], heroTitle: ['heroTitle', 'hero_title'],
    heroText: ['heroText', 'hero_text'], footerText: ['footerText', 'footer_text'],
    shippingNote: ['shippingNote', 'shipping_note'], returnNote: ['returnNote', 'return_note'],
    seoDescription: ['seoDescription', 'seo_description'],
    wholesaleNotice: ['wholesaleNotice', 'wholesale_notice'],
  };
  Object.entries(textKeys).forEach(([key, names]) => {
    const sourceKey = names.find((name) => Object.prototype.hasOwnProperty.call(source, name));
    if (sourceKey) result[key] = sanitizeHtml(source[sourceKey]);
  });
  const booleanKeys = {
    wholesaleEnabled: ['wholesaleEnabled', 'wholesale_enabled'],
    colleagueRegistration: ['colleagueRegistration', 'colleague_registration'],
  };
  Object.entries(booleanKeys).forEach(([key, names]) => {
    const sourceKey = names.find((name) => Object.prototype.hasOwnProperty.call(source, name));
    if (!sourceKey) return;
    const value = source[sourceKey];
    result[key] = value === true || value === 1 || value === '1' || value === 'true';
  });
  const numberKeys = {
    wholesaleMinQuantity: ['wholesaleMinQuantity', 'wholesale_min_quantity'],
    wholesaleMinimumInvoice: ['wholesaleMinimumInvoice', 'wholesale_minimum_invoice'],
  };
  Object.entries(numberKeys).forEach(([key, names]) => {
    const sourceKey = names.find((name) => Object.prototype.hasOwnProperty.call(source, name));
    if (sourceKey) result[key] = toIrenNumber(source[sourceKey]);
  });
  return result;
}

export function mapWooVariation(variation, product = {}) {
  const source = variation && typeof variation === 'object' ? variation : { id: variation };
  const sourcePrice = firstDefined(source?.prices?.price, source?.price);
  const price = wooMoney(firstDefined(sourcePrice, product?.prices?.price, product?.price));
  const regularPrice = wooMoney(firstDefined(
    source?.prices?.regular_price,
    source?.regular_price,
    product?.prices?.regular_price,
    product?.regular_price,
    product?.regularPrice,
    price,
  ));
  const productRetailPrice = wooMoney(firstDefined(product?.retailPrice, retailPriceFrom(product, price)));
  const retailPrice = wooMoney(firstDefined(source?.retailPrice, retailPriceFrom(source, productRetailPrice)));
  const images = imageSources(source?.images || (source?.image ? [source.image] : []));
  const productImages = imageSources(product?.images || product?.gallery || (product?.image ? [product.image] : []));
  const wholesalePrice = wooMoney(firstDefined(
    source?.wholesalePrice,
    source?.wholesale_price,
    metaValue(source, ['wholesale_price', '_wholesale_price', 'iren_wholesale_price', '_iren_wholesale_price']),
    sourcePrice !== undefined ? price : undefined,
    product?.wholesalePrice,
    product?.wholesale_price,
    metaValue(product, ['wholesale_price', '_wholesale_price', 'iren_wholesale_price', '_iren_wholesale_price']),
    price,
  ));
  const attributes = normalizeVariationAttributes(source?.attributes, product);
  const stockQuantity = firstDefined(getWooStockQuantity(source), getWooStockQuantity(product));
  const inStock = !isWooItemOutOfStock(source, product);
  return {
    id: Number(source?.id) || 0,
    parent: Number(source?.parent || product?.id || product?.parent) || 0,
    type: source?.type || 'variation',
    color: colorsFromAttributes(attributes)[0] || sanitizeHtml(source?.color || ''),
    price,
    regularPrice,
    retailPrice,
    wholesalePrice: wholesalePrice || price,
    inStock,
    stockQuantity,
    manageStock: Boolean(firstDefined(source?.manage_stock, product?.manage_stock, false)),
    stockStatus: String(firstText(source?.stock_status, product?.stock_status)),
    image: images[0] || productImages[0] || '',
    attributes,
    meta_data: source?.meta_data || [],
    prices: source?.prices || {},
  };
}

/** Map a Store API product to the shape consumed by the existing React components. */
export function mapWooProduct(product) {
  const id = Number(product?.id) || 0;
  const categories = (product?.categories || []).map((category) => typeof category === 'object' ? category : { name: category, slug: category });
  const categorySlugs = categories.map((category) => sanitizeHtml(String(category.slug || category.name || '')).toLowerCase()).filter(Boolean);
  const rawVariations = Array.isArray(product?.variations) ? product.variations : [];
  const variations = rawVariations.filter((variation) => variation !== null && variation !== undefined && variation !== '').map((variation) => mapWooVariation(variation, product));
  const variationIds = unique(rawVariations.map((variation) => Number(typeof variation === 'object' ? variation?.id : variation)).filter(Boolean));
  const images = imageSources(product?.images || (product?.image ? [product.image] : []));
  const price = wooMoney(firstDefined(product?.prices?.price, product?.price, product?.regular_price, product?.sale_price));
  const regularPrice = wooMoney(firstDefined(product?.prices?.regular_price, product?.regular_price, price));
  const retailPrice = retailPriceFrom(product, price);
  const wholesalePrice = wooMoney(firstDefined(
    product?.wholesalePrice,
    product?.wholesale_price,
    metaValue(product, ['wholesale_price', '_wholesale_price', 'iren_wholesale_price', '_iren_wholesale_price']),
    price,
  ));
  const hasVariationOptions = Boolean(
    rawVariations.length
    || product?.has_options
    || (product?.attributes || []).some((attribute) => attribute?.has_variations),
  );
  const colors = hasVariationOptions
    ? unique([...colorsFromAttributes(product?.attributes), ...variations.map((variation) => variation.color)])
    : [];
  const genderAttribute = (product?.attributes || []).find((attribute) => /جنس|gender/i.test(String(attribute?.name || attribute?.slug || attribute?.taxonomy || '')));
  const genderValue = attributeValues(genderAttribute)[0] || '';
  const gender = /مرد|men/i.test(genderValue) ? 'men' : /زن|women/i.test(genderValue) ? 'women' : 'unisex';
  const packAttribute = (product?.attributes || []).find((attribute) => /پک|pack/i.test(String(attribute?.name || attribute?.slug || attribute?.taxonomy || '')));
  const packQuantity = Math.max(1, Math.floor(toIrenNumber(firstDefined(
    metaValue(product, ['pack_quantity', 'packQuantity', 'iren_pack_quantity', '_iren_pack_quantity']),
    attributeValues(packAttribute)[0],
  )) || 1));
  const stockQuantity = getWooStockQuantity(product);
  const inStock = !isWooItemOutOfStock(product);
  return {
    id,
    slug: String(product?.slug || `product-${id}`),
    code: sanitizeHtml(product?.sku) || `IB-${id}`,
    name: sanitizeHtml(product?.name) || `محصول ${id}`,
    category: categorySlugs[0] || '',
    categories: categories.map((category) => sanitizeHtml(category.name)).filter(Boolean),
    categorySlugs,
    categoryDetails: categories.map(mapWooCategory),
    price,
    regularPrice,
    retailPrice,
    wholesalePrice: wholesalePrice || price,
    inStock,
    stockQuantity,
    manageStock: Boolean(product?.manage_stock),
    stockStatus: String(product?.stock_status || ''),
    badge: sanitizeHtml(firstDefined(product?.badge, metaValue(product, ['badge', '_iren_product_badge', 'iren_product_badge']), '')),
    featured: product?.featured === true || product?.featured === 1 || product?.featured === 'true' || product?.is_featured === true,
    image: images[0] || '',
    gallery: images,
    colors,
    description: sanitizeHtml(firstDefined(product?.description, product?.short_description, '')),
    attributes: product?.attributes || [],
    meta_data: product?.meta_data || [],
    prices: product?.prices || {},
    type: product?.type || 'simple',
    parent: Number(product?.parent) || 0,
    permalink: product?.permalink || '',
    variations,
    variationIds,
    hasOptions: hasVariationOptions,
    gender,
    packQuantity,
  };
}

function cartColor(item) {
  const attributes = [
    ...(Array.isArray(item?.attributes) ? item.attributes : []),
    ...(Array.isArray(item?.variation) ? item.variation : []),
  ];
  return colorsFromAttributes(attributes)[0] || sanitizeHtml(item?.variant || item?.color || '');
}

const paymentLabels = {
  bacs: 'انتقال بانکی',
  cheque: 'پرداخت با چک',
  cod: 'پرداخت در محل',
  zarinpal: 'زرین‌پال',
  idpay: 'آی‌دی‌پی',
  payping: 'پی‌پینگ',
  zarinpal_pro: 'زرین‌پال',
  woocommerce_payments: 'پرداخت امن WooCommerce',
  stripe: 'Stripe',
};

const manualPaymentIds = new Set(['bacs', 'cheque', 'card_to_card', 'card-to-card', 'cardtocard', 'manual', 'demo', 'iren_card_to_card']);

export function isWooPaymentMethodAllowed(method) {
  const id = String(typeof method === 'string' ? method : firstText(method?.id, method?.code, method?.gateway_id)).trim().toLowerCase();
  const title = sanitizeHtml(typeof method === 'object' ? firstDefined(method?.title, method?.label, method?.name, '') : method);
  return /^[a-z0-9][a-z0-9_-]*$/.test(id) && !manualPaymentIds.has(id)
    && !/کارت.?به.?کارت|رسید|نمایشی|تستی|manual|demo/i.test(title);
}

export function normalizePaymentMethods(raw) {
  const source = raw?.payment_methods ?? raw?.available_payment_gateways ?? raw;
  let list;
  if (Array.isArray(source)) list = source;
  else if (source && typeof source === 'object') {
    if (source.id || source.code || source.gateway_id) list = [source];
    else list = Object.entries(source).map(([id, method]) => {
      if (typeof method === 'string') return { id, title: method };
      return { ...(method || {}), id: method?.id || id };
    });
  } else list = [];
  return list.map((method) => {
    const id = String(typeof method === 'string' || typeof method === 'number'
      ? method
      : firstText(method?.id, method?.code, method?.gateway_id)).trim();
    if (!id) return null;
    const configuredTitle = raw?.payment_method_titles?.[id];
    const label = paymentLabels[String(id).toLowerCase()];
    const title = sanitizeHtml(typeof method === 'object'
      ? firstDefined(method?.title, method?.label, method?.name, configuredTitle, label, id)
      : configuredTitle || label || id) || id;
    return {
      id,
      title,
      description: sanitizeHtml(typeof method === 'object' ? method?.description : ''),
    };
  }).filter((method) => method && isWooPaymentMethodAllowed(method));
}

/** Map cart response items and totals without losing the existing cart shape. */
export function mapWooCart(cart, products = []) {
  const rawItems = Array.isArray(cart?.items) ? cart.items : [];
  const items = rawItems.map((item, index) => {
    const itemId = Number(item?.id) || 0;
    const explicitProductId = Number(firstDefined(
      item?.product_id,
      item?.parent_id,
      typeof item?.parent === 'object' ? item?.parent?.id : item?.parent,
    )) || 0;
    const explicitVariationId = Number(firstDefined(
      item?.variation_id,
      item?.variation?.id,
      Array.isArray(item?.variation) ? item.variation.find((entry) => entry?.variation_id)?.variation_id : null,
    )) || 0;
    const directProduct = itemId ? products.find((entry) => entry.id === itemId) : null;
    const variationId = explicitVariationId || (String(item?.type || '').toLowerCase() === 'variation' && !directProduct ? itemId : 0);
    let product = products.find((entry) => entry.id === explicitProductId);
    if (!product && variationId) {
      product = products.find((entry) => entry.variationIds?.includes(variationId)
        || entry.variations?.some((variation) => variation.id === variationId));
    }
    if (!product && directProduct) product = directProduct;
    const fallbackProductId = explicitProductId || product?.id || itemId;
    const fallbackProduct = mapWooProduct({
      ...item,
      id: fallbackProductId,
      parent: explicitProductId || product?.id || 0,
      slug: item?.slug || String(item?.permalink || '').split('?')[0].split('/').filter(Boolean).pop(),
      name: item?.name,
      sku: item?.sku,
      images: item?.images,
      price: item?.prices?.price ?? item?.price,
    });
    product = product || fallbackProduct;
    const rawVariant = cartColor(item);
    const variation = product?.variations?.find((entry) => entry.id === variationId)
      || product?.variations?.find((entry) => rawVariant && entry.color === rawVariant)
      || null;
    const variant = variation?.color || rawVariant;
    const quantity = Math.max(1, toIrenNumber(item?.quantity) || 1);
    const price = wooMoney(firstDefined(item?.prices?.price, item?.price, variation?.price, product?.price));
    const retailPrice = wooMoney(firstDefined(
      item?.prices?.sale_price && wooMoney(item.prices.sale_price) > 0 ? item.prices.sale_price : null,
      item?.prices?.regular_price,
      item?.regular_price,
      variation?.retailPrice,
      variation?.regularPrice,
      product?.retailPrice,
      product?.regularPrice,
      price,
    ));
    const lineTotal = wooMoney(firstDefined(
      item?.totals?.line_total,
      item?.totals?.total,
      item?.totals?.line_subtotal,
      item?.totals?.subtotal,
      price * quantity,
    ));
    const stockQuantity = firstDefined(getWooStockQuantity(item), variation?.stockQuantity, product?.stockQuantity);
    const inStock = stockIsAvailable(item)
      && !isWooItemOutOfStock(variation || product, product)
      && stockQuantity !== 0;
    return {
      key: String(item?.key || `${fallbackProductId}-${variationId || 'default'}-${index}`),
      productId: product.id || fallbackProductId,
      variationId: variation?.id || variationId || null,
      variant: variant || variation?.color || '',
      quantity,
      unitPrice: price,
      product,
      variation,
      price,
      retailPrice,
      wholesalePrice: price,
      lineTotal,
      inStock,
      stockQuantity,
    };
  });
  const count = toIrenNumber(firstDefined(cart?.items_count, items.reduce((sum, item) => sum + item.quantity, 0)));
  const total = wooMoney(firstDefined(
    cart?.totals?.total_price,
    cart?.totals?.total,
    cart?.totals?.total_items,
    items.reduce((sum, item) => sum + item.lineTotal, 0),
  ));
  const subtotal = wooMoney(firstDefined(
    cart?.totals?.total_items,
    items.reduce((sum, item) => sum + item.lineTotal, 0),
  ));
  const retailTotal = items.reduce((sum, item) => sum + item.retailPrice * item.quantity, 0);
  const errors = getWooCartErrors(cart);
  return { items, count, total, subtotal, retailTotal, paymentMethods: normalizePaymentMethods(cart), errors, hasErrors: errors.length > 0, raw: cart };
}

/** Normalize the plugin's customer/colleague/pending/rejected/admin roles. */
export function normalizeWooUser(user) {
  if (!user || typeof user !== 'object' || Array.isArray(user)) return null;
  const roles = Array.isArray(user.roles) ? user.roles.map((role) => String(role).toLowerCase()) : [];
  const rawRole = String(firstDefined(user.role, roles[0]) || '').toLowerCase();
  const roleList = [rawRole, ...roles];
  const hasRole = (...names) => roleList.some((role) => names.includes(role));
  const rawStatus = String(user.status || '').toLowerCase();
  const colleagueStatus = String(firstDefined(
    user.iren_colleague_status,
    user.colleague_status,
    metaValue(user, ['iren_colleague_status', 'colleague_status']),
  ) || '').toLowerCase();
  const isAdmin = hasRole('admin', 'administrator', 'iren_admin') || user.is_admin === true || user.is_admin === 1;
  const colleagueRole = hasRole('colleague', 'iren_colleague');
  const pendingRole = hasRole('pending', 'iren_pending');
  const rejectedRole = hasRole('rejected', 'iren_rejected');
  const colleagueContext = colleagueRole || pendingRole || rejectedRole || rawRole === 'approved';
  const effectiveStatus = colleagueContext && colleagueStatus ? colleagueStatus : rawStatus;
  const rejected = rejectedRole || effectiveStatus === 'rejected';
  const pending = pendingRole || effectiveStatus === 'pending';
  // The plugin requires both the colleague role and approved meta. An
  // explicit pending/rejected status must never be hidden by a missing meta
  // field, and a pending role must not become wholesale just because its
  // status says approved.
  const approved = !rejected && !pending && (
    hasRole('approved', 'approved_colleague')
    || (colleagueRole && effectiveStatus === 'approved')
  );
  let role = 'customer';
  let status = effectiveStatus || 'active';
  if (isAdmin) { role = 'admin'; }
  else if (rejected) { role = 'rejected'; status = 'rejected'; }
  else if (approved) { role = 'colleague'; status = 'approved'; }
  else if (pending || colleagueRole) { role = 'pending'; status = 'pending'; }
  const safeText = (value, maxLength = 240) => sanitizeHtml(String(value ?? '')).slice(0, maxLength);
  return {
    id: user.id || user.ID || '',
    name: safeText(firstDefined(user.name, user.display_name, user.username, 'کاربر ایرن'), 120),
    username: safeText(user.username || user.user_login || user.email || '', 100),
    email: safeText(user.email || user.user_email || '', 254),
    phone: safeText(user.phone || user.billing_phone || user.iren_phone || '', 40),
    business: safeText(user.business || user.iren_business || '', 160),
    role,
    status: safeText(status, 60),
    isAuthenticated: true,
  };
}

/** Translate WooCommerce order/payment states into the storefront statuses. */
function mapWooPaymentStatus(rawPaymentStatus, orderStatus) {
  const payment = String(rawPaymentStatus || '').toLowerCase();
  const status = String(orderStatus || '').toLowerCase();
  if (['paid', 'completed', 'approved', 'success'].includes(payment)) return 'approved';
  if (['failed', 'cancelled', 'canceled', 'refunded', 'rejected', 'declined'].includes(payment)) return 'rejected';
  if (['reviewing', 'on-hold', 'on_hold', 'authorized', 'processing'].includes(payment)) return 'reviewing';
  if (['paid', 'completed'].includes(status)) return 'approved';
  if (['failed', 'cancelled', 'canceled', 'refunded'].includes(status)) return 'rejected';
  if (['on-hold', 'on_hold'].includes(status)) return 'reviewing';
  return 'awaiting_payment';
}

/** Return only non-sensitive order fields needed by the account page. */
export function mapWooOrder(order) {
  const source = order?.order && typeof order.order === 'object' ? order.order : order;
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
  const id = String(firstText(source.id, source.order_id)).trim();
  if (!id) return null;
  const status = String(firstText(source.status, source.order_status) || 'pending').toLowerCase();
  const rawPaymentStatus = String(firstText(
    source.payment_status,
    source.paymentStatus,
    source.payment_result?.payment_status,
  )).toLowerCase();
  const paymentStatus = mapWooPaymentStatus(rawPaymentStatus, status);
  const orderType = String(firstText(
    source.order_type,
    source.type,
    metaValue(source, ['_iren_order_type', 'iren_order_type']),
  )).toLowerCase();
  return {
    id: sanitizeHtml(id).slice(0, 80),
    date: sanitizeHtml(firstDefined(source.date_created, source.date, source.created_at, '')).slice(0, 80),
    total: wooMoney(firstDefined(source.total, source.amount, source.totals?.total_price, 0)),
    status: sanitizeHtml(status).slice(0, 60),
    paymentStatus: sanitizeHtml(paymentStatus).slice(0, 60),
    type: orderType === 'wholesale' ? 'wholesale' : 'retail',
  };
}

function responseHeader(headers, name) {
  if (!headers) return '';
  if (typeof headers.get === 'function') return headers.get(name) || '';
  const key = Object.keys(headers).find((header) => header.toLowerCase() === name.toLowerCase());
  return key ? headers[key] : '';
}

async function responseData(response) {
  if (typeof response.text === 'function') {
    const text = await response.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch { return text; }
  }
  if (typeof response.json === 'function') return response.json();
  return response.data ?? null;
}

/** A small Store API + Iren REST client with separate nonce and cart-token handling. */
export function createWooClient(config, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') throw new Error('Fetch API is unavailable');
  let storeNonce = config.nonce || '';
  let irenNonce = config.irenNonce || config.wpNonce || config.nonce || '';
  let cartToken = '';

  const request = async (path, { method = 'GET', body, api = 'store' } = {}) => {
    const base = api === 'iren' ? config.irenApi : config.storeApi;
    const url = `${trimTrailingSlash(base)}/${String(path).replace(/^\/+/, '')}`;
    const upperMethod = String(method).toUpperCase();
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (api === 'store') {
      // WooCommerce Store API uses the Nonce header, not X-WP-Nonce. Do not
      // send an empty header: with a valid Cart-Token the nonce is optional,
      // and an empty X-WP-Nonce can invalidate WordPress cookie sessions.
      if (storeNonce) headers.Nonce = storeNonce;
    } else if (irenNonce) {
      // WordPress REST cookie authentication uses X-WP-Nonce only when a
      // nonce is actually available.
      headers['X-WP-Nonce'] = irenNonce;
    }
    if (api === 'store' && cartToken) headers['Cart-Token'] = cartToken;
    const response = await fetchImpl(url, {
      method: upperMethod,
      headers,
      credentials: 'include',
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (api === 'store') {
      const nextCartToken = responseHeader(response.headers, 'cart-token');
      if (nextCartToken) cartToken = nextCartToken;
      const nextStoreNonce = responseHeader(response.headers, 'nonce');
      if (nextStoreNonce) storeNonce = nextStoreNonce;
    } else {
      const nextIrenNonce = responseHeader(response.headers, 'x-wp-nonce');
      if (nextIrenNonce) irenNonce = nextIrenNonce;
    }
    const data = await responseData(response);
    const ok = response.ok ?? ((response.status || 200) >= 200 && (response.status || 200) < 300);
    if (!ok) {
      const rawMessage = collectWooCartErrors(data).messages[0] || data?.message || data?.error || '';
      const message = sanitizeHtml(String(rawMessage || '')).slice(0, 240);
      const error = new Error(message || `خطای اتصال به WooCommerce (${response.status || 'unknown'})`);
      error.status = response.status;
      // Auth responses can contain account data; do not retain them on errors.
      error.data = api === 'iren' ? undefined : data;
      throw error;
    }
    return { data, response };
  };

  const unwrap = async (...args) => (await request(...args)).data;
  let storeSessionPromise = null;
  const ensureStoreSession = async () => {
    // A valid cart token is sufficient on its own; otherwise the Store API
    // nonce is required for mutations.
    if (storeNonce || cartToken) return;
    if (!storeSessionPromise) {
      // Cart responses are the authoritative source for both headers. In
      // particular, do not send an empty Nonce on the first cart mutation.
      storeSessionPromise = request('cart').finally(() => { storeSessionPromise = null; });
    }
    await storeSessionPromise;
    if (!storeNonce && !cartToken) throw new Error('Nonce یا Cart-Token WooCommerce از پاسخ سبد دریافت نشد.');
  };
  const storeMutation = async (path, options) => {
    await ensureStoreSession();
    return unwrap(path, options);
  };
  const withNonce = async (path, options) => {
    const { data } = await request(path, options);
    const nonce = data?.nonce || data?.wp_nonce || data?.data?.nonce;
    if (nonce) irenNonce = nonce;
    return data;
  };
  const getCollection = async (path, key, api = 'store') => {
    const items = [];
    let page = 1;
    let totalPages = 1;
    do {
      const separator = path.includes('?') ? '&' : '?';
      const { data, response } = await request(`${path}${separator}page=${page}&per_page=100`, { api });
      const pageItems = Array.isArray(data) ? data : data?.[key];
      if (!Array.isArray(pageItems)) throw new Error(`پاسخ ${key} WooCommerce معتبر نیست.`);
      items.push(...pageItems);
      const headerPages = Number(responseHeader(response.headers, 'x-wp-totalpages'));
      // If a server omits pagination headers, one extra empty page is enough
      // to detect the end of a full 100-item page.
      totalPages = headerPages > 0 ? headerPages : (pageItems.length === 100 ? page + 1 : page);
      page += 1;
    } while (page <= totalPages && page <= 100);
    return items;
  };

  return {
    get nonce() { return storeNonce; },
    set nonce(value) { storeNonce = value || ''; },
    get irenNonce() { return irenNonce; },
    set irenNonce(value) { irenNonce = value || ''; },
    get cartToken() { return cartToken; },
    resetCartSession: () => { cartToken = ''; storeNonce = ''; },
    request,
    getProducts: () => getCollection('products', 'products'),
    getCategories: () => getCollection('products/categories', 'categories'),
    getProductVariations: (id) => {
      // Store API exposes variation products through the collection endpoint;
      // `/products/:id/variations` is not a core Store API route.
      return getCollection(`products?type=variation&parent=${encodeURIComponent(id)}`, 'products');
    },
    getCart: async () => {
      const data = await unwrap('cart');
      const cart = data?.cart || data;
      if (!cart || typeof cart !== 'object' || !Array.isArray(cart.items)) {
        throw new Error('پاسخ سبد WooCommerce معتبر نیست.');
      }
      return cart;
    },
    addCartItem: (payload) => storeMutation('cart/add-item', { method: 'POST', body: payload }),
    updateCartItem: (payload) => storeMutation('cart/update-item', { method: 'POST', body: payload }),
    removeCartItem: (payload) => storeMutation('cart/remove-item', { method: 'POST', body: payload }),
    checkout: (payload) => storeMutation('checkout', { method: 'POST', body: payload }),
    login: (payload) => withNonce('login', { method: 'POST', body: payload, api: 'iren' }),
    register: (payload) => withNonce('register', { method: 'POST', body: payload, api: 'iren' }),
    logout: async () => {
      const data = await unwrap('logout', { method: 'POST', api: 'iren' });
      cartToken = '';
      storeNonce = '';
      return data;
    },
    getMe: () => unwrap('me', { api: 'iren' }),
    getOrders: () => getCollection('orders', 'orders', 'iren')
      .then((orders) => orders.map(mapWooOrder).filter(Boolean)),
    getSettings: async () => {
      const data = await unwrap('settings', { api: 'iren' });
      const settings = data?.settings || data;
      if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
        throw new Error('پاسخ تنظیمات Iren معتبر نیست.');
      }
      return settings;
    },
  };
}
