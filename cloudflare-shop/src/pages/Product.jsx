import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check, Heart, RefreshCcw, ShieldCheck, ShoppingCart, Star, Truck,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth, useCart, useToast } from '../lib/store.jsx';
import { dateFa, discountPercent, money, toFa } from '../lib/format.js';
import ProductCard from '../components/ProductCard.jsx';

export default function Product() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { add } = useCart();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [comments, setComments] = useState([]);
  const [activeImage, setActiveImage] = useState(0);
  const [color, setColor] = useState('');
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState('description');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [review, setReview] = useState({ rating: 5, body: '' });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    (async () => {
      try {
        const payload = await api.product(slug);
        if (!active) return;
        setProduct(payload.product);
        setColor((payload.product.colors || [])[0] || '');
        setQty(1);
        setActiveImage(0);
        const [rel, rev] = await Promise.all([
          api.related(slug).catch(() => ({ products: [] })),
          api.comments(payload.product.id).catch(() => ({ comments: [] })),
        ]);
        if (!active) return;
        setRelated(rel.products || []);
        setComments(rev.comments || []);
      } catch (error) {
        if (active) setNotFound(error.status === 404);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [slug]);

  if (loading) {
    return (
      <div className="nx-container nx-page">
        <div className="nx-product-page">
          <div className="nx-skeleton" style={{ height: 520 }} />
          <div>
            <div className="nx-skeleton" style={{ height: 34, width: '70%', marginBottom: 12 }} />
            <div className="nx-skeleton" style={{ height: 20, width: '45%', marginBottom: 20 }} />
            <div className="nx-skeleton" style={{ height: 190 }} />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="nx-container nx-page">
        <div className="nx-empty nx-card">
          <h3>این محصول پیدا نشد</h3>
          <p>ممکن است حذف شده یا نشانی اشتباه باشد.</p>
          <Link to="/" className="nx-button">بازگشت به فروشگاه</Link>
        </div>
      </div>
    );
  }

  const gallery = product.gallery && product.gallery.length ? product.gallery : [product.image];
  const off = discountPercent(product.price, product.oldPrice);
  const outOfStock = product.stock <= 0;

  const handleAdd = () => {
    add(product, qty, color);
    toast.success(`«${product.title}» به سبد اضافه شد.`);
  };

  const handleBuy = () => {
    add(product, qty, color);
    navigate('/cart');
  };

  const toggleFavorite = async () => {
    if (!user) {
      toast.error('برای ذخیره در علاقه‌مندی‌ها وارد شوید.');
      navigate('/auth/login');
      return;
    }
    try {
      if (favorite) {
        await api.removeFavorite(product.id);
        setFavorite(false);
        toast.success('از علاقه‌مندی‌ها حذف شد.');
      } else {
        await api.addFavorite(product.id);
        setFavorite(true);
        toast.success('به علاقه‌مندی‌ها اضافه شد.');
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!user) {
      toast.error('برای ثبت دیدگاه وارد شوید.');
      navigate('/auth/login');
      return;
    }
    if (review.body.trim().length < 5) {
      toast.error('متن دیدگاه خیلی کوتاه است.');
      return;
    }
    try {
      await api.addComment({ productId: product.id, rating: review.rating, body: review.body });
      const fresh = await api.comments(product.id);
      setComments(fresh.comments || []);
      setReview({ rating: 5, body: '' });
      toast.success('دیدگاه شما ثبت شد.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <div className="nx-container nx-page">
      <nav className="nx-crumbs" aria-label="مسیر">
        <Link to="/">خانه</Link>
        <span aria-hidden>/</span>
        {product.category && (
          <>
            <Link to={`/category/${product.category.slug}`}>{product.category.name}</Link>
            <span aria-hidden>/</span>
          </>
        )}
        <span>{product.title}</span>
      </nav>

      <div className="nx-product-page">
        <div className="nx-gallery">
          {gallery.length > 1 && (
            <div className="nx-gallery-thumbs">
              {gallery.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  className={index === activeImage ? 'is-active' : ''}
                  onClick={() => setActiveImage(index)}
                  aria-label={`تصویر ${toFa(index + 1)}`}
                >
                  <img src={image} alt="" width="160" height="160" />
                </button>
              ))}
            </div>
          )}
          <div className="nx-gallery-main">
            <img src={gallery[activeImage]} alt={product.title} width="800" height="800" />
          </div>
        </div>

        <div className="nx-product-info">
          <h1>{product.title}</h1>
          {product.subtitle && <p className="nx-product-sub">{product.subtitle}</p>}

          <div className="nx-product-stats">
            {product.rating > 0 && (
              <span className="nx-rating">
                <Star size={15} fill="currentColor" strokeWidth={0} />
                {money(product.rating)}
                <span className="nx-muted" style={{ fontWeight: 400 }}>
                  ({money(product.ratingCount)} دیدگاه)
                </span>
              </span>
            )}
            {product.sold > 0 && <span><b>{money(product.sold)}</b> فروش رفته</span>}
            {product.brand && <span>برند: <b>{product.brand.name}</b></span>}
          </div>

          {product.colors && product.colors.length > 0 && (
            <div className="nx-variant">
              <span>رنگ: {color}</span>
              <div className="nx-swatches">
                {product.colors.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`nx-swatch${item === color ? ' is-active' : ''}`}
                    onClick={() => setColor(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="nx-buybox">
            <div className="nx-buybox-top">
              <div className="nx-buybox-price">
                <strong>{money(product.price)} <small style={{ fontSize: 'var(--nx-text-sm)', fontWeight: 400 }}>تومان</small></strong>
                {product.oldPrice > product.price && (
                  <span>
                    <del className="nx-muted" style={{ fontSize: 'var(--nx-text-sm)' }}>{money(product.oldPrice)}</del>
                    {' '}
                    <span className="nx-off">{money(off)}٪ تخفیف</span>
                  </span>
                )}
              </div>
              <span className={`nx-stock ${outOfStock ? 'nx-stock--out' : 'nx-stock--in'}`}>
                {outOfStock ? 'ناموجود' : (
                  <>
                    <Check size={15} /> موجود در انبار
                  </>
                )}
              </span>
            </div>

            <div className="nx-buybox-actions">
              <span className="nx-qty" style={{ height: 44 }}>
                <button type="button" onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="کاهش">−</button>
                <span>{money(qty)}</span>
                <button
                  type="button"
                  onClick={() => setQty((value) => Math.min(Math.max(1, product.stock), value + 1))}
                  disabled={qty >= product.stock}
                  aria-label="افزایش"
                >
                  +
                </button>
              </span>
              <button type="button" className="nx-button" onClick={handleAdd} disabled={outOfStock}>
                <ShoppingCart size={16} /> افزودن به سبد
              </button>
              <button type="button" className="nx-button nx-button--gold" onClick={handleBuy} disabled={outOfStock}>
                خرید فوری
              </button>
              <button
                type="button"
                className="nx-button nx-button--ghost"
                onClick={toggleFavorite}
                aria-label="افزودن به علاقه‌مندی‌ها"
                style={{ flex: '0 0 auto', minWidth: 48 }}
              >
                <Heart size={16} fill={favorite ? 'currentColor' : 'none'} color={favorite ? 'var(--iren-danger)' : 'currentColor'} />
              </button>
            </div>

            <div className="nx-trust">
              <div><Truck size={16} /> ارسال سریع — رایگان برای خرید بالای {money(5_000_000)} تومان</div>
              <div><ShieldCheck size={16} /> {product.warranty || 'ضمانت اصالت چرم'}</div>
              <div><RefreshCcw size={16} /> هفت روز مهلت بازگشت کالا</div>
            </div>
          </div>

          <div className="nx-tabs">
            <div className="nx-tabs-head" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'description'}
                className={tab === 'description' ? 'is-active' : ''}
                onClick={() => setTab('description')}
              >
                معرفی محصول
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'specs'}
                className={tab === 'specs' ? 'is-active' : ''}
                onClick={() => setTab('specs')}
              >
                مشخصات
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'reviews'}
                className={tab === 'reviews' ? 'is-active' : ''}
                onClick={() => setTab('reviews')}
              >
                دیدگاه‌ها ({toFa(comments.length)})
              </button>
            </div>

            <div className="nx-tabs-body">
              {tab === 'description' && (
                <p style={{ color: 'var(--iren-muted)' }}>
                  {product.description || product.subtitle || 'برای این محصول توضیحی ثبت نشده است.'}
                </p>
              )}

              {tab === 'specs' && (
                <table className="nx-spec-table">
                  <tbody>
                    {Object.entries(product.specs || {}).map(([key, value]) => (
                      <tr key={key}>
                        <td>{key}</td>
                        <td>{String(value)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td>دسته‌بندی</td>
                      <td>{product.category ? product.category.name : '—'}</td>
                    </tr>
                    <tr>
                      <td>برند</td>
                      <td>{product.brand ? product.brand.name : '—'}</td>
                    </tr>
                    <tr>
                      <td>گارانتی</td>
                      <td>{product.warranty || '—'}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {tab === 'reviews' && (
                <div>
                  {comments.map((comment) => (
                    <div className="nx-review" key={comment.id}>
                      <span className="nx-review-avatar">{comment.name.trim().charAt(0)}</span>
                      <div>
                        <h4>
                          {comment.name}{' '}
                          <span className="nx-rating" style={{ fontSize: 'var(--nx-text-2xs)' }}>
                            <Star size={12} fill="currentColor" strokeWidth={0} /> {money(comment.rating)}
                          </span>
                        </h4>
                        <time>{dateFa(comment.createdAt)}</time>
                        <p style={{ fontSize: 'var(--nx-text-sm)', marginTop: 6 }}>{comment.body}</p>
                      </div>
                    </div>
                  ))}
                  {comments.length === 0 && (
                    <p className="nx-muted" style={{ marginBottom: 16 }}>هنوز دیدگاهی ثبت نشده است. اولین نفر باشید.</p>
                  )}

                  <form onSubmit={submitReview} style={{ marginTop: 22, borderTop: '1px solid var(--iren-border)', paddingTop: 18 }}>
                    <h4 style={{ fontSize: 'var(--nx-text-sm)', marginBottom: 10 }}>دیدگاه خود را بنویسید</h4>
                    <label className="nx-field">
                      <span>امتیاز</span>
                      <select
                        className="nx-select"
                        value={review.rating}
                        onChange={(event) => setReview({ ...review, rating: Number(event.target.value) })}
                      >
                        {[5, 4, 3, 2, 1].map((value) => (
                          <option key={value} value={value}>{toFa(value)} ستاره</option>
                        ))}
                      </select>
                    </label>
                    <label className="nx-field">
                      <span>متن دیدگاه</span>
                      <textarea
                        className="nx-textarea"
                        value={review.body}
                        onChange={(event) => setReview({ ...review, body: event.target.value })}
                        placeholder="تجربهٔ خود از این محصول را بنویسید…"
                      />
                    </label>
                    <button type="submit" className="nx-button">ثبت دیدگاه</button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="nx-section">
          <div className="nx-section-head">
            <h2>محصولات مشابه</h2>
          </div>
          <div className="nx-grid">
            {related.slice(0, 6).map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
