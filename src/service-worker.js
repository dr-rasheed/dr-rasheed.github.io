// pages open from the network first; what was read before still opens without internet. When the reader agrees, the whole site is kept in the same store (app.js shows it).
const C = 'site-%%V%%', KEEP = 'pages', MARK = '/saved-state';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/style.css?%%V%%', '/app.js?%%V%%', '/p/notes.html']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== KEEP).map(x => caches.delete(x)))).then(() => self.clients.claim())));
let down = 0; // when the network last failed: for ten seconds after that, what is kept comes first
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || /^\/(files|download)\//.test(u.pathname)) return;
  const kept = () => caches.match(q, { ignoreSearch: true, ignoreVary: true }), put = (n, r) => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(n).then(c => c.put(q, k)).catch(() => {})); } return r; }, last = () => kept().then(r => r || Response.error()), off = () => Date.now() - down < 1e4, go = () => fetch(q).then(r => { down = 0; return r; }, x => { down = Date.now(); throw x; });
  if (/^\/(fonts|img|assets)\//.test(u.pathname) || u.search === '?%%V%%') return e.respondWith(caches.match(q, { ignoreVary: true }).then(r => r || (off() ? kept() : null)).then(r => r || go().then(r => put(u.search ? C : KEEP, r)).catch(last)));
  const net = go().then(r => u.search ? r : put(KEEP, r)); net.catch(() => {});
  // a very slow connection does not keep the reader waiting for a page that is already here
  e.respondWith(Promise.race([net, new Promise(r => setTimeout(r, off() ? 0 : 4000)).then(kept).then(r => { if (r) down = Date.now(); return r || net; })]).catch(last));
});

/* ---------- keeping everything: the page asks again every second or two, so the work goes on after the browser stops this worker ---------- */
let S, busy, rest = 0;
const load = () => S = S || caches.open(KEEP).then(c => c.match(MARK)).then(r => r ? r.json() : { have: {}, got: 0, total: 0 });
const note = s => caches.open(KEEP).then(c => c.put(MARK, new Response(JSON.stringify(s))));
async function fill(s) {
  let todo = [];
  try {
    const l = await (await fetch('/data/all.json', { cache: 'no-cache' })).json(), c = await caches.open(KEEP); let n = 0;
    todo = l.f.filter(x => s.have[x[0]] !== x[1]); s.total = l.b; s.got = l.b - todo.reduce((a, x) => a + x[2], 0); s.err = '';
    await Promise.all(Array.from({ length: 16 }, async () => { for (let x; s.want && (x = todo.shift());) { const r = await fetch(x[0], { cache: 'no-cache', signal: AbortSignal.timeout(12e4) }); if (!r.ok) throw Error(x[0] + ' ' + r.status); await c.put(x[0], r); s.have[x[0]] = x[1]; s.got += x[2]; if (++n % 25 === 0) await note(s); } }));
    if (s.want) { // what the site no longer has is removed
      const on = new Set(l.f.map(x => new URL(x[0], location.origin).href).concat(location.origin + MARK)); for (const k of await c.keys()) if (!on.has(k.url)) await c.delete(k);
      s.have = Object.fromEntries(l.f.map(x => [x[0], x[1]])); s.done = 1; s.at = Date.now();
    }
  } catch (x) { todo.length = 0; s.err = x.name === 'QuotaExceededError' ? 'full' : 'net'; if (s.err === 'full' && !s.done) s.want = 0; rest = Date.now() + 15e3; }
  await note(s).catch(() => {});
}
self.addEventListener('message', e => e.waitUntil((async () => {
  const m = e.data, s = await load();
  if (m === 'save') { s.want = 1; s.err = ''; rest = 0; } if (m === 'stop') s.want = 0; if (m === 'told') s.told = 1;
  if (m === 'drop') { s.want = 0; await busy; await caches.delete(KEEP); Object.assign(s, { have: {}, got: 0, done: 0, told: 0, err: '' }); }
  if (/^(save|stop|told)$/.test(m)) await note(s).catch(() => {});
  // what is already complete is compared with the site twice a day, and only changed pages are fetched
  if (s.want && !busy && Date.now() > rest && (!s.done || Date.now() - s.at > 432e5)) busy = fill(s).finally(() => { busy = null; });
  if (e.ports[0]) e.ports[0].postMessage({ want: s.want, done: s.done, told: s.told, got: s.got, total: s.total, err: s.err });
  await busy;
})()));
