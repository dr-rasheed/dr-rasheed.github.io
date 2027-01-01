// node build.js : builds the whole site from content/ into dist/. No packages needed.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), zlib = require('zlib');
const SITE = 'https://dr-rasheed.github.io', BLOG = 'https://dr-rasheed.blogspot.com';
// The blog is the address search engines show, as long as it is there. After two weeks without an answer (see sync.js) this site takes over by itself.
const DOWN = __dirname + '/content/blog-down.txt', ALIVE = !fs.existsSync(DOWN) || Date.now() - Date.parse(fs.readFileSync(DOWN, 'utf8')) < 14 * 864e5;
const MAIN = ALIVE ? BLOG : SITE;
const BOOKS = 'https://github.com/dr-rasheed/dr-rasheed.github.io/releases/download/books/';
const D = __dirname + '/', C = D + 'content/', O = D + 'dist/';
const rd = f => fs.readFileSync(D + f, 'utf8'), js = f => JSON.parse(rd(f));
const out = (f, s) => { fs.mkdirSync(path.dirname(O + f), { recursive: true }); fs.writeFileSync(O + f, s); };
fs.rmSync(O, { recursive: true, force: true });
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = n => n.toLocaleString('en-US');
const ar = (n, one, two, few, many) => { const m = n % 100; return n === 1 ? one : n === 2 ? two : num(n) + ' ' + (m > 2 && m < 11 ? few : many); };
const arts = n => ar(n, 'مقالة واحدة', 'مقالتان', 'مقالات', 'مقالة');
const MONTHS = 'كانون الثاني,شباط,آذار,نيسان,أيار,حزيران,تموز,آب,أيلول,تشرين الأول,تشرين الثاني,كانون الأول'.split(',');
const dateAr = s => { const m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/.exec(s); return m ? (m[3] ? +m[3] + ' ' : '') + MONTHS[m[2] - 1] + ' ' + m[1] : s; };
const ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const text = h => h.replace(/<\/(p|div|h\d|li|td|th|tr|blockquote|figcaption)>|<br[^>]*>/g, ' ').replace(/<[^>]+>/g, '').replace(/&(?:#(\d+)|(\w+));/g, (m, n, w) => n ? String.fromCodePoint(n) : ENT[w] || m).replace(/\s+/g, ' ').trim();
// same letter rules as app.js, so a word is found with or without vowel marks and hamza
const MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه' }; for (let i = 0; i < 10; i++) MAP[String.fromCharCode(0x660 + i)] = String(i);
const norm = s => s.replace(/[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f]/g, '').replace(/[أإآٱىئؤة\u0660-\u0669]/g, c => MAP[c]).replace(/[^\u0621-\u064aa-zA-Z0-9]+/g, ' ').trim().toLowerCase();
const key = s => s.replace(/[\s?؟\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

/* ---------- data ---------- */
const P = js('content/posts.json'), SH = js('shelves.json'), IMG = js('content/images.json'), byPath = {};
const shelfOf = {}; SH.forEach((s, i) => { s.i = i; s.subs = []; s.match.forEach(m => shelfOf[key(m)] = s); });
const MISC = SH.find(s => s.slug === 'misc');
P.forEach(p => {
  byPath[p.u] = p; const raw = rd('content/posts/' + p.f + '.html'); p.v = []; p.raw = raw;
  p.h = raw.replace(/\[(v|a|doi|date):([^\[\]]*)\]/gi, (m, k, x) => { k = k.toLowerCase(); x = x.trim(); if (k === 'v') { x = x.replace(/&amp;/g, '&').split('|').map(y => y.trim()); if (/^https?:/.test(x[0])) p.v.push(x); } else p[k] = p[k] || x; return ''; }).replace(/<(p|div)>\s*(?:<br\s*\/?>|\s)*<\/\1>/g, '');
  const l = (p.l.find(x => x.includes('|')) || p.l[0] || '').split('|').pop().trim(); p.sub = l || 'متفرقات'; p.s = shelfOf[key(l)] || MISC;
  if (l && !shelfOf[key(l)]) console.log('NEW SERIES, put it in shelves.json:', l);
  let g = p.s.subs.find(x => x.t === p.sub); if (!g) p.s.subs.push(g = { t: p.sub, L: [] }); g.L.unshift(p);
  p.date = p.date || p.d.slice(0, 10);
});
SH.forEach(s => { s.subs.sort((a, b) => s.match.findIndex(m => key(m) === key(a.t)) - s.match.findIndex(m => key(m) === key(b.t))); s.L = s.subs.flatMap(g => g.L); s.url = '/series/' + s.slug + '.html'; s.L.forEach((p, i) => p.k = i); });
const shelves = SH.filter(s => s.L.length), groups = [...new Set(shelves.map(s => s.group))], books = SH.filter(s => s.book);
const local = href => { // address of our own copy, or null
  const m = /^https?:\/\/(?:www\.)?dr-rasheed\.(?:blogspot\.)?com(\/[^?#]*)?(\?[^#]*)?(#.*)?$/.exec(href.replace(/&amp;/g, '&')); if (!m) return null; let u = m[1] || '/'; try { u = decodeURI(u); } catch (e) {}
  const l = /^\/search\/label\/(.+)$/.exec(u); if (l) { const s = shelfOf[key(decodeURIComponent(l[1]).split('|').pop().trim())]; return s ? s.url : null; }
  if (byPath[u]) return u + (m[3] || ''); if (u === '/') return '/'; return /^\/p\/[\w-]+\.html$/.test(u) && PAGE_OK.has(u.slice(3, -5)) ? u + (m[3] || '') : null;
};
const PAGE_OK = new Set('about,live,roadmap,terms,privacy-policy,copyright-france,support-research,certificate1,books,ayah,questions,differences,search,advanced-search,notes,my-history,sync,help,doi,offline,stats'.split(','));
const fixLinks = h => h.replace(/href="([^"]+)"/g, (m, u) => { const a = local(u[0] === '/' ? BLOG + u : u); return a ? 'href="' + esc(a) + '"' : u[0] === '/' ? 'href="' + BLOG + u + '"' : m; }).replace(/<a\b([^>]*href="\/[^>]*)>/g, (m, a) => '<a' + a.replace(/\s(?:target|rel)="[^"]*"/g, '') + '>');

/* ---------- pictures ---------- */
fs.cpSync(C + 'img', O + 'img', { recursive: true }); fs.cpSync(D + 'src/img', O + 'assets', { recursive: true }); fs.cpSync(D + 'src/fonts', O + 'fonts', { recursive: true });
const dims = {}, size = f => dims[f] = dims[f] || (b => {
  if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)]; if (b[0] === 0x47) return [b.readUInt16LE(6), b.readUInt16LE(8)];
  if (b[0] === 0xff) { for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) { i++; continue; } const t = b[i + 1]; if (t >= 0xc0 && t <= 0xcf && t !== 0xc4 && t !== 0xc8 && t !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += t === 0xff ? 1 : 2 + b.readUInt16BE(i + 2); } return [0, 0]; }
  const t = b.toString('latin1', 12, 16); if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (t === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 16383), 1 + (n >> 14 & 16383)]; } return [b.readUInt16LE(26) & 16383, b.readUInt16LE(28) & 16383];
})(fs.readFileSync(O + 'img/' + f));
const missing = []; let inline = 0;
const pic = (src, where) => {
  src = src.replace(/&amp;/g, '&'); const d = /^data:image\/(\w+);base64,(.+)$/.exec(src);
  if (d) { const b = Buffer.from(d[2], 'base64'), f = require('crypto').createHash('sha1').update(b).digest('hex').slice(0, 12) + '.' + (d[1] === 'jpeg' ? 'jpg' : d[1]); if (!fs.existsSync(O + 'img/' + f)) fs.writeFileSync(O + 'img/' + f, b); inline++; return f; }
  if (IMG[src]) return IMG[src]; if (/blogspot|googleusercontent/.test(src)) missing.push(where + ' ' + src); return null;
};
const fixPics = (h, where) => h.replace(/<img\b[^>]*>/g, t => { const s = (/\ssrc="([^"]+)"/.exec(t) || [])[1], f = s && pic(s, where); if (!f) return t; const [w, hh] = size(f), own = /\s(?:width|style)="/.test(t); return t.replace(/\s(?:srcset|loading|decoding|onerror|referrerpolicy)="[^"]*"/g, '').replace(/\ssrc="[^"]+"/, ` src="/img/${f}"${own ? '' : ` width="${w}" height="${hh}"`} loading="lazy" decoding="async"`); });
const cover = (s, cls) => s.cover && IMG[s.cover] ? (([w, h]) => `<img class="${cls || 'cov'}" src="/img/${IMG[s.cover]}" alt="غلاف كتاب ${esc(s.book.title)}" width="${w}" height="${h}" loading="lazy" decoding="async">`)(size(IMG[s.cover])) : `<span class="${cls || 'cov'} nocov"><b>${esc(s.title)}</b></span>`;

/* ---------- frame ---------- */
const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', menu: 'M4 7h16M4 12h16M4 17h16', x: 'M6 6l12 12M18 6L6 18', list: 'M4 6h12M4 12h16M4 18h9', type: 'M4 19l5-14 5 14M6 14h6M16 19l2.5-7 2.5 7M17 17h3', star: 'M12 4l2.4 5 5.6.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.6-.8z', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12.500h5', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', play: 'M8 5l11 7-11 7z', up: 'M12 20V5M6 11l6-6 6 6', chat: 'M4 5h16v11H10l-5 4v-4H4z', cloud: 'M7 18.500a4.500 4.500 0 0 1-.6-8.950A6 6 0 0 1 18 9a4.800 4.800 0 0 1-.5 9.500M12 11v9.500M8.800 17.500l3.200 3.200 3.200-3.200', kept: 'M7 18.500a4.500 4.500 0 0 1-.6-8.950A6 6 0 0 1 18 9a4.800 4.800 0 0 1-.5 9.500zM9 13.500l2.300 2.300 4-4.300', quote: 'M5 7h5v5c0 3-2 5-4 5M14 7h5v5c0 3-2 5-4 5' };
const NAV = [['/p/advanced-search.html', 'المقالات'], ['/p/books.html', 'الكتب'], ['/p/live.html', 'المحاضرات'], ['/p/ayah.html', 'المصحف'], ['/p/questions.html', 'الأسئلة'], ['/p/differences.html', 'الفروق'], ['/p/roadmap.html', 'ابدأ من هنا'], ['/p/about.html', 'عن الدكتور']];
const V = require('crypto').createHash('sha1').update(rd('src/style.css') + rd('src/fonts.css') + rd('src/app.js') + rd('src/service-worker.js') + P.map(p => p.u + p.t + p.raw).join('')).digest('hex').slice(0, 8);
const NAMES = {}; // page address -> title, for the stats page
function page(f, o) {
  NAMES['/' + f] = o.title;
  const url = '/' + f.replace(/^index\.html$/, ''), nav = NAV.map(([h, t]) => `<a href="${h}"${h === url ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  out(f, `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
${o.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${o.canon || SITE + url}">`}
<meta property="og:type" content="${o.type || 'website'}"><meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.desc)}"><meta property="og:url" content="${SITE + url}"><meta property="og:image" content="${SITE + (o.img || '/assets/icon-512.png')}"><meta property="og:locale" content="ar_AR"><meta property="og:site_name" content="موسوعة أ.د. رشيد الجراح">
<meta name="theme-color" content="#ffffff"><link rel="manifest" href="/manifest.json"><link rel="icon" href="/assets/icon-96.png"><link rel="apple-touch-icon" href="/assets/icon-192.png">
<link rel="preload" href="/fonts/ibmplexsansarabic-400-arabic.woff2" as="font" type="font/woff2" crossorigin>
<script>try{var s=JSON.parse(localStorage.getItem('dr_rasheed_offline_reader_v1'))||{},r=document.documentElement;if(s.theme)r.dataset.theme=s.theme;if(s.fontSize)r.style.setProperty('--fs',s.fontSize+'px')}catch(e){}</script>
<link rel="stylesheet" href="/style.css?${V}">${o.head || ''}
</head>
<body class="${o.cls || ''}">
<a class="skip" href="#main">انتقل إلى المحتوى</a>
<header class="top"><div class="in"><a class="brand" href="/"><img src="/assets/icon-96.png" alt="" width="44" height="44"><span>أ.د. رشيد الجراح</span></a><nav class="nav" aria-label="أقسام الموقع">${nav}</nav><button class="ib" id="save" type="button" data-save="" hidden aria-label="احفظ الموسوعة للقراءة بلا إنترنت">${ic(I.cloud)}${ic(I.kept)}</button><a class="ib" href="/p/notes.html" aria-label="مكتبتي: المفضلة والملاحظات">${ic(I.star)}</a><a class="ib" href="/p/search.html" aria-label="ابحث في المقالات">${ic(I.find)}</a><button class="ib mob" type="button" data-open="menu" aria-label="القائمة">${ic(I.menu)}</button></div></header>
<dialog id="menu" class="sheet" aria-label="القائمة"><button class="ib x" type="button" data-close aria-label="إغلاق">${ic(I.x)}</button><nav>${nav}<a href="/p/notes.html">مكتبتي</a><a href="/p/offline.html">تحميل الموسوعة</a></nav></dialog>
<main id="main">${o.body}</main>
<footer class="foot"><div class="in"><div><strong>أ.د. رشيد الجراح</strong><p>أستاذ اللغويات، جامعة اليرموك. كل المقالات والكتب هنا مجانية.</p></div>
<nav aria-label="روابط"><a href="/p/offline.html">تحميل الموسوعة</a><a href="/p/doi.html">المعرّفات الرقمية</a><a href="/p/certificate1.html">شهادة القراءة</a><a href="/p/support-research.html">دعم البحث</a><a href="/p/stats.html">إحصائيات الموقع</a><a href="/p/help.html">المساعدة</a></nav>
<nav aria-label="حسابات الدكتور"><a href="https://www.youtube.com/@DrRasheed-official-channel" rel="noopener">يوتيوب</a><a href="https://t.me/dr_Rasheed_com" rel="noopener">تيليجرام</a><a href="https://whatsapp.com/channel/0029Vb5cyBKDTkKC7JLyY71M" rel="noopener">واتساب</a><a href="https://www.tiktok.com/@rasheedjarrah" rel="noopener">تيك توك</a>${ALIVE ? `<a href="${BLOG}/" rel="noopener">المدونة</a>` : ''}</nav>
<nav aria-label="الحقوق"><a href="/p/terms.html">سياسة الاستخدام</a><a href="/p/privacy-policy.html">الخصوصية</a><a href="/p/copyright-france.html">الحقوق محفوظة 9H2F1R2</a></nav></div></footer>
<div id="toast" role="status"></div>
<script src="/app.js?${V}" defer></script>${o.foot || ''}
</body>
</html>`);
}
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
const trail = L => ({ '@type': 'BreadcrumbList', itemListElement: L.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + u })) });
const head = (t, d) => `<div class="in ph"><h1>${esc(t)}</h1>${d ? `<p>${d}</p>` : ''}</div>`;
const row = p => `<li><a href="${p.u}" data-u="${p.u}"><b>${esc(p.t)}</b><span>${esc(dateAr(p.date))} · ${p.min} دقيقة</span></a></li>`;

/* ---------- articles ---------- */
// every table gets one scroll wrapper, also when the author's page had none
const wrapTables = h => h.replace(/(<div class="table-wrap">\s*)?<table\b[\s\S]*?<\/table>/g, (m, w) => w ? m : '<div class="table-wrap">' + m + '</div>');
const TALK = {}; (fs.existsSync(C + 'comments.json') ? js('content/comments.json') : []).forEach(c => (TALK[c.u] = TALK[c.u] || []).push(c));
const talk = p => { const L = TALK[p.u] || [], add = ALIVE ? `<a href="${BLOG + p.u}#comments" rel="noopener">${ic(I.chat)}اكتب تعليقك</a>` : `<a href="https://t.me/dr_Rasheed_com" rel="noopener">${ic(I.chat)}شاركنا رأيك على تيليجرام</a>`;
  return (L.length ? `<details class="talk"><summary>${ic(I.chat)}تعليقات القرّاء (${L.length})</summary><ul>${L.map(c => `<li><b><bdi>${esc(c.n === 'Anonymous' ? 'قارئ' : c.n)}</bdi></b><span class="mut">${esc(dateAr(c.d))}</span><p dir="auto">${esc(c.t).replace(/\n+/g, '<br>')}</p></li>`).join('')}</ul></details>` : '') + `<p>${add}</p>`; };
// the first real sentence of the author, for search results and shared links: not the editor's note, a heading, a verse, or a word struck out as corrected
const cut = (t, n) => t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
const opening = p => { for (const m of p.h.replace(/<div class="post-summary">[\s\S]*?<\/div>|<del\b[\s\S]*?<\/del>/g, '').matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)) { const t = text(m[2]); if (t.length > 59 && !/quran-verse/.test(m[1]) && !/^(ملاحظة تحريرية|المشطوب|ما بين \[)/.test(t)) return cut(t, 155); } return cut(p.txt, 155); };
// where every verse is spoken of: AY[surah][verse] = [[article, place on the page, heading above it, times]]. Each first mention gets an id, so a link lands on the verse itself
const SUR = js('tools/ayah/surahs.json'), AY = SUR.map(x => Array.from({ length: x[1] }, () => []));
const mark = (p, h) => {
  const ids = new Map(), seen = new Map(); let el = null, hd = '';
  for (const m of h.matchAll(/<(h[23])\b[^>]*>([\s\S]*?)<\/\1>|<(\w+)[^>]*class="[^"]*quran-verse[^>]*>|quran\.com\/(\d+)[\/:](\d+)(?:-(\d+))?[^>]*>([^<]*)/g)) {
    if (m[1]) { hd = text(m[2].replace(/<del\b[\s\S]*?<\/del>/g, '')).replace(/^\[(.*)\]$/, '$1'); continue; }
    if (m[3]) { el = { at: m.index + 1 + m[3].length, tag: m[3], id: (/\sid="([^"]+)"/.exec(m[0]) || [])[1] }; continue; }
    // the written numbers count: the address behind [البقرة: 126، 260] would mean everything from 126 to 260
    const s = +m[4], w = /:\s*([\d\s،,–-]+)/.exec(m[7]), vs = (w ? w[1] : m[5] + '-' + (m[6] || m[5])).split(/[،,]/).flatMap(r => { const q = /(\d+)\s*(?:[-–]\s*(\d+))?/.exec(r); return q ? Array.from({ length: Math.max(1, (q[2] || q[1]) - q[1] + 1) }, (_, i) => +q[1] + i) : []; }).filter(v => SUR[s - 1] && v > 0 && v <= SUR[s - 1][1]);
    const inside = el && !h.slice(el.at, m.index).includes('</' + el.tag + '>');
    for (const v of vs) {
      const k = s + '-' + v, e = seen.get(k); if (e) { e[3]++; continue; }
      if (inside && !el.id) ids.set(el.at, el.id = 'a' + k);
      const n = [p, inside ? el.id : '', hd, 1]; seen.set(k, n); AY[s - 1][v - 1].push(n);
    }
  }
  let o = '', z = 0; ids.forEach((id, at) => { o += h.slice(z, at) + ` id="${id}"`; z = at; }); return o + h.slice(z);
};
P.forEach(p => { p.txt = text(p.h); p.min = Math.max(1, Math.round(p.txt.split(' ').length / 180)); });
P.forEach(p => {
  let h = p.h.replace(/<script[\s\S]*?<\/script>|<ins\b[\s\S]*?<\/ins>/g, '').replace(/\son\w+="[^"]*"/g, ''), n = 0; const toc = [];
  h = h.replace(/<(h[234])([^>]*)>([\s\S]*?)<\/\1>/g, (m, t, a, x) => { const s = text(x).replace(/^\[(.*)\]$/, '$1'); let id = (/\sid="([^"]+)"/.exec(a) || [])[1]; if (!id) { id = 's' + ++n; a += ` id="${id}"`; } if (s && t !== 'h4') toc.push([t, id, s]); return `<${t}${a}>${x}</${t}>`; });
  h = mark(p, fixLinks(fixPics(wrapTables(h), p.u))); p.out = h; p.toc = toc;
  const s = p.s, prev = s.L[p.k - 1], next = s.L[p.k + 1], tl = toc.length > 2 ? `<ol>${toc.map(x => `<li class="${x[0]}"><a href="#${esc(x[1])}">${esc(x[2])}</a></li>`).join('')}</ol>` : '';
  const desc = opening(p), doi = p.doi && /10\.\d{4,}\/\S+/.exec(p.doi);
  page(p.u.slice(1), { title: p.t, desc, type: 'article', canon: MAIN + p.u, cls: 'art', img: (/src="(\/img\/[^"]+)"/.exec(h) || [])[1] || (s.cover && '/img/' + IMG[s.cover]), head: `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'ScholarlyArticle', headline: p.t, inLanguage: 'ar', datePublished: p.d.slice(0, 10), isAccessibleForFree: true, author: { '@type': 'Person', name: 'أ.د. رشيد الجراح', identifier: 'https://orcid.org/0000-0002-6379-2215' }, ...(doi ? { sameAs: 'https://doi.org/' + doi[0] } : {}) }).replace(/</g, '\\u003c')}</script>`,
    body: `<div class="ribbon" aria-hidden="true"><i></i></div>
<article class="in read" data-u="${p.u}" data-t="${esc(p.t)}"${doi ? ` data-doi="${doi[0]}"` : ''}>
<header class="ah"><p class="crumb"><a href="${s.url}">${esc(s.title)}</a><span>${s.L.length > 1 ? `المقالة ${p.k + 1} من ${s.L.length}` : ''}</span></p><h1>${esc(p.t)}</h1><p class="meta">${esc(dateAr(p.date))} · ${p.min} دقيقة قراءة</p>
${p.v.length ? `<div class="vids">${p.v.map(v => `<a href="${esc(v[0])}" rel="noopener" target="_blank">${ic(I.play)}<span><b>${esc(v[1] || 'التسجيل على يوتيوب')}</b>${v[2] ? `<small>${esc(v[2])}</small>` : ''}</span></a>`).join('')}</div>` : ''}</header>
<aside class="side"><div class="tools"><button type="button" data-open="look">${ic(I.type)}الخط والشكل</button><button type="button" id="fav" aria-pressed="false">${ic(I.star)}<span>أضفها للمفضلة</span></button><button type="button" id="cite">${ic(I.quote)}انسخ التوثيق</button></div>${tl ? `<nav class="toc" aria-label="عناوين المقالة"><h2>في هذه المقالة</h2>${tl}</nav>` : ''}</aside>
<div class="body" id="body">${h}</div>
<footer class="af">${doi ? `<p>المعرّف الرقمي: <a href="https://doi.org/${doi[0]}" rel="noopener"><bdi>${doi[0]}</bdi></a></p>` : ''}${talk(p)}
<nav class="pn" aria-label="بقية السلسلة">${prev ? `<a href="${prev.u}"><small>السابقة</small>${esc(prev.t)}</a>` : '<span></span>'}${next ? `<a class="nx" href="${next.u}"><small>التالية</small>${esc(next.t)}</a>` : `<a class="nx" href="${s.url}"><small>انتهت السلسلة</small>كل مقالات ${esc(s.title)}</a>`}</nav></footer>
</article>
<div class="dock">${tl ? `<button type="button" data-open="tocd">${ic(I.list)}العناوين</button>` : ''}<button type="button" data-open="look">${ic(I.type)}الخط</button><button type="button" id="fav2" aria-pressed="false">${ic(I.star)}المفضلة</button><button type="button" id="totop">${ic(I.up)}الأول</button></div>
${tl ? `<dialog id="tocd" class="sheet" aria-label="عناوين المقالة"><button class="ib x" type="button" data-close aria-label="إغلاق">${ic(I.x)}</button><h2>في هذه المقالة</h2>${tl}</dialog>` : ''}` });
});

/* ---------- series, library, home ---------- */
const vids = s => { const o = new Map(); s.L.forEach(p => p.v.forEach(v => { const k = v[0].replace(/&.*/, ''), l = /[?&]list=([\w-]+)/.exec(v[0]), id = l ? l[1] : k; if (!o.has(id)) o.set(id, l && !/playlist/.test(v[0]) ? ['https://www.youtube.com/playlist?list=' + l[1], v[1], ''] : v); })); return [...o.values()]; };
const SZ = fs.existsSync(D + 'books.json') ? js('books.json') : {};
const size1 = s => SZ[s.book.file] ? (SZ[s.book.file] / 1048576).toFixed(0) + ' ميغابايت' : 'PDF';
const dl = s => `<a class="btn main" href="${BOOKS + s.book.file}">${ic(I.down)}تحميل الكتاب<small>${size1(s)}</small></a>`;
shelves.forEach(s => page(s.url.slice(1), { title: s.title + ' | أ.د. رشيد الجراح', desc: `${arts(s.L.length)} للدكتور رشيد الجراح في ${s.title}، مرتبة من أول جزء.`, img: s.cover && '/img/' + IMG[s.cover],
  body: `<section class="in ser"><div class="sc">${cover(s)}</div><div class="sb"><p class="crumb"><a href="/p/advanced-search.html">المقالات</a><span>${esc(s.group)}</span></p><h1>${esc(s.title)}</h1><p class="lead">${arts(s.L.length)}، مرتبة كما كُتبت.</p><div class="btns"><a class="btn${s.book ? '' : ' main'}" id="cont" href="${s.L[0].u}" data-first>ابدأ القراءة</a>${s.book ? dl(s) : ''}</div>
${vids(s).length ? `<div class="vids">${vids(s).slice(0, 6).map(v => `<a href="${esc(v[0])}" rel="noopener" target="_blank">${ic(I.play)}<span><b>${esc(v[1] || 'على يوتيوب')}</b>${v[2] ? `<small>${esc(v[2])}</small>` : ''}</span></a>`).join('')}</div>` : ''}
${s.subs.map(g => `${s.subs.length > 1 ? `<h2>${esc(g.t)}</h2>` : ''}<ol class="rows">${g.L.map(row).join('')}</ol>`).join('')}</div></section>` }));
const tile = s => `<a class="bk" href="${s.url}">${cover(s)}<b>${esc(s.title)}</b><span>${arts(s.L.length)}</span></a>`;
const newest = P.slice(0, 6);
page('index.html', { title: 'موسوعة أ.د. رشيد الجراح', canon: MAIN === SITE ? SITE + '/' : undefined, desc: `${P.length} مقالة و${books.length} كتاباً في تدبر القرآن وقصص الأنبياء والفقه واللغة، كاملة ومجانية، مع بحث في كل النصوص.`, cls: 'home', img: '/assets/icon-512.png', head: ld({ '@type': 'WebSite', name: 'موسوعة أ.د. رشيد الجراح', url: SITE + '/', inLanguage: 'ar', about: { '@type': 'Person', name: 'أ.د. رشيد الجراح', jobTitle: 'أستاذ اللغويات', affiliation: 'جامعة اليرموك', sameAs: ['https://orcid.org/0000-0002-6379-2215', BLOG + '/', 'https://www.youtube.com/@DrRasheed-official-channel'] } }),
  body: `<section class="hero"><div class="in"><div class="ht"><h1>موسوعة <br>أ.د. رشيد الجراح</h1><p>${P.length} مقالة و${books.length} كتاباً في القرآن وقصص الأنبياء والفقه واللغة. كلها هنا كاملة، وللجميع.</p>
<form class="sf" action="/p/search.html" role="search"><label class="vh" for="hq">ابحث في نصوص كل المقالات</label><input id="hq" name="q" type="search" autocomplete="off" placeholder="ابحث: سفينة نوح، أو البقرة 255"><button class="btn main" type="submit">${ic(I.find)}ابحث</button></form>
<p class="go"><a href="/p/roadmap.html">أول مرة هنا؟ ابدأ من هنا</a><button class="lnk" type="button" data-save="" hidden>اقرأها بلا إنترنت</button><a id="resume" hidden></a></p></div><img class="rb" src="/assets/ribbon.jpg" alt="" width="1000" height="984" fetchpriority="high"></div></section>
${groups.map(g => `<section class="in shelf"><h2>${esc(g)}</h2><div class="bks">${shelves.filter(s => s.group === g).map(tile).join('')}</div></section>`).join('')}
<section class="green"><div class="in"><div><h2>القرآن يفسّر بعضه بعضاً</h2><p>افتح أي سورة، واضغط على الآية لترى كل مقالة تحدّث فيها الدكتور عنها.</p><div class="btns"><a class="btn gold" href="/p/ayah.html">افتح المصحف</a><a class="btn line" href="/p/surahs.html">السور ومقالاتها</a></div></div><p class="vs" lang="ar">﴿أَفَلَا يَتَدَبَّرُونَ الْقُرْآنَ أَمْ عَلَىٰ قُلُوبٍ أَقْفَالُهَا﴾<small>محمد: 24</small></p></div></section>
<section class="in two"><div><h2>سؤال من الموسوعة</h2><div id="hq1" class="hqx">%%HQ%%</div><p class="more"><a href="/p/questions.html">ابحث في بنك الأسئلة</a></p></div><div><h2>ما الفرق بين…</h2>%%HD%%<p class="more"><a href="/p/differences.html">كل الفروق</a></p></div></section>
<section class="in new"><h2>أحدث ما نُشر</h2><ol class="rows">${newest.map(row).join('')}</ol></section>
<section class="in doc">%%DOC%%</section>` });

const group = f => groups.map(g => { const L = shelves.filter(s => s.group === g && f(s)); return L.length ? [g, L] : null; }).filter(Boolean);
page('p/advanced-search.html', { title: 'كل المقالات | أ.د. رشيد الجراح', canon: SITE + '/p/advanced-search.html', desc: `فهرس ${P.length} مقالة مرتبة حسب السلاسل، مع تصفية بالعنوان.`,
  body: head('كل المقالات', `${P.length} مقالة في ${shelves.length} سلسلة. اكتب جزءاً من العنوان لتصل إليها.`) + `<div class="in idx"><label class="vh" for="tf">صفِّ العناوين</label><input id="tf" type="search" autocomplete="off" placeholder="مثال: عصا موسى"><p id="tn" role="status" class="mut"></p>
${group(() => 1).map(([g, L]) => `<section data-g><h2>${esc(g)}</h2>${L.map(s => `<details data-s><summary><b>${esc(s.title)}</b><span>${arts(s.L.length)}</span></summary><ol class="rows">${s.L.map(row).join('')}</ol><p class="more"><a href="${s.url}">صفحة السلسلة</a></p></details>`).join('')}</section>`).join('')}</div>` });
// every book in one file; shown only when books.js has put it in the release
const every = SZ['all-books.zip'] ? `<a class="btn main" href="${BOOKS}all-books.zip">${ic(I.down)}تحميل كل الكتب معاً<small>${Math.round(SZ['all-books.zip'] / 1048576)} ميغابايت</small></a>` : '';
page('p/books.html', { title: 'الكتب | أ.د. رشيد الجراح', canon: MAIN + '/p/books.html', desc: `${books.length} كتاباً للدكتور رشيد الجراح للتحميل المجاني بصيغة PDF.`,
  body: head('الكتب', `${books.length} كتاباً كاملاً بصيغة PDF، مجاناً وبلا تسجيل. الطباعة والنشر غير التجاري مسموحان.`) + (every && `<section class="in allb">${every}<p>${books.length} كتاباً في ملف مضغوط (ZIP) واحد. فُكّ ضغطه بعد التنزيل، وعلى الهاتف من تطبيق «الملفات».</p></section>`) + group(s => s.book).map(([g, L]) => `<section class="in"><h2>${esc(g)}</h2><div class="bl">${L.map(s => `<article class="bd" id="b-${s.cover.split('/').slice(-3)[0].slice(-8)}"><a href="${s.url}" tabindex="-1" aria-hidden="true">${cover(s)}</a><div><h3>${esc(s.book.title)}</h3>${dl(s)}<p class="alt"><a href="${s.url}">اقرأه مقالات (${s.L.length})</a><a href="${esc(s.book.doi)}" rel="noopener">DOI</a><a href="${esc(s.book.archive)}" rel="noopener">الأرشيف</a><a href="${esc(s.book.telegram)}" rel="noopener">تيليجرام</a><a href="${esc(s.book.noor)}" rel="noopener">مكتبة نور</a></p></div></article>`).join('')}</div></section>`).join('') + `<section class="in"><p class="mut">الكتب ملكية فكرية للأستاذ الدكتور رشيد الجراح، ومسجلة لدى <a href="/p/copyright-france.html">Copyright France برقم 9H2F1R2</a>. اذكر المصدر عند الاقتباس.</p></section>` });
page('p/doi.html', { title: 'المعرّفات الرقمية (DOI) | أ.د. رشيد الجراح', canon: MAIN + '/p/doi.html', desc: 'روابط DOI الدائمة لكتب الدكتور رشيد الجراح، للاقتباس والتوثيق الأكاديمي.',
  body: head('المعرّفات الرقمية', 'رابط دائم لكل كتاب، للاقتباس في الأبحاث.') + `<div class="in"><ul class="rows doi">${books.map(s => { const d = s.book.doi.replace('https://doi.org/', ''); return `<li><div><b>${esc(s.book.title)}</b><a href="${esc(s.book.doi)}" rel="noopener"><bdi>${d}</bdi></a></div><button class="btn" type="button" data-copy="${esc(`الجراح، رشيد. (2025). ${s.book.title}. https://doi.org/${d}`)}">انسخ التوثيق</button></li>`; }).join('')}</ul></div>` });
page('p/search.html', { title: 'البحث في الموسوعة | أ.د. رشيد الجراح', noindex: 1, desc: 'بحث في نصوص كل المقالات.', body: head('البحث') + `<div class="in srch"><form class="sf" role="search" id="sform"><label class="vh" for="sq">ابحث في نصوص كل المقالات</label><input id="sq" name="q" type="search" autocomplete="off" placeholder="كلمة أو جملة، أو آية مثل: البقرة 255"><button class="btn main" type="submit">${ic(I.find)}ابحث</button></form><p class="mut" id="sinfo" role="status">البحث في نصوص ${P.length} مقالة كاملة. لا يهم التشكيل ولا الهمزات.</p><div id="sres"></div><button class="btn" type="button" id="smore" hidden>نتائج أكثر</button></div>` });
page('p/notes.html', { title: 'مكتبتي | أ.د. رشيد الجراح', noindex: 1, desc: 'المفضلة والملاحظات وسجل القراءة.', body: head('مكتبتي', 'المفضلة والملاحظات وسجل القراءة. محفوظة في متصفحك هذا فقط، فنزّل نسخة احتياطية إذا كانت مهمة لك.') + '<div class="in mine" id="mine"></div>' });
page('p/help.html', { title: 'المساعدة | أ.د. رشيد الجراح', canon: SITE + '/p/help.html', desc: 'كيف تبحث وتقرأ وتحفظ ملاحظاتك في الموسوعة.', body: head('المساعدة') + `<div class="in prose"><h2>كيف أبحث؟</h2><p>اكتب كلمة أو جملة في <a href="/p/search.html">صفحة البحث</a>. البحث في النصوص الكاملة، ولا يهم التشكيل ولا الهمزات. وللبحث عن آية اكتب اسم السورة ورقمها، مثل «البقرة 255».</p><h2>كيف أعرف أين ذُكرت آية؟</h2><p>اضغط على اسم السورة ورقمها تحت أي آية في المقالة، فتظهر المقالات الأخرى التي ذكرتها. أو افتح <a href="/p/ayah.html">المصحف</a> واضغط على الآية.</p><h2>كيف أظلل أو أكتب ملاحظة؟</h2><p>حدّد أي نص داخل المقالة، فيظهر شريط التظليل والملاحظة ونسخ الاقتباس مع مصدره. تجدها كلها في <a href="/p/notes.html">مكتبتي</a>.</p><h2>هل تُحفظ صفحتي عند الإغلاق؟</h2><p>نعم. يتذكر الموقع أين وقفت في كل مقالة، ويعرض عليك إكمالها في الصفحة الرئيسية.</p><h2>كيف أنقل ملاحظاتي إلى جهاز آخر؟</h2><p>من <a href="/p/notes.html">مكتبتي</a> نزّل نسخة احتياطية، وافتحها في الجهاز الآخر بزر «استرجع نسخة». والنسخة نفسها تعمل في ملف الأوفلاين.</p><h2>هل أقرأ بلا إنترنت؟</h2><p>اضغط زر السحابة في أعلى أي صفحة ثم «احفظها الآن». تُحفظ الموسوعة داخل متصفحك وأنت تقرأ، ثم يفتح الموقع كله بلا إنترنت. ومن أراد ملفاً يحتفظ به يجده في <a href="/p/offline.html">صفحة التحميل</a>.</p></div>` });
const DL = require('./offline.js')({ P, groups, dateAr, IMG, SITE, ID: BLOG, surahs: js('tools/ayah/surahs.json').map(x => x[0]) }), dz = n => Math.round(n / 1048576) + ' ميغابايت', day = new Date().toISOString().slice(0, 10);
const give = (f, as, t, d, n, main) => `<article class="dl1"><h2>${t}</h2><p>${d}</p><a class="btn${main ? ' main' : ''}" href="/download/${f}" download="${as}">${ic(I.down)}نزّلها<small>${dz(n)}</small></a></article>`;
page('p/offline.html', { title: 'تحميل الموسوعة | أ.د. رشيد الجراح', canon: SITE + '/p/offline.html', desc: 'الموسوعة كاملة في ملف واحد للقراءة بلا إنترنت.', body: head('تحميل الموسوعة', `${P.length} مقالة تقرؤها بلا إنترنت، محفوظة في متصفحك أو في ملف. آخر تجهيز للملفات: ${DL.date}.`) + `<div class="in dls"><article class="dl1"><h2>داخل المتصفح، بلا ملف</h2><p>الموقع نفسه بصوره وبحثه يُحفظ في متصفحك ويفتح بلا إنترنت، والمقالات الجديدة تُضاف وحدها. يعمل على الهاتف والحاسوب.</p><button class="btn main" type="button" data-save="" hidden>احفظها في المتصفح</button></article>${give('mawsooa-pictures.html', `موسوعة رشيد الجراح بالصور ${day}.html`, 'للأندرويد والحاسوب، بالصور', 'بحث في كل النصوص وتظليل وملاحظات ومفضلة. افتح الملف بمتصفح Chrome أو Edge أو Firefox.', DL.pics)}${give('mawsooa.html', `موسوعة رشيد الجراح ${day}.html`, 'للأندرويد والحاسوب، بلا صور', 'الملف نفسه وأخفّ. الصور تظهر فيه عند الاتصال بالإنترنت.', DL.text)}${give('mawsooa.epub', `موسوعة رشيد الجراح ${day}.epub`, 'للآيفون والآيباد', 'كتاب إلكتروني EPUB. افتحه من التنزيلات فينفتح في تطبيق «الكتب».', DL.book)}</div><div class="in prose"><h2>الكتب المطبوعة</h2><p>${books.length} كتاباً بصيغة PDF في <a href="/p/books.html">صفحة الكتب</a>${every ? '، أو في ملف واحد:' : '.'}</p>${every && `<p>${every}</p>`}</div>` });
page('404.html', { title: 'الصفحة غير موجودة | أ.د. رشيد الجراح', noindex: 1, desc: 'الصفحة غير موجودة.', body: head('الصفحة غير موجودة', 'ربما تغيّر الرابط. ابحث عن المقالة بكلمة من عنوانها.') + `<div class="in srch"><form class="sf" action="/p/search.html" role="search"><label class="vh" for="nq">ابحث</label><input id="nq" name="q" type="search"><button class="btn main" type="submit">${ic(I.find)}ابحث</button></form><p class="more"><a href="/">الصفحة الرئيسية</a></p></div>` });

/* ---------- tools that already exist on the blog, rebuilt from the same articles ---------- */
const tmp = D + '.tmp/'; fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(tmp + 'posts.json', JSON.stringify({ p: Object.fromEntries(P.map(p => ['post-' + p.id, { t: p.t, u: p.u, d: p.d, l: p.l, c: p.raw }])) }));
const ICON = '<style>@font-face{font-family:"Material Symbols Outlined";src:url(/fonts/icons.woff2)}.material-symbols-outlined{font:normal 24px/1 "Material Symbols Outlined";display:inline-block;direction:ltr;white-space:nowrap;-webkit-font-feature-settings:"liga";font-feature-settings:"liga"}</style>';
const swap = (h, L) => L.reduce((a, [x, y]) => { if (!a.includes(x)) throw Error('tool page changed, not found: ' + x); return a.split(x).join(y); }, h);
const HOMEJS = [["HOME = 'https://dr-rasheed.blogspot.com'", "HOME = location.origin"], ['if (location.origin !== HOME) return;', 'return;']];
const tool = (name, f) => { execFileSync(process.execPath, [D + 'tools/' + name + '/build.js', tmp + 'posts.json', tmp + name + '.html'], { stdio: ['ignore', 'pipe', 'inherit'] }); return f(fs.readFileSync(tmp + name + '.html', 'utf8')); };
const wrap = (h) => `<div class="in old">${h}</div>`;
const ay = tool('ayah', h => swap(h, HOMEJS)), qu = tool('questions', h => swap(h, HOMEJS.concat([["fetch('/feeds/posts/default/' + id + '?alt=json').then(function (r) { if (!r.ok) throw 0; return r.json(); })", "fetch('/' + DATA.filter(function (p) { return p[2] === id; })[0][0] + '.html').then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { return { entry: { content: { $t: t } } }; })"]]))), df = fixLinks(rd('content/pages/differences.html')).split('cite="' + BLOG).join('cite="');
const canonP = n => MAIN + '/p/' + n + '.html';
page('p/ayah.html', { title: 'المصحف | أ.د. رشيد الجراح', canon: canonP('ayah'), desc: 'كل آية ذكرها الدكتور رشيد الجراح في مقالاته، مع روابط مواضعها.', head: ICON, body: head('المصحف', 'ولقراءة ما كتبه الدكتور عن سورة كاملة آيةً آية، افتح <a href="/p/surahs.html">السور ومقالاتها</a>.') + wrap(ay) });
page('p/questions.html', { title: 'بنك الأسئلة | أ.د. رشيد الجراح', canon: canonP('questions'), desc: 'أسئلة طرحها الدكتور رشيد الجراح في مقالاته وأجاب عنها.', head: ICON, body: head('بنك الأسئلة') + wrap(qu) });
page('p/differences.html', { title: 'قاموس الفروق | أ.د. رشيد الجراح', canon: canonP('differences'), desc: 'الفرق بين كلمات قرآنية متقاربة، بنص الدكتور رشيد الجراح.', head: ICON, body: head('قاموس الفروق') + wrap(df) });
const kit = `<script>window.SeriesKit={progress:function(){var s={},o={},c=function(u){return u.replace(/^https?:\\/\\/[^\\/]+/,'')};try{s=JSON.parse(localStorage.getItem('dr_rasheed_offline_reader_v1'))||{}}catch(e){}Object.keys(s.pos||{}).forEach(function(u){o[c(u)]={percent:Math.min(89,Math.round(s.pos[u]*100))}});Object.keys(s.read||{}).forEach(function(u){o[c(u)]={percent:100}});return o}};</script>`;
const shim = `<script>window.AppStore={getLmsData:function(){var s={};try{s=JSON.parse(localStorage.getItem('dr_rasheed_offline_reader_v1'))||{}}catch(e){}var T=${JSON.stringify(Object.fromEntries(P.map(p => [p.u, p.t]))).replace(/</g, '\\u003c')},o={};Object.keys(s.read||{}).forEach(function(u){var k=u.replace(/^https?:\\/\\/[^\\/]+/,'');if(T[k])o[k]={url:k,title:T[k],percent:100,date:s.read[u]>1?s.read[u]:Date.now()}});return o}};window.BlogIndex={getTotalCount:function(){return ${P.length}},getTotalCountAsync:function(){return Promise.resolve(${P.length})}};\n${rd('src/belts.js')}</script>`;
[['live', 'المحاضرات والبث المباشر', 'محاضرات الدكتور رشيد الجراح بصوته، والبث المباشر.'], ['roadmap', 'ابدأ من هنا', 'كل المقالات بالترتيب الذي كُتبت به، من الأقدم إلى الأحدث.'], ['about', 'عن الدكتور', 'السيرة الذاتية للأستاذ الدكتور رشيد الجراح.'], ['terms', 'سياسة الاستخدام', 'ضوابط استخدام محتوى الموقع.'], ['privacy-policy', 'سياسة الخصوصية', 'كيف يتعامل الموقع مع بياناتك.'], ['copyright-france', 'الملكية الفكرية', 'تسجيل المحتوى لدى Copyright France.'], ['support-research', 'دعم البحث العلمي', 'كيف تدعم هذا العمل.'], ['certificate1', 'شهادة القراءة', 'شهادة بالمقالات التي قرأتها.']].forEach(([n, t, d]) => {
  let h = fixLinks(fixPics(rd('content/pages/' + n + '.html'), '/p/' + n)); if (n === 'privacy-policy') { const at = '<div id="p-content-ar" class="p-section active" style="direction: rtl; text-align: start;">'; h = swap(h, [[at, at + rd('src/privacy.html')]]); } if (n === 'roadmap') h = kit + h; if (n === 'certificate1') h = shim + swap(h, [["'dr-rasheed.blogspot.com'", "'dr-rasheed.github.io'"]]);
  page('p/' + n + '.html', { title: t + ' | أ.د. رشيد الجراح', canon: canonP(n), desc: d, noindex: n === 'certificate1', head: ICON, body: head(t) + wrap(h) });
});

/* ---------- one page for every surah: each verse and the places it is spoken of. These pages exist only here, so they name themselves as the address for search engines ---------- */
const VT = js('tools/ayah/verses.json'), ayat = n => ar(n, 'آية واحدة', 'آيتان', 'آيات', 'آية'), day1 = L => L.reduce((a, p) => p.d > a ? p.d : a, '').slice(0, 10);
const SU = SUR.map(([name, count], i) => {
  const V = AY[i].map((L, v) => ({ v: v + 1, L: L.sort((a, b) => b[3] - a[3] || (a[0].d < b[0].d ? 1 : -1)) })).filter(x => x.L.length), by = new Map(); V.forEach(x => x.L.forEach(e => by.set(e[0], (by.get(e[0]) || 0) + 1)));
  return { n: i + 1, name, count, V, by: [...by].sort((a, b) => b[1] - a[1] || (a[0].d < b[0].d ? 1 : -1)), url: '/surah/' + (i + 1) + '.html' };
}).filter(s => s.V.length);
const spot = ([p, id, hd]) => `<li><a href="${p.u}${id ? '#' + id : ''}"><b>${esc(p.t)}</b>${hd ? `<span>${esc(cut(hd, 90))}</span>` : ''}</a></li>`;
SU.forEach((s, k) => {
  const prev = SU[k - 1], next = SU[k + 1], top = s.V.slice().sort((a, b) => b.L.length - a.L.length).slice(0, 5).filter(x => x.L.length > 2), all = s.V.length === s.count;
  const d = `${all ? 'كل آيات السورة' : ayat(s.V.length) + ' من ' + s.count} في ${arts(s.by.length)}`;
  page(s.url.slice(1), { title: `سورة ${s.name}: تدبر آياتها في مقالات أ.د. رشيد الجراح`, desc: `أين تحدّث الدكتور رشيد الجراح عن سورة ${s.name}: ${d}، مع نص كل آية ورابط موضعها في المقالة.`, cls: 'sur',
    head: ld({ '@graph': [{ '@type': 'CollectionPage', name: 'سورة ' + s.name, url: SITE + s.url, inLanguage: 'ar', about: { '@type': 'Person', name: 'أ.د. رشيد الجراح' } }, trail([['السور', '/p/surahs.html'], ['سورة ' + s.name, s.url]])] }),
    body: `<div class="in ph"><p class="crumb"><a href="/p/surahs.html">السور</a><span>${s.n} من 114</span></p><h1>سورة ${esc(s.name)}</h1><p>تحدّث الدكتور عن ${d}. اضغط على المقالة لتصل إلى موضع الآية فيها.</p></div>
<div class="in su"><aside>${top.length ? `<h2>أكثر الآيات حضوراً</h2><p class="chips">${top.map(x => `<a href="#v${x.v}">الآية ${x.v}<small>${arts(x.L.length)}</small></a>`).join('')}</p>` : ''}<h2>أكثر المقالات تناولاً لها</h2><ol class="rows">${s.by.slice(0, 5).map(([p, n]) => `<li><a href="${p.u}" data-u="${p.u}"><b>${esc(p.t)}</b><span>${ayat(n)}</span></a></li>`).join('')}</ol></aside>
<div>${s.V.map(x => `<section id="v${x.v}"><h2><a href="#v${x.v}">الآية ${x.v}</a></h2><p class="quran-verse">﴿${VT[s.n - 1][x.v - 1]}﴾</p><ul class="at">${x.L.slice(0, 5).map(spot).join('')}</ul>${x.L.length > 5 ? `<details><summary>وفي ${arts(x.L.length - 5)} غيرها</summary><ul class="at">${x.L.slice(5).map(spot).join('')}</ul></details>` : ''}</section>`).join('')}
<nav class="pn" aria-label="بقية السور">${prev ? `<a href="${prev.url}"><small>السابقة</small>سورة ${esc(prev.name)}</a>` : '<span></span>'}${next ? `<a class="nx" href="${next.url}"><small>التالية</small>سورة ${esc(next.name)}</a>` : ''}</nav></div></div>` });
});
const spoken = SU.reduce((a, s) => a + s.V.length, 0);
page('p/surahs.html', { title: 'سور القرآن في مقالات أ.د. رشيد الجراح', canon: SITE + '/p/surahs.html', desc: `${num(spoken)} آية من ${SU.length} سورة تحدّث عنها الدكتور رشيد الجراح في مقالاته، مرتبة سورةً سورة.`,
  body: head('السور ومقالاتها', `تحدّث الدكتور عن ${num(spoken)} آية من أصل 6,236، في ${SU.length} سورة. اختر سورة لترى آياتها والمقالات التي تناولت كل آية.`) + `<div class="in"><ol class="sug">${SU.map(s => `<li><a href="${s.url}"><i>${s.n}</i><b>${esc(s.name)}</b><span>${s.V.length} من ${ayat(s.count)}</span><u style="--w:${Math.round(100 * s.V.length / s.count)}%"></u></a></li>`).join('')}</ol></div>` });

/* ---------- home pieces that come from the tools ---------- */
const qd = JSON.parse(/DATA = (\[[\s\S]*?\]), LABELS = /.exec(qu)[1]), pool = [];
qd.forEach(x => x[4].forEach(q => { if (q[0].length > 28 && q[0].length < 90 && /^(لماذا|كيف|من|ما|هل|أين|متى)/.test(q[0])) pool.push([q[0], x[0], q[2]]); }));
const stepq = Array.from({ length: Math.min(40, pool.length) }, (_, i) => pool[Math.floor(i * pool.length / 40)]);
const qa = q => `<a href="/${q[1]}.html#:~:text=${encodeURIComponent(q[0].split(' ').slice(0, q[2]).join(' ')).replace(/-/g, '%2D')}">${esc(q[0])}</a>`;
const dfL = [...df.matchAll(/id="(f\d+)"><summary><h3>([\s\S]*?)<\/h3>/g)], dpick = ['f1', 'f2', 'f6', 'f9', 'f11', 'f14'].map(i => dfL.find(m => m[1] === i)).filter(Boolean);
const ab = rd('content/pages/about.html'), por = (/<img\b[^>]*src="([^"]+)"/.exec(ab) || [])[1], bio = text((/<p class="bio-text">([\s\S]*?)<\/p>/.exec(ab) || [])[1] || '');
let hm = fs.readFileSync(O + 'index.html', 'utf8');
hm = hm.replace('%%HQ%%', () => stepq.slice(0, 4).map(qa).join('') + `<script type="application/json" id="qpool">${JSON.stringify(stepq.map(qa)).replace(/</g, '\\u003c')}</script>`).replace('%%HD%%', () => `<div class="hqx">${dpick.map(m => `<a href="/p/differences.html#${m[1]}">${m[2].replace(/<\/?i>/g, '')}</a>`).join('')}</div>`)
  .replace('%%DOC%%', () => `<img src="/img/${IMG[por.replace(/&amp;/g, '&')]}" alt="أ.د. رشيد الجراح" width="220" height="220" loading="lazy"><div><h2>عن الدكتور</h2><p>${esc(bio)}</p><p class="more"><a href="/p/about.html">السيرة الذاتية كاملة</a><a href="/p/live.html">محاضراته بصوته</a></p></div>`);
fs.writeFileSync(O + 'index.html', hm);

/* ---------- reader numbers ---------- */
const TITLES = Object.fromEntries(Object.entries(NAMES).concat(P.map(p => [p.u, p.t])).map(([u, t]) => [u, t.replace(/\s*\|\s*أ\.د\. رشيد الجراح$/, '')])); TITLES['/'] = 'الصفحة الرئيسية';
page('p/stats.html', { title: 'إحصائيات الموقع | أ.د. رشيد الجراح', canon: SITE + '/p/stats.html', desc: 'من يقرأ الموسوعة على هذا الموقع، ومن أين، وماذا يقرأ.', body: head('إحصائيات الموقع') + wrap(rd('tools/stats/page.html').replace('%%TITLES%%', () => JSON.stringify(TITLES).replace(/</g, '\\u003c'))) });

/* ---------- search index ---------- */
const words = new Map(); P.forEach((p, i) => { const t = norm(p.txt), c = new Map(); t.split(' ').forEach(w => { if (w.length > 1 && w.length < 20) c.set(w, (c.get(w) || 0) + 1); }); c.forEach((n, w) => { let a = words.get(w); if (!a) words.set(w, a = []); a.push(i.toString(36).padStart(2, '0') + Math.min(n, 35).toString(36)); }); out('data/t/' + i + '.txt', p.txt); });
const core = w => w.replace(/^(?:وال|فال|بال|كال|لل|ال|و|ف|ب|ل|ك)(?=.{3})/, ''), W = [...words.keys()].sort((a, b) => { const x = core(a), y = core(b); return x < y ? -1 : x > y ? 1 : a < b ? -1 : 1; }), STEP = 1500;
for (let i = 0; i * STEP < W.length; i++) out('data/w/' + i + '.json', JSON.stringify(W.slice(i * STEP, (i + 1) * STEP).map(w => words.get(w).join(''))));
out('data/words.txt', W.join('\n'));
const sur = js('tools/ayah/surahs.json').map(s => s[0]);
out('data/posts.json', JSON.stringify({ step: STEP, v: V, sur, s: SH.map(s => s.title), p: P.map(p => [p.u, p.t, p.s.i, dateAr(p.date), p.min]) }));
out('data/count.js', `_upd(${P.length})`); // the downloaded file asks for this to see if there are newer articles
out('data/ayah.json', JSON.stringify({ i: /IDX = '([^']*)'/.exec(ay)[1], sur }));

/* ---------- the rest ---------- */
out('style.css', rd('src/fonts.css') + '\n' + rd('src/style.css')); out('.nojekyll', '');
out('service-worker.js', rd('src/service-worker.js').split('%%V%%').join(V));
out('manifest.json', JSON.stringify({ name: 'موسوعة أ.د. رشيد الجراح', short_name: 'الموسوعة', lang: 'ar', dir: 'rtl', start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', icons: [{ src: '/assets/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/assets/icon-512.png', sizes: '512x512', type: 'image/png' }] }));
const go = (f, to) => out(f, `<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>انتقلت الصفحة</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${to}"><a href="${to}">انتقل إلى الصفحة</a></html>`);
Object.entries({ 'books.html': '/p/books.html', 'about.html': '/p/about.html', 'help.html': '/p/help.html', 'terms.html': '/p/terms.html', 'privacy-policy.html': '/p/privacy-policy.html', 'sync.html': '/p/notes.html', 'p/sync.html': '/p/notes.html', 'p/my-history.html': '/p/notes.html', 'posts/story_of_david_1.html': '/series/david.html', 'posts/story_of_david_2.html': '/series/david.html' }).forEach(x => go(...x));
const maps = [['/', day1(P)]].concat(shelves.map(s => [s.url, day1(s.L)]), [['/p/surahs.html', day1(P)]], SU.map(s => [s.url, day1(s.by.map(x => x[0]))]), MAIN === SITE ? P.map(p => [p.u, p.d.slice(0, 10)]) : [], [['/p/advanced-search.html', day1(P)], ['/p/help.html']]);
out('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + maps.map(([u, d]) => `<url><loc>${SITE + u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>\n');
out('google45923f49452179ba.html', 'google-site-verification: google45923f49452179ba.html'); // proves to Google Search Console that the site is ours; it must stay
out('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
/* ---------- what the reader may keep in the browser: address, fingerprint, size on the way. The version number is left out, so a new build does not fetch every page again ---------- */
const sha = b => require('crypto').createHash('sha1').update(b).digest('hex').slice(0, 10), all = [];
const keep = f => { const b = fs.readFileSync(O + f), t = /\.(html|css|js|json|txt)$/.test(f); if (t && b.includes('http-equiv="refresh"')) return; all.push(['/' + f.replace(/^index\.html$/, ''), sha(t ? b.toString().split(V).join('') : b), t ? zlib.gzipSync(b).length : b.length]); };
fs.readdirSync(O, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.relative(O, path.join(e.parentPath || e.path, e.name)).replace(/\\/g, '/')).filter(f => !/^(download|data\/t)\/|^(404\.html|google\w+\.html|app\.js|sitemap\.xml|robots\.txt|\.nojekyll|service-worker\.js|data\/(count\.js|all\.json))$/.test(f)).sort().forEach(keep);
const weight = () => all.reduce((a, x) => a + x[2], 0);
out('app.js', rd('src/app.js').replace('%%N%%', P.length).replace('%%MB%%', Math.ceil(weight() / 1e6))); keep('app.js');
out('data/all.json', JSON.stringify({ b: weight(), f: all }));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('articles', P.length, '| series', shelves.length, '| books', books.length, '| inline pictures', inline, '| words', W.length, 'gz', zlib.gzipSync(W.join('\n')).length, '| questions', pool.length);
if (missing.length) { console.error('MISSING PICTURES', missing); process.exit(1); }
