import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import Listing from './pages/Listing.jsx';
import Product from './pages/Product.jsx';
import Cart from './pages/Cart.jsx';
import { useStore } from './lib/store.jsx';

const Checkout = lazy(() => import('./pages/Checkout.jsx'));
const Account = lazy(() => import('./pages/Account.jsx'));
const Auth = lazy(() => import('./pages/Auth.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const Search = lazy(() => import('./pages/Search.jsx'));
const { NotFound, About, Contact } = lazy(() => import('./pages/Static.jsx'));

function ScrollToTop() {
  const { pathname } = useLocation();
  if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' });
  return null;
}

function Loading() {
  return (
    <div className="nx-container nx-page">
      <div className="nx-skeleton" style={{ height: 320 }} />
    </div>
  );
}

export default function App() {
  const { loading, error } = useStore();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <>
      <a className="nx-skip" href="#main">پرش به محتوای اصلی</a>
      <ScrollToTop />

      {!isAdmin && <Header />}

      <main id="main">
        {loading ? (
          <div className="nx-container nx-page">
            <div className="nx-skeleton" style={{ height: 280, marginBottom: 20 }} />
            <div className="nx-grid">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="nx-skeleton" style={{ height: 280 }} />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="nx-container nx-page">
            <div className="nx-empty nx-card">
              <h3>فروشگاه بارگذاری نشد</h3>
              <p>{error}</p>
              <button type="button" className="nx-button" onClick={() => window.location.reload()}>
                تلاش دوباره
              </button>
            </div>
          </div>
        ) : (
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/category/:slug" element={<Listing />} />
              <Route path="/product/:slug" element={<Product />} />
              <Route path="/search" element={<Search />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/account" element={<Account />} />
              <Route path="/account/orders" element={<Navigate to="/account?tab=orders" replace />} />
              <Route path="/account/favorites" element={<Navigate to="/account?tab=favorites" replace />} />
              <Route path="/auth/login" element={<Auth />} />
              <Route path="/auth/register" element={<Auth />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        )}
      </main>

      {!isAdmin && <Footer />}
    </>
  );
}
