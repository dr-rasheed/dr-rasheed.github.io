// pages open from the network first; what was read before still opens without internet. Also clears the old site's stored copies.
const C = 'site-%%V%%', KEEP = 'pages';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/style.css?%%V%%', '/app.js?%%V%%', '/p/notes.html']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== KEEP).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /^\/(files|download)\//.test(u.pathname)) return;
  const fixed = /^\/(fonts|img|assets)\//.test(u.pathname) || u.search === '?%%V%%';
  if (fixed) return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(u.search ? C : KEEP).then(c => c.put(e.request, k)); } return r; })));
  e.respondWith(fetch(e.request).then(r => { if (r.ok && !u.search) { const k = r.clone(); caches.open(KEEP).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
