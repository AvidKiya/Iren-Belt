/**
 * Small HTTP helpers shared by the API routes.
 */

export function json(data, init = {}) {
  const headers = new Headers(init.headers || {});
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('cache-control', init.cacheControl || 'no-store');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function ok(data, init = {}) {
  return json({ ok: true, ...data }, init);
}

export function fail(message, status = 400, extra = {}) {
  return json({ ok: false, error: message, ...extra }, { status });
}

export async function readJson(request) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    // Allow a plain form body as well, so the API is easy to call by hand.
    const form = await request.formData().catch(() => null);
    if (!form) return {};
    return Object.fromEntries(form.entries());
  }
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export function str(value, max = 500) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, max);
}

export function int(value, fallback = 0) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function bool(value) {
  return value === true || value === 'true' || value === '1' || value === 1;
}

/** Parse a JSON column that may be missing or malformed. */
export function parseJson(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/** Turn a product row into the shape the storefront expects. */
export function mapProduct(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title_fa || row.title,
    titleEn: row.title,
    subtitle: row.subtitle_fa || row.subtitle || '',
    description: row.description_fa || '',
    price: row.price,
    oldPrice: row.old_price || 0,
    discount: row.old_price && row.old_price > row.price
      ? Math.round(((row.old_price - row.price) / row.old_price) * 100)
      : 0,
    stock: row.stock,
    rating: Number(row.rating) || 0,
    ratingCount: row.rating_count || 0,
    sold: row.sold || 0,
    featured: Boolean(row.featured),
    isNew: Boolean(row.is_new),
    freeShipping: Boolean(row.free_shipping),
    warranty: row.warranty_fa || '',
    image: row.image,
    gallery: parseJson(row.gallery, []),
    colors: parseJson(row.colors, []),
    specs: parseJson(row.specs, {}),
    category: row.category_slug
      ? { slug: row.category_slug, name: row.category_name_fa || row.category_slug }
      : null,
    brand: row.brand_slug
      ? { slug: row.brand_slug, name: row.brand_name_fa || row.brand_slug }
      : null,
  };
}

export const PRODUCT_SELECT = `
  SELECT p.*,
         c.slug AS category_slug, c.name_fa AS category_name_fa,
         b.slug AS brand_slug,  b.name_fa AS brand_name_fa
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
`;
