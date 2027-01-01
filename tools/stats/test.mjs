// node tools/stats/test.mjs : runs the counter against a small database in memory
import { DatabaseSync } from 'node:sqlite'; import assert from 'node:assert'; import w from './worker.mjs';
const db = new DatabaseSync(':memory:'), st = (q, a = []) => ({ bind: (...b) => st(q, b), first: async () => db.prepare(q).get(...a) ?? null, all: async () => ({ results: db.prepare(q).all(...a) }), run: async () => ({ meta: { changes: Number(db.prepare(q).run(...a).changes) } }) });
// numbered parameters (?1) are bound by position here as in D1
const DB = { prepare: q => st(q), batch: async L => { for (const s of L) await s.run(); } };
const req = (method, body, h = {}, cf = { country: 'JO', city: 'Irbid' }) => Object.assign(new Request('https://x.dev/', { method, body, headers: { origin: 'https://dr-rasheed.github.io', 'user-agent': 'Mozilla/5.0 (Linux; Android 14) Mobile', 'cf-connecting-ip': '1.1.1.1', ...h } }), { cf });
const post = (o, h, cf) => w.fetch(req('POST', JSON.stringify(o), h, cf), { DB }), get = async () => { db.exec("DELETE FROM k WHERE name IN ('report', 'live')"); const r = await w.fetch(req('GET'), { DB }); assert.equal(r.status, 200); return r.json(); };
assert.equal((await w.fetch(req('GET'), { DB })).status, 200);
await post({ p: '/2017/08/4.html', r: 'www.google.com' }); await post({ p: '/' }); await post({ t: 90 });
await post({ p: '/2017/08/4.html', r: 'dr-rasheed.com', b: 1 }, { 'cf-connecting-ip': '2.2.2.2', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0)' }, { country: 'SA', city: 'Jeddah' });
await post({ p: '/' }, { 'user-agent': 'Googlebot/2.1' }); await post({ p: '/' }, { origin: 'https://evil.example' }); await post({ p: '/<script>.html' });
assert.equal((await w.fetch(req('POST', '{bad'), { DB })).status, 400);
const j = await get(); console.log(JSON.stringify(j));
assert.equal(j.today, 3); assert.equal(j.online, 2); assert.equal(j.total, 3); assert.equal(j.seconds, 45); assert.deepEqual(j.days.map(d => [d.views, d.visitors]), [[3, 2]]);
assert.deepEqual(j.pages, [{ name: '/2017/08/4.html', n: 2 }, { name: '/', n: 1 }]); assert.deepEqual(j.sources.map(s => s.name), ['landing', 'search']); assert.equal(j.countries.length, 2); assert.equal(j.devices.length, 2);
const row = db.prepare('SELECT * FROM v').all(); assert(row.every(r => /^[0-9a-f]{24}$/.test(r.id))); console.log('ok');
