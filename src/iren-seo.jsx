import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useIren } from './iren-store.jsx';
import { getIrenMountBase, getWooRuntimeConfig, irenAsset } from './iren-woo-api.js';

const DEFAULT_DESCRIPTION = 'فروشگاه کمربند ایرن؛ خرید تکی و همکاری عمده با قیمت اختصاصی و پرداخت امن.';
const PRIVATE_ROUTES = ['/cart', '/checkout', '/login', '/register', '/my-account', '/payment', '/admin'];

const pageContent = {
  '/': {
    title: 'کمربند ایرن | خرید تکی و همکاری عمده',
    description: DEFAULT_DESCRIPTION,
  },
  '/shop': {
    title: 'فروشگاه کمربند ایرن',
    description: 'انواع کمربند چرم، جیر، بافته و کشی ایرن را ببینید و خرید تکی یا عمده انجام دهید.',
  },
  '/support': {
    title: 'پشتیبانی و تماس با ایرن',
    description: 'راه‌های ارتباط با پشتیبانی ایرن، پیگیری سفارش و درخواست همکاری را اینجا ببینید.',
  },
};

function text(value, fallback = '') {
  return String(value || fallback).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function truncate(value, length = 160) {
  const clean = text(value);
  return clean.length > length ? `${clean.slice(0, length - 1).trim()}…` : clean;
}

function absoluteUrl(value, location) {
  try {
    return new URL(value || '/', location.origin).href;
  } catch {
    return '';
  }
}

/** Clean URLs are used for canonicals and sitemaps; hash preview URLs are not canonical. */
export function getIrenCanonicalUrl(location, routeLocation, configuredSiteUrl = '') {
  const mountBase = getIrenMountBase(location);
  let siteUrl = configuredSiteUrl || `${location.origin || ''}${mountBase}`;
  try {
    const parsed = new URL(siteUrl, location.origin);
    siteUrl = parsed.href;
  } catch {
    return '';
  }
  const path = routeLocation?.pathname || '/';
  return `${siteUrl.replace(/\/+$/, '')}${path === '/' ? '/' : path}`;
}

function setMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    const [key, value] = selector.match(/^meta\[([^=]+)=["']?([^"'\]]+)["']?\]$/)?.slice(1) || [];
    if (key && value) element.setAttribute(key, value);
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value || ''));
}

function setLink(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('link');
    const [key, value] = selector.match(/^link\[([^=]+)=["']?([^"'\]]+)["']?\]$/)?.slice(1) || [];
    if (key && value) element.setAttribute(key, value);
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value || ''));
}

function setJsonLd(value) {
  let script = document.head.querySelector('script[data-iren-seo="true"]');
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.irenSeo = 'true';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(value).replace(/</g, '\\u003c');
}

function contentForRoute(pathname, search, products, settings, categories = []) {
  const siteName = text(settings.siteName, 'Iren Belt');
  if (pathname === '/') {
    return { title: `${siteName} | کمربند ایرن`, description: settings.seoDescription || DEFAULT_DESCRIPTION, product: null, noindex: false };
  }
  if (pathname.startsWith('/product/')) {
    const slug = decodeURIComponent(pathname.slice('/product/'.length));
    const product = products.find((entry) => entry.slug === slug);
    if (!product) return { title: `محصول پیدا نشد | ${siteName}`, description: 'این محصول پیدا نشد.', product: null, noindex: true };
    return {
      title: `${text(product.name)} | ${siteName}`,
      description: truncate(product.description || `خرید ${text(product.name)} از فروشگاه ${siteName}.`, 160),
      product,
      noindex: false,
    };
  }
  if (pathname === '/shop') {
    const params = new URLSearchParams(search || '');
    const category = params.get('category');
    const query = params.get('search');
    const categoryName = categories.find((entry) => entry.slug === category)?.name || category;
    const suffix = category ? ` ${categoryName}` : query ? ` جستجوی ${query}` : '';
    return {
      title: `فروشگاه ${siteName}${suffix ? ` — ${suffix}` : ''}`,
      description: pageContent['/shop'].description,
      product: null,
      noindex: false,
    };
  }
  if (pathname === '/register') return { title: `ثبت‌نام و همکاری با ${siteName}`, description: 'حساب کاربری بسازید یا درخواست همکاری عمده با ایرن را ثبت کنید.', product: null, noindex: true };
  if (pathname === '/login') return { title: `ورود به حساب ${siteName}`, description: 'ورود به حساب کاربری ایرن برای پیگیری سفارش و خرید.', product: null, noindex: true };
  if (pathname === '/my-account') return { title: `حساب من | ${siteName}`, description: 'مدیریت حساب و سفارش‌های ایرن.', product: null, noindex: true };
  if (pathname === '/checkout') return { title: `تسویه حساب | ${siteName}`, description: 'تکمیل اطلاعات و پرداخت سفارش ایرن.', product: null, noindex: true };
  if (pathname === '/cart') return { title: `سبد خرید | ${siteName}`, description: 'بازبینی محصولات انتخاب‌شده در سبد ایرن.', product: null, noindex: true };
  if (pathname.startsWith('/payment/')) return { title: `پرداخت سفارش | ${siteName}`, description: 'پیگیری پرداخت سفارش.', product: null, noindex: true };
  if (pathname.startsWith('/admin')) return { title: `مدیریت | ${siteName}`, description: 'پنل مدیریت.', product: null, noindex: true };
  const content = pageContent[pathname] || { title: `صفحه پیدا نشد | ${siteName}`, description: 'آدرس موردنظر پیدا نشد.', noindex: true };
  return { ...content, product: null, noindex: Boolean(content.noindex) || PRIVATE_ROUTES.some((route) => pathname.startsWith(route)) };
}

export default function IrenSeo() {
  const location = useLocation();
  const { products, categories, settings, wooConfig } = useIren();
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const browserLocation = window.location;
    const runtime = getWooRuntimeConfig(browserLocation);
    const configuredSiteUrl = wooConfig?.siteUrl || runtime.siteUrl || `${browserLocation.origin}${getIrenMountBase(browserLocation)}`;
    const canonical = getIrenCanonicalUrl(browserLocation, location, configuredSiteUrl);
    const content = contentForRoute(location.pathname, location.search, products, settings, categories);
    const siteName = text(settings.siteName, 'Iren Belt');
    const title = content.title || `${siteName} | کمربند ایرن`;
    const description = truncate(content.description || settings.seoDescription || DEFAULT_DESCRIPTION, 160);
    const image = absoluteUrl(irenAsset(content.product?.image || settings.logoImage || '/images/iren-hero-banner-logo.jpg', browserLocation), browserLocation);
    const isProduct = Boolean(content.product);
    const robots = content.noindex ? 'noindex,follow' : 'index,follow';

    document.title = title;
    setMeta('meta[name="description"]', { content: description });
    setMeta('meta[name="robots"]', { content: robots });
    setLink('link[rel="canonical"]', { href: canonical });
    setMeta('meta[property="og:locale"]', { content: 'fa_IR' });
    setMeta('meta[property="og:site_name"]', { content: siteName });
    setMeta('meta[property="og:type"]', { content: isProduct ? 'product' : 'website' });
    setMeta('meta[property="og:title"]', { content: title });
    setMeta('meta[property="og:description"]', { content: description });
    setMeta('meta[property="og:url"]', { content: canonical });
    setMeta('meta[property="og:image"]', { content: image });
    setMeta('meta[property="og:image:alt"]', { content: content.product ? text(content.product.name) : `${siteName} — کمربند ایرن` });
    setMeta('meta[name="twitter:card"]', { content: 'summary_large_image' });
    setMeta('meta[name="twitter:title"]', { content: title });
    setMeta('meta[name="twitter:description"]', { content: description });
    setMeta('meta[name="twitter:image"]', { content: image });

    const siteUrl = configuredSiteUrl.replace(/\/+$/, '') + '/';
    const logo = absoluteUrl(irenAsset(settings.logoImage || '/images/iren-belt-logo-emblem.png', browserLocation), browserLocation);
    const graph = [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}#organization`,
        name: siteName,
        url: siteUrl,
        logo,
        ...(settings.email ? { email: text(settings.email) } : {}),
        ...(settings.phone ? { telephone: text(settings.phone) } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}#website`,
        url: siteUrl,
        name: siteName,
        inLanguage: 'fa',
        publisher: { '@id': `${siteUrl}#organization` },
      },
    ];
    if (content.product) {
      const product = content.product;
      const price = Number(product.retailPrice ?? product.regularPrice ?? product.price ?? 0);
      const available = product.inStock !== false && product.stockQuantity !== 0;
      graph.push({
        '@type': 'Product',
        name: text(product.name),
        description: truncate(product.description, 500),
        sku: text(product.code),
        image: [image],
        url: canonical,
        brand: { '@id': `${siteUrl}#organization` },
        ...(price > 0 ? {
          offers: {
            '@type': 'Offer',
            url: canonical,
            price,
            // WooCommerce is configured with Iranian Toman (IRT) in this store.
            priceCurrency: 'IRT',
            availability: available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
        } : {}),
      });
    }
    setJsonLd({ '@context': 'https://schema.org', '@graph': graph });
  }, [location.pathname, location.search, products, categories, settings, wooConfig]);
  return null;
}
