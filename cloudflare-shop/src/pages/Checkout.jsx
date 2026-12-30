import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, MapPin, Upload } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth, useCart, useToast } from '../lib/store.jsx';
import { money } from '../lib/format.js';

const EMPTY_FORM = {
  receiverName: '', receiverPhone: '', province: '', city: '', line: '',
  postalCode: '', label: 'خانه', isDefault: true,
};

export default function Checkout() {
  const { user } = useAuth();
  const { items, subtotal, clear, setItems } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [shippingType, setShippingType] = useState('normal');
  const [paymentMethod, setPaymentMethod] = useState('card-to-card');
  const [note, setNote] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [receipt, setReceipt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (!user) {
      navigate('/auth/login?next=/checkout');
      return;
    }
    api.addresses()
      .then((payload) => {
        setAddresses(payload.addresses || []);
        const preferred = (payload.addresses || []).find((a) => a.isDefault) || (payload.addresses || [])[0];
        if (preferred) {
          setSelectedAddress(preferred.id);
          setForm({
            receiverName: preferred.name,
            receiverPhone: preferred.phone,
            province: preferred.province,
            city: preferred.city,
            line: preferred.line,
            postalCode: preferred.postalCode,
            label: preferred.label,
            isDefault: false,
          });
        }
      })
      .catch(() => {});
  }, [user, navigate]);

  const discount = coupon
    ? Math.min(
      coupon.kind === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value,
      coupon.maxDiscount || Infinity,
    )
    : 0;
  const shipping = shippingType === 'express' ? 900_000 : (subtotal - discount >= 5_000_000 ? 0 : 450_000);
  const total = Math.max(0, subtotal - discount + shipping);

  const update = (changes) => setForm((current) => ({ ...current, ...changes }));

  const saveAddress = async (event) => {
    event.preventDefault();
    try {
      const payload = await api.addAddress(form);
      setAddresses((current) => [payload.address, ...current]);
      setSelectedAddress(payload.address.id);
      toast.success('نشانی ذخیره شد.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    try {
      const payload = await api.coupon(code);
      setCoupon(payload.coupon);
      toast.success(`کد «${payload.coupon.code}» اعمال شد.`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const onReceipt = (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (file.size > 2_500_000) {
      toast.error('حجم تصویر رسید نباید بیشتر از ۲.۵ مگابایت باشد.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setReceipt(String(reader.result));
    reader.readAsDataURL(file);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!items.length) {
      toast.error('سبد خرید خالی است.');
      return;
    }
    if (form.receiverName.trim().length < 2 || !form.line.trim()) {
      toast.error('نام گیرنده و نشانی را کامل وارد کنید.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = await api.placeOrder({
        items: items.map((item) => ({ productId: item.productId, qty: item.qty, color: item.color })),
        receiverName: form.receiverName,
        receiverPhone: form.receiverPhone,
        address: [form.province, form.city, form.line, form.postalCode].filter(Boolean).join('، '),
        shippingType,
        paymentMethod,
        couponCode: coupon ? coupon.code : '',
        note,
        receipt,
      });
      setDone(payload.order);
      clear();
      setItems([]);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="nx-container nx-page">
        <div className="nx-card" style={{ maxWidth: 560, margin: '40px auto', padding: 32, textAlign: 'center' }}>
          <span
            style={{
              width: 60, height: 60, borderRadius: '50%', background: 'var(--iren-gold-soft)',
              color: 'var(--iren-success)', display: 'grid', placeItems: 'center', margin: '0 auto 16px',
            }}
          >
            <Check size={28} />
          </span>
          <h1 style={{ fontSize: 'var(--nx-text-xl)', marginBottom: 8 }}>سفارش شما ثبت شد</h1>
          <p className="nx-muted" style={{ marginBottom: 6 }}>
            شمارهٔ سفارش: <strong>{done.orderNo}</strong>
          </p>
          <p className="nx-muted" style={{ marginBottom: 20 }}>
            مبلغ پرداختی: {money(done.total)} تومان
          </p>
          <p style={{ fontSize: 'var(--nx-text-sm)', marginBottom: 22 }}>
            {paymentMethod === 'card-to-card'
              ? 'مبلغ را به شمارهٔ کارت زیر واریز کنید و تصویر رسید را در بخش «پیگیری سفارش» بارگذاری کنید.'
              : 'سفارش شما در وضعیت «در انتظار پرداخت» است.'}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/account/orders" className="nx-button nx-button--gold">پیگیری سفارش</Link>
            <Link to="/" className="nx-button nx-button--ghost">بازگشت به فروشگاه</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="nx-container nx-page">
      <div className="nx-steps">
        <span><i>۱</i> سبد خرید</span>
        <span aria-hidden>‹</span>
        <span className="is-active"><i>۲</i> اطلاعات ارسال</span>
        <span aria-hidden>‹</span>
        <span><i>۳</i> ثبت سفارش</span>
      </div>

      <form className="nx-checkout" onSubmit={submit}>
        <div>
          {addresses.length > 0 && (
            <div className="nx-panel">
              <h3>نشانی‌های ذخیره‌شده</h3>
              {addresses.map((address) => (
                <div
                  key={address.id}
                  className={`nx-address-card${selectedAddress === address.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setSelectedAddress(address.id);
                    update({
                      receiverName: address.name,
                      receiverPhone: address.phone,
                      province: address.province,
                      city: address.city,
                      line: address.line,
                      postalCode: address.postalCode,
                    });
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => { if (event.key === 'Enter') setSelectedAddress(address.id); }}
                >
                  <h4><MapPin size={14} style={{ verticalAlign: -2 }} /> {address.label}</h4>
                  <p>{address.name} — {address.phone}</p>
                  <p>{[address.province, address.city, address.line].filter(Boolean).join('، ')}</p>
                </div>
              ))}
            </div>
          )}

          <div className="nx-panel">
            <h3>اطلاعات گیرنده</h3>
            <div className="nx-field-row">
              <label className="nx-field">
                <span>نام و نام خانوادگی</span>
                <input
                  className="nx-input"
                  value={form.receiverName}
                  onChange={(event) => update({ receiverName: event.target.value })}
                  required
                />
              </label>
              <label className="nx-field">
                <span>شمارهٔ موبایل</span>
                <input
                  className="nx-input"
                  value={form.receiverPhone}
                  onChange={(event) => update({ receiverPhone: event.target.value })}
                  placeholder="09120000000"
                  inputMode="tel"
                  required
                />
              </label>
            </div>
            <div className="nx-field-row">
              <label className="nx-field">
                <span>استان</span>
                <input className="nx-input" value={form.province} onChange={(event) => update({ province: event.target.value })} />
              </label>
              <label className="nx-field">
                <span>شهر</span>
                <input className="nx-input" value={form.city} onChange={(event) => update({ city: event.target.value })} />
              </label>
            </div>
            <label className="nx-field">
              <span>نشانی کامل پستی</span>
              <textarea
                className="nx-textarea"
                style={{ minHeight: 90 }}
                value={form.line}
                onChange={(event) => update({ line: event.target.value })}
                placeholder="خیابان، کوچه، پلاک، واحد"
                required
              />
            </label>
            <label className="nx-field" style={{ maxWidth: 220 }}>
              <span>کد پستی</span>
              <input className="nx-input" value={form.postalCode} onChange={(event) => update({ postalCode: event.target.value })} />
            </label>
            <button type="button" className="nx-button nx-button--ghost nx-button--small" onClick={saveAddress}>
              ذخیرهٔ این نشانی
            </button>
          </div>

          <div className="nx-panel">
            <h3>روش ارسال</h3>
            <label className={`nx-pay-option${shippingType === 'normal' ? ' is-active' : ''}`}>
              <input type="radio" name="shipping" checked={shippingType === 'normal'} onChange={() => setShippingType('normal')} />
              <div>
                <strong style={{ fontSize: 'var(--nx-text-sm)' }}>پست پیشتاز (۲ تا ۴ روز کاری)</strong>
                <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>
                  {subtotal - discount >= 5_000_000 ? 'رایگان برای خرید بالای ۵ میلیون تومان' : '۴۵۰٬۰۰۰ تومان'}
                </p>
              </div>
            </label>
            <label className={`nx-pay-option${shippingType === 'express' ? ' is-active' : ''}`}>
              <input type="radio" name="shipping" checked={shippingType === 'express'} onChange={() => setShippingType('express')} />
              <div>
                <strong style={{ fontSize: 'var(--nx-text-sm)' }}>ارسال فوری (۲۴ ساعت)</strong>
                <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>۹۰۰٬۰۰۰ تومان — فقط تهران</p>
              </div>
            </label>
          </div>

          <div className="nx-panel">
            <h3>روش پرداخت</h3>
            <label className={`nx-pay-option${paymentMethod === 'card-to-card' ? ' is-active' : ''}`}>
              <input type="radio" name="payment" checked={paymentMethod === 'card-to-card'} onChange={() => setPaymentMethod('card-to-card')} />
              <div>
                <strong style={{ fontSize: 'var(--nx-text-sm)' }}>کارت به کارت</strong>
                <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>پس از ثبت سفارش، شمارهٔ کارت را می‌بینید و رسید را بارگذاری می‌کنید.</p>
              </div>
            </label>
            <label className={`nx-pay-option${paymentMethod === 'online' ? ' is-active' : ''}`}>
              <input type="radio" name="payment" checked={paymentMethod === 'online'} onChange={() => setPaymentMethod('online')} />
              <div>
                <strong style={{ fontSize: 'var(--nx-text-sm)' }}>پرداخت اینترنتی</strong>
                <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>درگاه بانکی — پس از اتصال در دسترس قرار می‌گیرد.</p>
              </div>
            </label>

            {paymentMethod === 'card-to-card' && (
              <div className="nx-receipt">
                {receipt ? (
                  <>
                    <img src={receipt} alt="رسید پرداخت" />
                    <button type="button" className="nx-link" style={{ marginTop: 10 }} onClick={() => setReceipt('')}>
                      تغییر تصویر
                    </button>
                  </>
                ) : (
                  <label className="nx-button nx-button--ghost nx-button--small" style={{ cursor: 'pointer' }}>
                    <Upload size={15} /> بارگذاری تصویر رسید (اختیاری)
                    <input type="file" accept="image/*" onChange={onReceipt} style={{ display: 'none' }} />
                  </label>
                )}
              </div>
            )}

            <label className="nx-field" style={{ marginTop: 16 }}>
              <span>توضیحات سفارش (اختیاری)</span>
              <textarea
                className="nx-textarea"
                style={{ minHeight: 80 }}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          </div>
        </div>

        <aside className="nx-summary">
          <h3>سفارش شما</h3>
          {items.map((item) => (
            <div key={`${item.productId}-${item.color}`} style={{ display: 'flex', gap: 10, paddingBlock: 8, borderBottom: '1px solid var(--iren-border)' }}>
              <img
                src={item.image}
                alt=""
                width="44"
                height="44"
                style={{ borderRadius: 'var(--nx-radius)', objectFit: 'cover' }}
              />
              <div style={{ flex: 1, fontSize: 'var(--nx-text-xs)' }}>
                <div style={{ fontWeight: 600 }}>{item.title}</div>
                <div className="nx-muted">تعداد {money(item.qty)}</div>
              </div>
              <span style={{ fontSize: 'var(--nx-text-xs)', fontWeight: 600 }}>{money(item.price * item.qty)}</span>
            </div>
          ))}

          <div className="nx-coupon">
            <input
              type="text"
              value={couponCode}
              onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
              placeholder="کد تخفیف"
              aria-label="کد تخفیف"
            />
            <button type="button" className="nx-button nx-button--small" onClick={applyCoupon}>اعمال</button>
          </div>

          <div className="nx-summary-row">
            <span>مبلغ کالاها</span>
            <span>{money(subtotal)} تومان</span>
          </div>
          {discount > 0 && (
            <div className="nx-summary-row" style={{ color: 'var(--iren-success)' }}>
              <span>تخفیف</span>
              <span>{money(discount)} تومان</span>
            </div>
          )}
          <div className="nx-summary-row">
            <span>ارسال</span>
            <span>{shipping ? `${money(shipping)} تومان` : 'رایگان'}</span>
          </div>
          <div className="nx-summary-row is-total">
            <span>مبلغ قابل پرداخت</span>
            <span>{money(total)} تومان</span>
          </div>

          <button type="submit" className="nx-button nx-button--gold nx-button--block" style={{ marginTop: 14 }} disabled={submitting}>
            {submitting ? <span className="nx-spin" /> : 'ثبت نهایی سفارش'}
          </button>
          <p className="nx-muted" style={{ fontSize: 'var(--nx-text-2xs)', marginTop: 10, lineHeight: 1.9 }}>
            با ثبت سفارش، قوانین فروشگاه و شرایط بازگشت کالا را می‌پذیرید.
          </p>
          {paymentMethod === 'card-to-card' && (
            <div style={{ marginTop: 12, padding: 12, background: 'var(--iren-cream)', borderRadius: 'var(--nx-radius)', fontSize: 'var(--nx-text-xs)' }}>
              <strong>شمارهٔ کارت:</strong> 6037-9999-8888-0001
              <button
                type="button"
                className="nx-link"
                style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}
                onClick={() => {
                  if (navigator.clipboard) navigator.clipboard.writeText('6037999988880001');
                  toast.success('شمارهٔ کارت کپی شد.');
                }}
              >
                <Copy size={13} /> کپی شمارهٔ کارت
              </button>
            </div>
          )}
        </aside>
      </form>
    </div>
  );
}
