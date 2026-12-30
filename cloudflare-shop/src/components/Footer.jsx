import { Instagram, Phone, Send, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { useToast } from '../lib/store.jsx';

export default function Footer() {
  const { categories, site } = useStore();
  const toast = useToast();

  const subscribe = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = new FormData(form).get('email');
    if (!email || !String(email).includes('@')) {
      toast.error('ایمیل معتبر وارد کنید.');
      return;
    }
    form.reset();
    toast.success('عضویت در خبرنامهٔ ایرن ثبت شد.');
  };

  return (
    <footer className="nx-footer">
      <div className="nx-container">
        <div className="nx-footer-grid">
          <div>
            <Link to="/" className="nx-logo" style={{ marginBottom: 14 }}>
              <img src="/images/iren-belt-logo-emblem.png" alt="کمربند ایرن" width="46" height="46" />
              <span className="nx-logo-text">
                <strong style={{ color: '#fff' }}>کمربند ایرن</strong>
                <small style={{ color: '#8d8a84' }}>IREN BELT</small>
              </span>
            </Link>
            <p style={{ fontSize: 'var(--nx-text-sm)', lineHeight: 2, maxWidth: 330 }}>
              از سال ۱۳۹۴ کمربند چرم دست‌دوز می‌سازیم؛ چرم طبیعی، دوخت دستی و ضمانت اصالت.
            </p>
            <div style={{ display: 'flex', gap: 12, marginTop: 14 }}>
              {site.instagram && (
                <a href={site.instagram} target="_blank" rel="noreferrer" aria-label="اینستاگرام" style={{ color: '#c9c6bf' }}>
                  <Instagram size={20} />
                </a>
              )}
              {site.whatsapp && (
                <a href={site.whatsapp} target="_blank" rel="noreferrer" aria-label="واتساپ" style={{ color: '#c9c6bf' }}>
                  <Phone size={20} />
                </a>
              )}
            </div>
          </div>

          <div>
            <h4>دسته‌بندی‌ها</h4>
            {categories.slice(0, 6).map((category) => (
              <Link key={category.slug} to={`/category/${category.slug}`}>{category.name}</Link>
            ))}
          </div>

          <div>
            <h4>خدمات مشتریان</h4>
            <Link to="/account/orders">پیگیری سفارش</Link>
            <Link to="/account">حساب کاربری</Link>
            <Link to="/cart">سبد خرید</Link>
            <Link to="/about">دربارهٔ ایرن</Link>
            <Link to="/contact">تماس با ما</Link>
          </div>

          <div>
            <h4>خبرنامه</h4>
            <p style={{ fontSize: 'var(--nx-text-sm)', marginBottom: 12 }}>
              از محصولات تازه و تخفیف‌ها باخبر شوید.
            </p>
            <form onSubmit={subscribe} style={{ display: 'flex', gap: 8 }}>
              <input
                type="email"
                name="email"
                placeholder="ایمیل شما"
                aria-label="ایمیل خبرنامه"
                style={{
                  flex: 1, minHeight: 42, padding: '8px 12px', borderRadius: 'var(--nx-radius)',
                  border: '1px solid #333', background: '#1d1d1d', color: '#fff', outline: 0,
                }}
              />
              <button type="submit" className="nx-button nx-button--gold nx-button--small" aria-label="عضویت">
                <Send size={16} />
              </button>
            </form>
            <div style={{ marginTop: 16, fontSize: 'var(--nx-text-xs)', color: '#8d8a84', lineHeight: 2 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Truck size={15} /> ارسال سریع به سراسر ایران
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <ShieldCheck size={15} /> ضمانت اصالت چرم
              </div>
            </div>
          </div>
        </div>

        <div className="nx-footer-bottom">
          <span>© {new Date().getFullYear()} کمربند ایرن — تمامی حقوق محفوظ است.</span>
          <span>طراحی و توسعه روی Cloudflare Workers</span>
        </div>
      </div>
    </footer>
  );
}
