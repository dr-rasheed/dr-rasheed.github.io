// Makes the two downloads from this site's own articles and pictures: one HTML file (reader in src/offline/reader.html) and one EPUB for iPhone.
// Called by build.js.
const fs = require('fs'), zlib = require('zlib'), SRC = __dirname + '/src/', O = __dirname + '/dist/';
const xml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const TYPE = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' }, mb = n => (n / 1048576).toFixed(1);

// article HTML -> XHTML: closes every tag, quotes every attribute, turns named letters into real ones
const VOID = /^(img|br|hr|col|wbr)$/, NAMED = { nbsp: '\u00a0', emsp: '\u2003', ensp: '\u2002', laquo: '«', raquo: '»', quot: '"', apos: "'", amp: '&', lt: '<', gt: '>', ndash: '–', mdash: '—', hellip: '…', zwnj: '\u200c', zwj: '\u200d', rlm: '\u200f', lrm: '\u200e' };
const plain = s => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, x, n, w) => x ? String.fromCodePoint(parseInt(x, 16)) : n ? String.fromCodePoint(+n) : NAMED[w] !== undefined ? NAMED[w] : m);
function xhtml(h) {
  const open = []; let o = '';
  for (const m of h.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?|\s|\/)*)>|[^<]+|</g)) {
    if (!m[2]) { o += xml(plain(m[0])).replace(/&quot;/g, '"').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''); continue; }
    const t = m[2].toLowerCase();
    if (m[1]) { const k = open.lastIndexOf(t); if (k >= 0) while (open.length > k) o += '</' + open.pop() + '>'; continue; }
    if (t === 'p') { const k = open.lastIndexOf('p'); if (k >= 0 && !open.slice(k).some(x => /^(td|th|li|div|blockquote|figure)$/.test(x))) while (open.length > k) o += '</' + open.pop() + '>'; }
    const seen = {}; let a = '';
    for (const x of m[3].matchAll(/([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) { const k = x[1].toLowerCase(); if (seen[k] || !/^[a-z][a-z-]*$/.test(k) || /^(on|data-|loading$|decoding$|target$|align$|border$|cell|width$|height$)/.test(k)) continue; seen[k] = 1; a += ` ${k}="${xml(plain(x[2] || x[3] || x[4] || ''))}"`; }
    o += '<' + t + a + (VOID.test(t) ? '/>' : '>'); if (!VOID.test(t)) open.push(t);
  }
  while (open.length) o += '</' + open.pop() + '>';
  return o;
}

function zip() {
  const parts = [], dir = []; let at = 0, n = 0;
  return {
    add(name, data, store) {
      const b = Buffer.from(data), id = Buffer.from(name), body = store ? b : zlib.deflateRawSync(b, { level: 9 }), i = Buffer.alloc(26);
      i.writeUInt16LE(20, 0); i.writeUInt16LE(0x800, 2); i.writeUInt16LE(store ? 0 : 8, 4); i.writeUInt16LE(33, 8); i.writeUInt32LE(zlib.crc32(b), 10); i.writeUInt32LE(body.length, 14); i.writeUInt32LE(b.length, 18); i.writeUInt16LE(id.length, 22);
      const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10); parts.push(Buffer.from('PK\x03\x04'), i, id, body); dir.push(Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), i, tail, id); at += 30 + id.length + body.length; n++;
    },
    end() { const d = Buffer.concat(dir), e = Buffer.alloc(22); e.write('PK\x05\x06', 'latin1'); e.writeUInt16LE(n, 8); e.writeUInt16LE(n, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat(parts.concat(d, e)); }
  };
}
const CSS = 'body{line-height:1.9}h1{font-size:1.5em;line-height:1.5}h2{font-size:1.3em;line-height:1.5;border-bottom:1px solid #c8962e;padding-bottom:.2em}h3{font-size:1.12em}h1,h2,h3{page-break-after:avoid;break-after:avoid}.m{font-size:.85em;opacity:.75}.quran-verse{font-family:"Amiri Quran","Geeza Pro",serif;font-size:1.12em;line-height:2.3;text-align:center;border:1px solid #1b6b45;border-radius:.6em;padding:.5em .8em;margin:1em 0}.verse-ref{font-family:sans-serif;font-size:.68em}.opinion-box,.post-summary,.result-box,blockquote{border-right:4px solid #7b1e2e;padding:.2em .9em;margin:1em 0}.post-summary,.result-box{border-right-color:#0c4128}.post-summary>strong:first-child{display:block}blockquote{border-right-color:#c8962e}.qa-block{border:1px solid #c8962e;border-radius:.6em;margin:1em 0;padding:0 .9em}.qa-question{font-weight:bold;padding:.6em 0;border-bottom:1px solid #c8962e}.qa-answer{padding:.4em 0}.footnotes-section{border-top:1px solid #c8962e;margin-top:2em;font-size:.9em}table{border-collapse:collapse;width:100%;font-size:.85em}td,th{border:1px solid #999;padding:.3em}figure{margin:1em 0;text-align:center}figcaption{font-size:.85em}img{max-width:100%;height:auto}';

// P: articles with .out (finished HTML), .u .t .l .date .d .doi .a .v .s (series) ; groups: group names in order ; dateAr, IMG: picture address -> file, SITE, ID: prefix of saved reading marks
module.exports = function ({ P, groups, dateAr, IMG, SITE, ID, surahs }) {
  fs.mkdirSync(O + 'download', { recursive: true }); const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10), A = P.slice().sort((a, b) => Date.parse(a.d) - Date.parse(b.d)), known = new Set(P.map(p => p.u));
  const abs = h => h.replace(/href="(\/[^"]*)"/g, (m, u) => `href="${known.has(u.split('#')[0]) ? ID : SITE}${u}"`);
  const meta = p => ({ t: p.t, u: ID + p.u, c: p.l[0] || 'عام', w: p.txt.split(' ').length, dt: dateAr(p.date), doi: p.doi, a: /^https?:/.test(p.a) ? p.a : undefined, v: p.v.length ? p.v : undefined });

  /* one HTML file */
  const cut = fs.readFileSync(SRC + 'offline/reader.html', 'utf8').split('%%SURAHS%%').join(surahs.join(',')).split('%%DATA%%');
  const face = (f, n, w) => `@font-face{font-family:'${n}';font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(SRC + 'fonts/' + f).toString('base64')}) format('woff2')}\n`;
  const fonts = face('ibmplexsansarabic-400-arabic.woff2', 'IBM Plex Sans Arabic', 400) + face('ibmplexsansarabic-600-arabic.woff2', 'IBM Plex Sans Arabic', 700) + face('amiriquran-400-arabic.woff2', 'Amiri Quran', 400);
  const html = withPics => {
    const no = {}, id = f => no[f] = no[f] || Object.keys(no).length + 1, posts = [];
    const text = A.map((p, i) => { const h = abs(p.out).replace(/<img\b[^>]*>/g, t => { const f = (/\ssrc="\/img\/([^"]+)"/.exec(t) || [])[1]; return !f ? t : withPics ? t.replace(/\ssrc="[^"]*"/, ` data-i="${id(f)}"`) : t.replace(/\ssrc="/, ` src="${SITE}`); }); return `<script type="text/plain" id="p${i}">g${zlib.gzipSync(h, { level: 9 }).toString('base64')}</script>\n`; });
    const own = Object.keys(no).length; A.forEach(p => { const m = meta(p), c = withPics && p.s.cover && IMG[p.s.cover]; if (c) m.im = id(c); posts.push(m); });
    const pics = withPics ? Object.keys(no).map(f => `<script type="text/plain" id="i${no[f]}">data:${TYPE[f.split('.')[1]]};base64,${fs.readFileSync(O + 'img/' + f).toString('base64')}</script>\n`) : [];
    const db = { site: SITE, date: dateAr(today), size: '%%SIZE%%', edition: withPics ? `نسخة بالصور (${own} صورة)` : 'نسخة نصية', posts };
    const head = cut[0].split('%%FONTS%%').join(fonts).split('%%DB%%').join(JSON.stringify(db).replace(/</g, '\\u003c')), all = [head, ...text, ...pics, cut[1]].join(''), size = Buffer.byteLength(all);
    fs.writeFileSync(O + 'download/' + (withPics ? 'mawsooa-pictures.html' : 'mawsooa.html'), all.replace('%%SIZE%%', mb(size) + ' ميغابايت')); return size;
  };

  /* EPUB */
  const page = (t, b) => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="ar" xml:lang="ar" dir="rtl"><head><meta charset="UTF-8"/><title>${xml(t)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>${b}</body></html>`;
  const epub = () => {
    const z = zip(), G = groups.map(g => ({ n: g, k: [] })), B = [], at = {}, used = new Set(); let man = '', spine = '', no = 0;
    [...new Set(groups.flatMap(g => A.filter(p => p.s.group === g).map(p => p.s)))].forEach(s => { const x = { n: s.title, k: [] }; G.find(g => g.n === s.group).k.push(x); s.L.forEach(p => { at[p.u] = B.length; x.k.push(B.length); B.push(p); }); });
    const item = (id, f, t, x) => man += `<item id="${id}" href="${f}" media-type="${t}"${x || ''}/>`, X = 'application/xhtml+xml';
    item('css', 'style.css', 'text/css'); item('nav', 'nav.xhtml', X, ' properties="nav"'); item('ncx', 'toc.ncx', 'application/x-dtbncx+xml'); item('cover', 'cover.jpg', 'image/jpeg', ' properties="cover-image"'); item('intro', 'intro.xhtml', X); item('font', 'quran.woff2', 'font/woff2');
    z.add('mimetype', 'application/epub+zip', true);
    z.add('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="b/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
    z.add('b/style.css', '@font-face{font-family:"Amiri Quran";src:url(quran.woff2)}' + CSS); z.add('b/quran.woff2', fs.readFileSync(SRC + 'fonts/amiriquran-400-arabic.woff2'), true); z.add('b/cover.jpg', fs.readFileSync(SRC + 'offline/cover.jpg'), true);
    z.add('b/intro.xhtml', page('موسوعة أ.د. رشيد الجراح', `<h1>موسوعة أ.د. رشيد الجراح</h1><p>${B.length} مقالة، حُفظت في ${dateAr(today)}</p><p>المقالات الجديدة والتسجيلات على الموقع: <a href="${SITE}/">${SITE.slice(8)}</a></p><p>لتنزيل نسخة أحدث: <a href="${SITE}/p/offline.html">صفحة التحميل</a></p>`));
    B.forEach((p, i) => {
      const h = xhtml(p.out.replace(/href="(\/[^"]*)"/g, (m, u) => { const k = at[u.split('#')[0]]; return k === undefined ? `href="${SITE}${u}"` : `href="a${k}.xhtml"`; }).replace(/\ssrc="\/img\/([^"]+)"/g, (m, f) => { used.add(f); return ` src="${f}"`; }));
      z.add(`b/a${i}.xhtml`, page(p.t, `<p class="m">${xml(p.sub)} · ${xml(dateAr(p.date))}</p><h1>${xml(p.t)}</h1>` + p.v.map(v => `<p class="m"><a href="${xml(v[0])}">${xml(v[1] || 'التسجيل على يوتيوب')}</a></p>`).join('') + `<div id="article">${h}</div>` + (p.doi ? `<p class="m">المعرّف الرقمي: <bdi>${xml(p.doi)}</bdi></p>` : '') + `<p class="m"><a href="${SITE + p.u}">هذه المقالة على الموقع</a></p>`));
      item('a' + i, `a${i}.xhtml`, X); spine += `<itemref idref="a${i}"/>`;
    });
    [...used].forEach((f, j) => { item('m' + j, f, TYPE[f.split('.')[1]]); z.add('b/' + f, fs.readFileSync(O + 'img/' + f), true); });
    const first = x => { while (typeof x !== 'number') x = x.k[0]; return `a${x}.xhtml`; }, name = x => xml(typeof x === 'number' ? B[x].t : x.n), T = G.filter(g => g.k.length);
    const li = x => `<li><a href="${first(x)}">${name(x)}</a>${x.k ? '<ol>' + x.k.map(li).join('') + '</ol>' : ''}</li>`, np = x => `<navPoint id="n${++no}"><navLabel><text>${name(x)}</text></navLabel><content src="${first(x)}"/>${x.k ? x.k.map(np).join('') : ''}</navPoint>`;
    z.add('b/nav.xhtml', page('المحتويات', `<nav epub:type="toc" id="toc"><h1>المحتويات</h1><ol>${T.map(li).join('')}</ol></nav>`));
    z.add('b/toc.ncx', `<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${SITE}/"/></head><docTitle><text>موسوعة أ.د. رشيد الجراح</text></docTitle><navMap>${T.map(np).join('')}</navMap></ncx>`);
    z.add('b/book.opf', `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="ar" dir="rtl" prefix="ibooks: http://vocabulary.itunes.apple.com/rdf/ibooks/vocabulary-extensions-1.0/"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${SITE}/</dc:identifier><dc:title>موسوعة أ.د. رشيد الجراح</dc:title><dc:creator>أ.د. رشيد الجراح</dc:creator><dc:language>ar</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta><meta property="ibooks:specified-fonts">true</meta><meta name="cover" content="cover"/></metadata><manifest>${man}</manifest><spine toc="ncx" page-progression-direction="rtl"><itemref idref="intro"/><itemref idref="nav"/>${spine}</spine></package>`);
    const b = z.end(); fs.writeFileSync(O + 'download/mawsooa.epub', b); return b.length;
  };
  return { text: html(false), pics: html(true), book: epub(), date: dateAr(today) };
};
