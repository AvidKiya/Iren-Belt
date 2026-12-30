import { Link } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';

export function NotFound() {
  return (
    <div className="nx-container nx-page">
      <div className="nx-empty nx-card">
        <h3>صفحه‌ای که دنبالش بودید پیدا نشد</h3>
        <p>ممکن است نشانی اشتباه باشد یا صفحه جابه‌جا شده باشد.</p>
        <Link to="/" className="nx-button">بازگشت به فروشگاه</Link>
      </div>
    </div>
  );
}

export function About() {
  const { site } = useStore();
  return (
    <div className="nx-container nx-page">
      <nav className="nx-crumbs" aria-label="مسیر">
        <Link to="/">خانه</Link>
        <span aria-hidden>/</span>
        <span>دربارهٔ ما</span>
      </nav>

      <div style={{ maxWidth: 760 }}>
        <span className="nx-eyebrow">دربارهٔ ایرن</span>
        <h1 style={{ fontSize: 'var(--nx-text-2xl)', marginBottom: 14 }}>کمربند ایرن، از دام چرم تا کمربند شما</h1>
        <p style={{ lineHeight: 2.1, marginBottom: 14, color: 'var(--iren-muted)' }}>
          کارگاه ایرن از سال ۱۳۹۴ روی برش چرم طبیعی و دوخت دستی تمرکز دارد. چرم از دام‌های
          تیمارشدهٔ صنعتی تأمین می‌شود، رنگ‌گیری با روش کم‌آلودگی انجام می‌گیرد و هر کمربند
          پیش از بسته‌بندی سه بار بازبینی می‌شود.
        </p>
        <p style={{ lineHeight: 2.1, marginBottom: 24, color: 'var(--iren-muted)' }}>
          این فروشگاه به‌طور کامل روی زیرساخت Cloudflare اجرا می‌شود: برنامهٔ فروشگاه به‌صورت
          فایل‌های ایستا روی لبهٔ شبکه سرو می‌شود و پایگاه‌دادهٔ سفارش‌ها روی D1 قرار دارد.
          همین یعنی سرعت بالا و پایداری در روزهای شلوبازار.
        </p>

        <div className="nx-card" style={{ padding: 22 }}>
          <h3 style={{ marginBottom: 12 }}>تماس با ما</h3>
          {site.supportPhone && <p style={{ marginBottom: 6 }}>تلفن پشتیبانی: <strong>{site.supportPhone}</strong></p>}
          {site.supportMobile && <p style={{ marginBottom: 6 }}>همراه: <strong>{site.supportMobile}</strong></p>}
          {site.instagram && (
            <p>
              اینستاگرام:{' '}
              <a className="nx-link" href={site.instagram} target="_blank" rel="noreferrer">
                {site.instagram}
              </a>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function Contact() {
  const { site } = useStore();
  return (
    <div className="nx-container nx-page">
      <nav className="nx-crumbs" aria-label="مسیر">
        <Link to="/">خانه</Link>
        <span aria-hidden>/</span>
        <span>تماس با ما</span>
      </nav>

      <div style={{ maxWidth: 620 }}>
        <span className="nx-eyebrow">پشتیبانی</span>
        <h1 style={{ fontSize: 'var(--nx-text-2xl)', marginBottom: 14 }}>در خدمت شما هستیم</h1>
        <p style={{ lineHeight: 2.1, color: 'var(--iren-muted)', marginBottom: 22 }}>
          کارشناسان ما هر روز از ساعت ۹ تا ۱۸ پاسخگوی شما هستند. برای پیگیری سفارش می‌توانید از
          صفحهٔ «سفارش‌های من» در حساب کاربری استفاده کنید.
        </p>

        <div className="nx-card" style={{ padding: 22 }}>
          {site.supportPhone && <p style={{ marginBottom: 8 }}>☎️ {site.supportPhone}</p>}
          {site.supportMobile && <p style={{ marginBottom: 8 }}>📱 {site.supportMobile}</p>}
          {site.telegram && (
            <p style={{ marginBottom: 8 }}>
              تلگرام:{' '}
              <a className="nx-link" href={site.telegram} target="_blank" rel="noreferrer">پیام بدهید</a>
            </p>
          )}
          {site.whatsapp && (
            <p>
              واتساپ:{' '}
              <a className="nx-link" href={site.whatsapp} target="_blank" rel="noreferrer">گفتگو</a>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
