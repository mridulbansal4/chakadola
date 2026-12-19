/// <reference types="vitest/config" />
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Manifest needs literal colors (allowed here only) — mirror tokens.css --bg-canvas / --action-primary.
const THEME = { canvas: '#FCFCFC', charcoal: '#2A2C33' };

/** Serve /ort/*.mjs and /ort/*.wasm straight from public/ in Vite dev so ORT's dynamic import bypasses Vite's /public transform error. */
function servePublicOrtInDev(): Plugin {
  const publicDir = fileURLToPath(new URL('./public', import.meta.url));
  return {
    name: 'serve-public-ort-in-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req.url ?? '').split('?')[0] ?? '';
        if (!rawUrl.startsWith('/ort/') || rawUrl.includes('..')) return next();
        const filePath = join(publicDir, rawUrl);
        if (!existsSync(filePath)) return next();
        res.setHeader(
          'Content-Type',
          rawUrl.endsWith('.wasm') ? 'application/wasm' : 'application/javascript; charset=utf-8',
        );
        res.end(readFileSync(filePath));
      });
    },
  };
}

export default defineConfig({
  server: { port: 3001, strictPort: true, fs: { allow: ['../..'] } },
  preview: { port: 3001, strictPort: true },
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 600 },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  resolve: {
    alias: [
      // Use the extern-wasm ORT build: loads /ort/ort-wasm-simd-threaded.{mjs,wasm} via env.wasm.wasmPaths
      // instead of letting Vite emit a second 14.8 MB copy of the WASM into dist/assets.
      {
        find: /^onnxruntime-web\/wasm$/,
        replacement: fileURLToPath(new URL('./node_modules/onnxruntime-web/dist/ort.wasm.min.mjs', import.meta.url)),
      },
    ],
  },
  plugins: [
    servePublicOrtInDev(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      strategies: 'generateSW',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'CHAKADOLA (ଚକାଡୋଳା) Rakshak',
        short_name: 'Rakshak',
        description: 'Offline crash SOS, Platinum-10 ATLS voice coach and zero-PII Rah-Veer proof of assistance.',
        lang: 'or',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: THEME.canvas,
        theme_color: THEME.canvas,
        categories: ['medical', 'utilities'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Offline precache: app shell, Indic woff2 subsets, icons, ATLS audio bank, TCN model + io spec.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,json,webmanifest,onnx,opus,ogg,wav,webm,mp3}'],
        // ORT WASM (~14.8 MB raw) would alone exceed the 12 MB budget -> runtime CacheFirst instead.
        globIgnores: ['ort/**', 'og-image.png'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/v1/audio/'),
            handler: 'CacheFirst',
            options: { cacheName: 'atls-audio', expiration: { maxEntries: 120 }, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/ort/'),
            handler: 'CacheFirst',
            options: { cacheName: 'ort-runtime', expiration: { maxEntries: 4 }, cacheableResponse: { statuses: [200] } },
          },
          {
            // Tier-3 outbox: SOS POSTs that fail are replayed by BackgroundSync when connectivity returns.
            urlPattern: ({ url }) => url.pathname === '/api/v1/ingest/mobile-sos',
            method: 'POST',
            handler: 'NetworkOnly',
            options: { backgroundSync: { name: 'sos-outbox', options: { maxRetentionTime: 24 * 60 } } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/v1/'),
            handler: 'NetworkFirst',
            options: { cacheName: 'api-get', networkTimeoutSeconds: 3, expiration: { maxEntries: 50, maxAgeSeconds: 3600 } },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
