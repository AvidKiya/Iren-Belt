import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { money, toFa } from '../lib/format.js';
import ProductCard from '../components/ProductCard.jsx';

const SORTS = [
  { value: 'popular', label: 'پرفروش‌ترین' },
  { value: 'newest', label: 'جدیدترین' },
  { value: 'cheapest', label: 'ارزان‌ترین' },
  { value: 'expensive', label: 'گران‌ترین' },
  { value: 'rating', label: 'بیشترین امتیاز' },
  { value: 'discount', label: 'بیشترین تخفیف' },
];

export default function Search() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const sort = params.get('sort') || 'popular';
  const [data, setData] = useState({ products: [], total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.products({ q: query, sort, limit: 48 })
      .then((payload) => {
        if (!active) return;
        setData({ products: payload.products || [], total: payload.total || 0 });
      })
      .catch(() => {
        if (active) setData({ products: [], total: 0 });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [query, sort]);

  return (
    <div className="nx-container nx-page">
      <nav className="nx-crumbs" aria-label="مسیر">
        <Link to="/">خانه</Link>
        <span aria-hidden>/</span>
        <span>جستجو</span>
      </nav>

      <div className="nx-section-head">
        <div>
          <h1 style={{ fontSize: 'var(--nx-text-xl)' }}>
            {query ? `نتایج جستجو برای «${query}»` : 'همهٔ محصولات'}
          </h1>
          <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>{toFa(data.total)} کالا</p>
        </div>
        <label className="nx-sort">
          <span className="nx-muted">مرتب‌سازی</span>
          <select
            className="nx-select"
            value={sort}
            onChange={(event) => {
              const next = new URLSearchParams(params);
              next.set('sort', event.target.value);
              setParams(next, { replace: true });
            }}
          >
            {SORTS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="nx-grid">
          {Array.from({ length: 12 }).map((_, index) => (
            <div key={index} className="nx-skeleton" style={{ height: 300 }} />
          ))}
        </div>
      ) : data.products.length === 0 ? (
        <div className="nx-empty nx-card">
          <h3>نتیجه‌ای پیدا نشد</h3>
          <p>عبارت دیگری را امتحان کنید یا از دسته‌بندی‌ها بگردید.</p>
          <Link to="/" className="nx-button">بازگشت به فروشگاه</Link>
        </div>
      ) : (
        <div className="nx-grid">
          {data.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
