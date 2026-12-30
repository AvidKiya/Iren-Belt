import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3, LayoutDashboard, MessageSquare, Package, Save, Tag, Trash2, Truck,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth, useToast } from '../lib/store.jsx';
import { dateTimeFa, money } from '../lib/format.js';

const SECTIONS = [
  { key: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { key: 'products', label: 'محصولات', icon: Package },
  { key: 'orders', label: 'سفارش‌ها', icon: Truck },
  { key: 'coupons', label: 'کدهای تخفیف', icon: Tag },
  { key: 'comments', label: 'دیدگاه‌ها', icon: MessageSquare },
];

const STATUSES = [
  { value: 'pending', label: 'در انتظار پرداخت' },
  { value: 'paid', label: 'پرداخت شده' },
  { value: 'processing', label: 'در حال آماده‌سازی' },
  { value: 'shipped', label: 'ارسال شده' },
  { value: 'delivered', label: 'تحویل داده شده' },
  { value: 'cancelled', label: 'لغو شده' },
  { value: 'rejected', label: 'رسید رد شد' },
];

export default function Admin() {
  const { user, isAdmin, ready } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [section, setSection] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      navigate('/auth/login?next=/admin');
      return;
    }
    if (!isAdmin) {
      toast.error('این بخش فقط برای مدیران در دسترس است.');
      navigate('/account');
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user, isAdmin]);

  const load = async () => {
    setLoading(true);
    try {
      const [s, p, o, c, r] = await Promise.all([
        api.admin.stats().catch(() => ({ stats: null })),
        api.admin.products().catch(() => ({ products: [] })),
        api.admin.orders().catch(() => ({ orders: [] })),
        api.admin.coupons().catch(() => ({ coupons: [] })),
        api.admin.comments().catch(() => ({ comments: [] })),
      ]);
      setStats(s.stats);
      setProducts(p.products || []);
      setOrders(o.orders || []);
      setCoupons(c.coupons || []);
      setComments(r.comments || []);
    } finally {
      setLoading(false);
    }
  };

  const setOrderStatus = async (id, status, trackingCode) => {
    try {
      await api.admin.setOrderStatus(id, { status, trackingCode });
      setOrders((current) => current.map((order) => (
        order.id === id ? { ...order, status, trackingCode: trackingCode || order.trackingCode } : order
      )));
      toast.success('وضعیت سفارش به‌روزرسانی شد.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const removeProduct = async (id) => {
    try {
      await api.admin.deleteProduct(id);
      setProducts((current) => current.filter((product) => product.id !== id));
      toast.success('محصول حذف شد.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const removeComment = async (id) => {
    try {
      await api.admin.deleteComment(id);
      setComments((current) => current.filter((comment) => comment.id !== id));
      toast.success('دیدگاه حذف شد.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const removeCoupon = async (code) => {
    try {
      await api.admin.deleteCoupon(code);
      setCoupons((current) => current.filter((coupon) => coupon.code !== code));
      toast.success('کد تخفیف حذف شد.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  if (!ready || !user || !isAdmin) return null;

  return (
    <div className="nx-admin">
      <div className="nx-admin-shell">
        <aside className="nx-admin-side">
          <h3>پنل مدیریت ایرن</h3>
          {SECTIONS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={section === item.key ? 'is-active' : ''}
              onClick={() => setSection(item.key)}
            >
              <item.icon size={16} /> {item.label}
            </button>
          ))}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '10px 12px', fontSize: 'var(--nx-text-sm)', color: '#a8a49c' }}>
            <BarChart3 size={16} /> بازگشت به فروشگاه
          </Link>
        </aside>

        <div>
          {loading && <div className="nx-skeleton" style={{ height: 320 }} />}

          {!loading && section === 'dashboard' && (
            <>
              <div className="nx-stats">
                <Stat label="محصولات" value={money(stats?.products || 0)} />
                <Stat label="سفارش‌ها" value={money(stats?.orders || 0)} />
                <Stat label="سفارش‌های باز" value={money(stats?.openOrders || 0)} />
                <Stat label="مشتریان" value={money(stats?.customers || 0)} />
                <Stat label="فروش کل" value={`${money(stats?.revenue || 0)} تومان`} />
              </div>

              <div className="nx-table-wrap">
                <table className="nx-table">
                  <thead>
                    <tr>
                      <th>شمارهٔ سفارش</th>
                      <th>مشتری</th>
                      <th>مبلغ</th>
                      <th>وضعیت</th>
                      <th>تاریخ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(stats?.recentOrders || []).map((order) => (
                      <tr key={order.id}>
                        <td>{order.orderNo}</td>
                        <td>{order.receiverName}</td>
                        <td>{money(order.total)}</td>
                        <td><span className="nx-badge">{order.statusFa}</span></td>
                        <td>{dateTimeFa(order.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="nx-table-wrap" style={{ marginTop: 18 }}>
                <table className="nx-table">
                  <thead>
                    <tr>
                      <th>محصول</th>
                      <th>قیمت</th>
                      <th>موجودی</th>
                      <th>فروش</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(stats?.topProducts || []).map((product) => (
                      <tr key={product.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                            <img src={product.image} alt="" width="40" height="40" />
                            {product.title}
                          </div>
                        </td>
                        <td>{money(product.price)}</td>
                        <td>{money(product.stock)}</td>
                        <td>{money(product.sold)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {!loading && section === 'products' && (
            <div className="nx-table-wrap">
              <table className="nx-table">
                <thead>
                  <tr>
                    <th>محصول</th>
                    <th>دسته‌بندی</th>
                    <th>قیمت</th>
                    <th>موجودی</th>
                    <th>فروش</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                          <img src={product.image} alt="" width="40" height="40" />
                          <span>{product.title}</span>
                        </div>
                      </td>
                      <td>{product.category ? product.category.name : '—'}</td>
                      <td>{money(product.price)}</td>
                      <td>{money(product.stock)}</td>
                      <td>{money(product.sold)}</td>
                      <td>
                        <button
                          type="button"
                          className="nx-button nx-button--danger nx-button--small"
                          onClick={() => removeProduct(product.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && section === 'orders' && (
            <div>
              {orders.map((order) => (
                <div className="nx-panel" key={order.id} style={{ background: '#fff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                    <div>
                      <strong>{order.orderNo}</strong>
                      <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>
                        {order.receiverName} — {order.receiverPhone}
                      </p>
                      <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>{order.address}</p>
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <strong style={{ display: 'block' }}>{money(order.total)} تومان</strong>
                      <span className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>{dateTimeFa(order.createdAt)}</span>
                    </div>
                  </div>

                  {order.items.map((item) => (
                    <div key={item.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--iren-border)' }}>
                      <img src={item.image} alt="" width="40" height="40" style={{ borderRadius: 'var(--nx-radius)' }} />
                      <span style={{ flex: 1, fontSize: 'var(--nx-text-xs)' }}>{item.title}</span>
                      <span style={{ fontSize: 'var(--nx-text-xs)' }}>{money(item.qty)} × {money(item.price)}</span>
                    </div>
                  ))}

                  {order.receipt && (
                    <div style={{ marginTop: 10 }}>
                      <span className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>رسید پرداخت:</span>
                      <img src={order.receipt} alt="رسید" style={{ maxHeight: 130, marginTop: 6, borderRadius: 'var(--nx-radius)', border: '1px solid var(--iren-border)' }} />
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                    <select
                      className="nx-select"
                      style={{ width: 'auto', minWidth: 180, minHeight: 38 }}
                      value={order.status}
                      onChange={(event) => setOrderStatus(order.id, event.target.value, order.trackingCode || '')}
                    >
                      {STATUSES.map((status) => (
                        <option key={status.value} value={status.value}>{status.label}</option>
                      ))}
                    </select>
                    <input
                      className="nx-input"
                      style={{ width: 'auto', minWidth: 180, minHeight: 38 }}
                      placeholder="کد رهگیری"
                      defaultValue={order.trackingCode || ''}
                      onBlur={(event) => {
                        if (event.target.value !== (order.trackingCode || '')) {
                          setOrderStatus(order.id, order.status, event.target.value);
                        }
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && section === 'coupons' && (
            <div>
              <CouponForm onCreated={(coupon) => setCoupons((current) => [coupon, ...current])} />
              <div className="nx-table-wrap" style={{ marginTop: 16 }}>
                <table className="nx-table">
                  <thead>
                    <tr>
                      <th>کد</th>
                      <th>نوع</th>
                      <th>مقدار</th>
                      <th>حداقل خرید</th>
                      <th>سقف تخفیف</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map((coupon) => (
                      <tr key={coupon.code}>
                        <td><strong>{coupon.code}</strong></td>
                        <td>{coupon.kind === 'percent' ? 'درصدی' : 'مبلغ ثابت'}</td>
                        <td>{coupon.kind === 'percent' ? `${money(coupon.value)}٪` : `${money(coupon.value)} تومان`}</td>
                        <td>{money(coupon.minTotal)}</td>
                        <td>{coupon.maxDiscount ? money(coupon.maxDiscount) : '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="nx-button nx-button--danger nx-button--small"
                            onClick={() => removeCoupon(coupon.code)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && section === 'comments' && (
            <div className="nx-table-wrap">
              <table className="nx-table">
                <thead>
                  <tr>
                    <th>کاربر</th>
                    <th>محصول</th>
                    <th>امتیاز</th>
                    <th>متن</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {comments.map((comment) => (
                    <tr key={comment.id}>
                      <td>{comment.name}</td>
                      <td>{comment.productTitle || '—'}</td>
                      <td>{money(comment.rating)}</td>
                      <td style={{ maxWidth: 320 }}>{comment.body}</td>
                      <td>
                        <button
                          type="button"
                          className="nx-button nx-button--danger nx-button--small"
                          onClick={() => removeComment(comment.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="nx-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function CouponForm({ onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({ code: '', kind: 'percent', value: '', minTotal: '', maxDiscount: '' });

  const submit = async (event) => {
    event.preventDefault();
    try {
      await api.admin.createCoupon(form);
      toast.success('کد تخفیف ساخته شد.');
      setForm({ code: '', kind: 'percent', value: '', minTotal: '', maxDiscount: '' });
      const payload = await api.admin.coupons();
      onCreated(payload.coupons || []);
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <form className="nx-panel" style={{ background: '#fff' }} onSubmit={submit}>
      <h3>کد تخفیف جدید</h3>
      <div className="nx-field-row">
        <label className="nx-field">
          <span>کد</span>
          <input
            className="nx-input"
            value={form.code}
            onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
            placeholder="IREN20"
            required
          />
        </label>
        <label className="nx-field">
          <span>نوع</span>
          <select className="nx-select" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
            <option value="percent">درصدی</option>
            <option value="amount">مبلغ ثابت</option>
          </select>
        </label>
      </div>
      <div className="nx-field-row">
        <label className="nx-field">
          <span>مقدار</span>
          <input
            className="nx-input"
            type="number"
            value={form.value}
            onChange={(event) => setForm({ ...form, value: event.target.value })}
            required
          />
        </label>
        <label className="nx-field">
          <span>حداقل مبلغ خرید</span>
          <input
            className="nx-input"
            type="number"
            value={form.minTotal}
            onChange={(event) => setForm({ ...form, minTotal: event.target.value })}
          />
        </label>
      </div>
      <button type="submit" className="nx-button nx-button--small"><Save size={14} /> ذخیرهٔ کد</button>
    </form>
  );
}
