/* v18: the PWA talking to the assistant server — tested end to end in a phone-sized Chromium (400×800) against a LOCAL mock of the Supabase
   project (mock_supabase.mjs: real CORS module of the function, strict key / token / RLS rules). The real project is never contacted.
   run: node tools/web_preview/tests/srv1.mjs   (after build3.py + build_pwa.py) */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { startMock } from './mock_supabase.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const PWA = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../out/pwa');
const WEB = 8792, API = 8793, API2 = 8794, PUB = 'sb_publishable_TESTONLY_0123456789abcdef';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.txt': 'text/plain', '.webp': 'image/webp' };
let CONF = ''; /* /config.js is served from here per scenario (no request interception: it would change how the browser does CORS) */
const stat = http.createServer((q, r) => { let f = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (f === '/') f = '/index.html'; if (f === '/config.js') { r.writeHead(200, { 'content-type': 'application/javascript', 'cache-control': 'no-store' }); return r.end(CONF); } const p = path.join(PWA, f); if (!p.startsWith(PWA) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise((z) => stat.listen(WEB, z));
const M = await startMock({ port: API, publishable: PUB, allowedOrigins: `http://localhost:${WEB}` });
const M2 = await startMock({ port: API2, publishable: PUB, allowedOrigins: 'https://complab.pages.dev' }); // a server that does NOT allow this origin
const cfg = (url, key) => `window.COMPLAB_CONFIG={supabaseUrl:${JSON.stringify(url)},supabasePublishableKey:${JSON.stringify(key)},assistantFunction:"study-assistant"};`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function page(conf) {
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'ar', serviceWorkers: 'block' });
  CONF = conf;
  const p = await ctx.newPage(); const logs = []; p.on('pageerror', (e) => logs.push('ERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g|CORS|ERR_FAILED/.test(m.text())) logs.push('CERR ' + m.text()); });
  await p.goto(`http://localhost:${WEB}/`); await p.waitForTimeout(1200);
  return { ctx, p, logs };
}
const wait = async (p, fn, arg, ms = 15000) => { const t0 = Date.now(); for (;;) { const v = await p.evaluate(fn, arg).catch(() => null); if (v) return v; if (Date.now() - t0 > ms) return null; await p.waitForTimeout(150); } };
const fnCalls = (m) => m.log.filter((x) => x.path.startsWith('/functions/v1/study-assistant') && x.method === 'POST');

/* ---------------- 1) signed out → sign up → the study assistant answers from the server ---------------- */
let { ctx, p, logs } = await page(cfg(`http://localhost:${API}`, PUB));
ok(await p.evaluate(() => Remote.on && !Remote.signedIn()), 'config.js is read: assistant server configured, nobody signed in');
await p.evaluate(() => { localStorage.clear(); const s = C.subjects.find((x) => x.slug === 'microprocessors-g3'); prog.stage = s.gradeId; save(); enterApp(); setTab('assistant'); });
await p.waitForTimeout(500);
ok(await p.$('.rmneed') !== null && /سجّل الدخول/.test(await p.$eval('.rmneed', (e) => e.textContent)), 'signed out: the assistant page asks to sign in (no fake answer)');
await p.click('.rmneed .cta:not(.ghost)'); await p.waitForSelector('#rm_back'); await p.click('.rmseg button:nth-child(2)');
await p.fill('#rm_email', 'student1@test.local'); await p.fill('#rm_pw', 'secret123'); await p.fill('#rm_pw2', 'secret123'); await p.click('#rm_go');
ok(await wait(p, () => Remote.signedIn() && !document.querySelector('#rm_back')), 'sign-up creates the account and signs the student in');
const su = M.log.find((x) => x.path.startsWith('/auth/v1/signup') && x.method === 'POST');
ok(su && su.apikey === PUB && !su.authorization, 'Auth request: apikey = publishable key, no key sent as a bearer token');
await wait(p, () => document.querySelector('#aschat .cu-form textarea'));
const prof = await wait(p, (id) => true, null, 300) && M.db.profiles[0];
ok(prof && prof.grade_id === await p.evaluate(() => prog.stage), 'the student\'s stage is saved on the server profile (grade_id = selected stage)');
await p.fill('#aschat .cu-form textarea', 'ما هو المعالج؟'); await p.click('#aschat .cu-send');
const ans = await wait(p, () => { const r = [...document.querySelectorAll('#aschat .cu-row.ai')].pop(); return r && /إجابة من الكتاب/.test(r.textContent) && /ص 12/.test(r.textContent) && r.textContent; });
ok(ans && /ص 12/.test(ans), 'the answer is streamed from the server with its book citation (ص 12)');
const pre = M.log.find((x) => x.method === 'OPTIONS' && x.path.startsWith('/functions/v1/'));
ok(pre && pre.origin === `http://localhost:${WEB}`, 'the browser made a real CORS preflight and the function\'s CORS module allowed this origin');
const c1 = fnCalls(M)[0], body1 = c1 && JSON.parse(c1.body);
ok(c1 && /^Bearer [\w-]+\.[\w-]+\.[\w-]*$/.test(c1.authorization) && c1.apikey === PUB, 'function call: Authorization = the student\'s access token (JWT), apikey = publishable key');
ok(body1 && body1.stream === true && body1.grade_id === prof.grade_id && body1.conversation_id && body1.question === 'ما هو المعالج؟', 'function body: question + stage + the conversation id created for this chat');
const u1 = [...M.users.values()][0];
ok(M.db.ai_conversations.filter((c) => c.user_id === u1.id).length === 1 && M.db.ai_messages.length === 2, 'history: ONE conversation with both turns stored on the server (written by the function)');
ok(M.log.every((x) => !/sb_secret|service_role|ANTHROPIC|sk-ant/i.test(JSON.stringify(x))), 'no secret key and no model key ever leaves the browser');
await p.fill('#aschat .cu-form textarea', 'وما وظيفته؟'); await p.click('#aschat .cu-send');
await wait(p, () => [...document.querySelectorAll('#aschat .cu-row.ai')].length >= 2 && /وما وظيفته/.test([...document.querySelectorAll('#aschat .cu-row.ai')].pop().textContent));
const c2 = JSON.parse(fnCalls(M)[1].body);
ok(c2.conversation_id === body1.conversation_id && c2.history.length >= 2 && c2.history[0].content === 'ما هو المعالج؟', 'follow-up goes to the SAME conversation and carries the recent turns');

/* ---------------- 2) reload: the history comes back from the server ---------------- */
await p.reload(); await p.waitForTimeout(1200); await p.evaluate(() => { enterApp(); setTab('assistant'); });
const back = await wait(p, () => document.querySelectorAll('#aschat .cu-row').length >= 4 && document.querySelector('#aschat').textContent.includes('ما هو المعالج؟'));
ok(back, 'after a reload the conversation (4 messages) is read back from ai_conversations / ai_messages');
ok(await wait(p, () => /ص 12/.test(document.querySelector('#aschat').textContent)), 'stored citations are shown again after the reload');

/* ---------------- 3) the technical lab assistant: general knowledge + the open lab context ---------------- */
await p.evaluate(() => go({ v: 'm3d', id: 'system_unit' }));
ok(await wait(p, () => typeof live !== 'undefined' && live && live.viewer && live.viewer.ready, null, 60000), '3-D lab loads');
const part = await p.evaluate(() => { const c = live.context().componentsAtThisLevel[0]; live.select(c.id); return c.ar; });
await p.waitForTimeout(300); await p.click('#l3d-aibtn'); await p.waitForSelector('#l3d-aipanel textarea', { state: 'visible' });
await p.fill('#l3d-aipanel textarea', 'كيف يعمل هذا الجزء؟'); await p.click('#l3d-aipanel .cu-send');
const lab = await wait(p, (pt) => { const r = [...document.querySelectorAll('#l3d-aipanel .cu-row.ai')].pop(); return r && r.textContent.includes('المكوّن المحدد') && r.textContent; }, part, 60000); /* the chat draws once per frame: slow under software WebGL */
const lc = fnCalls(M).map((x) => JSON.parse(x.body)).find((x) => x.mode === 'lab');
ok(lab && lab.includes(part) && lc && lc.context && lc.context.selected && lc.context.selected.ar === part && lc.context.level && lc.context.level.title, 'lab question goes to mode «lab» with the selected part (' + part + ') and the level as context');
ok(M.db.ai_conversations.some((c) => c.mode === 'tech' && c.user_id === u1.id), 'the lab chat is its own conversation (mode tech), separate from the study chat');

/* ---------------- 4) summary: generated + stored by the server, with a «continue» round ---------------- */
const slug = 'microprocessors-g3';
await p.evaluate((s) => go({ v: 'sumview', id: s, sc: 'ch:0' }), slug);
const sm = await wait(p, () => document.querySelector('.smdone') && document.querySelector('#smout').textContent, null, 30000);
const scalls = fnCalls(M).map((x) => JSON.parse(x.body)).filter((x) => x.mode === 'summarize');
ok(sm && /ملخص من الخادم/.test(sm), 'summary produced by the server and shown');
ok(scalls.length === 2 && !scalls[0].state && scalls[1].state && scalls[1].state.step === 1 && scalls[0].subject_id === (await p.evaluate((s) => bySlug(s).id, slug)), 'a «continue» event is followed by a second request carrying the state (nothing redone)');
ok(M.db.book_summaries.length === 1 && M.db.book_summaries[0].user_id === u1.id, 'the summary is stored on the server under this student');
ok(await p.evaluate((s) => { const r = SUMS.find(s, 'ch:0'); return !!(r && r.server_id && /ملخص من الخادم/.test(r.body)); }, slug), 'this browser keeps a copy linked to the server row (history list)');

/* ---------------- 5) practice question from the book (mode quiz) ---------------- */
await p.evaluate((s) => { setTab('chals'); MQF.subject = bySlug(s).id; render(); }, slug); await p.waitForTimeout(500);
const hasGen = await p.$('#genbtn'); if (hasGen) { await p.evaluate(() => genAIChallenge()); }
const q = await wait(p, () => prog.ch.gen.length && prog.ch.gen[0], null, 10000);
ok(hasGen && q && q.origin === 'ai_verified' && q.source.page === 12 && /وحدة الحساب/.test(q.options[0]), 'AI practice question comes from the server, passes the local book check and keeps its source page');

/* ---------------- 5b) lesson companion + «question from this passage»: through the server, one conversation per lesson ---------------- */
const lid = await p.evaluate((s) => { const sb = bySlug(s); const l = C.lessons.find((x) => x.subjectId === sb.id && x.kind !== 'questions' && x.blocks.some((b) => /المعالج/.test(b.t))); go({ v: 'lesson', id: l.id }); return l.id; }, slug);
await p.waitForTimeout(600);
const nConv0 = M.db.ai_conversations.length;
const lsn = await p.evaluate(async () => { await askL('ما هو المعالج؟'); await askL('وما وظيفته؟'); return [...document.querySelectorAll('#chat .msg.ai')].map((e) => e.textContent); });
const lcalls = fnCalls(M).map((x) => JSON.parse(x.body)).filter((x) => !x.mode && Array.isArray(x.pages));
ok(lsn.length === 2 && lsn.every((t) => /إجابة من الكتاب/.test(t) && /ص 12/.test(t)), 'lesson companion answers from the server with the book page');
ok(lcalls.length === 2 && lcalls[0].subject_id === (await p.evaluate((s) => bySlug(s).id, slug)) && lcalls[1].conversation_id && M.db.ai_conversations.length === nConv0 + 1, 'lesson questions are pinned to the lesson\'s book + pages and kept in ONE conversation');
const qc = await p.evaluate(async () => { if (typeof aiCheck !== 'function' || !document.querySelector('#aicheck')) return 'no-box'; await aiCheck(); return document.querySelector('#aicheck').textContent; });
ok(/وحدة الحساب والمنطق/.test(qc) && /لم يراجعه معلّم/.test(qc), '«question from this passage» is written by the server and labelled as generated');

/* ---------------- 6) an expired session is refreshed, not lost ---------------- */
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('complab_auth_v1')); s.expires_at = 1; localStorage.setItem('complab_auth_v1', JSON.stringify(s)); });
const nRef0 = M.log.filter((x) => /grant_type=refresh_token/.test(x.path)).length;
await p.reload(); await p.waitForTimeout(1200);
await p.evaluate(() => { enterApp(); setTab('assistant'); });
ok(await wait(p, () => document.querySelectorAll('#aschat .cu-row').length >= 2), 'expired token: the chat still opens with its history (the latest study conversation)');
ok(M.log.filter((x) => /grant_type=refresh_token/.test(x.path)).length > nRef0 && await p.evaluate(() => Remote.signedIn()), 'the session was renewed with the refresh token');

/* ---------------- 7) another student sees none of it ---------------- */
await p.evaluate(() => rmOut()); await p.waitForTimeout(400);
ok(await p.evaluate(() => !Remote.signedIn() && !localStorage.getItem('complab_auth_v1')), 'sign-out clears the session from the browser');
await p.evaluate(() => { setTab('assistant'); rmOpen('up'); }); await p.fill('#rm_email', 'student2@test.local'); await p.fill('#rm_pw', 'secret456'); await p.fill('#rm_pw2', 'secret456'); await p.click('#rm_go');
const s2in = await wait(p, () => Remote.signedIn() && document.querySelector('#aschat .cu-form textarea'), null, 45000);
if (!s2in) console.log('DIAG student2 sign-up:', await p.evaluate(() => ({ signedIn: Remote.signedIn(), msg: (document.querySelector('#rm_msg') || {}).textContent, sheet: !!document.querySelector('#rm_back'), v: cur.v })), JSON.stringify(M.log.slice(-4).map((x) => x.method + ' ' + x.path.slice(0, 50))));
ok(!!s2in, 'student 2 signs up and reaches the assistant');
await p.waitForTimeout(800);
ok(await p.evaluate(() => document.querySelectorAll('#aschat .cu-row').length === 0), 'student 2 starts with an empty chat (student 1\'s history is not visible)');
ok(await p.evaluate(async () => (await Remote.chatStore().list('study')).length === 0 && (await Remote.chatStore().list('lab')).length === 0), 'student 2 lists 0 conversations (RLS)');
ok(await p.evaluate(() => SUMS.list().length === 0), 'student 2 does not see student 1\'s saved summaries in this browser');
console.log(logs.join('\n') || 'no page errors (part 1)'); const errs1 = logs.length; await ctx.close();

/* ---------------- 8) a server that does not allow this origin: honest failure, no crash ---------------- */
({ ctx, p, logs } = await page(cfg(`http://localhost:${API2}`, PUB)));
await p.evaluate(async () => { localStorage.clear(); prog.stage = C.grades[0].id; save(); enterApp(); });
const blocked = await p.evaluate(async () => { try { await Remote.signUp('s3@test.local', 'secret789'); } catch (e) {} try { await Remote.ask({ question: 'x' }); return 'no error'; } catch (e) { return e.code + ':' + e.message; } });
ok(/signed_out|network/.test(blocked), 'origin not in ALLOWED_ORIGINS: the function is blocked by the browser and the app reports it (' + blocked + ')');
const pre2 = M2.log.find((x) => x.method === 'OPTIONS' && x.path.startsWith('/functions/v1/'));
ok(!pre2 || !M2.log.some((x) => x.method === 'POST' && x.path.startsWith('/functions/v1/')), 'no assistant request got through from a foreign origin');
await ctx.close();

/* ---------------- 9) a secret key in config.js is refused ---------------- */
({ ctx, p, logs } = await page(cfg(`http://localhost:${API}`, 'sb_secret_SHOULD_NEVER_BE_HERE_123456')));
const sec = await p.evaluate(() => ({ on: Remote.on, problem: Remote.problem() }));
ok(!sec.on && /سري/.test(sec.problem || ''), 'config.js with a SECRET key: the assistant refuses to run (' + sec.problem + ')');
await ctx.close();

/* ---------------- 10) what is shipped: no secret anywhere in the PWA folder ---------------- */
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const textFiles = walk(PWA).filter((f) => /\.(html|js|json|webmanifest|txt|md)$/.test(f) && !/\.b64\.txt$/.test(f));
const hits = textFiles.filter((f) => /sb_secret_[A-Za-z0-9]|sk-ant-[A-Za-z0-9]|"role"\s*:\s*"service_role"|SUPABASE_SERVICE_ROLE_KEY\s*=|ANTHROPIC_API_KEY\s*=\s*\S/.test(fs.readFileSync(f, 'utf8')));
ok(hits.length === 0, `no secret key / model key in any of the ${textFiles.length} shipped text files ${hits.join(', ')}`);
const shipped = fs.readFileSync(path.join(PWA, 'config.js'), 'utf8');
ok(/sb_publishable_h5ttPcMukpSHz5L7I44vkg_1gzVoYy4/.test(shipped) && /gytwdfpanucmpyiqnpkl\.supabase\.co/.test(shipped), 'shipped config.js carries the project URL and the publishable key');

await b.close(); await M.close(); await M2.close(); stat.close();
console.log(fails || errs1 ? `FAILED ${fails} (page errors: ${errs1})` : 'ALL PASS'); process.exit(fails || errs1 ? 1 : 0);
