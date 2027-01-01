// node sync.js : copies new and changed articles, pages and pictures from the blog into content/. It only adds and updates, it never deletes.
// The site does not need the blog to live: everything is kept in content/. If the blog stops answering, content/blog-down.txt gets that day's date and build.js takes it from there.
const fs = require('fs'), crypto = require('crypto');
const BLOG = 'https://dr-rasheed.blogspot.com', C = __dirname + '/content/';
// the blog's own feed leaves this article out, so it is asked for by its number
const EXTRA = ['3192241406129726465'];
const PAGES = ['about', 'differences', 'live', 'roadmap', 'terms', 'privacy-policy', 'copyright-france', 'support-research', 'certificate1'];
const rd = (f, d) => fs.existsSync(C + f) ? JSON.parse(fs.readFileSync(C + f, 'utf8')) : d;
const wr = (f, s) => { if (!fs.existsSync(C + f) || fs.readFileSync(C + f, 'utf8') !== s) { fs.writeFileSync(C + f, s); return 1; } return 0; };
async function get(u) {
  for (let k = 0; ; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(40000) }); if (!r.ok) throw Error(r.status + ' ' + u); return r; } catch (e) { if (k === 3) throw e; await new Promise(f => setTimeout(f, 1500 * (k + 1))); }
}
async function pool(L, n, f) { const o = []; let i = 0; await Promise.all(Array.from({ length: Math.min(n, L.length) }, async () => { while (i < L.length) { const k = i++; o[k] = await f(L[k], k); } })); return o; }
const link = e => (e.link.find(l => l.rel === 'alternate') || {}).href;
(async () => {
  for (const d of ['posts', 'pages', 'img']) fs.mkdirSync(C + d, { recursive: true });
  const J = u => get(BLOG + '/feeds/' + u + (u.includes('?') ? '&' : '?') + 'alt=json').then(r => r.json());
  const total = +(await J('posts/summary?max-results=1')).feed.openSearch$totalResults.$t;
  const lists = await pool(Array.from({ length: Math.ceil(total / 10) + 1 }, (_, i) => i * 10 + 1), 6, i => J('posts/default?orderby=published&max-results=10&start-index=' + i).then(j => j.feed.entry || []));
  const E = lists.flat().concat(await pool(EXTRA, 2, id => J('posts/default/' + id).then(j => j.entry)));
  const old = rd('posts.json', []), by = Object.fromEntries(old.map(p => [p.id, p])); let changed = 0;
  for (const e of E) {
    const u = link(e), id = e.id.$t.split('post-').pop(), html = (e.content || {}).$t || ''; if (!u || !html) continue;
    const path = new URL(u).pathname, f = path.slice(1, -5).replace(/\//g, '-'), had = C + 'posts/' + f + '.html';
    if (fs.existsSync(had) && html.length < fs.statSync(had).size / 4) { console.log('::warning::KEPT OUR COPY, the blog now has far less text: ' + path); continue; } // length counts letters, size counts bytes (about two a letter)
    changed += wr('posts/' + f + '.html', html);
    by[id] = { id, u: path, f, t: e.title.$t.replace(/\s+/g, ' ').trim(), l: (e.category || []).map(c => c.term), d: e.published.$t, c: +((e.thr$total || {}).$t || 0) };
  }
  const P = Object.values(by).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : a.id < b.id ? 1 : -1);
  wr('posts.json', '[\n' + P.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
  const pg = (await J('pages/default?max-results=100')).feed.entry || []; let np = 0;
  for (const e of pg) { const n = (link(e) || '').split('/p/')[1]; const k = n && n.slice(0, -5); if (PAGES.includes(k)) { np++; wr('pages/' + k + '.html', e.content.$t); } }
  // readers' comments, as plain text
  const CM = []; for (let i = 1; ; i += 400) { const L = (await J('comments/default?max-results=400&start-index=' + i)).feed.entry || []; CM.push(...L); if (L.length < 400) break; }
  const plain = h => h.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(n)).replace(/&(nbsp|lt|gt|quot|amp);/g, (m, k) => ({ nbsp: ' ', lt: '<', gt: '>', quot: '"', amp: '&' })[k]).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(بريد إلكتروني)').trim();
  const notes = CM.filter(e => e['thr$in-reply-to']).map(e => ({ u: new URL(e['thr$in-reply-to'].href).pathname, n: e.author[0].name.$t, d: e.published.$t.slice(0, 10), t: plain((e.content || e.summary || {}).$t || '') })).filter(x => x.t).reverse();
  if (notes.length >= rd('comments.json', []).length / 2) wr('comments.json', '[\n' + notes.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
  // pictures, at their full original size
  const shelves = JSON.parse(fs.readFileSync(__dirname + '/shelves.json', 'utf8')), img = rd('images.json', {}), want = new Map();
  const add = (u, size) => { u = u.replace(/&amp;/g, '&'); if (/^https?:\/\/[^/]*(blogspot|googleusercontent)\.com\//.test(u) && !img[u]) want.set(u, size); };
  for (const p of P) for (const m of fs.readFileSync(C + 'posts/' + p.f + '.html', 'utf8').matchAll(/<img\b[^>]*?src="(https?:[^"]+)"/g)) add(m[1], 's0');
  for (const k of PAGES) if (fs.existsSync(C + 'pages/' + k + '.html')) for (const m of fs.readFileSync(C + 'pages/' + k + '.html', 'utf8').matchAll(/<img\b[^>]*?src="(https?:[^"]+)"/g)) add(m[1], 's1200');
  shelves.forEach(s => s.cover && add(s.cover, 's560-rw'));
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' }; let bad = 0;
  await pool([...want], 12, async ([u, size]) => {
    try {
      const r = await get(u.replace(/\/(?:s\d+|w\d+)(?:-[^/]*)?\/([^/]+)$/, '/' + size + '/$1')), t = EXT[(r.headers.get('content-type') || '').split(';')[0]], b = Buffer.from(await r.arrayBuffer());
      if (!t || b.length < 50) throw Error('not a picture'); const f = crypto.createHash('sha1').update(b).digest('hex').slice(0, 12) + '.' + t;
      if (!fs.existsSync(C + 'img/' + f)) fs.writeFileSync(C + 'img/' + f, b); img[u] = f;
    } catch (e) { bad++; console.log('PICTURE FAILED', u.slice(0, 120), e.message); }
  });
  wr('images.json', JSON.stringify(Object.fromEntries(Object.entries(img).sort()), null, 0).replace(/","/g, '",\n"') + '\n');
  console.log('blog says', total, '| got', E.length, '| kept', P.length, '| changed', changed, '| pages', np, '| comments', notes.length, '| pictures', Object.keys(img).length, 'new', want.size - bad, 'failed', bad);
  fs.rmSync(C + 'blog-down.txt', { force: true });
  if (E.length < total) console.log('WARNING: the blog has', total - E.length, 'more articles than the feed gave');
})().catch(e => { console.error(e); if (!fs.existsSync(C + 'blog-down.txt')) wr('blog-down.txt', new Date().toISOString().slice(0, 10)); process.exit(1); });
