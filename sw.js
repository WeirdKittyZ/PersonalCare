/* PersonalCare (iPhone web app) - offline copy and manual updates.

   - On install, saves every file of the app on the device.
   - The app always opens from that saved copy, never from the website.
   - New versions are only used after the person taps "Update now" in the app
     (the version in use is "pinned"; a newer copy just waits until then).
   This file never touches the person's data. */
'use strict';

const VERSION = '1.2.0';
const APP_CACHE = 'pt-app-' + VERSION;
const META_CACHE = 'pt-meta';
const PIN_URL = './__pinned_version__';
const FILES = [
  './', './index.html', './app.css', './i18n.js', './store.js', './importers.js', './app.js',
  './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png',
  './icons/icon-512.png', './icons/icon-maskable-512.png',
];

async function getPinned() {
  const meta = await caches.open(META_CACHE);
  const r = await meta.match(PIN_URL);
  return r ? r.text() : null;
}
async function setPinned(v) {
  const meta = await caches.open(META_CACHE);
  await meta.put(PIN_URL, new Response(v));
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(APP_CACHE);
    await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    if (!(await getPinned())) await setPinned(VERSION);      // first install: use this version
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const pinned = await getPinned();
    const keep = new Set([META_CACHE, APP_CACHE, 'pt-app-' + pinned]);
    for (const k of await caches.keys()) if (!keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const pinned = await getPinned();
    for (const name of ['pt-app-' + pinned, APP_CACHE]) {
      const c = await caches.open(name);
      const hit = await c.match(req, { ignoreSearch: true }) ||
                  (req.mode === 'navigate' ? await c.match('./index.html') : undefined);
      if (hit) return hit;
    }
    return fetch(req);                 // only before the app has been saved
  })());
});

self.addEventListener('message', (e) => {
  const reply = (msg) => e.ports[0] && e.ports[0].postMessage(msg);
  e.waitUntil((async () => {
    if (e.data === 'status') {
      reply({ pinned: await getPinned(), latest: VERSION });
    } else if (e.data === 'apply-update') {
      await setPinned(VERSION);
      for (const k of await caches.keys()) {
        if (k !== META_CACHE && k !== APP_CACHE) await caches.delete(k);
      }
      reply({ pinned: VERSION, latest: VERSION });
    }
  })());
});
