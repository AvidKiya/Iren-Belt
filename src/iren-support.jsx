import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, CheckCircle, ChevronLeft, Clock, ExternalLink, Globe, Headphones, Image as ImageIcon, Instagram, MessageCircle, Mic, Paperclip, Phone, Plus, Send, Square, Ticket, X } from 'lucide-react';
import { useIren } from './iren-store.jsx';

const MAX_ATTACHMENT_SIZE = 2 * 1024 * 1024;

function safeExternalUrl(value, kind = 'url') {
  if (!value) return '';
  const raw = String(value).trim();
  if (kind === 'phone') return raw.replace(/[^+\d]/g, '');
  if (kind === 'whatsapp') {
    if (/^https?:\/\//i.test(raw)) return raw;
    const digits = raw.replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : '';
  }
  if (/^https?:\/\//i.test(raw)) return raw;
  const handle = raw.replace(/^@/, '');
  if (!handle) return '';
  if (kind === 'telegram') return `https://t.me/${handle}`;
  if (kind === 'instagram') return `https://www.instagram.com/${handle}/`;
  if (kind === 'rubika') return `https://rubika.ir/${handle}`;
  return '';
}

export function readSupportAttachment(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('فایلی انتخاب نشده است.'));
    const isImage = file.type.startsWith('image/');
    const isAudio = file.type.startsWith('audio/');
    if (!isImage && !isAudio) return reject(new Error('فقط تصویر یا فایل صوتی مجاز است.'));
    if (file.size > MAX_ATTACHMENT_SIZE) return reject(new Error('حجم هر فایل باید کمتر از ۲ مگابایت باشد.'));
    const reader = new FileReader();
    reader.onload = () => resolve({
      type: isImage ? 'image' : 'audio',
      name: file.name,
      mimeType: file.type,
      size: file.size,
      dataUrl: reader.result,
    });
    reader.onerror = () => reject(new Error('خواندن فایل انجام نشد.'));
    reader.readAsDataURL(file);
  });
}

export function SupportAttachment({ attachment }) {
  if (attachment.type === 'image' || attachment.mimeType?.startsWith('image/')) {
    return <a className="nx-support-attachment-image" href={attachment.dataUrl} target="_blank" rel="noreferrer"><img src={attachment.dataUrl} alt={attachment.name || 'تصویر پیوست'} /></a>;
  }
  return <audio className="nx-support-attachment-audio" controls preload="metadata" src={attachment.dataUrl}>مرورگر شما پخش صدا را پشتیبانی نمی‌کند.</audio>;
}

function ChannelRow({ icon: Icon, title, note, href, internal = false }) {
  const content = <><span className="nx-support-channel-icon"><Icon size={20} /></span><span className="nx-support-channel-copy"><b>{title}</b><small>{note}</small></span>{href && !internal && <ExternalLink size={15} />}{internal && <ChevronLeft size={16} />}</>;
  if (internal) return <Link className="nx-support-channel nx-support-channel-internal" to={href || '/support'}>{content}</Link>;
  if (!href) return <span className="nx-support-channel is-disabled" title="این راه ارتباطی را از پنل مدیریت تنظیم کنید"><span className="nx-support-channel-icon"><Icon size={20} /></span><span className="nx-support-channel-copy"><b>{title}</b><small>در پنل مدیریت تنظیم شود</small></span></span>;
  return <a className="nx-support-channel" href={href} target="_blank" rel="noreferrer">{content}</a>;
}

export function SupportChannels({ settings = {}, onInternal }) {
  const phone = settings.supportPhone || settings.phone || '';
  const whatsapp = settings.supportWhatsApp || settings.whatsapp || '';
  const channels = [
    { id: 'store-phone', icon: Phone, title: 'تماس با فروشگاه', note: phone || 'شماره فروشگاه را تنظیم کنید', href: phone ? `tel:${safeExternalUrl(phone, 'phone')}` : '', color: 'green' },
    { id: 'support-phone', icon: Phone, title: 'تماس با پشتیبانی', note: phone || 'شماره پشتیبانی را تنظیم کنید', href: phone ? `tel:${safeExternalUrl(phone, 'phone')}` : '', color: 'gold' },
    { id: 'whatsapp', icon: MessageCircle, title: 'ارتباط از طریق واتساپ', note: whatsapp || 'شماره واتساپ را تنظیم کنید', href: safeExternalUrl(whatsapp, 'whatsapp'), color: 'whatsapp' },
    { id: 'telegram', icon: Send, title: 'ارتباط از طریق تلگرام', note: settings.telegram || 'شناسه تلگرام را تنظیم کنید', href: safeExternalUrl(settings.telegram, 'telegram'), color: 'telegram' },
    { id: 'instagram', icon: Instagram, title: 'ارتباط از طریق اینستاگرام', note: settings.instagram || 'شناسه اینستاگرام را تنظیم کنید', href: safeExternalUrl(settings.instagram, 'instagram'), color: 'instagram' },
    { id: 'rubika', icon: Globe, title: 'ارتباط از طریق روبیکا', note: settings.rubika || 'شناسه روبیکا را تنظیم کنید', href: safeExternalUrl(settings.rubika, 'rubika'), color: 'rubika' },
  ];
  return <div className="nx-support-channels">
    <Link className="nx-support-channel nx-support-channel-internal" to="/support" onClick={onInternal}><span className="nx-support-channel-icon"><Headphones size={21} /></span><span className="nx-support-channel-copy"><b>چت و تیکت داخل سایت</b><small>پیام، تصویر و صدا را همین‌جا ارسال کنید</small></span><ArrowLeft size={17} /></Link>
    {channels.map((channel) => <ChannelRow key={channel.id} {...channel} />)}
  </div>;
}

export function SupportWidget() {
  const { settings } = useIren();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  if (['/login', '/register', '/support'].includes(location.pathname) || location.pathname.startsWith('/payment/')) return null;
  return <>
    <button type="button" className="nx-support-fab" onClick={() => setOpen(true)} aria-label="باز کردن پشتیبانی آنلاین" title="پشتیبانی آنلاین"><MessageCircle size={25} strokeWidth={1.8} /><span /></button>
    {open && <div className="nx-support-modal-backdrop" onClick={() => setOpen(false)}><section className="nx-support-modal" role="dialog" aria-modal="true" aria-labelledby="support-modal-title" onClick={(event) => event.stopPropagation()}><div className="nx-support-modal-head"><div><span className="nx-kicker">همراه ایرن</span><h2 id="support-modal-title">پاسخگویی ما هستیم</h2><p>یکی از راه‌های زیر را برای ارتباط انتخاب کنید</p></div><button type="button" onClick={() => setOpen(false)} aria-label="بستن پشتیبانی"><X size={21} /></button></div><SupportChannels settings={settings} onInternal={() => setOpen(false)} /></section></div>}
  </>;
}

function TicketStatus({ status }) {
  const labels = { open: 'در حال گفتگو', pending: 'در انتظار پاسخ شما', closed: 'بسته شده' };
  return <span className={`nx-ticket-status ${status}`}>{status === 'closed' ? <CheckCircle size={13} /> : <Clock size={13} />}{labels[status] || status}</span>;
}

function AttachmentPicker({ onFiles, disabled = false }) {
  const add = async (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (files.length) await onFiles(files);
  };
  return <div className="nx-support-tools">
    <label className="nx-support-tool" title="ارسال تصویر"><ImageIcon size={18} /><span>تصویر</span><input type="file" accept="image/*" multiple hidden disabled={disabled} onChange={add} /></label>
    <label className="nx-support-tool" title="ارسال صدا"><Paperclip size={18} /><span>صدا</span><input type="file" accept="audio/*" hidden disabled={disabled} onChange={add} /></label>
  </div>;
}

export function SupportPage() {
  const { supportTickets, shopper, settings, supportOwner, createSupportTicket, sendSupportMessage } = useIren();
  const owner = supportOwner;
  const tickets = supportTickets.filter((ticket) => ticket.owner === owner);
  const [selectedId, setSelectedId] = useState(tickets[0]?.id || '');
  const [showNew, setShowNew] = useState(false);
  const [newTicket, setNewTicket] = useState({ name: shopper.name === 'مهمان' ? '' : shopper.name, phone: '', subject: '', message: '' });
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const messagesRef = useRef(null);
  const selected = tickets.find((ticket) => ticket.id === selectedId) || tickets[0];

  useEffect(() => {
    if (!tickets.some((ticket) => ticket.id === selectedId)) setSelectedId(tickets[0]?.id || '');
  }, [tickets, selectedId]);
  useEffect(() => {
    if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [selected?.messages?.length, selectedId]);
  useEffect(() => () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const addFiles = async (files) => {
    setError('');
    try {
      const read = await Promise.all(files.map(readSupportAttachment));
      setAttachments((current) => [...current, ...read]);
    } catch (err) { setError(err.message); }
  };
  const startRecording = async () => {
    if (recording) {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('ضبط صدا در این مرورگر پشتیبانی نمی‌شود؛ می‌توانید فایل صوتی ارسال کنید.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type });
        await addFiles([file]);
        setRecording(false);
      };
      recorder.start();
      setRecording(true);
      setError('');
    } catch {
      setError('دسترسی به میکروفون داده نشد؛ می‌توانید فایل صوتی ارسال کنید.');
    }
  };
  const submitTicket = (event) => {
    event.preventDefault();
    setError('');
    const ticket = createSupportTicket({ ...newTicket, owner });
    if (ticket) {
      setSelectedId(ticket.id);
      setShowNew(false);
      setNewTicket((current) => ({ ...current, subject: '', message: '' }));
    }
  };
  const sendMessage = (event) => {
    event.preventDefault();
    if (!selected) return;
    const message = sendSupportMessage(selected.id, { text: draft, attachments });
    if (!message) { setError('متن پیام یا یک پیوست انتخاب کنید.'); return; }
    setDraft('');
    setAttachments([]);
    setError('');
  };
  const removeAttachment = (index) => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index));

  return <div className="nx-container nx-page nx-support-page">
    <div className="nx-support-page-heading"><div><span className="nx-kicker"><Headphones size={15} /> همراه ایرن</span><h1>پشتیبانی آنلاین و تیکت</h1><p>سؤال خود را بنویسید؛ تصویر و صدای مربوط به سفارش را هم پیوست کنید.</p><small className="nx-support-demo-note">نسخه نمایشی: پیام‌ها و فایل‌ها فقط در همین مرورگر ذخیره می‌شوند و به سرور پشتیبانی ارسال نمی‌شوند.</small></div><button type="button" className="nx-button nx-button-dark" onClick={() => setShowNew((value) => !value)}><Plus size={17} /> تیکت جدید</button></div>
    <details className="nx-support-inline-channels"><summary>راه‌های ارتباطی دیگر <ChevronLeft size={16} /></summary><SupportChannels settings={settings} /></details>
    {error && <div className="nx-form-error" role="alert">{error}</div>}
    {showNew || !tickets.length ? <form className="nx-ticket-new" onSubmit={submitTicket}><div className="nx-ticket-new-head"><span className="nx-empty-icon"><Ticket size={24} /></span><div><h2>تیکت جدید بسازید</h2><p>موضوع و پیام خود را بنویسید تا پشتیبانی پاسخ دهد.</p></div></div><div className="nx-ticket-form-grid"><label>نام و نام خانوادگی<input required value={newTicket.name} onChange={(event) => setNewTicket({ ...newTicket, name: event.target.value })} placeholder="نام شما" /></label><label>شماره موبایل<input type="tel" dir="ltr" value={newTicket.phone} onChange={(event) => setNewTicket({ ...newTicket, phone: event.target.value })} placeholder="09..." /></label><label className="nx-full-field">موضوع<input required value={newTicket.subject} onChange={(event) => setNewTicket({ ...newTicket, subject: event.target.value })} placeholder="مثلاً پیگیری سفارش" /></label><label className="nx-full-field">پیام *<textarea required rows="5" value={newTicket.message} onChange={(event) => setNewTicket({ ...newTicket, message: event.target.value })} placeholder="توضیح کوتاه درخواست خود را بنویسید..." /></label></div><button className="nx-button nx-button-gold" type="submit">ثبت تیکت و شروع گفتگو <ArrowLeft size={16} /></button></form> : <div className="nx-support-layout">
      <aside className="nx-ticket-sidebar"><div className="nx-ticket-sidebar-head"><h2>تیکت‌های من</h2><span>{tickets.length}</span></div><div className="nx-ticket-list">{tickets.map((ticket) => <button type="button" key={ticket.id} className={selected?.id === ticket.id ? 'active' : ''} onClick={() => { setSelectedId(ticket.id); setShowNew(false); setError(''); }}><span className="nx-ticket-list-top"><b>{ticket.subject}</b><TicketStatus status={ticket.status} /></span><small>{ticket.id} · {ticket.updatedAt}</small><p>{ticket.messages?.at(-1)?.text || 'پیوست'}</p></button>)}</div></aside>
      <section className="nx-chat-panel">{selected && <><header className="nx-chat-head"><div className="nx-chat-agent"><span><Headphones size={21} /></span><div><h2>{selected.subject}</h2><p>{selected.id} · پشتیبانی ایرن</p></div></div><TicketStatus status={selected.status} /></header><div className="nx-chat-messages" ref={messagesRef}>{(selected.messages || []).map((message) => <div key={message.id} className={`nx-chat-message ${message.sender === 'user' ? 'from-user' : 'from-support'}`}><div className="nx-chat-bubble">{message.text && <p>{message.text}</p>}{message.attachments?.length > 0 && <div className="nx-chat-attachments">{message.attachments.map((attachment, index) => <div key={`${attachment.name}-${index}`}><SupportAttachment attachment={attachment} /><small>{attachment.name}</small></div>)}</div>}<time>{message.createdAt}</time></div></div>)}</div><form className="nx-chat-composer" onSubmit={sendMessage}>{attachments.length > 0 && <div className="nx-composer-attachments">{attachments.map((attachment, index) => <div key={`${attachment.name}-${index}`}><SupportAttachment attachment={attachment} /><button type="button" onClick={() => removeAttachment(index)} aria-label="حذف پیوست"><X size={13} /></button></div>)}</div>}<div className="nx-composer-row"><AttachmentPicker onFiles={addFiles} /><button type="button" className={`nx-support-tool nx-record-button ${recording ? 'is-recording' : ''}`} onClick={startRecording}>{recording ? <Square size={17} /> : <Mic size={18} />}<span>{recording ? 'توقف' : 'ضبط'}</span></button><textarea rows="2" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="پیام خود را بنویسید..." /><button className="nx-chat-send" type="submit" disabled={!draft.trim() && !attachments.length} aria-label="ارسال پیام"><Send size={19} /></button></div><small className="nx-composer-note">ارسال تصویر و صدا مجاز است · حداکثر ۲ مگابایت برای هر فایل در نسخه نمایشی</small></form></>}</section>
    </div>}
  </div>;
}
