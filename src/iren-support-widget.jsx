import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle, X } from 'lucide-react';
import { useIren } from './iren-store.jsx';
import { SupportChannels } from './iren-support-core.jsx';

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
