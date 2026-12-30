import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Tag } from 'lucide-react';
import { api } from '../lib/api.js';
import { useCart, useToast } from '../lib/store.jsx';
import { money } from '../lib/format.js';

export default function Cart() {
  const { items, setQty, remove, subtotal, clear } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [checking, setChecking] = useState(false);

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    setChecking(true);
    try {
      const payload = await api.coupon(code);
      setCoupon(payload.coupon);
      toast.success(`کد «${payload.coupon.code}» اعمال شد.`);
    } catch (error) {
      setCoupon(null);
      toast.error(error.message);
    } finally {
      setChecking(false);
    }
  };

  const discount = coupon
    ? (coupon.kind === 'percent'
      ? Math.round((subtotal * coupon.value) / 100)
      : coupon.value)
    : 0;
  const capped = coupon && coupon.maxDiscount ? Math.min(discount, coupon.maxDiscount) : discount;
  const total = Math.max(0, subtotal - capped);

  if (items.length === 0) {
    return (
      <div className="nx-container nx-page">
        <div className="nx-empty nx-card">
          <h3>سبد خرید شما خالی است</h3>
          <p>محصولات مورد نظرتان را به سبد اضافه کنید.</p>
          <Link to="/" className="nx-button">مشاهدهٔ فروشگاه</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="nx-container nx-page">
      <div className="nx-steps">
        <span className="is-active"><i>۱</i> سبد خرید</span>
        <span aria-hidden>‹</span>
        <span><i>۲</i> اطلاعات ارسال</span>
        <span aria-hidden>‹</span>
        <span><i>۳</i> ثبت سفارش</span>
      </div>

      <div className="nx-cart-layout">
        <div className="nx-card" style={{ padding: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--iren-border)' }}>
            <strong style={{ fontSize: 'var(--nx-text-sm)' }}>سبد خرید شما ({money(items.length)} کالا)</strong>
            <button
              type="button"
              onClick={() => { clear(); toast.toast('سبد خرید خالی شد.'); }}
              style={{ color: 'var(--iren-danger)', fontSize: 'var(--nx-text-xs)' }}
            >
              حذف همه
            </button>
          </div>

          {items.map((item) => (
            <div className="nx-line" key={`${item.productId}-${item.color}`} style={{ padding: '14px 14px' }}>
              <Link className="nx-line-media" to={`/product/${item.slug}`}>
                <img src={item.image} alt={item.title} width="150" height="150" />
              </Link>
              <div>
                <Link to={`/product/${item.slug}`}><h4>{item.title}</h4></Link>
                {item.color && (
                  <p className="nx-muted" style={{ fontSize: 'var(--nx-text-2xs)' }}>رنگ: {item.color}</p>
                )}
                {item.maxStock > 0 && item.qty >= item.maxStock && (
                  <p style={{ color: 'var(--iren-danger)', fontSize: 'var(--nx-text-2xs)' }}>
                    بیشتر از موجودی انبار نیست
                  </p>
                )}
                <div className="nx-line-foot">
                  <span className="nx-qty">
                    <button type="button" onClick={() => setQty(item.productId, item.color, item.qty - 1)} aria-label="کاهش">−</button>
                    <span>{money(item.qty)}</span>
                    <button
                      type="button"
                      onClick={() => setQty(item.productId, item.color, item.qty + 1)}
                      disabled={item.maxStock > 0 && item.qty >= item.maxStock}
                      aria-label="افزایش"
                    >
                      +
                    </button>
                  </span>
                  <span style={{ fontSize: 'var(--nx-text-sm)' }}>
                    {money(item.price)} <small className="nx-muted">تومان</small>
                  </span>
                  <strong>{money(item.price * item.qty)}</strong>
                  <button
                    type="button"
                    onClick={() => remove(item.productId, item.color)}
                    aria-label="حذف کالا"
                    style={{ color: 'var(--iren-danger)' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="nx-summary">
          <h3>خلاصهٔ سفارش</h3>

          <div className="nx-coupon">
            <input
              type="text"
              value={couponCode}
              onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
              placeholder="کد تخفیف"
              aria-label="کد تخفیف"
            />
            <button type="button" className="nx-button nx-button--small" onClick={applyCoupon} disabled={checking}>
              <Tag size={14} /> اعمال
            </button>
          </div>

          {coupon && (
            <p className="nx-form-ok">
              کد {coupon.code} فعال شد
              {coupon.kind === 'percent' ? ` (${money(coupon.value)}٪)` : ` (${money(coupon.value)} تومان)`}
            </p>
          )}

          <div className="nx-summary-row">
            <span>مبلغ کالاها</span>
            <span>{money(subtotal)} تومان</span>
          </div>
          {capped > 0 && (
            <div className="nx-summary-row" style={{ color: 'var(--iren-success)' }}>
              <span>تخفیف</span>
              <span>{money(capped)} تومان</span>
            </div>
          )}
          <div className="nx-summary-row">
            <span>هزینهٔ ارسال</span>
            <span>{subtotal - capped >= 5_000_000 ? 'رایگان' : 'در تسویه محاسبه می‌شود'}</span>
          </div>
          <div className="nx-summary-row is-total">
            <span>مبلغ قابل پرداخت</span>
            <span>{money(total)} تومان</span>
          </div>

          <button type="button" className="nx-button nx-button--gold nx-button--block" style={{ marginTop: 14 }} onClick={() => navigate('/checkout')}>
            ادامهٔ فرایند خرید
          </button>
          <Link to="/" className="nx-button nx-button--ghost nx-button--block" style={{ marginTop: 10 }}>
            بازگشت به فروشگاه
          </Link>
        </aside>
      </div>
    </div>
  );
}
