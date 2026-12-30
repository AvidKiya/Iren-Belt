import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ExternalLink, Globe, Headphones, Instagram, MessageCircle, Phone, Send } from 'lucide-react';

const MAX_ATTACHMENT_SIZE = 2 * 1024 * 1024;

export function safeExternalUrl(value, kind = 'url') {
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
