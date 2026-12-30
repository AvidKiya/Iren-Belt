import React, { useEffect, useState } from 'react';
import { Check, CheckCircle, ChevronLeft, Clock, CreditCard, FileImage, Headphones, Image as ImageIcon, MessageCircle, Paperclip, Send, Trash2, X } from 'lucide-react';
import { formatIrenPrice, useIren } from './iren-store.jsx';
import { readSupportAttachment, SupportAttachment } from './iren-support-core.jsx';

const paymentLabels = { awaiting_payment: 'منتظر واریز', reviewing: 'در انتظار بررسی', approved: 'تأیید شده', rejected: 'رد شده' };
const ticketLabels = { open: 'در انتظار پاسخ مدیر', pending: 'در انتظار پاسخ کاربر', closed: 'بسته شده' };

export function AdminPayments() {
  const { payments, orders, reviewPayment } = useIren();
  const [filter, setFilter] = useState('all');
  const [preview, setPreview] = useState(null);
  const visible = payments.filter((payment) => filter === 'all' || payment.status === filter);
  const latestPaymentIds = payments.reduce((result, payment) => {
    if (!result[payment.orderId]) result[payment.orderId] = payment.id;
    return result;
  }, {});
  return <>
    <div className="iren-admin-page-heading"><div><span className="iren-eyebrow">پرداخت کارت‌به‌کارت</span><h1>رسیدها و تأیید پرداخت</h1><p>رسیدها را بررسی کنید؛ تأیید یا رد شما وضعیت سفارش را به‌روزرسانی می‌کند.</p></div><span className="iren-demo-badge">ذخیره محلی در پیش‌نمایش</span></div>
    <div className="iren-admin-filters">{[['all', 'همه'], ['reviewing', 'در انتظار بررسی'], ['approved', 'تأیید شده'], ['rejected', 'رد شده']].map(([value, label]) => <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{label}<span>{value === 'all' ? payments.length : payments.filter((payment) => payment.status === value).length}</span></button>)}</div>
    <section className="iren-admin-panel">{visible.length ? <div className="iren-table-wrap"><table><thead><tr><th>رسید / سفارش</th><th>کاربر</th><th>مبلغ</th><th>تصویر رسید</th><th>تاریخ</th><th>وضعیت</th><th>اقدام</th></tr></thead><tbody>{visible.map((payment) => <tr key={payment.id}><td><strong dir="ltr">{payment.id}</strong><small>{payment.orderId}</small></td><td>{payment.customer}</td><td>{formatIrenPrice(payment.amount)}</td><td><button className="iren-receipt-thumb" onClick={() => setPreview(payment)}><img src={payment.receiptData} alt="رسید" /><FileImage size={15} /></button></td><td>{payment.createdAt ? new Date(payment.createdAt).toLocaleString('fa-IR') : '—'}</td><td><span className={`iren-status ${payment.status}`}>{paymentLabels[payment.status] || payment.status}</span></td><td>{latestPaymentIds[payment.orderId] === payment.id ? <div className="iren-table-actions">{payment.status !== 'approved' && <button className="iren-button iren-button-small" onClick={() => reviewPayment(payment.id, 'approved')}><Check size={14} /> تأیید</button>}{payment.status !== 'rejected' && <button className="iren-button iren-button-small iren-button-danger" onClick={() => reviewPayment(payment.id, 'rejected')}><X size={14} /> رد</button>}{payment.status !== 'reviewing' && <button className="iren-text-link" onClick={() => reviewPayment(payment.id, 'reviewing')}>بازگردانی به بررسی</button>}</div> : <span className="iren-status">رسید قدیمی</span>}</td></tr>)}</tbody></table></div> : <div className="iren-admin-empty"><CreditCard size={30} /><h2>رسیدی در این فهرست نیست</h2><p>پس از ثبت سفارش و ارسال رسید از سمت کاربر، در اینجا نمایش داده می‌شود.</p></div>}</section>
    {preview && <div className="iren-admin-modal-backdrop" onClick={() => setPreview(null)}><section className="iren-admin-receipt-modal" role="dialog" aria-modal="true" aria-label="تصویر رسید" onClick={(event) => event.stopPropagation()}><header><div><strong>{preview.id}</strong><small>{preview.orderId} · {preview.receiptName}</small></div><button onClick={() => setPreview(null)} aria-label="بستن"><X size={20} /></button></header><img src={preview.receiptData} alt={preview.receiptName} /><footer><span className={`iren-status ${preview.status}`}>{paymentLabels[preview.status]}</span><div>{latestPaymentIds[preview.orderId] === preview.id ? <>{preview.status !== 'approved' && <button className="iren-button" onClick={() => { reviewPayment(preview.id, 'approved'); setPreview(null); }}><CheckCircle size={16} /> تأیید پرداخت</button>}{preview.status !== 'rejected' && <button className="iren-button iren-button-danger" onClick={() => { reviewPayment(preview.id, 'rejected'); setPreview(null); }}><X size={16} /> رد رسید</button>}</> : <span className="iren-status">رسید قدیمی</span>}</div></footer></section></div>}
  </>;
}

export function AdminSupport() {
  const { supportTickets, replySupportTicket, updateSupportTicketStatus } = useIren();
  const [selectedId, setSelectedId] = useState(supportTickets[0]?.id || '');
  const [reply, setReply] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [error, setError] = useState('');
  const selected = supportTickets.find((ticket) => ticket.id === selectedId) || supportTickets[0];
  useEffect(() => { if (!supportTickets.some((ticket) => ticket.id === selectedId)) setSelectedId(supportTickets[0]?.id || ''); }, [supportTickets, selectedId]);
  const addFiles = async (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;
    try {
      const read = await Promise.all(files.map(readSupportAttachment));
      setAttachments((current) => [...current, ...read]);
      setError('');
    } catch (err) { setError(err.message); }
  };
  const send = (event) => {
    event.preventDefault();
    if (!selected) return;
    if (!reply.trim() && !attachments.length) { setError('متن پاسخ یا پیوست را وارد کنید.'); return; }
    const result = replySupportTicket(selected.id, { text: reply, attachments });
    if (result) { setReply(''); setAttachments([]); setError(''); }
  };
  return <>
    <div className="iren-admin-page-heading"><div><span className="iren-eyebrow">پشتیبانی آنلاین</span><h1>تیکت‌ها و گفتگوها</h1><p>درخواست‌های کاربران را پاسخ دهید و وضعیت هر تیکت را مدیریت کنید.</p></div><span className="iren-admin-count">{supportTickets.filter((ticket) => ticket.status !== 'closed').length} تیکت فعال</span></div>
    <div className="iren-admin-support-layout"><aside className="iren-admin-panel iren-admin-ticket-list"><h2>همه تیکت‌ها</h2>{supportTickets.length ? supportTickets.map((ticket) => <button key={ticket.id} className={selected?.id === ticket.id ? 'active' : ''} onClick={() => { setSelectedId(ticket.id); setError(''); }}><span><strong>{ticket.subject}</strong><small>{ticket.customer} · {ticket.owner}</small></span><span className={`iren-status ${ticket.status}`}>{ticketLabels[ticket.status] || ticket.status}</span><small>{ticket.id} · {ticket.updatedAt}</small></button>) : <div className="iren-admin-empty"><Headphones size={28} /><p>تیکتی ثبت نشده است.</p></div>}</aside>
      <section className="iren-admin-panel iren-admin-ticket-conversation">{selected ? <><header><div><span className="iren-eyebrow">{selected.id}</span><h2>{selected.subject}</h2><p>{selected.customer} {selected.phone && `· ${selected.phone}`}</p></div><select value={selected.status} onChange={(event) => updateSupportTicketStatus(selected.id, event.target.value)}>{Object.entries(ticketLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></header><div className="iren-admin-messages">{(selected.messages || []).map((message) => <div key={message.id} className={message.sender === 'support' ? 'is-support' : 'is-user'}><span>{message.sender === 'support' ? 'پاسخ مدیر ایرن' : `${selected.customer} · ${selected.owner}`}</span><div className="iren-admin-message-bubble">{message.text && <p>{message.text}</p>}{message.attachments?.length > 0 && <div className="iren-admin-message-files">{message.attachments.map((attachment, index) => <div key={`${attachment.name}-${index}`}><SupportAttachment attachment={attachment} /><small>{attachment.name}</small></div>)}</div>}<time>{message.createdAt}</time></div></div>)}</div><form className="iren-admin-reply" onSubmit={send}>{attachments.length > 0 && <div className="iren-admin-reply-files">{attachments.map((attachment, index) => <div key={`${attachment.name}-${index}`}><SupportAttachment attachment={attachment} /><button type="button" onClick={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))}><X size={13} /></button></div>)}</div>}{error && <div className="iren-form-error">{error}</div>}<textarea rows="3" value={reply} onChange={(event) => setReply(event.target.value)} placeholder="پاسخ خود را به کاربر بنویسید..." /><div><div className="iren-admin-attach"><label title="ارسال تصویر"><ImageIcon size={17} /> تصویر<input type="file" accept="image/*" hidden onChange={addFiles} /></label><label title="ارسال فایل صوتی"><Paperclip size={17} /> صدا<input type="file" accept="audio/*" hidden onChange={addFiles} /></label></div><button className="iren-button" type="submit"><Send size={15} /> ارسال پاسخ</button></div></form></> : <div className="iren-admin-empty"><MessageCircle size={30} /><h2>تیکتی انتخاب نشده است</h2></div>}</section>
    </div>
  </>;
}

export function PaymentSettingsPanel() {
  const { paymentSettings, savePaymentSettings } = useIren();
  const [form, setForm] = useState({ ...paymentSettings });
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = (event) => { event.preventDefault(); savePaymentSettings({ ...form, cardNumber: String(form.cardNumber || '').replace(/\D/g, '') }); };
  return <form className="iren-admin-panel iren-payment-settings" onSubmit={submit}><div className="iren-panel-heading"><div><h2>تنظیمات پرداخت کارت‌به‌کارت</h2><p>اطلاعات این فرم فقط در پیش‌نمایش محلی ذخیره می‌شود و اتصال بانکی واقعی برقرار نمی‌کند.</p></div><span className="iren-demo-badge">نسخه نمایشی</span></div><div className="iren-checkbox-row"><label><input type="checkbox" checked={form.enabled !== false} onChange={(event) => update('enabled', event.target.checked)} /> فعال بودن پرداخت کارت‌به‌کارت</label><label><input type="checkbox" checked={form.requireApproval !== false} onChange={(event) => update('requireApproval', event.target.checked)} /> تأیید دستی رسید توسط مدیر</label></div><div className="iren-form-grid"><label>نوع پرداخت<select value={form.method || 'card_to_card'} disabled><option value="card_to_card">کارت‌به‌کارت</option></select></label><label>بانک مقصد<input required value={form.bankName || ''} onChange={(event) => update('bankName', event.target.value)} /></label><label>نام صاحب حساب<input required value={form.cardHolder || ''} onChange={(event) => update('cardHolder', event.target.value)} /></label><label>شماره کارت<input required dir="ltr" inputMode="numeric" value={form.cardNumber || ''} onChange={(event) => update('cardNumber', event.target.value.replace(/\D/g, '').slice(0, 16))} placeholder="۰۰۰۰..." /></label><label>شماره شبا<input dir="ltr" value={form.sheba || ''} onChange={(event) => update('sheba', event.target.value)} /></label><label>مهلت واریز (دقیقه)<input type="number" min="1" max="1440" value={form.expiresMinutes || 15} onChange={(event) => update('expiresMinutes', event.target.value)} /></label><label className="full-field">توضیح پرداخت<textarea rows="3" value={form.description || ''} onChange={(event) => update('description', event.target.value)} /></label></div><button className="iren-button" type="submit">ذخیره تنظیمات پرداخت</button></form>;
}
