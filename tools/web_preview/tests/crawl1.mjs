/* v19: walks the whole app the way a student does — every tab, then every navigation button found on every page (breadth first) —
   on a phone-sized Chromium (400×800), and reports:
   - buttons whose onclick calls a function that does not exist (a dead button)
   - empty / "#" / javascript: links, and links that are not https
   - images on the page that failed to load
   - page errors raised while opening a page
   run: node tools/web_preview/tests/crawl1.mjs   (after build3.py; serves out/site itself) */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const SITE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../out/site'); const PORT = 8797;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.txt': 'text/plain', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (f === '/') f = '/index.html'; const p = path.join(SITE, f); if (!p.startsWith(SITE) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise((z) => srv.listen(PORT, z));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'ar' });
await ctx.addInitScript(() => { window.claude = { use: async () => null }; });
const p = await ctx.newPage(); let errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.dismiss());
await p.goto(`http://localhost:${PORT}/index.html`); await p.waitForTimeout(1500);
const MAX = +process.env.CRAWL_MAX || 420; const tried = new Set();
let fails = 0; const bad = []; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

/* identifiers called at the top of an onclick handler (not methods after a dot, not keywords) */
const scan = () => p.evaluate(() => {
  const KW = new Set(['if', 'return', 'for', 'while', 'switch', 'typeof', 'new', 'function', 'catch', 'void', 'delete', 'await', 'async', 'event', 'this', 'Math', 'JSON', 'Number', 'String', 'Object', 'Array', 'Date', 'parseInt', 'parseFloat', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'encodeURIComponent', 'decodeURIComponent', 'isNaN', 'Boolean', 'Promise', 'alert', 'confirm']);
  const out = { dead: [], links: [], imgs: [], nav: [] };
  const handlers = [...document.querySelectorAll('[onclick],[onchange],[oninput],[onsubmit],[onkeydown]')];
  for (const el of handlers) for (const at of ['onclick', 'onchange', 'oninput', 'onsubmit', 'onkeydown']) {
    const code = el.getAttribute(at); if (!code) continue;
    const ids = [...code.matchAll(/(^|[^.\w$'"`])([A-Za-z_$][\w$]*)\s*\(/g)].map((m) => m[2]).filter((n) => !KW.has(n));
    for (const n of new Set(ids)) { let t; try { t = (0, eval)('typeof ' + n); } catch (e) { t = 'error'; } if (t !== 'function') out.dead.push(n + ' ← ' + code.slice(0, 80)); }
    if (at === 'onclick' && !/\bthis\b|\bevent\b|resetAll|rmOut|signOut|location\.|print\(|\.click\(\)/.test(code)) out.nav.push(code);
  }
  for (const a of document.querySelectorAll('a[href]')) { const h = a.getAttribute('href'); if (!h || h === '#' || /^javascript:/i.test(h) || (/^https?:/i.test(h) && !/^https:\/\//i.test(h))) out.links.push(h + ' «' + a.textContent.trim().slice(0, 30) + '»'); else if (/^https:/.test(h)) out.links.push('ok:' + h); }
  for (const im of document.querySelectorAll('img')) if (im.complete && im.naturalWidth === 0 && im.getAttribute('src') && !/^data:/.test(im.src)) out.imgs.push(im.getAttribute('src').slice(0, 80));
  return out;
});
const state = () => p.evaluate(() => { try { return JSON.stringify({ v: cur.v, id: cur.id, sc: cur.sc, tab: typeof tab !== 'undefined' ? tab : null }); } catch (e) { return 'x'; } });
async function reset(stage) { await p.evaluate((g) => { try { if (typeof live !== 'undefined' && live && live.dispose) { live.dispose(); live = null; } } catch (e) {} localStorage.clear(); prog.stage = g; save(); enterApp(); setTab('home'); }, stage); await p.waitForTimeout(250); }
const grades = await p.evaluate(() => C.grades.map((g) => g.id));
const seen = new Set(), done = new Set(), external = new Set(); let pages = 0;
for (const g of grades) {
  await reset(g);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabs [onclick]')].map((e) => e.getAttribute('onclick')));
  const slug = await p.evaluate((g) => (C.subjects.find((s) => s.gradeId === g) || C.subjects[0]).slug, g);
  const lid = await p.evaluate((g) => { const ss = C.subjects.filter((s) => s.gradeId === g).map((s) => s.id); const l = C.lessons.find((x) => ss.includes(x.subjectId) && x.kind !== 'questions'); return l && l.id; }, g);
  const direct = [`go({v:'lesson',id:'${lid}'})`, `openBook('${slug}')`, `go({v:'sumpick'})`, `go({v:'sumchap',id:'${slug}'})`, `go({v:'sumview',id:'${slug}',sc:'ch:0'})`, `go({v:'sumview',id:'${slug}',sc:'pg:5-8'})`, `go({v:'sumhist'})`, `go({v:'stages'})`, `go({v:'mqplay'})`, `go({v:'cplay'})`];
  const queue = [...new Set(['setTab(\'home\')', ...tabs, ...direct])].map((c) => [c]);
  while (queue.length && pages < MAX * (grades.indexOf(g) + 1) / grades.length) {
    const path = queue.shift(); const key = g + '|' + path.join(' » '); if (done.has(key)) continue; done.add(key);
    await reset(g); errs = [];
    try { for (const c of path) { await p.evaluate((code) => { (0, eval)(code); }, c); await p.waitForTimeout(c.includes("'m3d'") || c.includes("'lab'") ? 900 : 250); } } catch (e) { bad.push(`${path.join(' » ')}: ${e.message.slice(0, 120)}`); continue; }
    const st = await state(); const sk = g + st; pages++;
    const r = await scan();
    if (errs.length) bad.push(`page error on ${st} via ${path.join(' » ')}: ${errs.join(' | ').slice(0, 200)}`);
    r.dead.forEach((d) => bad.push(`dead button on ${st}: ${d}`));
    r.links.forEach((l) => { if (l.startsWith('ok:')) external.add(l.slice(3)); else bad.push(`bad link on ${st}: ${l}`); });
    r.imgs.forEach((i) => bad.push(`image failed on ${st}: ${i}`));
    if (seen.has(sk)) continue; seen.add(sk);
    if (path.length < 3) for (const c of [...new Set(r.nav)]) { if (tried.has(g + c)) continue; tried.add(g + c); queue.push([...path, c]); }
  }
}
const views = new Set([...seen].map((s) => { try { return JSON.parse(s.slice(36)).v; } catch (e) { return '?'; } }));
console.log(`visited ${pages} pages, ${seen.size} distinct states, views: ${[...views].sort().join(', ')}`);
console.log('external https links found:', [...external].join(' , ') || 'none');
const uniq = [...new Set(bad)]; uniq.slice(0, 80).forEach((x) => console.log('  ✗ ' + x));
ok(uniq.filter((x) => x.startsWith('dead button')).length === 0, 'no button calls a missing function');
ok(uniq.filter((x) => x.startsWith('bad link')).length === 0, 'no empty, "#", javascript: or non-https links');
ok(uniq.filter((x) => x.startsWith('image failed')).length === 0, 'every image on every visited page loaded');
ok(uniq.filter((x) => x.startsWith('page error') || !/^(dead|bad|image)/.test(x)).length === 0, 'no page errors and no failing navigation');
ok(views.size >= 15, 'the crawl reached the app\'s views (' + views.size + ')');
await b.close(); srv.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
