/**
 * Iren Belt storefront Worker.
 *
 * Serves the React application as static assets and exposes the whole shop API
 * on the same origin. Everything is backed by Cloudflare D1 — there is no
 * WordPress, no PHP and no third-party service anywhere in the request path.
 */

import {
  currentUser, createSession, destroySession, hashPassword, verifyPassword,
  sessionCookie, clearedSessionCookie, isAdmin, readCookie,
} from './auth.js';
import {
  json, ok, fail, readJson, str, int, bool, mapProduct, PRODUCT_SELECT,
} from './http.js';

const ORDER_STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected'];

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (error) {
        console.error('API error', url.pathname, error);
        return fail('خطای داخلی سرور. لطفاً دوباره تلاش کنید.', 500);
      }
    }

    // Static assets are served by the ASSETS binding; the Worker only has to
    // answer a couple of well-known files itself.
    if (url.pathname === '/robots.txt') {
      return new Response(
        `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${url.origin}/sitemap.xml\n`,
        { headers: { 'content-type': 'text/plain; charset=utf-8' } },
      );
    }
    if (url.pathname === '/sitemap.xml') {
      const products = await env.DB.prepare('SELECT slug FROM products ORDER BY id').all();
      const categories = await env.DB.prepare('SELECT slug FROM categories ORDER BY id').all();
      const urls = [
        { loc: `${url.origin}/`, priority: '1.0' },
        ...categories.results.map((c) => ({ loc: `${url.origin}/category/${c.slug}`, priority: '0.7' })),
        ...products.results.map((p) => ({ loc: `${url.origin}/product/${p.slug}`, priority: '0.6' })),
      ];
      const body = urls
        .map((u) => `  <url><loc>${u.loc}</loc><priority>${u.priority}</priority></url>`)
        .join('\n');
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`,
        { headers: { 'content-type': 'application/xml; charset=utf-8' } },
      );
    }

    if (!env.ASSETS) return fail('Assets are not bound.', 500);
    return env.ASSETS.fetch(request);
  },
};

/* ------------------------------------------------------------------ routing */

async function handleApi(request, env, url) {
  const path = url.pathname.replace(/\/+$/, '') || '/api';
  const method = request.method.toUpperCase();
  const segments = path.split('/').filter(Boolean); // ['api', 'products', ...]

  const user = await currentUser(request, env);

  // Bootstrap -------------------------------------------------------------
  if (method === 'GET' && path === '/api/bootstrap') {
    const [categories, brands, banners] = await Promise.all([
      env.DB.prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS count
           FROM categories c ORDER BY c.sort_order, c.id`,
      ).all(),
      env.DB.prepare('SELECT * FROM brands ORDER BY sort_order, id').all(),
      env.DB.prepare('SELECT * FROM banners WHERE active = 1 ORDER BY sort_order, id').all(),
    ]);
    return ok({
      site: {
        name: env.SITE_NAME || 'Iren Belt',
        nameFa: env.SITE_NAME_FA || 'کمربند ایرن',
        supportPhone: env.SUPPORT_PHONE || '',
        supportMobile: env.SUPPORT_MOBILE || '',
        instagram: env.INSTAGRAM || '',
        telegram: env.TELEGRAM || '',
        whatsapp: env.WHATSAPP || '',
        freeShippingThreshold: int(env.FREE_SHIPPING_THRESHOLD, 5_000_000),
        standardShipping: int(env.STANDARD_SHIPPING, 450_000),
      },
      categories: categories.results.map((c) => ({
        id: c.id, slug: c.slug, name: c.name_fa, nameEn: c.name,
        icon: c.icon, color: c.color, count: c.count, parentId: c.parent_id,
      })),
      brands: brands.results.map((b) => ({
        id: b.id, slug: b.slug, name: b.name_fa, nameEn: b.name, logo: b.logo,
      })),
      banners: banners.results.map((b) => ({
        id: b.id, title: b.title_fa, subtitle: b.subtitle_fa, image: b.image,
        link: b.link, tone: b.tone,
      })),
      user: user ? publicUser(user) : null,
    });
  }

  // Authentication --------------------------------------------------------
  if (path === '/api/auth/register' && method === 'POST') {
    const body = await readJson(request);
    const name = str(body.name, 80);
    const email = str(body.email, 160).toLowerCase();
    const phone = str(body.phone, 20);
    const password = str(body.password, 200);
    if (name.length < 2) return fail('نام را کامل وارد کنید.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('ایمیل معتبر نیست.');
    if (password.length < 6) return fail('رمز عبور باید حداقل ۶ کاراکتر باشد.');
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (existing) return fail('این ایمیل قبلاً ثبت شده است.', 409);
    const { hash, salt } = await hashPassword(password);
    const result = await env.DB.prepare(
      'INSERT INTO users (name, email, phone, password_hash, salt, role) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(name, email, phone, hash, salt, 'customer').run();
    const userId = Number(result.meta.last_row_id);
    const token = await createSession(env, userId);
    return json(
      { ok: true, user: { id: userId, name, email, phone, role: 'customer' } },
      { headers: { 'set-cookie': sessionCookie(token, { secure: url.protocol === 'https:' }) } },
    );
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const body = await readJson(request);
    const email = str(body.email, 160).toLowerCase();
    const password = str(body.password, 200);
    const row = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    if (!row || !(await verifyPassword(password, row.password_hash, row.salt))) {
      return fail('ایمیل یا رمز عبور درست نیست.', 401);
    }
    const token = await createSession(env, row.id);
    return json(
      { ok: true, user: publicUser(row) },
      { headers: { 'set-cookie': sessionCookie(token, { secure: url.protocol === 'https:' }) } },
    );
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    await destroySession(env, request);
    return json(
      { ok: true },
      { headers: { 'set-cookie': clearedSessionCookie({ secure: url.protocol === 'https:' }) } },
    );
  }

  if (path === '/api/auth/me' && method === 'GET') {
    return ok({ user: user ? publicUser(user) : null });
  }

  // Catalogue -------------------------------------------------------------
  if (path === '/api/products' && method === 'GET') {
    return listProducts(env, url);
  }

  const productMatch = segments[1] === 'products' && segments[2] ? segments[2] : null;
  if (productMatch && method === 'GET') {
    if (segments[3] === 'related') {
      const product = await env.DB.prepare(`${PRODUCT_SELECT} WHERE p.slug = ?`).bind(productMatch).first();
      if (!product) return fail('محصول یافت نشد.', 404);
      const related = await env.DB.prepare(
        `${PRODUCT_SELECT}
          WHERE p.id != ? AND (p.category_id = ? OR p.brand_id = ?)
          ORDER BY p.sold DESC LIMIT 12`,
      ).bind(product.id, product.category_id, product.brand_id).all();
      let items = related.results.map(mapProduct);
      if (items.length < 8) {
        const extra = await env.DB.prepare(`${PRODUCT_SELECT} WHERE p.id != ? ORDER BY RANDOM() LIMIT 12`)
          .bind(product.id).all();
        items = items.concat(extra.results.map(mapProduct)).slice(0, 12);
      }
      return ok({ products: items });
    }
    const product = await env.DB.prepare(`${PRODUCT_SELECT} WHERE p.slug = ?`).bind(productMatch).first();
    if (!product) return fail('محصول یافت نشد.', 404);
    return ok({ product: mapProduct(product) });
  }

  // Reviews ---------------------------------------------------------------
  if (path === '/api/comments' && method === 'GET') {
    const productId = int(url.searchParams.get('product'));
    if (!productId) return fail('شناسهٔ محصول لازم است.');
    const rows = await env.DB.prepare(
      `SELECT c.id, c.name, c.rating, c.body, c.created_at, c.user_id
         FROM comments c WHERE c.product_id = ? AND c.status = 'approved'
        ORDER BY c.created_at DESC LIMIT 50`,
    ).bind(productId).all();
    return ok({ comments: rows.results.map(mapComment) });
  }

  if (path === '/api/comments' && method === 'POST') {
    if (!user) return fail('برای ثبت دیدگاه وارد حساب کاربری شوید.', 401);
    const body = await readJson(request);
    const productId = int(body.productId);
    const rating = Math.min(5, Math.max(1, int(body.rating, 5)));
    const text = str(body.body, 2000);
    if (!productId) return fail('شناسهٔ محصول لازم است.');
    if (text.length < 5) return fail('متن دیدگاه خیلی کوتاه است.');
    const exists = await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(productId).first();
    if (!exists) return fail('محصول یافت نشد.', 404);
    await env.DB.prepare(
      'INSERT INTO comments (product_id, user_id, name, rating, body) VALUES (?, ?, ?, ?, ?)',
    ).bind(productId, user.id, user.name, rating, text).run();
    await refreshProductRating(env, productId);
    return ok({ message: 'دیدگاه شما ثبت شد.' }, { status: 201 });
  }

  // Coupons ---------------------------------------------------------------
  const couponMatch = segments[1] === 'coupons' && segments[2];
  if (couponMatch && method === 'GET') {
    const row = await env.DB.prepare('SELECT * FROM coupons WHERE code = ? AND active = 1')
      .bind(couponMatch.toUpperCase()).first();
    if (!row) return fail('کد تخفیف معتبر نیست.', 404);
    if (row.expires_at && new Date(row.expires_at + 'Z').getTime() < Date.now()) {
      return fail('اعتبار این کد تخفیف تمام شده است.', 410);
    }
    return ok({
      coupon: {
        code: row.code, kind: row.kind, value: row.value,
        minTotal: row.min_total, maxDiscount: row.max_discount,
      },
    });
  }

  // Addresses -------------------------------------------------------------
  if (path === '/api/addresses' && method === 'GET') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    const rows = await env.DB.prepare(
      'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC',
    ).bind(user.id).all();
    return ok({ addresses: rows.results.map(mapAddress) });
  }

  if (path === '/api/addresses' && method === 'POST') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    const address = await readJson(request);
    const payload = validateAddress(address);
    if (!payload.ok) return fail(payload.error);
    if (payload.value.isDefault) {
      await env.DB.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').bind(user.id).run();
    }
    const result = await env.DB.prepare(
      `INSERT INTO addresses (user_id, label, name, phone, province, city, line, postal_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      user.id, payload.value.label, payload.value.name, payload.value.phone,
      payload.value.province, payload.value.city, payload.value.line,
      payload.value.postalCode, payload.value.isDefault ? 1 : 0,
    ).run();
    const row = await env.DB.prepare('SELECT * FROM addresses WHERE id = ?')
      .bind(Number(result.meta.last_row_id)).first();
    return ok({ address: mapAddress(row) }, { status: 201 });
  }

  const addressMatch = segments[1] === 'addresses' && segments[2];
  if (addressMatch && method === 'PUT') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    const address = await readJson(request);
    const payload = validateAddress(address);
    if (!payload.ok) return fail(payload.error);
    const owned = await env.DB.prepare('SELECT id FROM addresses WHERE id = ? AND user_id = ?')
      .bind(int(addressMatch), user.id).first();
    if (!owned) return fail('نشانی یافت نشد.', 404);
    if (payload.value.isDefault) {
      await env.DB.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').bind(user.id).run();
    }
    await env.DB.prepare(
      `UPDATE addresses SET label = ?, name = ?, phone = ?, province = ?, city = ?,
              line = ?, postal_code = ?, is_default = ? WHERE id = ? AND user_id = ?`,
    ).bind(
      payload.value.label, payload.value.name, payload.value.phone,
      payload.value.province, payload.value.city, payload.value.line,
      payload.value.postalCode, payload.value.isDefault ? 1 : 0,
      int(addressMatch), user.id,
    ).run();
    return ok({ message: 'نشانی به‌روزرسانی شد.' });
  }

  if (addressMatch && method === 'DELETE') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    await env.DB.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')
      .bind(int(addressMatch), user.id).run();
    return ok({ message: 'نشانی حذف شد.' });
  }

  // Orders ----------------------------------------------------------------
  if (path === '/api/orders' && method === 'POST') {
    return placeOrder(env, request, url, user);
  }

  if (path === '/api/orders' && method === 'GET') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    const rows = await env.DB.prepare(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 50',
    ).bind(user.id).all();
    const orders = [];
    for (const row of rows.results) orders.push(await orderWithItems(env, row));
    return ok({ orders });
  }

  const orderMatch = segments[1] === 'orders' && segments[2];
  if (orderMatch && method === 'GET') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    const row = await env.DB.prepare('SELECT * FROM orders WHERE order_no = ? AND user_id = ?')
      .bind(orderMatch, user.id).first();
    if (!row) return fail('سفارش یافت نشد.', 404);
    return ok({ order: await orderWithItems(env, row) });
  }

  // Wishlist --------------------------------------------------------------
  if (path === '/api/favorites' && method === 'GET') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    const rows = await env.DB.prepare(
      `${PRODUCT_SELECT} JOIN favorites f ON f.product_id = p.id
        WHERE f.user_id = ? ORDER BY f.created_at DESC`,
    ).bind(user.id).all();
    return ok({ products: rows.results.map(mapProduct) });
  }

  if (path === '/api/favorites' && method === 'POST') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    const body = await readJson(request);
    const productId = int(body.productId);
    if (!productId) return fail('شناسهٔ محصول لازم است.');
    await env.DB.prepare(
      'INSERT OR IGNORE INTO favorites (user_id, product_id) VALUES (?, ?)',
    ).bind(user.id, productId).run();
    return ok({ message: 'به علاقه‌مندی‌ها اضافه شد.' });
  }

  const favoriteMatch = segments[1] === 'favorites' && segments[2];
  if (favoriteMatch && method === 'DELETE') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    await env.DB.prepare('DELETE FROM favorites WHERE user_id = ? AND product_id = ?')
      .bind(user.id, int(favoriteMatch)).run();
    return ok({ message: 'از علاقه‌مندی‌ها حذف شد.' });
  }

  // Admin -----------------------------------------------------------------
  if (segments[1] === 'admin') {
    if (!user) return fail('ابتدا وارد شوید.', 401);
    if (!isAdmin(user)) return fail('دسترسی مدیریتی لازم است.', 403);
    return handleAdmin(request, env, url, user, segments);
  }

  return fail('مسیر یافت نشد.', 404);
}

/* ---------------------------------------------------------------- catalogue */

async function listProducts(env, url) {
  const params = url.searchParams;
  const where = [];
  const values = [];

  const category = str(params.get('category'), 80);
  if (category) {
    where.push('c.slug = ?');
    values.push(category);
  }

  const brands = str(params.get('brand'), 300);
  if (brands) {
    const list = brands.split(',').map((b) => b.trim()).filter(Boolean);
    if (list.length) {
      where.push(`b.slug IN (${list.map(() => '?').join(',')})`);
      values.push(...list);
    }
  }

  const query = str(params.get('q'), 120);
  if (query) {
    where.push('(p.title_fa LIKE ? OR p.title LIKE ? OR b.name_fa LIKE ? OR c.name_fa LIKE ?)');
    const like = `%${query}%`;
    values.push(like, like, like, like);
  }

  const min = int(params.get('min'), 0);
  if (min > 0) { where.push('p.price >= ?'); values.push(min); }
  const max = int(params.get('max'), 0);
  if (max > 0) { where.push('p.price <= ?'); values.push(max); }

  const rating = int(params.get('rating'), 0);
  if (rating > 0) { where.push('p.rating >= ?'); values.push(rating); }
  if (bool(params.get('inStock'))) where.push('p.stock > 0');
  if (bool(params.get('onSale'))) where.push('p.old_price IS NOT NULL AND p.old_price > p.price');
  if (bool(params.get('featured'))) where.push('p.featured = 1');

  const sort = str(params.get('sort'), 20) || 'popular';
  const orderBy = {
    newest: 'p.created_at DESC, p.id DESC',
    cheapest: 'p.price ASC',
    expensive: 'p.price DESC',
    popular: 'p.sold DESC, p.id DESC',
    rating: 'p.rating DESC, p.rating_count DESC',
    discount: '(CAST(COALESCE(p.old_price, p.price) - p.price AS REAL) / MAX(COALESCE(p.old_price, p.price), 1)) DESC',
  }[sort] || 'p.sold DESC, p.id DESC';

  const limit = Math.min(60, Math.max(1, int(params.get('limit'), 24)));
  const page = Math.max(1, int(params.get('page'), 1));
  const offset = (page - 1) * limit;

  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const total = await env.DB.prepare(
    `SELECT COUNT(*) AS count FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN brands b ON b.id = p.brand_id${clause}`,
  ).bind(...values).first();

  const rows = await env.DB.prepare(
    `${PRODUCT_SELECT}${clause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
  ).bind(...values, limit, offset).all();

  const categories = await env.DB.prepare(
    `SELECT c.slug, c.name_fa AS name, COUNT(p.id) AS count
       FROM categories c LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id ORDER BY c.sort_order`,
  ).all();

  return ok({
    products: rows.results.map(mapProduct),
    total: total?.count || 0,
    page,
    limit,
    pages: Math.max(1, Math.ceil((total?.count || 0) / limit)),
    facets: {
      categories: categories.results.map((c) => ({ slug: c.slug, name: c.name, count: c.count })),
      brands: await brandFacets(env, clause, values),
      priceRange: await priceRange(env),
    },
  });
}

async function brandFacets(env, clause, values) {
  const rows = await env.DB.prepare(
    `SELECT b.slug, b.name_fa AS name, COUNT(p.id) AS count
       FROM products p JOIN brands b ON b.id = p.brand_id
       JOIN categories c ON c.id = p.category_id${clause}
      GROUP BY b.id ORDER BY count DESC`,
  ).bind(...values).all();
  return rows.results.map((b) => ({ slug: b.slug, name: b.name, count: b.count }));
}

async function priceRange(env) {
  const row = await env.DB.prepare('SELECT MIN(price) AS min, MAX(price) AS max FROM products').first();
  return { min: row?.min || 0, max: row?.max || 0 };
}

/* ------------------------------------------------------------------- orders */

async function placeOrder(env, request, url, user) {
  if (!user) return fail('برای ثبت سفارش ابتدا وارد حساب کاربری شوید.', 401);
  const body = await readJson(request);

  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) return fail('سبد خرید خالی است.');

  const receiverName = str(body.receiverName, 80);
  const receiverPhone = str(body.receiverPhone, 20);
  const address = str(body.address, 400);
  if (receiverName.length < 2) return fail('نام گیرنده را وارد کنید.');
  if (!/^0?9\d{9}$/.test(receiverPhone.replace(/[\s-]/g, ''))) {
    return fail('شمارهٔ موبایل معتبر نیست.');
  }
  if (address.length < 10) return fail('نشانی را کامل وارد کنید.');

  // Prices are always taken from the database, never from the browser.
  const resolved = [];
  let subtotal = 0;
  for (const item of items.slice(0, 50)) {
    const productId = int(item.productId);
    const qty = Math.min(20, Math.max(1, int(item.qty, 1)));
    const product = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(productId).first();
    if (!product) return fail('یکی از کالاها دیگر موجود نیست.', 409);
    if (product.stock < qty) return fail(`موجودی «${product.title_fa}» کافی نیست.`, 409);
    subtotal += product.price * qty;
    resolved.push({ product, qty, color: str(item.color, 40) });
  }

  let discount = 0;
  const couponCode = str(body.couponCode, 40).toUpperCase();
  if (couponCode) {
    const coupon = await env.DB.prepare('SELECT * FROM coupons WHERE code = ? AND active = 1')
      .bind(couponCode).first();
    if (!coupon) return fail('کد تخفیف معتبر نیست.', 404);
    if (coupon.expires_at && new Date(coupon.expires_at + 'Z').getTime() < Date.now()) {
      return fail('اعتبار این کد تخفیف تمام شده است.', 410);
    }
    if (subtotal < coupon.min_total) {
      return fail(`این کد برای خرید بالای ${coupon.min_total.toLocaleString('fa-IR')} تومان است.`);
    }
    discount = coupon.kind === 'percent'
      ? Math.round((subtotal * coupon.value) / 100)
      : coupon.value;
    if (coupon.max_discount) discount = Math.min(discount, coupon.max_discount);
    discount = Math.min(discount, subtotal);
  }

  const shippingType = body.shippingType === 'express' ? 'express' : 'normal';
  const threshold = int(env.FREE_SHIPPING_THRESHOLD, 5_000_000);
  let shipping = 0;
  if (shippingType === 'express') {
    shipping = int(env.STANDARD_SHIPPING, 450_000) * 2;
  } else if (subtotal - discount < threshold) {
    shipping = int(env.STANDARD_SHIPPING, 450_000);
  }

  const total = Math.max(0, subtotal - discount + shipping);
  const orderNo = `IR-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;

  const receipt = str(body.receipt, 3_000_000);
  const note = str(body.note, 500);
  const paymentMethod = body.paymentMethod === 'online' ? 'online' : 'card-to-card';

  const result = await env.DB.prepare(
    `INSERT INTO orders (order_no, user_id, status, subtotal, discount, shipping, total,
                         receiver_name, receiver_phone, address, shipping_type, payment_method,
                         coupon_code, note, receipt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    orderNo, user.id, 'pending', subtotal, discount, shipping, total,
    receiverName, receiverPhone, address, shippingType, paymentMethod,
    couponCode || null, note || null, receipt || null,
  ).run();
  const orderId = Number(result.meta.last_row_id);

  for (const entry of resolved) {
    await env.DB.prepare(
      `INSERT INTO order_items (order_id, product_id, title_fa, image, price, qty, color)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      orderId, entry.product.id, entry.product.title_fa, entry.product.image,
      entry.product.price, entry.qty, entry.color || null,
    ).run();
    await env.DB.prepare('UPDATE products SET stock = MAX(0, stock - ?), sold = sold + ? WHERE id = ?')
      .bind(entry.qty, entry.qty, entry.product.id).run();
  }

  const row = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
  return ok({ order: await orderWithItems(env, row) }, { status: 201 });
}

async function orderWithItems(env, row) {
  const items = await env.DB.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id')
    .bind(row.id).all();
  return {
    id: row.id,
    orderNo: row.order_no,
    status: row.status,
    statusFa: statusLabel(row.status),
    subtotal: row.subtotal,
    discount: row.discount,
    shipping: row.shipping,
    total: row.total,
    receiverName: row.receiver_name,
    receiverPhone: row.receiver_phone,
    address: row.address,
    shippingType: row.shipping_type,
    paymentMethod: row.payment_method,
    couponCode: row.coupon_code,
    note: row.note,
    receipt: row.receipt,
    trackingCode: row.tracking_code,
    createdAt: row.created_at,
    items: items.results.map((item) => ({
      id: item.id,
      productId: item.product_id,
      title: item.title_fa,
      image: item.image,
      price: item.price,
      qty: item.qty,
      color: item.color,
    })),
  };
}

function statusLabel(status) {
  return {
    pending: 'در انتظار پرداخت',
    paid: 'پرداخت شده',
    processing: 'در حال آماده‌سازی',
    shipped: 'ارسال شده',
    delivered: 'تحویل داده شده',
    cancelled: 'لغو شده',
    rejected: 'رسید رد شد',
  }[status] || status;
}

/* -------------------------------------------------------------------- admin */

async function handleAdmin(request, env, url, user, segments) {
  const method = request.method.toUpperCase();
  const resource = segments[2];

  if (resource === 'stats' && method === 'GET') {
    const totals = await env.DB.prepare(
      `SELECT
         (SELECT COUNT(*) FROM products) AS products,
         (SELECT COUNT(*) FROM orders) AS orders,
         (SELECT COUNT(*) FROM orders WHERE status IN ('pending','paid')) AS openOrders,
         (SELECT COUNT(*) FROM users WHERE role = 'customer') AS customers,
         (SELECT COALESCE(SUM(total), 0) FROM orders WHERE status != 'cancelled') AS revenue,
         (SELECT COUNT(*) FROM comments WHERE status = 'pending') AS pendingComments`,
    ).first();
    const recent = await env.DB.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 8').all();
    const top = await env.DB.prepare(
      `SELECT p.id, p.slug, p.title_fa, p.image, p.stock, p.sold, p.price
         FROM products p ORDER BY p.sold DESC LIMIT 6`,
    ).all();
    return ok({
      stats: {
        products: totals?.products || 0,
        orders: totals?.orders || 0,
        openOrders: totals?.openOrders || 0,
        customers: totals?.customers || 0,
        revenue: totals?.revenue || 0,
        pendingComments: totals?.pendingComments || 0,
      },
      recentOrders: await Promise.all(recent.results.map((row) => orderWithItems(env, row))),
      topProducts: top.results.map((row) => ({
        id: row.id, slug: row.slug, title: row.title_fa, image: row.image,
        stock: row.stock, sold: row.sold, price: row.price,
      })),
    });
  }

  if (resource === 'products' && method === 'GET') {
    const rows = await env.DB.prepare(`${PRODUCT_SELECT} ORDER BY p.id DESC LIMIT 200`).all();
    return ok({ products: rows.results.map(mapProduct) });
  }

  if (resource === 'products' && method === 'POST') {
    const body = await readJson(request);
    const payload = validateProduct(body);
    if (!payload.ok) return fail(payload.error);
    const v = payload.value;
    const result = await env.DB.prepare(
      `INSERT INTO products (slug, title, title_fa, subtitle, subtitle_fa, description_fa,
        category_id, brand_id, price, old_price, stock, rating, rating_count, sold,
        featured, is_new, free_shipping, warranty_fa, image, gallery, colors, specs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      v.slug, v.titleEn, v.title, v.subtitleEn, v.subtitle, v.description,
      v.categoryId, v.brandId, v.price, v.oldPrice, v.stock, v.rating, v.ratingCount,
      v.sold, v.featured, v.isNew, v.freeShipping, v.warranty, v.image,
      JSON.stringify(v.gallery), JSON.stringify(v.colors), JSON.stringify(v.specs),
    ).run();
    return ok({ id: Number(result.meta.last_row_id) }, { status: 201 });
  }

  const productId = resource === 'products' && segments[3] ? int(segments[3]) : 0;
  if (productId && method === 'PUT') {
    const body = await readJson(request);
    const payload = validateProduct(body);
    if (!payload.ok) return fail(payload.error);
    const v = payload.value;
    await env.DB.prepare(
      `UPDATE products SET slug = ?, title = ?, title_fa = ?, subtitle = ?, subtitle_fa = ?,
              description_fa = ?, category_id = ?, brand_id = ?, price = ?, old_price = ?,
              stock = ?, featured = ?, is_new = ?, free_shipping = ?, warranty_fa = ?,
              image = ?, gallery = ?, colors = ?, specs = ?
        WHERE id = ?`,
    ).bind(
      v.slug, v.titleEn, v.title, v.subtitleEn, v.subtitle, v.description,
      v.categoryId, v.brandId, v.price, v.oldPrice, v.stock, v.featured,
      v.isNew, v.freeShipping, v.warranty, v.image,
      JSON.stringify(v.gallery), JSON.stringify(v.colors), JSON.stringify(v.specs),
      productId,
    ).run();
    return ok({ message: 'محصول به‌روزرسانی شد.' });
  }

  if (productId && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(productId).run();
    return ok({ message: 'محصول حذف شد.' });
  }

  if (resource === 'orders' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 200').all();
    const orders = [];
    for (const row of rows.results) orders.push(await orderWithItems(env, row));
    return ok({ orders });
  }

  const orderId = resource === 'orders' && segments[3] ? int(segments[3]) : 0;
  if (orderId && method === 'PATCH') {
    const body = await readJson(request);
    const status = str(body.status, 30);
    if (!ORDER_STATUSES.includes(status)) return fail('وضعیت سفارش معتبر نیست.');
    const tracking = str(body.trackingCode, 60);
    await env.DB.prepare(
      `UPDATE orders SET status = ?, tracking_code = COALESCE(NULLIF(?, ''), tracking_code),
              updated_at = datetime('now') WHERE id = ?`,
    ).bind(status, tracking, orderId).run();
    return ok({ message: 'وضعیت سفارش به‌روزرسانی شد.' });
  }

  if (resource === 'coupons' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all();
    return ok({
      coupons: rows.results.map((c) => ({
        code: c.code, kind: c.kind, value: c.value, minTotal: c.min_total,
        maxDiscount: c.max_discount, expiresAt: c.expires_at, active: Boolean(c.active),
      })),
    });
  }

  if (resource === 'coupons' && method === 'POST') {
    const body = await readJson(request);
    const code = str(body.code, 40).toUpperCase();
    const kind = body.kind === 'amount' ? 'amount' : 'percent';
    const value = int(body.value, 0);
    if (!/^[A-Z0-9-_]{3,40}$/.test(code)) return fail('کد تخفیف معتبر نیست.');
    if (value <= 0) return fail('مقدار تخفیف باید بیشتر از صفر باشد.');
    const minTotal = int(body.minTotal, 0);
    const maxDiscount = int(body.maxDiscount, 0) || null;
    const expiresAt = str(body.expiresAt, 30) || null;
    await env.DB.prepare(
      `INSERT OR REPLACE INTO coupons (code, kind, value, min_total, max_discount, expires_at, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
    ).bind(code, kind, value, minTotal, maxDiscount, expiresAt).run();
    return ok({ message: 'کد تخفیف ذخیره شد.' }, { status: 201 });
  }

  const couponCode = resource === 'coupons' && segments[3] ? str(segments[3], 40).toUpperCase() : '';
  if (couponCode && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM coupons WHERE code = ?').bind(couponCode).run();
    return ok({ message: 'کد تخفیف حذف شد.' });
  }

  if (resource === 'comments' && method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT c.*, p.title_fa AS product_title FROM comments c
         LEFT JOIN products p ON p.id = c.product_id
        ORDER BY c.id DESC LIMIT 200`,
    ).all();
    return ok({
      comments: rows.results.map((c) => ({
        ...mapComment(c), productTitle: c.product_title, status: c.status,
      })),
    });
  }

  const commentId = resource === 'comments' && segments[3] ? int(segments[3]) : 0;
  if (commentId && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(commentId).run();
    return ok({ message: 'دیدگاه حذف شد.' });
  }

  if (resource === 'categories' && method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS count
         FROM categories c ORDER BY c.sort_order`,
    ).all();
    return ok({
      categories: rows.results.map((c) => ({
        id: c.id, slug: c.slug, name: c.name_fa, nameEn: c.name,
        icon: c.icon, color: c.color, count: c.count,
      })),
    });
  }

  return fail('مسیر مدیریتی یافت نشد.', 404);
}

/* ---------------------------------------------------------------- validation */

function validateAddress(input) {
  const label = str(input.label, 40) || 'خانه';
  const name = str(input.name, 80);
  const phone = str(input.phone, 20).replace(/[\s-]/g, '');
  const province = str(input.province, 60);
  const city = str(input.city, 60);
  const line = str(input.line, 400);
  const postalCode = str(input.postalCode, 20);
  const isDefault = bool(input.isDefault);
  if (name.length < 2) return { ok: false, error: 'نام گیرنده را وارد کنید.' };
  if (!/^0?9\d{9}$/.test(phone)) return { ok: false, error: 'شمارهٔ موبایل معتبر نیست.' };
  if (line.length < 10) return { ok: false, error: 'نشانی را کامل وارد کنید.' };
  return { ok: true, value: { label, name, phone, province, city, line, postalCode, isDefault } };
}

function validateProduct(input) {
  const title = str(input.title, 160);
  const titleEn = str(input.titleEn, 160) || title;
  const slug = (str(input.slug, 180) || titleEn).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  const price = int(input.price, 0);
  const categoryId = int(input.categoryId, 0);
  const image = str(input.image, 300);
  if (title.length < 2) return { ok: false, error: 'نام محصول را وارد کنید.' };
  if (!slug) return { ok: false, error: 'شناسهٔ یکتای محصول لازم است.' };
  if (price <= 0) return { ok: false, error: 'قیمت باید بیشتر از صفر باشد.' };
  if (!categoryId) return { ok: false, error: 'دسته‌بندی را انتخاب کنید.' };
  if (!image) return { ok: false, error: 'تصویر محصول لازم است.' };
  const oldPrice = int(input.oldPrice, 0);
  return {
    ok: true,
    value: {
      slug, title, titleEn,
      subtitle: str(input.subtitle, 200),
      subtitleEn: str(input.subtitleEn, 200),
      description: str(input.description, 8000),
      categoryId,
      brandId: int(input.brandId, 0) || null,
      price,
      oldPrice: oldPrice > price ? oldPrice : 0,
      stock: Math.max(0, int(input.stock, 0)),
      rating: Math.min(5, Math.max(0, Number(input.rating) || 0)),
      ratingCount: Math.max(0, int(input.ratingCount, 0)),
      sold: Math.max(0, int(input.sold, 0)),
      featured: bool(input.featured),
      isNew: bool(input.isNew),
      freeShipping: bool(input.freeShipping),
      warranty: str(input.warranty, 200),
      image,
      gallery: Array.isArray(input.gallery) ? input.gallery.slice(0, 12) : [],
      colors: Array.isArray(input.colors) ? input.colors.slice(0, 12) : [],
      specs: input.specs && typeof input.specs === 'object' ? input.specs : {},
    },
  };
}

/* ------------------------------------------------------------------ mapping */

function publicUser(row) {
  return {
    id: row.id, name: row.name, email: row.email, phone: row.phone,
    role: row.role, createdAt: row.created_at,
  };
}

function mapComment(row) {
  return {
    id: row.id,
    name: row.name,
    rating: row.rating,
    body: row.body,
    createdAt: row.created_at,
    mine: false,
  };
}

function mapAddress(row) {
  return {
    id: row.id,
    label: row.label,
    name: row.name,
    phone: row.phone,
    province: row.province,
    city: row.city,
    line: row.line,
    postalCode: row.postal_code,
    isDefault: Boolean(row.is_default),
  };
}

async function refreshProductRating(env, productId) {
  const row = await env.DB.prepare(
    'SELECT AVG(rating) AS average, COUNT(*) AS total FROM comments WHERE product_id = ? AND status = \'approved\'',
  ).bind(productId).first();
  await env.DB.prepare('UPDATE products SET rating = ?, rating_count = ? WHERE id = ?')
    .bind(Number(row?.average || 0).toFixed(1), row?.total || 0, productId).run();
}
