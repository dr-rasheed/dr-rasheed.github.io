// The site's own reader counter: a Cloudflare Worker named "mawsooa" with a D1 database bound as DB. The site works without it.
// No cookies and no addresses are kept: a reader is a scrambled code that changes every day and is deleted the next day. Only totals stay.
const SITE = 'https://dr-rasheed.github.io', HEAD = { 'access-control-allow-origin': SITE, 'cache-control': 'no-store' };
const TABLES = ['CREATE TABLE IF NOT EXISTS c(kind TEXT, day TEXT, name TEXT, n INTEGER, PRIMARY KEY(kind, day, name)) WITHOUT ROWID', 'CREATE TABLE IF NOT EXISTS v(id TEXT PRIMARY KEY, day TEXT, at INTEGER) WITHOUT ROWID', 'CREATE TABLE IF NOT EXISTS k(name TEXT PRIMARY KEY, at INTEGER, val TEXT) WITHOUT ROWID'];
const day = (back = 0) => new Date(Date.now() + 3 * 36e5 - back * 864e5).toISOString().slice(0, 10); // Jordan time
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

// the day's secret; a new day also throws away yesterday's codes
async function salt(db, d) {
  const q = () => db.prepare('SELECT val FROM k WHERE name = ?').bind('salt ' + d).first(); let r = await q(); if (r) return r.val;
  await db.batch([db.prepare('INSERT OR IGNORE INTO k VALUES(?, 0, ?)').bind('salt ' + d, hex(crypto.getRandomValues(new Uint8Array(16)))), db.prepare("DELETE FROM k WHERE name LIKE 'salt %' AND name < ?").bind('salt ' + d), db.prepare('DELETE FROM v WHERE day < ?').bind(d)]);
  return (await q()).val;
}
const source = h => !h ? 'direct' : /(^|\.)(google|bing|yahoo|duckduckgo|yandex|ecosia)\./.test(h) ? 'search' : /(^|\.)(youtube\.com|youtu\.be)$/.test(h) ? 'youtube' : /^(www\.)?dr-rasheed\.com$/.test(h) ? 'landing' : h === 'dr-rasheed.blogspot.com' ? 'blog' : /(^|\.)(facebook\.com|t\.co|x\.com|t\.me|telegram\.org|whatsapp\.com|tiktok\.com|instagram\.com)$/.test(h) ? 'social' : 'other';

async function hit(req, db) {
  const ua = req.headers.get('user-agent') || '', text = await req.text();
  if (req.headers.get('origin') !== SITE || text.length > 400 || /bot|crawl|spider|headless|lighthouse|preview/i.test(ua) || !ua) return;
  const m = JSON.parse(text), d = day(), now = Date.now(), cf = req.cf || {}, add = (kind, name, n = 1) => db.prepare('INSERT INTO c VALUES(?1, ?2, ?3, ?4) ON CONFLICT DO UPDATE SET n = n + ?4').bind(kind, d, name, n);
  const id = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode([await salt(db, d), req.headers.get('cf-connecting-ip'), ua].join('|')))).slice(0, 24);
  const secs = Math.round(+m.t); if (secs > 0) { await db.batch([add('time', '', Math.min(secs, 600)), db.prepare('UPDATE v SET at = ? WHERE id = ?').bind(now, id)]); return; }
  if (typeof m.p !== 'string' || !/^\/(\d{4}\/\d\d\/[\w-]{1,80}\.html|(p|series)\/[\w-]{1,60}\.html)?$/.test(m.p)) return;
  const first = (await db.prepare('INSERT OR IGNORE INTO v VALUES(?, ?, ?)').bind(id, d, now).run()).meta.changes, L = [add('view', ''), add('page', m.p)];
  if (first) L.push(add('visitor', ''), add('country', String(cf.country || '')), add('city', String(cf.city || '').slice(0, 60)), add('device', /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android/i.test(ua) ? 'mobile' : 'desktop'), add('source', source(String(m.r || '').slice(0, 100).toLowerCase())), add('reader', m.b ? 'back' : 'new'));
  else L.push(db.prepare('UPDATE v SET at = ? WHERE id = ?').bind(now, id));
  await db.batch(L);
}

// each answer is kept a while, so many open stats pages cost the same as one
async function kept(db, name, ms, make) {
  const r = await db.prepare('SELECT at, val FROM k WHERE name = ?').bind(name).first(); if (r && Date.now() - r.at < ms) return JSON.parse(r.val);
  const v = await make(); await db.prepare('INSERT OR REPLACE INTO k VALUES(?, ?, ?)').bind(name, Date.now(), JSON.stringify(v)).run(); return v;
}
async function report(db) {
  const all = async (q, ...a) => (await db.prepare(q).bind(...a).all()).results, from = day(27);
  const top = (kind, n) => all("SELECT name, SUM(n) n FROM c WHERE kind = ? AND day >= ? AND name <> '' GROUP BY name ORDER BY n DESC, name LIMIT ?", kind, from, n);
  const big = await kept(db, 'report', 6e5, async () => {
    const sum = Object.fromEntries((await all("SELECT kind, SUM(n) n FROM c WHERE kind IN ('time', 'visitor') AND day >= ? GROUP BY kind", from)).map(r => [r.kind, r.n]));
    const days = {}; (await all("SELECT day, kind, n FROM c WHERE kind IN ('view', 'visitor') AND day >= ?", from)).forEach(r => (days[r.day] = days[r.day] || { day: r.day, views: 0, visitors: 0 })[r.kind + 's'] = r.n);
    const ever = await all("SELECT SUM(n) n, MIN(day) day FROM c WHERE kind = 'view'"), [countries, cities, pages, sources, devices, readers] = await Promise.all([top('country', 12), top('city', 12), top('page', 20), top('source', 8), top('device', 4), top('reader', 2)]);
    return { days: Object.values(days).sort((a, b) => a.day < b.day ? -1 : 1), seconds: Math.round((sum.time || 0) / (sum.visitor || 1)), total: ever[0].n || 0, since: ever[0].day, countries, cities, pages, sources, devices, readers };
  });
  const live = await kept(db, 'live', 6e4, async () => ({ online: (await all('SELECT COUNT(*) n FROM v WHERE at > ?', Date.now() - 3e5))[0].n, today: ((await all("SELECT n FROM c WHERE kind = 'view' AND day = ?", day()))[0] || { n: 0 }).n }));
  return { ...big, ...live };
}

export default { async fetch(req, env, ctx) {
  const run = async () => { if (req.method === 'POST') { await hit(req, env.DB); return new Response(null, { status: 204, headers: HEAD }); } if (req.method !== 'GET') return new Response(null, { status: 405, headers: HEAD }); return Response.json(await report(env.DB), { headers: HEAD }); };
  try { return await run(); } catch (e) {
    if (e instanceof SyntaxError) return new Response(null, { status: 400, headers: HEAD });
    if (!/no such table/.test(e.message)) { console.error(e); return new Response('error', { status: 500, headers: HEAD }); }
    await env.DB.batch(TABLES.map(t => env.DB.prepare(t))); return req.method === 'GET' ? run() : new Response(null, { status: 204, headers: HEAD }); // the very first visit only makes the tables
  }
} };
