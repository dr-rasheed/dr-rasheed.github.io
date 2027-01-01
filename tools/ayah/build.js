// node build.js posts.json out.html   (posts.json: { p: { id: {t,u,d,c} } })
const fs = require('fs');
const P = Object.values(JSON.parse(fs.readFileSync(process.argv[2])).p).sort((a, b) => a.d < b.d ? 1 : -1);
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(n)).replace(/\s+/g, ' ').trim();
const nm = t => t.replace(/[\u064B-\u0653\u0670\u0640\u06d6-\u06ed]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/^سوره /, '').trim();
const Q = JSON.parse(fs.readFileSync(__dirname + '/surahs.json')); // [[name, ayah count], ...]
const id = {}; Q.forEach((s, i) => id[nm(s[0])] = i);
const I = Q.map(s => Array.from({ length: s[1] }, () => new Map()));
let refs = 0, pairs = 0; const bad = [];
P.forEach((p, pi) => {
  for (const x of p.c.matchAll(/<(span|div|cite|p|a|small)[^>]*class=["'][^"']*verse-ref[^"']*["'][^>]*>([\s\S]*?)<\/\1>/g)) {
    const t = strip(x[2]), m = t.match(/^\[(.+?):\s*([\d\s،,–-]+)/), S = m && id[nm(m[1])];
    if (!m || S === undefined) { bad.push(p.u + ' ' + t.slice(0, 60)); continue; }
    for (const r of m[2].split(/[،,]/)) {
      const q = r.match(/(\d+)\s*(?:([-–])\s*(\d+))?/); if (!q) continue;
      const a = +q[1], b = +(q[3] || a);
      if (a < 1 || b > Q[S][1] || b < a) { bad.push(p.u + ' ' + t); continue; }
      refs++;
      for (let v = a; v <= b; v++) {
        const M = I[S][v - 1], n = { o: v - a, n: b - a, h: q[2] === '-' }; let e = M.get(pi);
        if (!e) M.set(pi, e = { c: 0, ...n });
        e.c++; if (e.n && b === a) Object.assign(e, n);
      }
    }
  }
});
// one entry = 5 chars: post (2, base36), times (1), offset in range (1), range length + dash type (1)
const b36 = (n, l) => n.toString(36).padStart(l, '0');
const idx = I.map(s => s.map(M => [...M].map(([p, e]) => { pairs++; return b36(p, 2) + b36(Math.min(e.c, 35), 1) + b36(Math.min(e.o, 35), 1) + String.fromCharCode((e.h ? 65 : 97) + Math.min(e.n, 25)); }).join('')).join(',').replace(/,+$/, '')).join(';');
const esc = s => s.replace(/[^\x20-\x7e\u0621-\u064a]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/</g, '\\u003c');
const BSM = '\u0628\u0650\u0633\u0652\u0645\u0650 \u0671\u0644\u0644\u0651\u064e\u0647\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0652\u0645\u064e\u0640\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650'; // 1:1, quran.com text_uthmani
const f = { '%%BSM%%': BSM, '%%META%%': Q.map(s => s[0] + ':' + s[1]).join(','), '%%POSTS%%': esc(JSON.stringify(P.map(p => [p.u.slice(1, -5), p.t.replace(/\s+/g, ' ').trim()]))), '%%LAST%%': P[0].d, '%%IDX%%': idx };
let h = fs.readFileSync(__dirname + '/page.html', 'utf8');
for (const k in f) h = h.split(k).join(f[k]);
// Blogger turns anything but plain letters inside a script into &#...; so escape it (all of it sits in string literals)
const [h0, h1] = h.split('//<![CDATA['), [s0, s1] = h1.split('//]]>');
const sc = s0.replace(/[^\n\x20-\x7e\u0621-\u064a]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
h = h0 + '//<![CDATA[' + sc + '//]]>' + s1; new Function(sc);
fs.writeFileSync(process.argv[3], h);
const odd = sc.match(/[^\n\x20-\x7e\u0621-\u064a]/g) || [];
console.log('posts', P.length, 'refs', refs, 'pairs', pairs, 'skipped', bad, 'size', h.length, 'gz', require('zlib').gzipSync(h).length, 'chars needing escape', odd);
