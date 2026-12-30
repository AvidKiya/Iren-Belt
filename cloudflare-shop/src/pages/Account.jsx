import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Heart, LogOut, MapPin, Package, ShoppingBag, Trash2, User, Wallet,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth, useToast } from '../lib/store.jsx';
import { dateTimeFa, money } from '../lib/format.js';
import ProductCard from '../components/ProductCard.jsx';

const TABS = [
  { key: 'profile', label: 'اطلاعات حساب', icon: User },
  { key: 'orders', label: 'سفارش‌های من', icon: ShoppingBag },
  { key: 'addresses', label: 'نشانی‌ها', icon: MapPin },
  { key: 'favorites', label: 'علاقه‌مندی‌ها', icon: Heart },
];

export default function Account() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'profile';

  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/auth/login?next=/account');
      return;
    }
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const [o, a, f] = await Promise.all([
          api.orders().catch(() => ({ orders: [] })),
          api.addresses().catch(() => ({ addresses: [] })),
          api.favorites().catch(() => ({ products: [] })),
        ]);
        if (!active) return;
        setOrders(o.orders || []);
        setAddresses(a.addresses || []);
        setFavorites(f.products || []);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user, navigate]);

  const removeAddress = async (id) => {
    try {
      await api.deleteAddress(id);
      setAddresses((current) => current.filter((address) => address.id !== id));
      toast.success('نشانی حذف شد.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const removeFavorite = async (productId) => {
    try {
      await api.removeFavorite(productId);
      setFavorites((current) => current.filter((product) => product.id !== productId));
      toast.success('از علاقه‌مندی‌ها حذف شد.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  if (!user) return null;

  return (
    <div className="nx-container nx-page">
      <div className="nx-section-head">
        <div>
          <h1 style={{ fontSize: 'var(--nx-text-xl)' }}>حساب کاربری</h1>
          <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>
            خوش آمدید، {user.name} — {user.email}
          </p>
        </div>
        <button
          type="button"
          className="nx-button nx-button--ghost nx-button--small"
          onClick={async () => { await logout(); navigate('/'); }}
        >
          <LogOut size={15} /> خروج
        </button>
      </div>

      <div className="nx-account">
        <nav className="nx-account-nav" aria-label="بخش‌های حساب">
          {TABS.map((item) => (
            <Link
              key={item.key}
              to={`/account?tab=${item.key}`}
              className={tab === item.key ? 'is-active' : ''}
            >
              <item.icon size={16} /> {item.label}
            </Link>
          ))}
          {user.role === 'admin' && (
            <Link to="/admin" className={window.location.pathname.startsWith('/admin') ? 'is-active' : ''}>
              <Wallet size={16} /> پنل مدیریت
            </Link>
          )}
        </nav>

        <div>
          {tab === 'profile' && (
            <div className="nx-panel">
              <h3>اطلاعات حساب</h3>
              <div className="nx-field-row">
                <label className="nx-field">
                  <span>نام</span>
                  <input className="nx-input" value={user.name} readOnly />
                </label>
                <label className="nx-field">
                  <span>ایمیل</span>
                  <input className="nx-input" value={user.email} readOnly />
                </label>
              </div>
              <label className="nx-field" style={{ maxWidth: 260 }}>
                <span>شمارهٔ تماس</span>
                <input className="nx-input" value={user.phone || '—'} readOnly />
              </label>
              <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>
                عضویت از {dateTimeFa(user.createdAt)}
              </p>
            </div>
          )}

          {tab === 'orders' && (
            <div>
              {loading ? (
                <div className="nx-skeleton" style={{ height: 180 }} />
              ) : orders.length === 0 ? (
                <div className="nx-empty nx-card">
                  <Package size={38} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
                  <h3>هنوز سفارشی ثبت نکرده‌اید</h3>
                  <p>اولین خرید خود را از فروشگاه انجام دهید.</p>
                  <Link to="/" className="nx-button">مشاهدهٔ فروشگاه</Link>
                </div>
              ) : (
                orders.map((order) => (
                  <div className="nx-order" key={order.id}>
                    <div className="nx-order-head">
                      <span>
                        سفارش <strong>{order.orderNo}</strong> — {dateTimeFa(order.createdAt)}
                      </span>
                      <span className="nx-badge">{order.statusFa}</span>
                      <strong>{money(order.total)} تومان</strong>
                    </div>
                    {order.trackingCode && (
                      <p style={{ fontSize: 'var(--nx-text-xs)', marginTop: 10 }}>
                        کد رهگیری: <strong>{order.trackingCode}</strong>
                      </p>
                    )}
                    {order.note && (
                      <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)', marginTop: 6 }}>
                        توضیحات: {order.note}
                      </p>
                    )}
                    {order.receipt && (
                      <div style={{ marginTop: 10 }}>
                        <img
                          src={order.receipt}
                          alt="رسید پرداخت"
                          style={{ maxHeight: 120, borderRadius: 'var(--nx-radius)', border: '1px solid var(--iren-border)' }}
                        />
                      </div>
                    )}
                    <div className="nx-order-items">
                      {order.items.map((item) => (
                        <img key={item.id} src={item.image} alt={item.title} title={item.title} width="62" height="62" />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div>
              {addresses.length === 0 ? (
                <div className="nx-empty nx-card">
                  <MapPin size={38} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
                  <h3>نشانی ذخیره‌شده‌ای ندارید</h3>
                  <p>هنگام تسویهٔ حساب می‌توانید نشانی خود را ذخیره کنید.</p>
                  <Link to="/checkout" className="nx-button">رفتن به تسویهٔ حساب</Link>
                </div>
              ) : (
                addresses.map((address) => (
                  <div className="nx-panel" key={address.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                      <div>
                        <h3 style={{ marginBottom: 6 }}>
                          {address.label}
                          {address.isDefault && <span className="nx-badge" style={{ marginInlineStart: 8 }}>پیش‌فرض</span>}
                        </h3>
                        <p className="nx-muted" style={{ fontSize: 'var(--nx-text-sm)' }}>
                          {address.name} — {address.phone}
                        </p>
                        <p className="nx-muted" style={{ fontSize: 'var(--nx-text-sm)' }}>
                          {[address.province, address.city, address.line, address.postalCode].filter(Boolean).join('، ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="nx-button nx-button--danger nx-button--small"
                        onClick={() => removeAddress(address.id)}
                      >
                        <Trash2 size={14} /> حذف
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'favorites' && (
            <div>
              {favorites.length === 0 ? (
                <div className="nx-empty nx-card">
                  <Heart size={38} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
                  <h3>لیست علاقه‌مندی خالی است</h3>
                  <p>محصولاتی که دوست دارید را اینجا نگه دارید.</p>
                  <Link to="/" className="nx-button">مشاهدهٔ فروشگاه</Link>
                </div>
              ) : (
                <div className="nx-grid">
                  {favorites.map((product) => (
                    <div key={product.id} style={{ position: 'relative' }}>
                      <ProductCard product={product} />
                      <button
                        type="button"
                        className="nx-button nx-button--danger nx-button--small"
                        style={{ marginTop: 8, width: '100%' }}
                        onClick={() => removeFavorite(product.id)}
                      >
                        <Trash2 size={14} /> حذف از علاقه‌مندی‌ها
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
