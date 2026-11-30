importScripts('./dean-candycrush/offline-assets.js');
const CACHE_PREFIX = 'cyberlingo-arcade-';
const CACHE_NAME = CACHE_PREFIX + 'v4.6.0-arcade-feedback';
const CORE_ASSETS = [
  './',
  './index.html',
  './arcade-lobby.css',
  './core_lingo_bank.js',
  './daily_timeline_data.js',
  './arcade_core_v4.js',
  './arcade_upgrade_v41.js',
  './games_v2_extra.js',
  './games_v3_top10.js',
  './cyber_streak_engine.js',
  './radical_db_v42.js',
  './arcade_upgrade_v42.js?v=4.6.0',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll([...new Set([...CORE_ASSETS, ...HELMET_ASSETS])])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      // Only evict OUR old versions. This origin also hosts other PWAs
      // (e.g. cyberbird-lingo), whose caches must survive our activation.
      Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(url.href);
        if (cached) return cached;
        try {
          const netRes = await fetch(url.href, { mode: 'cors' });
          if (netRes && netRes.status === 200) {
            cache.put(url.href, netRes.clone()).catch(() => {});
          }
          return netRes;
        } catch (err) {
          return new Response('', { status: 404 });
        }
      })
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((netRes) => {
        if (netRes && netRes.status === 200) {
          const copy = netRes.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return netRes;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        const gameRoot = new URL('./dean-candycrush/', self.registration.scope);
        if (req.mode === 'navigate' && [gameRoot.pathname, gameRoot.pathname + 'index.html'].includes(url.pathname)) {
          return (await caches.match(gameRoot.href)) || Response.error();
        }
        return Response.error();
      })
  );
});
