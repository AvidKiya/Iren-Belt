import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The storefront is served from the domain root by the Cloudflare Worker, so
 * the base path is `/`. During development the API calls are proxied to
 * `wrangler dev`, which keeps the browser on a single origin.
 */
export default defineConfig({
  base: '/',
  plugins: [react()],
  server: {
    port: 5174,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 2048,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-dom/client'],
          router: ['react-router-dom'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
