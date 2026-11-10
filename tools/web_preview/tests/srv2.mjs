/* v19: account e-mail links (confirm sign-up, reset password, expired link) + student progress across devices.
   Phone-sized Chromium (400×800) against the LOCAL mock of the Supabase project (mock_supabase.mjs). The real project is never contacted.
   run: node tools/web_preview/tests/srv2.mjs   (after build3.py + build_pwa.py) */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { startMock } from './mock_supabase.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const PWA = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../out/pwa');
const WEB = 8795, API = 8796, PUB = 'sb_publishable_TESTONLY_0123456789abcdef';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.txt': 'text/plain', '.webp': 'image/webp' };
const CONF = `window.COMPLAB_CONFIG={supabaseUrl:"http://localhost:${API}",supabasePublishableKey:${JSON.stringify(PUB)},assistantFunction:"study-assistant"};`;
const stat = http.createServer((q, r) => { let f = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (f === '/') f = '/index.html'; if (f === '/config.js') { r.writeHead(200, { 'content-type': 'application/javascript' }); return r.end(CONF); } const p = path.join(PWA, f); if (!p.startsWith(PWA) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise((z) => stat.listen(WEB, z));
const M = await startMock({ port: API, publishable: PUB, allowedOrigins: `http://localhost:${WEB}` });
const b = await chromium.launch();
const errs = [];
async function device(hash = '') {
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'ar', serviceWorkers: 'block' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${WEB}/${hash}`); await p.waitForTimeout(1500); return { ctx, p };
}
const wait = async (p, fn, arg, ms = 10000) => { const t0 = Date.now(); for (;;) { const v = await p.evaluate(fn, arg).catch(() => null); if (v) return v; if (Date.now() - t0 > ms) return null; await p.waitForTimeout(150); } };
const toastText = (p) => p.evaluate(() => [...document.querySelectorAll('.toast, #toast, [class*=toast]')].map((e) => e.textContent).join(' | '));

/* ---------- 1) device A: sign up, make progress, it is saved on the server ---------- */
const L = await (async () => { const { ctx, p } = await device(); const ids = await p.evaluate(() => C.lessons.filter((l) => l.kind !== 'questions').slice(0, 3).map((l) => l.id)); await ctx.close(); return ids; })();
let { ctx, p } = await device();
await p.evaluate(() => { localStorage.clear(); prog.stage = C.grades[0].id; save(); enterApp(); });
await p.evaluate(() => Remote.signUp('prog@test.local', 'secret123'));
await wait(p, () => Remote.signedIn());
await p.evaluate((L) => { prog.xp = 55; prog.lessons[L[0]] = 100; prog.lessons[L[1]] = 40; prog.ach.first = 1; prog.mis.m1 = 1; prog.ch = prog.ch || { done: {}, hist: [], gen: [] }; prog.ch.done.q1 = { tries: 2, ok: true, last: 5 }; save(); }, L);
await p.waitForTimeout(800); await p.evaluate(() => Remote.pushProgress(true)); await p.waitForTimeout(300);
const uA = [...M.users.values()].find((u) => u.email === 'prog@test.local');
const st = M.db.student_state.find((r) => r.user_id === uA.id), sp = M.db.student_progress.filter((r) => r.user_id === uA.id);
ok(st && st.state.xp === 55 && st.state.ach.first === 1 && st.state.ch.done.q1.ok, 'progress snapshot (XP, achievements, challenges) saved to student_state');
ok(sp.length === 2 && sp.find((r) => r.lesson_id === L[0]).completion_percent === 100, 'lesson progress saved to student_progress (the same rows the Flutter app uses)');
ok(!M.log.some((x) => /^Bearer sb_/.test(x.authorization || '')), 'no request ever sends the publishable key as a bearer token');
await ctx.close();

/* ---------- 2) device B (another phone): its own local progress is MERGED with the account, nothing lost ---------- */
({ ctx, p } = await device());
await p.evaluate((L) => { localStorage.clear(); prog.stage = C.grades[0].id; prog.xp = 12; prog.lessons[L[1]] = 90; prog.lessons[L[2]] = 30; prog.ach.other = 1; prog.ch = { done: { q1: { tries: 1, ok: false, last: 9 }, q2: { tries: 1, ok: true, last: 9 } }, hist: [], gen: [] }; save(); enterApp(); }, L);
await p.evaluate(() => Remote.signIn('prog@test.local', 'secret123'));
const merged = await wait(p, (L) => prog.xp === 55 && prog.lessons[L[0]] === 100 && prog.lessons[L[1]] === 90 && prog.lessons[L[2]] === 30 && prog.ach.first && prog.ach.other && prog.ch.done.q1.ok && prog.ch.done.q1.tries === 2 && prog.ch.done.q2.ok && prog, L);
ok(!!merged, 'sign-in on a second device merges: lessons = max of both, achievements and challenges = union, XP = max');
await p.waitForTimeout(500);
const st2 = M.db.student_state.find((r) => r.user_id === uA.id);
ok(st2.state.ach.other === 1 && st2.state.lessons[L[2]] === 30 && M.db.student_progress.filter((r) => r.user_id === uA.id).length === 3, 'the merged progress is written back to the account');
await p.evaluate(() => rmOut()); await p.waitForTimeout(300);
ok(await p.evaluate((L) => prog.lessons[L[0]] === 100, L), 'signing out keeps the progress on this device');
await ctx.close();

/* ---------- 3) link in the confirmation e-mail: signs the student in, hash removed ---------- */
await (async () => { const { ctx, p } = await device(); await p.evaluate(() => Remote.signUp('confirm@test.local', 'secret123')); await ctx.close(); })();
const s1 = M.issueFor('confirm@test.local');
({ ctx, p } = await device(`#access_token=${s1.access_token}&expires_at=${s1.expires_at}&expires_in=3600&refresh_token=${s1.refresh_token}&token_type=bearer&type=signup`));
ok(await wait(p, () => Remote.signedIn() && Remote.user().email === 'confirm@test.local'), 'opening the confirmation link signs the student in');
ok(await p.evaluate(() => !location.hash), 'the tokens are removed from the address bar at once');
ok(/تم تأكيد بريدك/.test(await toastText(p)), 'the student is told the e-mail is confirmed');
await ctx.close();

/* ---------- 4) «forgot password»: the request carries the page as redirect ---------- */
({ ctx, p } = await device());
await p.evaluate(() => { localStorage.clear(); prog.stage = C.grades[0].id; save(); enterApp(); rmOpen('in'); });
await p.click('.rmlink'); await p.waitForSelector('#rm_email'); ok(!(await p.$('#rm_pw')), 'the reset form asks for the e-mail only');
await p.fill('#rm_email', 'confirm@test.local'); await p.click('#rm_go');
ok(await wait(p, () => /رابط الاستعادة/.test((document.querySelector('#rm_msg') || {}).textContent || '')), 'the student is told a reset link was sent');
ok(M.recovered.length === 1 && M.recovered[0].redirect === `http://localhost:${WEB}/`, 'recover request sent with redirect_to = this site');
await ctx.close();

/* ---------- 5) the reset link opens «new password», which then works ---------- */
const s2 = M.issueFor('confirm@test.local');
({ ctx, p } = await device(`#access_token=${s2.access_token}&expires_in=3600&refresh_token=${s2.refresh_token}&token_type=bearer&type=recovery`));
ok(await wait(p, () => document.querySelector('#rm_back #rm_pw2') && /كلمة مرور جديدة/.test(document.querySelector('#rm_t').textContent)), 'the reset link opens the «new password» sheet');
await p.fill('#rm_pw', 'newpass99'); await p.fill('#rm_pw2', 'different'); await p.click('#rm_go');
ok(await wait(p, () => /غير متطابقتين/.test(document.querySelector('#rm_msg').textContent)), 'mismatched passwords are refused before anything is sent');
await p.fill('#rm_pw2', 'newpass99'); await p.click('#rm_go');
ok(await wait(p, () => !document.querySelector('#rm_back')), 'new password saved');
await p.evaluate(() => Remote.signOut());
ok(await p.evaluate(async () => { try { await Remote.signIn('confirm@test.local', 'newpass99'); return true; } catch (e) { return false; } }), 'the new password signs in');
ok(await p.evaluate(async () => { await Remote.signOut(); try { await Remote.signIn('confirm@test.local', 'secret123'); return false; } catch (e) { return /غير صحيحة/.test(e.message); } }), 'the old password no longer works (Arabic error shown)');
await ctx.close();

/* ---------- 6) an expired link: an honest message, no crash, not signed in ---------- */
({ ctx, p } = await device('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'));
ok(await wait(p, async () => true) && /انتهت صلاحية الرابط/.test(await toastText(p)) && await p.evaluate(() => !Remote.signedIn() && !location.hash), 'expired link: «انتهت صلاحية الرابط…», not signed in, hash removed');
await ctx.close();

ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
await b.close(); await M.close(); stat.close();
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
