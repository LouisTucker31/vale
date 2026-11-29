import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// Everything lives in the project root (no public/ folder), so the icons are copied
// into the build here and linked from index.html.
const ICONS = ['favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

function rootIcons(): Plugin {
  return {
    name: 'root-icons',
    generateBundle() {
      for (const fileName of ICONS) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(fileName) });
      }
    },
    transformIndexHtml() {
      return [
        { tag: 'link', attrs: { rel: 'icon', type: 'image/svg+xml', href: 'favicon.svg' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: 'apple-touch-icon.png' }, injectTo: 'head' }
      ];
    }
  };
}

export default defineConfig({
  // Relative base: works at any URL (GitHub Pages /repo-name/, a custom domain, or locally)
  base: './',
  publicDir: false,
  define: {
    __APP_VERSION__: JSON.stringify(`${pkg.version} (${new Date().toISOString().slice(0, 10)})`)
  },
  build: {
    assetsDir: '' // flat build output too: no assets/ subfolder
  },
  plugins: [
    react(),
    rootIcons(),
    VitePWA({
      registerType: 'autoUpdate', // new versions activate immediately, even if the open page is broken
      injectRegister: false,
      includeManifestIcons: false, // icons are already picked up by globPatterns (duplicates break install)
      manifest: {
        name: 'Vale',
        short_name: 'Vale',
        description: 'Forecasts, beautifully. Works offline.',
        theme_color: '#2b3245',
        background_color: '#2b3245',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // Only files with a content hash in their name (index-AbC123xy.js) are safe to cache without a
        // revision. Everything else (index.html, icons, manifest) gets a revision so each deploy
        // downloads them fresh instead of reusing a stale copy from the browser's HTTP cache.
        dontCacheBustURLsMatching: /-[A-Za-z0-9_-]{8}\.(?:js|css|woff2?)$/,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\.open-meteo\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'forecast',
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 3 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /^https:\/\/geocoding-api\.open-meteo\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'geocoding',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ]
});
