import React from 'react';
import { irenAsset } from './iren-woo-api.js';

/**
 * Image derivatives for the local /images assets.
 *
 * Every entry lists the modern WebP source and the fallback format that is
 * actually shipped in public/images. The WebP file is roughly 8-15x smaller
 * than the original PNG, and the fallback keeps the site usable in browsers
 * without WebP support.
 */
const IMAGE_DERIVATIVES = {
  'belt-1': { webp: true, fallback: 'jpg' },
  'belt-2': { webp: true, fallback: 'jpg' },
  'belt-3': { webp: true, fallback: 'jpg' },
  'belt-4': { webp: true, fallback: 'jpg' },
  'belt-5': { webp: true, fallback: 'jpg' },
  'category-1': { webp: true, fallback: 'jpg' },
  'category-3': { webp: true, fallback: 'jpg' },
  'category-4': { webp: true, fallback: 'jpg' },
  'category-5': { webp: true, fallback: 'jpg' },
  'product-1': { webp: true, fallback: 'jpg' },
  'product-2': { webp: true, fallback: 'jpg' },
  'product-3': { webp: true, fallback: 'jpg' },
  'product-4': { webp: true, fallback: 'jpg' },
  'product-8': { webp: true, fallback: 'jpg' },
  'product-9': { webp: true, fallback: 'jpg' },
  'iren-auth-banner-logo': { webp: true, fallback: 'jpg' },
  'iren-auth-banner-wide': { webp: true, fallback: 'jpg' },
  'iren-hero-banner-logo': { webp: true, fallback: 'jpg' },
  'iren-hero-banner': { webp: true, fallback: 'jpg' },
  'iren-belt-emblem-black': { webp: true, fallback: 'png' },
  'iren-belt-logo-dark': { webp: true, fallback: 'png' },
  'iren-belt-logo-emblem': { webp: true, fallback: 'png' },
  'iren-belt-logo-premium': { webp: true, fallback: 'png' },
};

/**
 * Return the WebP URL for a local /images asset, or an empty string when the
 * asset is remote (WooCommerce media) or has no WebP twin.
 */
export function irenWebpSource(path, location) {
  const value = String(path || '').trim();
  if (!value) return '';
  if (/^(?:https?:)?\/\//i.test(value) || /^(?:data|blob):/i.test(value)) return '';
  const match = value.match(/(?:^|\/)images\/(.+)\.(?:png|jpe?g)$/i);
  if (!match) return '';
  const name = match[1];
  if (!IMAGE_DERIVATIVES[name]?.webp) return '';
  return irenAsset(`/images/${name}.webp`, location);
}

/**
 * Return the fallback URL for a local asset. The shipped file is preferred
 * over the requested one when a smaller derivative exists.
 */
export function irenFallbackSource(path, location) {
  const value = String(path || '').trim();
  if (!value) return '';
  if (/^(?:https?:)?\/\//i.test(value) || /^(?:data|blob):/i.test(value)) return '';
  const match = value.match(/(?:^|\/)images\/(.+)\.(?:png|jpe?g)$/i);
  if (!match) return '';
  const name = match[1];
  const derivatives = IMAGE_DERIVATIVES[name];
  if (!derivatives) return irenAsset(value, location);
  return irenAsset(`/images/${name}.${derivatives.fallback}`, location);
}

/**
 * An image element that prefers the WebP twin of a local asset.
 * Remote images (WooCommerce media library) are rendered unchanged.
 */
export function IrenPicture({ src, alt = '', className, loading, decoding, width, height, ...rest }) {
  const webp = irenWebpSource(src);
  const resolved = irenFallbackSource(src) || irenAsset(src);
  const image = (
    <img
      src={resolved}
      alt={alt}
      className={className}
      loading={loading}
      decoding={decoding}
      width={width}
      height={height}
      {...rest}
    />
  );
  if (!webp) return image;
  return (
    <picture>
      <source type="image/webp" srcSet={webp} />
      {image}
    </picture>
  );
}
