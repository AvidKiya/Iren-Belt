import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Flame, Truck, ShieldCheck, RotateCcw } from 'lucide-react';
import { api } from '../lib/api.js';
import { useStore } from '../lib/store.jsx';
import { money, toFa } from '../lib/format.js';
import ProductCard from '../components/ProductCard.jsx';
import Rail, { RailItem } from '../components/Rail.jsx';

const CATEGORY_ICONS = {
  shirt: '◧', zap: '⚡', briefcase: '▣', heart: '♥', 'shopping-bag': '▤',
  'credit-card': '▦', key: '⚿', watch: '◷', gift: '❋', package: '◈',
};

export default function Home() {
  const { categories, banners } = useStore();
  const [featured, setFeatured] = useState([]);
  const [newest, setNewest] = useState([]);
  const [discounted, setDiscounted] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [a, b, c, d] = await Promise.all([
          api.products({ featured: 1, limit: 12, sort: 'popular' }),
          api.products({ sort: 'newest', limit: 12 }),
          api.products({ onSale: 1, limit: 12, sort: 'discount' }),
          api.products({ limit: 12, sort: 'popular' }),
        ]);
        if (!active) return;
        setFeatured(a.products || []);
        setNewest(b.products || []);
        setDiscounted(c.products || []);
        setBestSellers(d.products || []);
      } catch {
        /* the page still renders without the rails */
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  return (
    <div className="nx-container nx-page">
      <Hero banners={banners} />

      <section className="nx-section">
        <div className="nx-tiles">
          {categories.slice(0, 10).map((category) => (
            <Link
              key={category.slug}
              to={`/category/${category.slug}`}
              className="nx-tile"
              style={{ background: category.color }}
            >
              <span style={{ fontSize: 26 }}>{CATEGORY_ICONS[category.icon] || '◈'}</span>
              <strong>{category.name}</strong>
              <small>{money(category.count)} کالا</small>
            </Link>
          ))}
        </div>
      </section>

      <section className="nx-section">
        <div className="nx-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16, padding: 20 }}>
          <Benefit icon={<Truck size={20} />} title="ارسال سریع" text="ارسال به سراسر ایران در کمتر از ۴۸ ساعت" />
          <Benefit icon={<ShieldCheck size={20} />} title="ضمانت اصالت" text="تضمین اصالت چرم و کیفیت دوخت" />
          <Benefit icon={<RotateCcw size={20} />} title="هفت روز مهلت" text="مهلت بازگشت کالا بدون قید و شرط" />
          <Benefit icon={<Flame size={20} />} title="قیمت منصفانه" text="قیمت مستقیم از کارگاه تولید" />
        </div>
      </section>

      {loading ? (
        <div className="nx-grid nx-section">
          {Array.from({ length: 10 }).map((_, index) => (
            <div key={index} className="nx-skeleton" style={{ height: 300 }} />
          ))}
        </div>
      ) : (
        <>
          <ProductRail title="پیشنهاد شگفت‌انگیز" subtitle="کالاهای منتخب با بهترین قیمت" products={discounted} to="/search?sort=discount" />
          <ProductRail title="فروش ویژهٔ ایرن" subtitle="محصولاتی که این هفته تخفیف خورده‌اند" products={featured} to="/search?sort=popular" />
          <ProductRail title="جدیدترین‌ها" subtitle="تازه‌رسیده‌های فروشگاه" products={newest} to="/search?sort=newest" />
          <ProductRail title="پرفروش‌ترین‌ها" subtitle="محبوب‌ترین انتخاب مشتریان" products={bestSellers} to="/search?sort=popular" />
        </>
      )}

      <section className="nx-section">
        <div
          className="nx-card"
          style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 22, padding: 28, background: 'var(--iren-black)', color: '#fff', border: 0,
          }}
        >
          <div>
            <span className="nx-eyebrow" style={{ color: 'var(--iren-gold)' }}>دربارهٔ ایرن</span>
            <h2 style={{ color: '#fff', fontSize: 'var(--nx-text-xl)', marginBottom: 10 }}>از دام چرم تا کمربند شما</h2>
            <p style={{ color: '#c9c6bf', fontSize: 'var(--nx-text-sm)', lineHeight: 2 }}>
              کارگاه ایرن از سال ۱۳۹۴ روی برش چرم طبیعی و دوخت دستی تمرکز دارد. هر کمربند پیش از
              بسته‌بندی از نظر کشش، رنگ و یکدستی دوخت بررسی می‌شود.
            </p>
            <Link to="/about" className="nx-button nx-button--gold nx-button--small" style={{ marginTop: 16 }}>
              بیشتر بدانید <ArrowLeft size={15} />
            </Link>
          </div>
          <div style={{ display: 'grid', gap: 12, alignContent: 'center' }}>
            <StatRow label="سال تجربهٔ تولید" value="۱۰+" />
            <StatRow label="کالای موجود در فروشگاه" value={toFa(60)} />
            <StatRow label="مشتری راضی" value="۱۲٬۰۰۰+" />
          </div>
        </div>
      </section>
    </div>
  );
}

function Benefit({ icon, title, text }) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      <span style={{ color: 'var(--iren-gold-dark)', flexShrink: 0 }}>{icon}</span>
      <div>
        <strong style={{ display: 'block', fontSize: 'var(--nx-text-sm)', marginBottom: 3 }}>{title}</strong>
        <span className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)', lineHeight: 1.9 }}>{text}</span>
      </div>
    </div>
  );
}

function StatRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #2e2e2e', paddingBottom: 9 }}>
      <span style={{ color: '#a8a49c', fontSize: 'var(--nx-text-sm)' }}>{label}</span>
      <strong style={{ color: 'var(--iren-gold)' }}>{value}</strong>
    </div>
  );
}

function ProductRail({ title, subtitle, products, to }) {
  if (!products.length) return null;
  return (
    <section className="nx-section">
      <div className="nx-section-head">
        <div>
          <h2>{title}</h2>
          <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>{subtitle}</p>
        </div>
        <Link to={to}>مشاهدهٔ همه</Link>
      </div>
      <Rail>
        {products.map((product) => (
          <RailItem key={product.id}>
            <ProductCard product={product} compact />
          </RailItem>
        ))}
      </Rail>
    </section>
  );
}

function Hero({ banners }) {
  const slides = banners.length
    ? banners
    : [{ id: 0, title: 'چرم طبیعی، دوخت دستی', subtitle: 'کمربندهای ایرن', image: '/images/iren-hero-banner.jpg', link: '/' }];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const slide = slides[index] || slides[0];

  return (
    <section className="nx-hero" style={{ marginTop: 18 }}>
      <img src={slide.image} alt="" width="1200" height="500" />
      <div className="nx-hero-content">
        <span className="nx-eyebrow">فروشگاه کمربند ایرن</span>
        <h2>{slide.title}</h2>
        <p>{slide.subtitle}</p>
        <Link to={slide.link || '/'} className="nx-button nx-button--gold">
          مشاهدهٔ محصولات <ArrowLeft size={16} />
        </Link>
      </div>
      {slides.length > 1 && (
        <div className="nx-hero-dots">
          {slides.map((item, dotIndex) => (
            <button
              key={item.id}
              type="button"
              className={dotIndex === index ? 'is-active' : ''}
              onClick={() => setIndex(dotIndex)}
              aria-label={`اسلاید ${toFa(dotIndex + 1)}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
