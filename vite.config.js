import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** Storefront routes that the hash router serves from the install folder. */
const IREN_ROUTE_PATTERN = /^\/(shop|product|cart|checkout|support|login|register|my-account|colleague-request|payment|admin)(\/.*)?$/;

/**
 * The %BASE% placeholder in index.html is replaced with the resolved base.
 *
 * "./" keeps every asset relative, so the same build works inside a WordPress
 * sub-folder. "/" is used by "npm run build:root" for a root-domain install
 * that serves clean URLs.
 */
function basePlaceholder() {
  let base = './';
  return {
    name: 'iren-base-placeholder',
    configResolved(config) {
      base = config.base || './';
    },
    transformIndexHtml(html) {
      return html.replace(/%BASE%/g, base === '/' ? '/' : './');
    },
  };
}

/**
 * Mirrors the .htaccess rule: a clean link such as "/product/classic-brown"
 * is folded into the hash form before the page is served, so the bundles keep
 * loading from the install folder.
 */
function hashRouteRedirect() {
  let enabled = false;
  return {
    name: 'iren-hash-route-redirect',
    async configurePreviewServer(server) {
      // The built index.html states which base the bundle uses.
      try {
        const { readFileSync } = await import('node:fs');
        const { resolve } = await import('node:path');
        const file = resolve(server.config.root, server.config.build.outDir, 'index.html');
        enabled = readFileSync(file, 'utf8').includes('<base href="./"');
      } catch {
        enabled = false;
      }
      server.middlewares.use(irenRedirect);
    },
  };
  function irenRedirect(req, res, next) {
    if (!enabled) return next();
    const url = req.url || '/';
    const [path, query] = url.split('?');
    if (!IREN_ROUTE_PATTERN.test(path)) return next();
    res.statusCode = 302;
    res.setHeader('Location', `/#${path}${query ? `?${query}` : ''}`);
    res.end();
  }
}

export default defineConfig({
  // The app is uploaded into a sub-directory of a WordPress installation
  // (~kiyaco24/iren-store/), so every asset URL stays relative.
  // Use "npm run build:root" for a root-domain install with clean URLs.
  base: './',
  plugins: [react(), basePlaceholder(), hashRouteRedirect()],
  build: {
    // Start from a clean folder: stale hashed bundles would otherwise pile up
    // in dist/ and end up in the cPanel upload package.
    emptyOutDir: true,
    target: 'es2019',
    cssCodeSplit: true,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 700,
    sourcemap: false,
    reportCompressedSize: true,
    rollupOptions: {
      output: {
        // Keep the vendor runtime in its own long-lived chunk so a content
        // change in the storefront does not invalidate the framework cache.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-router')) return 'router';
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'react';
          if (id.includes('lucide-react')) return 'icons';
          // Everything else stays in the entry bundle so no empty chunk ships.
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
