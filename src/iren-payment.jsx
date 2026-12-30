import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle, Clock, Copy, CreditCard, FileImage, Image as ImageIcon, RefreshCw, ShieldCheck, Upload, X } from 'lucide-react';
import { formatIrenPrice, useIren } from './iren-store.jsx';

const MAX_RECEIPT_SIZE = 10 * 1024 * 1024;

function readReceipt(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('ابتدا تصویر رسید را انتخاب کنید.'));
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return reject(new Error('فرمت رسید باید JPG، PNG یا WEBP باشد.'));
    if (file.size > MAX_RECEIPT_SIZE) return reject(new Error('حجم رسید در نسخه نمایشی باید حداکثر ۱۰ مگابایت باشد.'));
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, size: file.size, dataUrl: reader.result });
    reader.onerror = () => reject(new Error('خواندن تصویر رسید انجام نشد.'));
    reader.readAsDataURL(file);
  });
}

async function copyText(value, notify) {
  const text = String(value || '');
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
    else {
      const field = document.createElement('textarea');
      field.value = text;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      document.execCommand('copy');
      field.remove();
    }
    notify('متن کپی شد');
  } catch { notify('کپی انجام نشد؛ متن را انتخاب کنید.', 'error'); }
}

function PaymentStatus({ status }) {
  const labels = {
    awaiting_payment: 'منتظر واریز', reviewing: 'در انتظار بررسی مدیر', payment_review: 'در انتظار بررسی مدیر',
    approved: 'تأیید شده', rejected: 'رد شده',
  };
  const Icon = status === 'approved' ? CheckCircle : status === 'rejected' ? X : Clock;
  return <span className={`nx-payment-status ${status}`}><Icon size={15} />{labels[status] || labels.awaiting_payment}</span>;
}

export default function PaymentPage() {
  const { orderId } = useParams();
  const { orders, payments, paymentSettings, submitPaymentReceipt, notify, wooMode, wooCheckoutUrl, wooConfig } = useIren();
  const order = orders.find((entry) => entry.id === orderId);
  const orderPayments = payments.filter((entry) => entry.orderId === orderId);
  const latest = orderPayments[0];
  const [receipt, setReceipt] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    setReceipt(null);
    setPreview('');
    setError('');
  }, [orderId]);
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    if (!order?.paymentExpiresAt) return undefined;
    const tick = () => setRemaining(Math.max(0, Math.ceil((order.paymentExpiresAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [order?.id, order?.paymentExpiresAt]);

  if (wooMode) {
    const checkoutUrl = wooCheckoutUrl || `${wooConfig?.homeUrl || '/'}checkout/`;
    return <div className="nx-container nx-page"><div className="nx-empty"><span className="nx-empty-icon"><ShieldCheck size={25} /></span><h2>پرداخت کارت‌به‌کارت غیرفعال است</h2><p>در حالت WooCommerce فقط درگاه‌های فعال همان پاسخ سبد استفاده می‌شوند. برای پرداخت، از تسویه WooCommerce یا حساب کاربری خود ادامه دهید.</p><a className="nx-button nx-button-dark" href={checkoutUrl}>رفتن به تسویه WooCommerce</a> <Link className="nx-button nx-button-soft" to="/my-account">حساب من</Link></div></div>;
  }

  if (!order) return <div className="nx-container nx-page"><div className="nx-empty"><span className="nx-empty-icon"><CreditCard size={25} /></span><h2>سفارش موردنظر یافت نشد</h2><p>از حساب خود سفارش را انتخاب کنید یا به فروشگاه برگردید.</p><Link className="nx-button nx-button-dark" to="/my-account">حساب من</Link></div></div>;

  const status = latest?.status || order.paymentStatus || 'awaiting_payment';
  const approved = status === 'approved';
  const reviewing = status === 'reviewing' || status === 'payment_review';
  const rejected = status === 'rejected';
  const expired = !approved && !reviewing && Boolean(order.paymentExpiresAt && remaining <= 0);
  const cardNumber = String(paymentSettings.cardNumber || '').replace(/\D/g, '');
  const formattedCard = cardNumber ? cardNumber.match(/.{1,4}/g)?.join(' ') || cardNumber : '—';

  const chooseReceipt = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    try {
      const data = await readReceipt(file);
      if (preview.startsWith('blob:')) URL.revokeObjectURL(preview);
      setReceipt(data);
      setPreview(data.dataUrl);
    } catch (err) { setError(err.message); }
  };
  const submit = () => {
    if (!receipt) { setError('ابتدا تصویر رسید را انتخاب کنید.'); return; }
    if (expired) { setError('زمان پرداخت به پایان رسیده است؛ با پشتیبانی تماس بگیرید.'); return; }
    setBusy(true);
    const result = submitPaymentReceipt(order.id, receipt);
    setBusy(false);
    if (!result) { setError('اطلاعات سفارش پیدا نشد.'); return; }
    setReceipt(null);
    setPreview('');
    setError('');
  };

  return <div className="nx-container nx-page nx-payment-page">
    <div className="nx-payment-hero"><div><span className="nx-kicker"><CreditCard size={16} /> پرداخت کارت‌به‌کارت</span><h1>واریز و ارسال رسید</h1><p>مبلغ را به حساب مقصد واریز کنید و تصویر رسید را برای بررسی ارسال نمایید.</p></div><div className="nx-payment-order"><small>شماره سفارش</small><strong dir="ltr">{order.id}</strong><span>{formatIrenPrice(order.total)}</span></div></div>
    <div className="nx-payment-steps"><div className="active"><b>۱</b><span>واریز به کارت</span></div><i /><div className={receipt || reviewing || approved || rejected ? 'active' : ''}><b>۲</b><span>ارسال رسید</span></div><i /><div className={reviewing || approved ? 'active' : ''}><b>۳</b><span>تأیید مدیر</span></div></div>
    {!paymentSettings.enabled && <div className="nx-form-error">پرداخت کارت‌به‌کارت در حال حاضر غیرفعال است. برای راهنمایی به پشتیبانی پیام دهید.</div>}
    <div className="nx-payment-layout">
      <section className="nx-payment-card nx-bank-panel"><div className="nx-payment-card-heading"><span><CreditCard size={21} /></span><div><h2>حساب مقصد</h2><p>اطلاعات واریز را از اینجا بردارید</p></div><PaymentStatus status={status} /></div><div className="nx-pay-amount"><small>مبلغ دقیق سفارش</small><strong>{formatIrenPrice(order.total)}</strong><button type="button" onClick={() => copyText(order.total, notify)}><Copy size={15} /> کپی مبلغ</button><span>عدد را گرد یا کم‌وزیاد نکنید</span></div><div className="nx-bank-card"><div><span className="nx-bank-icon"><CreditCard size={22} /></span><div><b>{paymentSettings.bankName || 'بانک مقصد'}</b><small>{paymentSettings.cardHolder || 'نام صاحب حساب'}</small></div><em>{paymentSettings.demo ? 'نمونه' : 'حساب مقصد'}</em></div><div className="nx-bank-number"><strong dir="ltr">{formattedCard}</strong><button type="button" onClick={() => copyText(cardNumber, notify)} aria-label="کپی شماره کارت"><Copy size={16} /></button></div><footer><span>{paymentSettings.demo ? 'شماره کارت نمایشی — اطلاعات واقعی را از پنل تنظیم کنید' : 'شماره حساب مقصد'}</span><b>Iren Belt</b></footer></div>{paymentSettings.sheba && <div className="nx-payment-reference"><span>شماره شبا: <b dir="ltr">{paymentSettings.sheba}</b></span><button type="button" onClick={() => copyText(paymentSettings.sheba, notify)}><Copy size={14} /> کپی</button></div>}<p className="nx-payment-description">{paymentSettings.description}</p><div className="nx-payment-reference"><span>شناسه واریز: <b dir="ltr">{order.paymentReference || order.id}</b></span><button type="button" onClick={() => copyText(order.paymentReference || order.id, notify)}><Copy size={14} /> کپی</button></div></section>
      <section className="nx-payment-card nx-receipt-panel"><div className="nx-payment-card-heading"><span><Upload size={21} /></span><div><h2>ارسال رسید</h2><p>پس از واریز، تصویر واضح رسید را بفرستید</p></div></div><div className={`nx-payment-upload ${receipt ? 'has-file' : ''}`}>{receipt ? <div className="nx-receipt-preview"><img src={preview || receipt.dataUrl} alt="پیش‌نمایش رسید" /><div><FileImage size={20} /><span><b>{receipt.name}</b><small>{Math.max(1, Math.round(receipt.size / 1024))} کیلوبایت · آماده ارسال</small></span><button type="button" onClick={() => { setReceipt(null); setPreview(''); }} aria-label="حذف رسید"><X size={17} /></button></div></div> : <><span className="nx-upload-icon"><ImageIcon size={29} /></span><h3>تصویر رسید را انتخاب کنید</h3><p>JPG، PNG یا WEBP · حداکثر ۱۰ مگابایت</p><label className="nx-button nx-button-soft"><Upload size={16} /> انتخاب تصویر<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={chooseReceipt} /></label></>}</div>{error && <div className="nx-form-error" role="alert">{error}</div>}{latest?.receiptData && <div className="nx-last-receipt"><img src={latest.receiptData} alt="رسید ارسال‌شده" /><span>آخرین رسید: {latest.receiptName}</span></div>}<button className="nx-button nx-button-gold full-width nx-receipt-submit" type="button" disabled={!receipt || busy || approved || reviewing || expired || !paymentSettings.enabled} onClick={submit}>{busy ? 'در حال ارسال…' : approved ? <><Check size={17} /> پرداخت تأیید شد</> : rejected ? <><RefreshCw size={17} /> ارسال رسید دیگر</> : <><Upload size={17} /> ارسال رسید برای بررسی</>}</button><div className="nx-payment-status-note"><PaymentStatus status={status} />{reviewing && <p>مدیر ایرن رسید شما را بررسی می‌کند؛ نتیجه در همین صفحه و حساب کاربری نمایش داده می‌شود.</p>}{approved && <p>پرداخت این سفارش تأیید شده است.</p>}{rejected && <p>رسید قبلی رد شده است؛ تصویر واضح‌تری انتخاب و دوباره ارسال کنید.</p>}{expired && <p>زمان پرداخت به پایان رسیده است.</p>}</div></section>
    </div>
    <div className="nx-payment-help"><ShieldCheck size={19} /><div><b>تأیید دستی توسط مدیر ایرن</b><p>در این پیش‌نمایش، حساب و رسید فقط در همین مرورگر ذخیره می‌شوند. برای پرداخت واقعی، اطلاعات بانکی و اتصال سرور را در پنل مدیریت تنظیم کنید.</p></div><Link to="/support">پشتیبانی <ArrowLeft size={15} /></Link></div>
    <div className="nx-payment-footer-actions"><Link className="nx-text-link" to="/my-account">← بازگشت به حساب من</Link><Link className="nx-text-link" to="/support">نیاز به راهنمایی؟ <ArrowLeft size={14} /></Link></div>
  </div>;
}
