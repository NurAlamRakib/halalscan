/*
 * HalalScan service worker
 * ------------------------
 * Caches the app shell for fast repeat visits and offline use.
 * - Navigations: network-first, fallback to cached index.html
 * - Same-origin static assets: stale-while-revalidate
 * - Tesseract worker/core/language files are fetched on first OCR use and
 *   then cached at runtime by the same-origin stale-while-revalidate handler.
 * - Cross-origin requests (Open Food Facts API & product images): untouched
 *
 * Bump CACHE_VERSION when shipping a new release.
 */
const CACHE_VERSION = '1.2.0';
const CACHE_NAME = 'halalscan-shell-v' + CACHE_VERSION;

const APP_SHELL = [
  './',
  './index.html',
  './css/styles.css',
  './js/rules.js',
  './js/analyzer.js',
  './js/off.js',
  './js/demo-products.js',
  './js/app.js',
  './vendor/html5-qrcode.min.js',
  './vendor/tesseract/tesseract.min.js',
  './manifest.webmanifest',
  './assets/icons/favicon.svg',
  './assets/icons/favicon-32.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/demo/3103220009802.jpg',
  './assets/demo/0042238302211.jpg',
  './assets/demo/5000159484695.jpg',
  './assets/demo/3017620422003.jpg',
  './assets/fonts/manrope-latin.woff2',
  './assets/fonts/manrope-latin-ext.woff2',
  './assets/fonts/fraunces-normal-latin.woff2',
  './assets/fonts/fraunces-normal-latin-ext.woff2',
  './assets/fonts/fraunces-italic-latin.woff2',
  './assets/fonts/fraunces-italic-latin-ext.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('halalscan-shell-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Open Food Facts API/images bypass the worker

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
