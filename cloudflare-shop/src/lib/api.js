/**
 * Thin API client.
 *
 * Every request goes to the same origin the Worker serves, so the session
 * cookie is sent automatically and there is no CORS configuration anywhere.
 */

const BASE = '/api';

async function request(path, { method = 'GET', body, signal } = {}) {
  const init = { method, credentials: 'same-origin', signal, headers: {} };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('ارتباط با سرور برقرار نشد. اتصال اینترنت خود را بررسی کنید.');
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || (payload && payload.ok === false)) {
    const message = (payload && payload.error) || 'خطایی رخ داد. دوباره تلاش کنید.';
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return payload;
}

function query(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (Array.isArray(value)) {
      if (value.length) search.set(key, value.join(','));
      return;
    }
    search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

export const api = {
  bootstrap: () => request('/bootstrap'),

  products: (params) => request(`/products${query(params)}`),
  product: (slug) => request(`/products/${encodeURIComponent(slug)}`),
  related: (slug) => request(`/products/${encodeURIComponent(slug)}/related`),

  comments: (productId) => request(`/comments${query({ product: productId })}`),
  addComment: (payload) => request('/comments', { method: 'POST', body: payload }),

  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),

  coupon: (code) => request(`/coupons/${encodeURIComponent(code)}`),

  addresses: () => request('/addresses'),
  addAddress: (payload) => request('/addresses', { method: 'POST', body: payload }),
  updateAddress: (id, payload) => request(`/addresses/${id}`, { method: 'PUT', body: payload }),
  deleteAddress: (id) => request(`/addresses/${id}`, { method: 'DELETE' }),

  orders: () => request('/orders'),
  order: (orderNo) => request(`/orders/${encodeURIComponent(orderNo)}`),
  placeOrder: (payload) => request('/orders', { method: 'POST', body: payload }),

  favorites: () => request('/favorites'),
  addFavorite: (productId) => request('/favorites', { method: 'POST', body: { productId } }),
  removeFavorite: (productId) => request(`/favorites/${productId}`, { method: 'DELETE' }),

  admin: {
    stats: () => request('/admin/stats'),
    products: () => request('/admin/products'),
    createProduct: (payload) => request('/admin/products', { method: 'POST', body: payload }),
    updateProduct: (id, payload) => request(`/admin/products/${id}`, { method: 'PUT', body: payload }),
    deleteProduct: (id) => request(`/admin/products/${id}`, { method: 'DELETE' }),
    orders: () => request('/admin/orders'),
    setOrderStatus: (id, payload) => request(`/admin/orders/${id}`, { method: 'PATCH', body: payload }),
    coupons: () => request('/admin/coupons'),
    createCoupon: (payload) => request('/admin/coupons', { method: 'POST', body: payload }),
    deleteCoupon: (code) => request(`/admin/coupons/${encodeURIComponent(code)}`, { method: 'DELETE' }),
    comments: () => request('/admin/comments'),
    deleteComment: (id) => request(`/admin/comments/${id}`, { method: 'DELETE' }),
    categories: () => request('/admin/categories'),
  },
};
