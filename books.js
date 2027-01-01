// node books.js : copies the newest edition of every book from archive.org into this repository's release "books", and keeps one ZIP of all of them there. Runs on GitHub (needs gh and python3).
const fs = require('fs'), { execFileSync } = require('child_process'), gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const L = JSON.parse(fs.readFileSync(__dirname + '/shelves.json', 'utf8')).filter(s => s.book).map(s => s.book), F = __dirname + '/books.json';
(async () => {
  try { gh('release', 'view', 'books', '--json', 'tagName'); } catch (e) { gh('release', 'create', 'books', '--title', 'كتب أ.د. رشيد الجراح', '--notes', 'أحدث نسخة من كل كتاب بصيغة PDF. للتحميل المباشر: https://dr-rasheed.github.io/p/books.html'); }
  const list = () => Object.fromEntries(JSON.parse(gh('release', 'view', 'books', '--json', 'assets')).assets.map(a => [a.name, a.size])), have = list(); let bad = 0, n = 0;
  const one = async b => { for (let k = 0; ; k++) try {
    const h = await fetch(b.archive, { method: 'HEAD', signal: AbortSignal.timeout(60000) }), size = +h.headers.get('content-length'); if (!h.ok || !size) throw Error('HTTP ' + h.status); if (have[b.file] === size) return;
    const r = await fetch(b.archive, { signal: AbortSignal.timeout(300000) }), d = Buffer.from(await r.arrayBuffer()); if (!r.ok || d.length !== size || d.toString('latin1', 0, 5) !== '%PDF-') throw Error('bad file');
    fs.writeFileSync('/tmp/' + b.file, d); gh('release', 'upload', 'books', '/tmp/' + b.file, '--clobber'); n++; return;
  } catch (e) { if (k < 2) { await new Promise(f => setTimeout(f, 5000)); continue; } console.log('::warning::book not refreshed: ' + b.file + ' ' + e.message); bad++; return; } };
  const Q = [...L]; await Promise.all([0, 1, 2, 3].map(async () => { while (Q.length) await one(Q.shift()); }));
  // one file with every book under its Arabic name, made again when a book in the release is newer than it
  const ALL = 'all-books.zip', at = Object.fromEntries(JSON.parse(gh('release', 'view', 'books', '--json', 'assets')).assets.map(a => [a.name, a.updatedAt])), W = L.filter(b => at[b.file]);
  if (W.length === L.length && (!at[ALL] || W.some(b => at[b.file] > at[ALL]))) try {
    fs.rmSync('/tmp/all', { recursive: true, force: true }); fs.mkdirSync('/tmp/all'); gh('release', 'download', 'books', '--pattern', '*.pdf', '--dir', '/tmp/all');
    fs.writeFileSync('/tmp/all.json', JSON.stringify(L.map((b, i) => ['/tmp/all/' + b.file, 'كتب أ.د. رشيد الجراح/' + String(i + 1).padStart(2, '0') + ' - ' + b.title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf'])));
    execFileSync('python3', ['-c', "import json,zipfile\nz=zipfile.ZipFile('/tmp/" + ALL + "','w')\nfor a,b in json.load(open('/tmp/all.json',encoding='utf8')): z.write(a,b)\nz.close()\nassert zipfile.ZipFile('/tmp/" + ALL + "').testzip() is None"], { stdio: 'inherit' });
    gh('release', 'upload', 'books', '/tmp/' + ALL, '--clobber'); console.log('one file with all books: made again');
  } catch (e) { console.log('::warning::the file with all books was not refreshed: ' + e.message); }
  const now = list(), none = L.filter(b => !now[b.file]); fs.writeFileSync(F, JSON.stringify(now, null, 1)); console.log('books', Object.keys(now).length, '| refreshed', n, '| not checked', bad); if (none.length) { console.error('MISSING', none.map(b => b.file)); process.exit(1); }
})();
