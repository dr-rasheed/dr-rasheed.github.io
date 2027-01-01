(function () {
'use strict';
var $ = function (i) { return document.getElementById(i); }, all = function (q, r) { return [].slice.call((r || document).querySelectorAll(q)); };
// BLOG is only the name under which reading marks are saved, the same one the offline file uses. Nothing is loaded from there.
var BLOG = 'https://dr-rasheed.blogspot.com', KEY = 'dr_rasheed_offline_reader_v1', root = document.documentElement;
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
var base = (document.currentScript.src.split('?')[1] || '');
function json(u) { return fetch(u + '?' + base).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); }); }

/* ---------- saved on this device, same shape as the offline file so a backup works in both ---------- */
var S = { theme: 'light', fontSize: 19, lh: 1.95, items: [], pos: {}, read: {}, fav: {}, recent: [] }, canSave = true;
function take(o) {
  if (!o || typeof o !== 'object') return;
  if (/^(light|sepia|dark)$/.test(o.theme)) S.theme = o.theme;
  if (o.fontSize >= 14 && o.fontSize <= 32) S.fontSize = o.fontSize; if (o.lh) S.lh = o.lh;
  if (Array.isArray(o.items)) { var have = {}; S.items.forEach(function (x) { have[x.id] = 1; }); o.items.forEach(function (x) { if (x && typeof x.id === 'string' && /^[\w-]+$/.test(x.id) && typeof x.pk === 'string' && !have[x.id]) S.items.push(x); }); }
  ['pos', 'read', 'fav'].forEach(function (k) { if (o[k] && typeof o[k] === 'object') Object.assign(S[k], o[k]); });
  if (Array.isArray(o.recent)) S.recent = o.recent.filter(function (u) { return typeof u === 'string'; });
}
function fresh() { try { take(JSON.parse(localStorage.getItem(KEY))); } catch (e) { canSave = false; } }
fresh();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch (e) { canSave = false; } }
// another tab may have saved something: start from what is stored now
function change(f) { var k; try { k = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (k) { S.items = []; S.pos = {}; S.read = {}; S.fav = {}; S.recent = []; take(k); } f(); save(); }
var path = function (u) { return u.replace(/^https?:\/\/[^\/]+/, ''); };
var tT; function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(function () { t.classList.remove('on'); }, 2600); }
window.showToast = toast; // the certificate and support pages call it by this name
function copy(t, m) {
  var old = function () { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); var ok = document.execCommand('copy'); a.remove(); toast(ok ? m || 'نُسخ' : 'تعذر النسخ'); };
  return navigator.clipboard ? navigator.clipboard.writeText(t).then(function () { toast(m || 'نُسخ'); }, old) : Promise.resolve(old());
}
window.copyToClipboard = copy; window.showToast = toast;

/* ---------- letters: vowel marks, hamza forms and punctuation do not matter ---------- */
var DROP = /[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f]/, MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', '\u0671': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه' };
for (var d = 0; d < 10; d++) MAP[String.fromCharCode(0x660 + d)] = String(d);
var KEEP = /[\u0621-\u064aa-zA-Z0-9\u0660-\u0669\u0671]/;
// text as it is compared, with the way back to every letter
function flat(s) { var o = [], at = [], sp = true; for (var i = 0; i < s.length; i++) { var c = s[i]; if (DROP.test(c)) continue; if (!KEEP.test(c)) { if (sp) continue; sp = true; o.push(' '); at.push(i); continue; } sp = false; o.push(MAP[c] || c.toLowerCase()); at.push(i); } return { s: o.join(''), at: at }; }
function norm(s) { return flat(s).s.trim(); }

/* ---------- windows ---------- */
function sheet(id, html) { var o = $(id); if (!o) { o = document.createElement('dialog'); o.id = id; o.className = 'sheet'; document.body.appendChild(o); } if (html != null) o.innerHTML = '<button class="ib x" type="button" data-close aria-label="إغلاق"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' + html; if (!o.open) o.showModal(); return o; }
function look() {
  var t = function (k, n) { return '<button class="btn" type="button" data-theme-to="' + k + '" aria-pressed="' + (S.theme === k) + '">' + n + '</button>'; };
  sheet('look', '<h2>الخط والشكل</h2><div class="look"><div><button class="btn" type="button" data-fs="-1" aria-label="أصغر">أ−</button><output>' + S.fontSize + '</output><button class="btn" type="button" data-fs="1" aria-label="أكبر">أ+</button></div><div>' + t('light', 'أبيض') + t('sepia', 'ورقي') + t('dark', 'ليلي') + '</div></div>');
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-open],[data-close],[data-copy],[data-fs],[data-theme-to]'); if (e.target.nodeName === 'DIALOG') return e.target.close(); if (!b) { var l = e.target.closest('dialog a[href]'); if (l) l.closest('dialog').close(); return; }
  if (b.dataset.open) { if (b.dataset.open === 'look') look(); else sheet(b.dataset.open); }
  else if (b.hasAttribute('data-close')) b.closest('dialog').close();
  else if (b.dataset.copy) copy(b.dataset.copy, 'نُسخ التوثيق');
  else if (b.dataset.fs) { change(function () { S.fontSize = Math.min(30, Math.max(15, S.fontSize + +b.dataset.fs)); }); root.style.setProperty('--fs', S.fontSize + 'px'); look(); }
  else { change(function () { S.theme = b.dataset.themeTo; }); root.dataset.theme = S.theme; look(); }
});

/* ---------- read marks in every list, and "go on reading" ---------- */
all('a[data-u]').forEach(function (a) { if (S.read[BLOG + a.dataset.u]) a.classList.add('done'); });
var half = S.recent.filter(function (u) { return S.pos[u] && !S.read[u]; });
if ($('resume') && half.length) json('/data/posts.json').then(function (D) { var p = D.p.find(function (x) { return x[0] === path(half[0]); }); if (!p) return; var r = $('resume'); r.href = p[0]; r.textContent = 'أكمل: ' + p[1]; r.hidden = false; }).catch(function () {});
if ($('cont')) { var first = all('.rows a[data-u]').find(function (a) { return !S.read[BLOG + a.dataset.u]; }); if (first && all('.rows a.done, .rows a').some(function (a) { return S.read[BLOG + a.dataset.u] || S.pos[BLOG + a.dataset.u]; })) { $('cont').href = first.href; $('cont').textContent = 'أكمل القراءة'; } }
if ($('qpool')) { var Q = JSON.parse($('qpool').textContent), k0 = Math.floor(Math.random() * Q.length); $('hq1').innerHTML = [0, 1, 2, 3].map(function (i) { return Q[(k0 + i * 9) % Q.length]; }).join(''); }

/* ---------- filter of the titles page ---------- */
if ($('tf')) { var items = all('.idx .rows a').map(function (a) { return [a.parentNode, norm(a.textContent + ' ' + a.closest('details').querySelector('summary b').textContent)]; }), filter = function () {
  var w = norm($('tf').value).split(' ').filter(Boolean), n = 0; items.forEach(function (x) { var ok = w.every(function (t) { return x[1].indexOf(t) >= 0; }); x[0].hidden = !ok; n += ok; });
  all('[data-s]').forEach(function (s) { var any = !!s.querySelector('li:not([hidden])'); s.hidden = !any; s.open = !!w.length && any; }); all('[data-g]').forEach(function (g) { g.hidden = !g.querySelector('[data-s]:not([hidden])'); });
  $('tn').textContent = w.length ? (n ? 'النتائج: ' + n : 'لا عنوان بهذه الكلمات. جرّب البحث في النصوص.') : '';
}; $('tf').addEventListener('input', filter); if ($('tf').value) filter(); }

/* ---------- article ---------- */
var art = document.querySelector('.read'), body = $('body');
if (art && body) {
  var U = BLOG + art.dataset.u, HERE = location.origin + art.dataset.u, T = art.dataset.t, doi = art.dataset.doi, bar = document.querySelector('.ribbon i'), heads = all('.toc a').map(function (a) { return [$(decodeURIComponent(a.hash.slice(1))), a]; }).filter(function (x) { return x[0]; }), last = 0, on;
  var ratio = function () { var r = body.getBoundingClientRect(); return Math.min(1, Math.max(0, (innerHeight * .6 - r.top) / r.height)); };
  var tick = function () {
    var p = ratio(); if (bar) bar.style.setProperty('--p', (p > .01 ? Math.max(20, p * (innerHeight - 90)) : 0).toFixed(0) + 'px');
    var h; heads.forEach(function (x) { if (x[0].getBoundingClientRect().top < 130) h = x; }); if (h !== on) { if (on) on[1].classList.remove('on'); if (h) { h[1].classList.add('on'); var c = h[1].closest('.toc'); c.scrollTop = h[1].offsetTop - c.offsetTop - c.clientHeight / 2; } on = h; }
  };
  // the place is kept as the paragraph at the top of the screen, so it survives another font size
  var place = function () { var L = body.children; for (var i = 0; i < L.length; i++) if (L[i].getBoundingClientRect().bottom > 90) return i; return L.length - 1; };
  var keep = function () { var p = ratio(), i = place(); if (scrollY < 300) return; change(function () { S.pos[U] = +p.toFixed(3) || .001; S.at = S.at || {}; if (p > .96 && !S.read[U]) S.read[U] = Date.now(); S.recent = [U].concat(S.recent.filter(function (x) { return x !== U; })).slice(0, 30); }); try { localStorage.setItem('drr_at' + art.dataset.u, i); } catch (e) {} };
  var wait = 0; addEventListener('scroll', function () { if (!wait) { wait = 1; requestAnimationFrame(function () { wait = 0; tick(); }); } clearTimeout(last); last = setTimeout(keep, 700); }, { passive: true }); addEventListener('resize', tick); tick();
  var at = +localStorage.getItem('drr_at' + art.dataset.u); if (at > 2 && !location.hash && !S.read[U] && scrollY < 50 && !/:~:text/.test((performance.getEntriesByType('navigation')[0] || {}).name || '') && body.children[at]) {
    var bk = document.createElement('button'); bk.className = 'btn'; bk.type = 'button'; bk.textContent = 'أكمل من حيث وقفت (' + Math.round(S.pos[U] * 100) + '%)'; bk.onclick = function () { scrollTo(0, body.children[at].getBoundingClientRect().top + scrollY - 90); bk.remove(); }; document.querySelector('.ah').appendChild(bk); bk.style.marginTop = '18px';
  }
  var fav = function () { ['fav', 'fav2'].forEach(function (i) { if ($(i)) $(i).setAttribute('aria-pressed', !!S.fav[U]); }); $('fav').querySelector('span').textContent = S.fav[U] ? 'في المفضلة' : 'أضفها للمفضلة'; }; fav();
  ['fav', 'fav2'].forEach(function (i) { $(i).onclick = function () { change(function () { if (S.fav[U]) delete S.fav[U]; else S.fav[U] = 1; }); fav(); toast(!canSave ? 'هذا المتصفح لا يحفظ' : S.fav[U] ? 'أُضيفت إلى مكتبتي' : 'أُزيلت من المفضلة'); }; });
  $('cite').onclick = function () { copy('الجراح، رشيد. ' + T + '. ' + (doi ? 'https://doi.org/' + doi : HERE), 'نُسخ التوثيق'); }; $('totop').onclick = function () { scrollTo(0, 0); };

  // a verse opens the other articles that speak of it
  var AY; body.addEventListener('click', function (e) {
    var a = e.target.closest('.verse-ref a'), m = a && /quran\.com\/(\d+)[\/:](\d+)(?:-(\d+))?/.exec(a.href); if (!m || e.ctrlKey || e.metaKey) return; e.preventDefault();
    var s = +m[1], n1 = +m[2], n2 = Math.max(n1, +(m[3] || 0)), o = sheet('ayd', '<h2>' + esc(a.textContent.replace(/[\[\]]/g, '')) + '</h2><p class="mut">جارٍ التحميل…</p>');
    AY = AY || Promise.all([json('/data/ayah.json'), json('/data/posts.json')]);
    AY.then(function (R) {
      var rows = R[0].i.split(';')[s - 1].split(','), cnt = {}; for (var v = n1; v <= n2; v++) { var x = rows[v - 1] || ''; for (var i = 0; i < x.length; i += 5) { var p = parseInt(x.substr(i, 2), 36); cnt[p] = Math.max(cnt[p] || 0, parseInt(x.charAt(i + 2), 36)); } }
      var L = Object.keys(cnt).filter(function (p) { return R[1].p[p][0] !== art.dataset.u; }).sort(function (x, y) { return cnt[y] - cnt[x]; }), nm = R[0].sur[s - 1];
      sheet('ayd', '<h2>' + esc(nm + ' ' + n1 + (n2 > n1 ? '–' + n2 : '')) + '</h2><p>' + (L.length ? 'مقالات أخرى ذكرتها: ' + L.length + '. الأكثر ذكراً لها أولاً.' : 'لم تُذكر في مقالة أخرى.') + '</p><ol class="rows">' + L.slice(0, 40).map(function (p) { p = R[1].p[p]; return '<li><a href="' + p[0] + '#:~:text=' + encodeURIComponent(nm + ': ' + n1).replace(/-/g, '%2D') + '"><b>' + esc(p[1]) + '</b></a></li>'; }).join('') + '</ol><p class="more"><a href="/p/ayah.html#ayah-' + s + '-' + n1 + '">الآية في المصحف</a><a href="' + esc(a.href) + '" target="_blank" rel="noopener">على quran.com</a></p>');
    }).catch(function () { AY = null; sheet('ayd', '<h2>تعذر التحميل</h2><p>تأكد من الاتصال، أو افتح الآية <a href="' + esc(a.href) + '" target="_blank" rel="noopener">على quran.com</a>.</p>'); });
  });

  /* highlights and notes */
  var nodes = function () { // letters of the article without spaces, with the text node of each
    var w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), n, s = [], N = [], O = []; while ((n = w.nextNode())) for (var v = n.data, i = 0; i < v.length; i++) { var c = v[i]; if (DROP.test(c) || !KEEP.test(c)) continue; s.push(MAP[c] || c.toLowerCase()); N.push(n); O.push(i); } return { s: s.join(''), N: N, O: O }; };
  var tight = function (t) { return norm(t).replace(/ /g, ''); };
  var draw = function () {
    all('mark.hl', body).forEach(function (m) { var p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); m.remove(); p.normalize(); });
    S.items.forEach(function (x) {
      if (!x.q || path(x.pk) !== art.dataset.u) return; var f = nodes(), q = tight(x.q), z = -1; if (!q) return; for (var k = 0; k <= (x.k || 0); k++) { var y = f.s.indexOf(q, z + 1); if (y < 0) break; z = y; } if (z < 0) return;
      for (var e = z + q.length - 1; e >= z;) { var b = e; while (b > z && f.N[b - 1] === f.N[e]) b--; var end = f.O[e] + 1; while (end < f.N[e].data.length && DROP.test(f.N[e].data[end])) end++; var r = document.createRange(), m = document.createElement('mark'); r.setStart(f.N[e], f.O[b]); r.setEnd(f.N[e], end); m.className = 'hl hl-' + (/^(green|blue)$/.test(x.c) ? x.c : 'yellow'); m.dataset.id = x.id; r.surroundContents(m); e = b - 1; }
    });
  };
  var pick = null, box;
  var bar2 = function (on) { if (!on) { if (box) box.hidden = true; pick = null; return; } if (!box) { box = document.createElement('div'); box.id = 'pick'; box.setAttribute('role', 'toolbar'); box.setAttribute('aria-label', 'تظليل وملاحظة'); box.innerHTML = [['yellow', '#f6e3a4', 'أصفر'], ['green', '#a9dcb9', 'أخضر'], ['blue', '#a9cdf0', 'أزرق']].map(function (c) { return '<button type="button" data-c="' + c[0] + '" aria-label="ظلّل ' + c[2] + '"><i style="background:' + c[1] + '"></i></button>'; }).join('') + '<button type="button" data-c="note">ملاحظة</button><button type="button" data-c="copy">نسخ مع المصدر</button>'; document.body.appendChild(box); box.addEventListener('pointerdown', function (e) { e.preventDefault(); }); box.onclick = function (e) { var b = e.target.closest('[data-c]'); if (b && pick) add(b.dataset.c); }; } box.hidden = false; };
  document.addEventListener('selectionchange', function () { var s = getSelection(); if (!s.rangeCount || s.isCollapsed || !body.contains(s.getRangeAt(0).commonAncestorContainer) || s.toString().trim().length < 2) return bar2(0); var r = s.getRangeAt(0), pre = document.createRange(); pre.setStart(body, 0); pre.setEnd(r.startContainer, r.startOffset); pick = { q: s.toString().trim(), pre: pre }; bar2(1); });
  var add = function (c) {
    var p = pick; if (c === 'copy') { copy('«' + p.q + '»\nأ.د. رشيد الجراح، ' + T + '\n' + HERE, 'نُسخ الاقتباس مع مصدره'); getSelection().removeAllRanges(); return; }
    var q = tight(p.q), t = tight(p.pre.toString()).length, f = nodes().s, k = 0; for (var z = f.indexOf(q); z >= 0 && z < t; z = f.indexOf(q, z + 1)) k++;
    var n = new Date(), x = { id: 'h_' + Date.now(), pk: U, pt: T, q: p.q, n: '', c: c === 'note' ? 'yellow' : c, k: k, ts: new Date(n - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace('T', ' ') };
    change(function () { S.items.unshift(x); }); getSelection().removeAllRanges(); draw(); if (c === 'note') note(x.id, draw); else toast(canSave ? 'حُفظ التظليل' : 'هذا المتصفح لا يحفظ');
  };
  body.addEventListener('click', function (e) { var m = e.target.closest('mark.hl'); if (m && !e.target.closest('a') && getSelection().isCollapsed) note(m.dataset.id, draw); });
  if (S.items.some(function (x) { return path(x.pk) === art.dataset.u; })) { draw(); var hm = /^#m=([\w-]+)$/.exec(location.hash), el = hm && body.querySelector('[data-id="' + hm[1] + '"]'); if (el) el.scrollIntoView({ block: 'center' }); }
}
function note(id, done) {
  var x = S.items.find(function (y) { return y.id === id; }); if (!x) return;
  var o = sheet('dn', '<h2>ملاحظة</h2>' + (x.q ? '<q>' + esc(x.q) + '</q>' : '') + '<label class="vh" for="nt">نص الملاحظة</label><textarea id="nt" placeholder="اكتب ملاحظتك">' + esc(x.n) + '</textarea><div class="btns"><button class="btn main" type="button" id="ns">احفظ</button><button class="btn" type="button" id="nd">احذف التظليل</button></div>');
  $('ns').onclick = function () { var v = $('nt').value.trim(); change(function () { S.items.forEach(function (y) { if (y.id === id) y.n = v; }); }); o.close(); toast(canSave ? 'حُفظت' : 'هذا المتصفح لا يحفظ'); if (done) done(); };
  $('nd').onclick = function () { change(function () { S.items = S.items.filter(function (y) { return y.id !== id; }); }); o.close(); if (done) done(); };
}

/* ---------- my library ---------- */
if ($('mine')) json('/data/posts.json').then(function (D) {
  var by = {}; D.p.forEach(function (p) { by[p[0]] = p; });
  function give(t, type, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: type + ';charset=utf-8' })); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
  var list = function (L, none) { L = L.map(function (u) { return [by[path(u)], S.pos[u], S.read[u]]; }).filter(function (x) { return x[0]; }); return L.length ? '<ol class="rows">' + L.map(function (x) { return '<li><a href="' + x[0][0] + '"><b>' + esc(x[0][1]) + '</b><span>' + (x[2] ? 'قُرئت' : x[1] ? Math.round(x[1] * 100) + '%' : esc(D.s[x[0][2]])) + '</span></a></li>'; }).join('') + '</ol>' : '<p class="mut">' + none + '</p>'; };
  var txt = function () { return 'ملاحظات من موسوعة أ.د. رشيد الجراح\n\n' + S.items.map(function (x, k) { return (k + 1) + '. ' + x.pt + '\n' + (x.q ? '«' + x.q + '»\n' : '') + (x.n ? 'ملاحظة: ' + x.n + '\n' : '') + x.pk + '\n'; }).join('\n'); };
  function show() {
    var R = Object.keys(S.read).length;
    $('mine').innerHTML = '<h2>أكمل القراءة</h2>' + list(S.recent.filter(function (u) { return !S.read[u]; }).slice(0, 8), 'المقالات التي تبدأ بها تظهر هنا.') + '<h2>المفضلة</h2>' + list(Object.keys(S.fav), 'اضغط «أضفها للمفضلة» في أي مقالة لتجدها هنا.') +
      '<h2>التظليل والملاحظات</h2>' + (S.items.map(function (x) { var p = by[path(x.pk)]; return '<div class="note"><a href="' + (p ? p[0] + '#m=' + esc(x.id) : '#') + '"><b>' + esc(x.pt) + '</b></a> <span class="mut">' + esc(x.ts) + '</span>' + (x.q ? '<q>' + esc(x.q) + '</q>' : '') + (x.n ? '<p>' + esc(x.n) + '</p>' : '') + '<button class="btn" type="button" data-ed="' + esc(x.id) + '">عدّل أو احذف</button></div>'; }).join('') || '<p class="mut">حدّد أي نص داخل مقالة لتظلله أو تكتب عليه ملاحظة.</p>') +
      '<h2>ما قرأته</h2><p>' + (R ? 'أنهيت ' + R + ' من ' + D.p.length + ' مقالة. <a href="/p/certificate1.html">شهادة القراءة</a>' : 'لم تُنهِ مقالة بعد.') + '</p>' + (R ? list(Object.keys(S.read), '') : '') +
      '<h2>النسخة الاحتياطية</h2><p class="mut">ملف فيه المفضلة والملاحظات وما قرأته. يعمل هنا وفي ملف الأوفلاين.</p><div class="btns"><button class="btn main" type="button" data-do="out">نزّل نسخة</button><button class="btn" type="button" data-do="in">استرجع نسخة</button><button class="btn" type="button" data-do="txt">نزّل الملاحظات نصاً</button></div>';
  }
  show(); $('mine').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; if (b.dataset.ed) return note(b.dataset.ed, show); var o = b.dataset['do'];
    if (o === 'out') give(JSON.stringify(S), 'application/json', 'نسخة احتياطية - ملاحظات الموسوعة.json'); if (o === 'txt') give('\ufeff' + txt(), 'text/plain', 'ملاحظات الموسوعة.txt');
    if (o === 'in') { var f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = function () { f.files[0].text().then(function (t) { var k = JSON.parse(t); change(function () { take(k); }); show(); toast('رجعت مكتبتك'); }).catch(function () { toast('هذا الملف ليس نسخة احتياطية صحيحة'); }); }; f.click(); }
  });
}).catch(function () { $('mine').innerHTML = '<p>تعذر التحميل. تأكد من الاتصال ثم حدّث الصفحة.</p>'; });

/* ---------- search in every text ---------- */
if ($('sform')) {
  var D0, WORDS, SHARD = {}, TXT = {}, run = 0, res = [], shown = 0, terms = [], phrase = '';
  var data = function () { return D0 = D0 || json('/data/posts.json').catch(function (e) { D0 = null; throw e; }); };
  var vocab = function () { return WORDS = WORDS || fetch('/data/words.txt?' + base).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { return t.split('\n'); }).catch(function (e) { WORDS = null; throw e; }); };
  var shard = function (i) { return SHARD[i] = SHARD[i] || json('/data/w/' + i + '.json').catch(function (e) { delete SHARD[i]; throw e; }); };
  // the text of an article; where the site is kept in the browser it is taken from the article itself, so the separate text files are not kept twice
  var own = function (i) { return data().then(function (D) { return caches.match(D.p[i][0]).then(function (r) { return r || fetch(D.p[i][0]); }); }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (h) { var b = new DOMParser().parseFromString(h, 'text/html').getElementById('body'); all('p,div,h1,h2,h3,h4,h5,h6,li,td,th,tr,blockquote,figcaption,br', b).forEach(function (x) { x.after(' '); }); return b.textContent.replace(/\s+/g, ' ').trim(); }); };
  var sent = function (i) { return fetch('/data/t/' + i + '.txt?' + base).then(function (r) { if (!r.ok) throw 0; return r.text(); }); };
  var txt1 = function (i) { return TXT[i] = TXT[i] || (root.dataset.saved === 'yes' ? own(i) : sent(i).catch(function () { return own(i); })).then(function (t) { return { t: t, f: flat(t) }; }).catch(function (e) { delete TXT[i]; throw e; }); };
  var info = function (t) { $('sinfo').textContent = t; };
  var verse = function (D, q) { var m = /^(?:سوره )?(.+?) (?:ايه )?(\d+)$/.exec(q), s = m && D.sur.findIndex(function (x) { return norm(x).replace(/ /g, '') === m[1].replace(/ /g, ''); }); return m && s >= 0 ? [s + 1, +m[2], D.sur[s]] : null; };
  var find = async function (q) {
    var me = ++run, n = norm(q); $('sres').innerHTML = ''; $('smore').hidden = true; res = []; shown = 0; document.title = (q ? q + ' | ' : '') + 'البحث في الموسوعة';
    if (n.replace(/ /g, '').length < 2) return info('اكتب كلمة من حرفين على الأقل.'); info('جارٍ البحث…');
    try {
      var D = await data(), W = await vocab(); if (me !== run) return; var v = verse(D, n); if (v) $('sres').innerHTML = '<a class="vhit" href="/p/ayah.html#ayah-' + v[0] + '-' + v[1] + '">الآية ' + esc(v[2]) + ' ' + v[1] + ': اعرض كل مقالة ذكرتها</a>';
      phrase = n; terms = n.split(' ').filter(function (t) { return t.length > 1; }).map(function (t) { return t.length > 4 ? t.replace(/^ال/, '') : t; }); if (!terms.length) terms = [n];
      var sets = await Promise.all(terms.map(async function (t) {
        var hit = []; for (var i = 0; i < W.length; i++) if (t.length < 3 ? W[i] === t : W[i].indexOf(t) >= 0) hit.push(i); var by = {}; hit.forEach(function (i) { (by[Math.floor(i / D.step)] = by[Math.floor(i / D.step)] || []).push(i); });
        var sc = new Map(); await Promise.all(Object.keys(by).map(async function (k) { var A = await shard(k); by[k].forEach(function (i) { var x = A[i % D.step]; for (var j = 0; j < x.length; j += 3) { var p = parseInt(x.substr(j, 2), 36); sc.set(p, (sc.get(p) || 0) + parseInt(x[j + 2], 36)); } }); })); return sc;
      }));
      if (me !== run) return; var L = []; sets[0].forEach(function (c, p) { var s = 0; for (var i = 0; i < sets.length; i++) { var y = sets[i].get(p); if (!y) return; s += Math.log(1 + y); } var tt = norm(D.p[p][1]); if (tt.indexOf(phrase) >= 0) s += 30; else if (terms.every(function (t) { return tt.indexOf(t) >= 0; })) s += 12; L.push([p, s]); });
      L.sort(function (a, b) { return b[1] - a[1]; }); 
      if (terms.length > 1 && L.length) { await Promise.all(L.slice(0, 36).map(async function (x) { var t = await txt1(x[0]); if (t.f.s.indexOf(phrase) >= 0) x[1] += 15; })); if (me !== run) return; L.sort(function (a, b) { return b[1] - a[1]; }); }
      res = L; var c = L.length; info(c ? 'النتائج: ' + c + (c > 1 ? ' مقالة' : '') + (terms.length > 1 ? '. الأولى هي التي فيها العبارة كما كتبتها أو في عنوانها.' : '') : v ? '' : terms.length > 1 ? 'لا توجد هذه الكلمات معاً في مقالة واحدة. جرّب كلمات أقل.' : 'لا توجد هذه الكلمة في المقالات.'); await more(me);
    } catch (e) { if (me === run) info('تعذر البحث. تأكد من الاتصال ثم أعد المحاولة.'); }
  };
  var more = async function (me) {
    var D = await data(), P = res.slice(shown, shown + 10), T = await Promise.all(P.map(function (x) { return txt1(x[0]); })); if (me !== run) return; shown += P.length;
    P.forEach(function (x, k) {
      var p = D.p[x[0]], f = T[k].f, t = T[k].t, whole = f.s.indexOf(phrase) >= 0, w = whole ? [phrase] : terms, spots = []; w.forEach(function (q) { for (var i = f.s.indexOf(q); i >= 0; i = f.s.indexOf(q, i + q.length)) spots.push([i, i + q.length]); }); spots.sort(function (a, b) { return a[0] - b[0]; });
      var o = document.createElement('article'), h = document.createElement('h2'), a = document.createElement('a'), m = document.createElement('div'); o.className = 'hit'; m.className = 'mut'; a.href = p[0]; a.textContent = p[1]; h.appendChild(a); m.textContent = D.s[p[2]] + ' · ' + p[3] + (spots.length ? ' · ' + (spots.length > 1 ? 'المواضع: ' + spots.length : 'موضع واحد') : ''); o.append(h, m);
      var end = -1, c = 0; spots.forEach(function (s) { if (c > 2 || s[0] < end) return; var from = Math.max(0, f.at[s[0]] - 90), to = Math.min(t.length, f.at[s[1] - 1] + 130); while (from > 0 && t[from] !== ' ') from--; while (to < t.length && t[to] !== ' ') to++; c++;
        var e = document.createElement('p'), q = from; e.append(from ? '…' : ''); spots.forEach(function (z) { var A = f.at[z[0]], B = f.at[z[1] - 1] + 1; while (B < t.length && DROP.test(t[B])) B++; if (A < q || B > to) return; var mk = document.createElement('mark'); mk.textContent = t.slice(A, B); e.append(t.slice(q, A), mk); q = B; }); e.append(t.slice(q, to) + (to < t.length ? '…' : '')); o.appendChild(e);
        if (c === 1) { var A = f.at[s[0]]; while (A > 0 && t[A - 1] !== ' ') A--; a.href = p[0] + '#:~:text=' + encodeURIComponent(t.slice(A).split(' ').slice(0, 4).join(' ')).replace(/-/g, '%2D'); }
        while (end < s[0]) end = s[1]; end = s[1] + 130; });
      $('sres').appendChild(o);
    }); $('smore').hidden = shown >= res.length;
  };
  $('smore').onclick = function () { more(run).catch(function () { info('تعذر التحميل. تأكد من الاتصال.'); }); };
  var go = function (push) { var q = $('sq').value.trim(); if (push) history.pushState(null, '', '/p/search.html' + (q ? '?q=' + encodeURIComponent(q) : '')); if (q) find(q); };
  $('sform').onsubmit = function (e) { e.preventDefault(); $('sq').blur(); go(1); }; var start = function () { $('sq').value = new URLSearchParams(location.search).get('q') || ''; if ($('sq').value) go(0); else { run++; $('sres').innerHTML = ''; $('smore').hidden = true; $('sq').focus(); } }; addEventListener('popstate', start); start();
  vocab().catch(function () {});
}
document.addEventListener('keydown', function (e) { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.nodeName) && !e.ctrlKey) { e.preventDefault(); if ($('sq')) $('sq').focus(); else location.href = '/p/search.html'; } });
/* ---------- the site's own reader counter (tools/stats): page, where from, minutes read; no cookies, nothing about the person ---------- */
if (location.hostname === 'dr-rasheed.github.io' && navigator.sendBeacon) {
  var tell = function (o) { navigator.sendBeacon('https://mawsooa.rasheedsit.workers.dev/', JSON.stringify(o)); }, from = '', back = 0, secs = 0, on = Date.now();
  try { var rh = new URL(document.referrer).hostname; if (rh !== location.hostname) from = rh; } catch (e) {}
  try { var day = new Date().toDateString(), old = localStorage.getItem('drr_day'); back = old && old !== day ? 1 : 0; if (!old) localStorage.setItem('drr_day', day); } catch (e) {}
  tell({ p: location.pathname.replace(/index\.html$/, ''), r: from, b: back });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { on = Date.now(); return; } secs = Math.round((Date.now() - on) / 1000); if (secs > 2) tell({ t: secs }); });
}
/* ---------- the whole site kept in this browser, only after the reader agrees; src/service-worker.js does the work ---------- */
if ('serviceWorker' in navigator && window.caches && window.isSecureContext) {
  navigator.serviceWorker.register('/service-worker.js').catch(function () {});
  var SV = {}, cmd, tries, tmr, inst, count = function () { return Math.min(99, Math.floor(100 * SV.got / SV.total) || 0); };
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); inst = e; });
  var ask = function (c) { cmd = c; tries = 0; send(); };
  // asked again until the worker answers: a worker from an older visit does not know these words and is replaced within seconds
  var send = function () { clearTimeout(tmr); if (tries++ < 40) tmr = setTimeout(send, 1500); var c = cmd; navigator.serviceWorker.ready.then(function (r) { var ch = new MessageChannel(); ch.port1.onmessage = function (e) { if (cmd !== c) return; cmd = 'state'; clearTimeout(tmr); show(e.data); if (SV.want && !SV.done) { tries = 0; tmr = setTimeout(send, SV.err ? 5000 : 1200); } }; r.active.postMessage(c, [ch.port2]); }); };
  var show = function (d) {
    SV = d; root.dataset.saved = d.done ? 'yes' : d.want ? 'run' : 'no'; all('[data-save=""]').forEach(function (b) { b.hidden = false; }); $('save').style.setProperty('--sv', count());
    $('save').setAttribute('aria-label', d.done ? 'الموسوعة محفوظة للقراءة بلا إنترنت' : d.want ? 'جارٍ حفظ الموسوعة' : 'احفظ الموسوعة للقراءة بلا إنترنت');
    var w = document.querySelector('.dl1 [data-save]'); if (w) w.textContent = d.done ? 'محفوظة في متصفحك' : d.want ? 'جارٍ الحفظ' : 'احفظها في المتصفح';
    if ($('svd') && $('svd').open) draw();
    if (d.done && !d.told) { var n = document.createElement('div'); n.id = 'ready'; n.setAttribute('role', 'status'); n.innerHTML = '<b>الموسوعة جاهزة</b><span>تقرؤها الآن كلها بلا إنترنت.</span><button class="ib" type="button" aria-label="إغلاق"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'; n.querySelector('button').onclick = function () { n.remove(); }; document.body.appendChild(n); ask('told'); }
  };
  var draw = function () {
    var m = SV.done ? 'yes' : SV.want ? 'run' : 'no', o = $('svd'), b = function (k, t, main) { return '<button class="btn' + (main ? ' main' : '') + '" type="button" data-save="' + k + '">' + t + '</button>'; };
    if (!o || !o.open || o.dataset.m !== m) { o = sheet('svd', m === 'yes' ? '<h2>الموسوعة محفوظة هنا</h2><p>افتح الموقع من هذا المتصفح متى شئت، ولو بلا إنترنت. وكل مقالة جديدة تُضاف وحدها حين تتصل.</p><p class="mut">مشاهدة الفيديوهات وتنزيل كتب PDF يحتاجان إلى الإنترنت.</p><div class="btns">' + (inst ? b('add', 'ضع أيقونتها على الشاشة', 1) : '') + b('drop', 'احذفها من الجهاز') + '</div>'
      : m === 'run' ? '<h2>جارٍ حفظ الموسوعة</h2><p><output id="svp"></output></p><progress id="svb" max="100" aria-label="ما حُفظ"></progress><p class="mut">تابع القراءة كما تشاء، ويظهر لك تنبيه حين تكتمل. وإن أغلقت الموقع يكمل الحفظ عند عودتك.</p><div class="btns">' + b('stop', 'أوقف الحفظ') + '</div>'
      : '<h2>اقرأ الموسوعة بلا إنترنت</h2><p>%%N%% مقالة بصورها، مع البحث والمصحف والأسئلة، تُحفظ داخل هذا المتصفح. لا ملف تفتحه ولا برنامج تثبّته.</p><p class="mut">' + (SV.err === 'full' ? 'لم تكفِ المساحة في جهازك. أفرغ بعضها ثم أعد المحاولة.' : 'حجم التحميل نحو %%MB%% ميغابايت، ويجري وأنت تقرأ. وتأخذ من مساحة الجهاز نحو ضعف ذلك.') + '</p><div class="btns">' + b('go', SV.got ? 'أكمل الحفظ' : 'احفظها الآن', 1) + '<button class="btn" type="button" data-close>ليس الآن</button></div>'); o.dataset.m = m; }
    if (m === 'run') { $('svp').textContent = SV.err ? 'انقطع الاتصال عند ' + count() + '%، ويكمل وحده حين يعود.' : 'اكتمل ' + count() + '%'; $('svb').value = count(); }
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-save]'), k = b && b.dataset.save; if (!b) return; if (!k) return draw();
    if (k === 'add') { inst.prompt(); inst = null; return $('svd').close(); }
    if (k === 'go') { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); SV.want = 1; SV.err = ''; draw(); }
    if (k === 'drop') $('svd').close(); ask({ go: 'save', stop: 'stop', drop: 'drop' }[k]);
  });
  ask('state');
}
})();
