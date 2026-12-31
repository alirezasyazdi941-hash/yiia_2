/* YIIA Service Worker — Offline-First Shell & Safe Asset Caching */
const CACHE_NAME = 'yiia-shell-v0.6.1';
const SHELL_ASSETS = [
  './',
  './activityView.js',
  './agentView.js',
  './app.js',
  './apple-touch-icon.png',
  './components.css',
  './database.js',
  './documentReader.js',
  './evidenceModel.js',
  './fusion.js',
  './semantic.js',
  './textrank.js',
  './chatEngine.js',
  './chatView.js',
  './chatMemory.js',
  './lmFactory.js',
  './yazdiLocal.js',
  './llm-worker.js',
  './next-token.js',
  './alireza-yazdi-mini.json',
  './alireza-yazdi-mini.bin',
  './evidenceView.js',
  './explorerView.js',
  './graphModel.js',
  './i18n.js',
  './icon.svg',
  './icons.js',
  './index.html',
  './intelligenceView.js',
  './layout.css',
  './libraryView.js',
  './manifest.webmanifest',
  './providers.js',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
  './pwa.js',
  './researchAgent.js',
  './responsive.css',
  './router.js',
  './remindersView.js',
  './ics.js',
  './searchView.js',
  './security.js',
  './seed.js',
  './settingsView.js',
  './state.js',
  './toast.js',
  './tokens.css',
  './yazdiLmAdapter.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(SHELL_ASSETS.map((u) => new Request(u, { cache: 'reload' })));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('yiia-shell-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.pathname.endsWith('/watch-feed.json')) return;

  // Never cache arbitrary cross-origin API calls; let them fail honestly when offline
  if (url.origin !== self.location.origin) {
    // Allow Google Fonts caching for Vazirmatn typography
    if (
      url.hostname === 'fonts.googleapis.com' ||
      url.hostname === 'fonts.gstatic.com' ||
      url.hostname === 'cdn.jsdelivr.net'
    ) {
      event.respondWith(
        caches.open('yiia-fonts-v1').then(async (cache) => {
          const cached = await cache.match(request);
          if (cached) return cached;
          try {
            const response = await fetch(request);
            if (response.ok || response.type === 'opaque') {
              cache.put(request, response.clone());
            }
            return response;
          } catch {
            return cached || new Response('', { status: 504 });
          }
        })
      );
    }
    return;
  }

  // Network-first for HTML navigation requests so updates propagate cleanly
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Stale-while-revalidate for local app assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data.json(); } catch { /* show a generic notice */ }
  event.waitUntil(
    self.registration.showNotification(data.title || 'YIIA', {
      body: data.body || '', icon: './pwa-192x192.png', dir: 'rtl', data: { url: data.url }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data?.url || './#/reminders'));
});
