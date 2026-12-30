import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useStore } from '../lib/store.jsx';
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

export default function Listing() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const { categoryBySlug } = useStore();
  const [data, setData] = useState({ products: [], total: 0, pages: 1, facets: { categories: [], brands: [], priceRange: { min: 0, max: 0 } } });
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const category = categoryBySlug(slug);
  const query = params.get('q') || '';
  const page = Number(params.get('page')) || 1;
  const sort = params.get('sort') || 'popular';
  const brands = useMemo(() => (params.get('brand') || '').split(',').filter(Boolean), [params]);
  const min = params.get('min') || '';
  const max = params.get('max') || '';
  const rating = params.get('rating') || '';
  const inStock = params.get('inStock') === '1';
  const onSale = params.get('onSale') === '1';

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const payload = await api.products({
          category: slug,
          q: query,
          page,
          sort,
          brand: brands,
          min,
          max,
          rating,
          inStock: inStock ? 1 : '',
          onSale: onSale ? 1 : '',
          limit: 24,
        });
        if (!active) return;
        setData({
          products: payload.products || [],
          total: payload.total || 0,
          pages: payload.pages || 1,
          facets: payload.facets || data.facets,
        });
      } catch {
        if (active) setData({ products: [], total: 0, pages: 1, facets: data.facets });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, query, page, sort, params.get('brand'), min, max, rating, inStock, onSale]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === '' || value === null || value === undefined) next.delete(key);
      else next.set(key, String(value));
    });
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  const toggleBrand = (slugValue) => {
    const list = brands.includes(slugValue)
      ? brands.filter((b) => b !== slugValue)
      : [...brands, slugValue];
    update({ brand: list.join(',') });
  };

  const facets = data.facets || { categories: [], brands: [], priceRange: { min: 0, max: 0 } };

  return (
    <div className="nx-container nx-page">
      <nav className="nx-crumbs" aria-label="مسیر">
        <Link to="/">خانه</Link>
        <span aria-hidden>/</span>
        <span>{category ? category.name : query ? `نتایج «${query}»` : 'فروشگاه'}</span>
      </nav>

      <div className="nx-section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 style={{ fontSize: 'var(--nx-text-xl)' }}>
            {category ? category.name : query ? `نتایج جستجو برای «${query}»` : 'همهٔ محصولات'}
          </h1>
          <p className="nx-muted" style={{ fontSize: 'var(--nx-text-xs)' }}>
            {toFa(data.total)} کالا یافت شد
          </p>
        </div>
      </div>

      <div className="nx-listing">
        <aside className={`nx-filters${filtersOpen ? ' is-open' : ''}`} style={{ display: filtersOpen ? 'block' : undefined }}>
          <div className="nx-filters-head">
            <span>فیلترها</span>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              style={{ display: filtersOpen ? 'grid' : 'none' }}
              aria-label="بستن فیلترها"
            >
              <X size={17} />
            </button>
          </div>

          {facets.categories.length > 1 && (
            <div className="nx-filters-group">
              <h4>دسته‌بندی</h4>
              {facets.categories.map((item) => (
                <Link
                  key={item.slug}
                  className="nx-check"
                  to={`/category/${item.slug}`}
                  style={{ color: item.slug === slug ? 'var(--iren-gold-dark)' : undefined }}
                >
                  <span>{item.name}</span>
                  <span>{toFa(item.count)}</span>
                </Link>
              ))}
            </div>
          )}

          {facets.brands.length > 0 && (
            <div className="nx-filters-group">
              <h4>برند</h4>
              {facets.brands.map((brand) => (
                <label className="nx-check" key={brand.slug}>
                  <input
                    type="checkbox"
                    checked={brands.includes(brand.slug)}
                    onChange={() => toggleBrand(brand.slug)}
                  />
                  {brand.name}
                  <span>{toFa(brand.count)}</span>
                </label>
              ))}
            </div>
          )}

          <div className="nx-filters-group">
            <h4>محدودهٔ قیمت (تومان)</h4>
            <div className="nx-price-range">
              <input
                type="number"
                min="0"
                placeholder="از"
                value={min}
                onChange={(event) => update({ min: event.target.value })}
                aria-label="حداقل قیمت"
              />
              <input
                type="number"
                min="0"
                placeholder="تا"
                value={max}
                onChange={(event) => update({ max: event.target.value })}
                aria-label="حداکثر قیمت"
              />
            </div>
            <p className="nx-muted" style={{ fontSize: 'var(--nx-text-2xs)', marginTop: 6 }}>
              از {money(facets.priceRange.min)} تا {money(facets.priceRange.max)}
            </p>
          </div>

          <div className="nx-filters-group">
            <h4>امتیاز کاربران</h4>
            {[4, 3, 2].map((value) => (
              <label className="nx-check" key={value}>
                <input
                  type="radio"
                  name="rating"
                  checked={rating === String(value)}
                  onChange={() => update({ rating: String(value) })}
                />
                {toFa(value)} ستاره و بالاتر
              </label>
            ))}
            {rating && (
              <button type="button" className="nx-link" style={{ marginTop: 8, fontSize: 'var(--nx-text-xs)' }} onClick={() => update({ rating: '' })}>
                حذف فیلتر امتیاز
              </button>
            )}
          </div>

          <div className="nx-filters-group">
            <label className="nx-check">
              <input type="checkbox" checked={inStock} onChange={() => update({ inStock: inStock ? '' : '1' })} />
              فقط کالاهای موجود
            </label>
            <label className="nx-check">
              <input type="checkbox" checked={onSale} onChange={() => update({ onSale: onSale ? '' : '1' })} />
              فقط کالاهای تخفیف‌دار
            </label>
          </div>
        </aside>

        <div>
          <div className="nx-listing-head">
            <button
              type="button"
              className="nx-button nx-button--ghost nx-button--small"
              onClick={() => setFiltersOpen((open) => !open)}
              style={{ display: 'inline-flex' }}
            >
              <SlidersHorizontal size={15} /> فیلترها
            </button>
            <strong>{toFa(data.total)} کالا</strong>
            <label className="nx-sort">
              <span className="nx-muted">مرتب‌سازی</span>
              <select
                className="nx-select"
                value={sort}
                onChange={(event) => update({ sort: event.target.value })}
                aria-label="مرتب‌سازی"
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
              <h3>کالایی پیدا نشد</h3>
              <p>فیلترها را تغییر دهید یا عبارت دیگری را جستجو کنید.</p>
              <button type="button" className="nx-button" onClick={() => setParams({}, { replace: true })}>
                حذف همهٔ فیلترها
              </button>
            </div>
          ) : (
            <>
              <div className="nx-grid">
                {data.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {data.pages > 1 && (
                <nav className="nx-pager" aria-label="صفحه‌بندی">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => update({ page: page - 1 })}
                  >
                    قبلی
                  </button>
                  {Array.from({ length: Math.min(data.pages, 7) }).map((_, index) => {
                    const number = index + 1;
                    return (
                      <button
                        key={number}
                        type="button"
                        className={number === page ? 'is-active' : ''}
                        onClick={() => update({ page: number })}
                      >
                        {toFa(number)}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={page >= data.pages}
                    onClick={() => update({ page: page + 1 })}
                  >
                    بعدی
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
