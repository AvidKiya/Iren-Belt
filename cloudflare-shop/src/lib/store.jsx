/**
 * Application state.
 *
 * Three providers live here: the shop catalogue (loaded once), the session
 * and the shopping cart. The cart is kept in localStorage so a refresh never
 * loses the basket, and the server re-checks every price when the order is
 * placed.
 */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState,
} from 'react';
import { api } from './api.js';

const CART_KEY = 'iren-belt-cloud-cart';

const StoreContext = createContext(null);
const AuthContext = createContext(null);
const CartContext = createContext(null);
const ToastContext = createContext(null);

/* ------------------------------------------------------------------ store */

export function StoreProvider({ children }) {
  const [data, setData] = useState({ site: {}, categories: [], brands: [], banners: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await api.bootstrap();
      setData({
        site: payload.site || {},
        categories: payload.categories || [],
        brands: payload.brands || [],
        banners: payload.banners || [],
      });
    } catch (err) {
      setError(err.message || 'بارگذاری فروشگاه ممکن نشد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo(() => ({
    ...data,
    loading,
    error,
    reload,
    categoryBySlug: (slug) => data.categories.find((c) => c.slug === slug) || null,
  }), [data, loading, error, reload]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}

/* ------------------------------------------------------------------- auth */

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    api.me()
      .then((payload) => {
        if (active) setUser(payload.user || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, []);

  const login = useCallback(async (credentials) => {
    const payload = await api.login(credentials);
    setUser(payload.user);
    return payload.user;
  }, []);

  const register = useCallback(async (details) => {
    const payload = await api.register(details);
    setUser(payload.user);
    return payload.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({
    user,
    ready,
    login,
    register,
    logout,
    isAdmin: Boolean(user && user.role === 'admin'),
  }), [user, ready, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/* ------------------------------------------------------------------- cart */

function readCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && item.productId)
      .map((item) => ({
        productId: Number(item.productId),
        slug: String(item.slug || ''),
        title: String(item.title || ''),
        image: String(item.image || ''),
        price: Number(item.price) || 0,
        qty: Math.min(20, Math.max(1, Number(item.qty) || 1)),
        color: String(item.color || ''),
        maxStock: Number(item.maxStock) || 0,
      }));
  } catch {
    return [];
  }
}

function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const { product, qty = 1, color = '' } = action;
      const id = Number(product.id);
      const existing = state.find((item) => item.productId === id && item.color === color);
      if (existing) {
        return state.map((item) => (item === existing
          ? { ...item, qty: Math.min(20, item.qty + qty) }
          : item));
      }
      return [...state, {
        productId: id,
        slug: product.slug,
        title: product.title,
        image: product.image,
        price: product.price,
        qty: Math.min(20, Math.max(1, qty)),
        color,
        maxStock: product.stock,
      }];
    }
    case 'qty':
      return state
        .map((item) => (item.productId === action.productId && item.color === action.color
          ? { ...item, qty: Math.min(20, Math.max(0, action.qty)) }
          : item))
        .filter((item) => item.qty > 0);
    case 'remove':
      return state.filter((item) => !(item.productId === action.productId && item.color === action.color));
    case 'clear':
      return [];
    case 'replace':
      return action.items;
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const [items, dispatch] = useReducer(cartReducer, undefined, readCart);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      /* storage is unavailable — the cart simply stays in memory */
    }
  }, [items]);

  const add = useCallback((product, qty = 1, color = '') => {
    dispatch({ type: 'add', product, qty, color });
  }, []);

  const setQty = useCallback((productId, color, qty) => {
    dispatch({ type: 'qty', productId, color, qty });
  }, []);

  const remove = useCallback((productId, color) => {
    dispatch({ type: 'remove', productId, color });
  }, []);

  const clear = useCallback(() => dispatch({ type: 'clear' }), []);

  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const value = useMemo(() => ({
    items, add, setQty, remove, clear, count, subtotal,
    setItems: (next) => dispatch({ type: 'replace', items: next }),
  }), [items, add, setQty, remove, clear, count, subtotal]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside CartProvider');
  return value;
}

/* ------------------------------------------------------------------ toast */

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const push = useCallback((message, tone = 'default') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((current) => [...current, { id, message, tone }]);
    setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3600);
  }, []);

  const value = useMemo(() => ({
    toast: push,
    success: (message) => push(message, 'success'),
    error: (message) => push(message, 'error'),
  }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="nx-toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`nx-toast${toast.tone === 'error' ? ' nx-toast--error' : ''}${toast.tone === 'success' ? ' nx-toast--success' : ''}`}>
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used inside ToastProvider');
  return value;
}
