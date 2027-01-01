// node build.js posts.json out.html [report.txt]   (posts.json: { p: { id: {t,u,d,l,c} } })
const fs = require('fs');
const P = Object.entries(JSON.parse(fs.readFileSync(process.argv[2])).p).map(([id, p]) => ({ ...p, id: id.split('post-').pop() })).sort((a, b) => a.d < b.d ? 1 : -1);
const strip = h => h.replace(/<\/?(?:u|b|i|em|strong|span|a|code|sup|sub|mark|font|small)\b[^>]*>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const inner = (h, i) => { // inner html of the element whose tag contains position i
  const o = h.lastIndexOf('<', i), t = h.slice(o).match(/^<(\w+)/)[1], re = new RegExp('<(/?)' + t + '\\b[^>]*>', 'g'); re.lastIndex = o; let n = 0, m;
  while ((m = re.exec(h))) { n += m[1] ? -1 : 1; if (!n) return h.slice(h.indexOf('>', o) + 1, m.index); } return '';
};
const nz = t => t.replace(/[\u064B-\u0653\u0670\u0640\u06d6-\u06ed]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\u0621-\u064a0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const stop = new Set(nz('ما ماذا لماذا كيف هل من هو هي هم هما هذا هذه هؤلاء ذلك تلك ذاك تلكم أولئك في على إلى عن مع أن إن أنه أنها أنهم إذن إذا إذاً لو لم لن لا كان كانت يكون تكون سيكون كانوا الذي التي الذين قد ثم أو أم أي أين متى كل بين هنا هناك هنالك حصل يحصل سيحصل حدث يحدث تم يتم فيه فيها به بها بهم له لها لهم عليه عليها عليهم منه منها منهم عنه عنها عندما عند بعد قبل حتى بل نحن انت يا رجل صاحبنا يسأل السؤال سؤال معنى معناه المعنى علاقة العلاقة الدليل دليل الدليل جواب الجواب إجابة الإجابة تفسير يمكن يمكننا أن نفهم نتخيل المشهد أصلا أصلاً فعلا حقا حقاً بالضبط نقول تقول تزعم تزعمون تظن ظنك يعني هكذا كذلك غير سوى إلا أليس ليس ليست الآن مثل بهذا بذلك لذلك لهذا كله كلها شيء الشيء حدوث السبب سبب ذا بالله عليك يجب نستطيع لنا إننا نريد نعرف ربما فقط أيضا أيضاً تماما جدا كما مما لما فلم فلما ألم أولا وجه التحديد الطرح طرح الكلام كلام النص موضوع الموضوع بالموضوع قصة النتيجة نتيجة ذكرها ذكره صح افتراء مفترى المفترى يستفاد نستفيد فائدة كتاب الله متعجلا الأمر أمر الطريقة طريقة').split(' '));
const words = q => [...new Set(nz(q).split(' ').map(w => { for (let k = 0; k < 2; k++) if (!stop.has(w) && /^[وفبل]/.test(w) && stop.has(w.slice(1))) w = w.slice(1); return w; }).filter(w => w.length > 2 && !stop.has(w)))];
const refer = /(^| )(و|ف|ب|ل|ك)?(هذا|هذه|هذين|ذلك|تلك|ذاك|هؤلاء|اولءك|اولئك|ذالك|هنا|هناك)( |$)/;
const label = /^\s*(?:ال)?(?:سؤال|تساؤل|سوال)[^:؟?]{0,60}:\s*/;
// a question stays only if a reader can understand it without the paragraph before it
const why = q => {
  if (!/[؟?]/.test(q) || /^(رأينا|جواب|الجواب|تخيلات|افتراء)/.test(q)) return 'not a question';
  if (q.length > 420) return 'too long';
  const c = words(q).length, n = nz(q);
  if (/^(و|ف)?(ما|من) (هو|هي|هم|معني|المقصود|الفرق بين)/.test(n) && !refer.test(n)) return c ? '' : 'no topic';
  if (c < 2) return 'no topic';
  if (refer.test(n)) return c < 5 ? 'needs its context' : '';
  // two topic words are enough when none of them points back to somebody ("...هم", "...ها", "...ه")
  const back = q.replace(/[\u064B-\u0652]/g, '').split(/[^\u0621-\u064a]+/).some(w => w.length > 3 && /(هم|ها|هن|هما|ه)$/.test(w) && !/^(الله|بالله|اله|إله|وجه|الوجه|فقه|الفقه)$/.test(w));
  return c < 3 && back ? 'needs its context' : '';
};
const out = [], drop = {}, kept = [], seen = new Set(); let total = 0;
P.forEach(p => {
  const txt = strip(p.c), L = []; let k = -1;
  for (const m of p.c.matchAll(/class="[^"]*qa-block/g)) {
    k++; total++; const b = inner(p.c, m.index), qi = b.indexOf('qa-question'), ai = b.indexOf('qa-answer');
    const raw = qi < 0 ? '' : strip(inner(b, qi)), q = raw.replace(label, '').replace(/^[–\-\s]+/, ''), a = ai < 0 ? '' : strip(inner(b, ai));
    let r = a.length < 3 ? 'no answer' : why(q); const key = nz(q) + '|' + nz(a).slice(0, 60); if (!r && seen.has(key)) r = 'repeated'; seen.add(key);
    if (r) { (drop[r] = drop[r] || []).push(q); continue; }
    // shortest opening of the question that is found first at its own place: used for the jump link
    const W = q.split(' '), at = txt.indexOf(raw) + raw.length - q.length; let n = Math.min(4, W.length);
    while (n < W.length && txt.indexOf(W.slice(0, n).join(' ')) < at) n++;
    L.push([q, k, n]); kept.push(q);
  }
  if (L.length) out.push([p.u.slice(1, -5), p.t.replace(/\s+/g, ' ').trim(), p.id, (p.l || []).find(l => /\|/.test(l)) || (p.l || [])[0] || '', L]);
});
const labels = [...new Set(out.map(x => x[3]))].sort((a, b) => a.localeCompare(b, 'ar')); out.forEach(x => x[3] = labels.indexOf(x[3]));
if (process.argv[4]) fs.writeFileSync(process.argv[4], Object.entries(drop).map(([k, v]) => '## ' + k + ' ' + v.length + '\n' + v.join('\n')).join('\n\n') + '\n\n## KEPT ' + kept.length + '\n' + kept.join('\n'));
console.log('blocks', total, 'kept', kept.length, 'posts', out.length, 'dropped', Object.fromEntries(Object.entries(drop).map(([k, v]) => [k, v.length])), 'labels', labels.length);
if (fs.existsSync(__dirname + '/page.html')) {
  let h = fs.readFileSync(__dirname + '/page.html', 'utf8'); const f = { '%%DATA%%': JSON.stringify(out), '%%LABELS%%': JSON.stringify(labels), '%%LAST%%': P[0].d };
  for (const k in f) h = h.split(k).join(f[k]);
  // Blogger turns anything but plain letters inside a script into &#...; so escape it (all of it sits in string literals)
  const [h0, h1] = h.split('//<![CDATA['), [s0, s1] = h1.split('//]]>');
  const sc = s0.replace(/[^\n\x20-\x7e\u0621-\u064a]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); new Function(sc);
  h = h0 + '//<![CDATA[' + sc + '//]]>' + s1; fs.writeFileSync(process.argv[3], h);
  console.log('size', h.length, 'gz', require('zlib').gzipSync(h).length);
}
