/* A LOCAL stand-in for the Supabase project, used only by the tests (srv1.mjs). It is NOT the real server and never talks to one.
   It reproduces the contract the web client depends on, strictly:
   - Auth (email + password, refresh, logout): /auth/v1/*   — requests must carry apikey = the publishable key and NO Authorization with a key
   - Data API: /rest/v1/{ai_conversations, ai_messages, profiles, book_summaries}  — RLS: a student only ever sees / changes own rows
   - the Edge Function /functions/v1/study-assistant, wrapped in the REAL CORS module of the function (supabase/functions/study-assistant/http_edge.js),
     with the SSE events of the real function ({t:meta|text|progress|continue|done|error}) and its saveTurn behaviour.
   Every request is logged so the tests can check what the browser actually sent. */
import http from 'node:http';
import { withCors, bearerToken } from '../../../supabase/functions/study-assistant/http_edge.js';

export function startMock({ port, publishable, allowedOrigins, tokenTtl = 3600 }) {
  const log = [], users = new Map(), tokens = new Map(), refresh = new Map();
  const db = { ai_conversations: [], ai_messages: [], profiles: [], book_summaries: [], student_state: [], student_progress: [] }; const recovered = [];
  const now = () => new Date().toISOString(); let seq = 1; const id = () => '00000000-0000-4000-8000-' + String(seq++).padStart(12, '0');
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const issue = (u) => { const exp = Math.floor(Date.now() / 1000) + tokenTtl; const at = b64({ alg: 'HS256' }) + '.' + b64({ sub: u.id, role: 'authenticated', exp, n: seq++ }) + '.sig'; const rt = 'rt_' + seq++;
    tokens.set(at, { uid: u.id, exp }); refresh.set(rt, u.id); return { access_token: at, refresh_token: rt, expires_in: tokenTtl, expires_at: exp, token_type: 'bearer', user: { id: u.id, email: u.email } }; };
  const who = (h) => { const t = bearerToken(h); const r = t && tokens.get(t); return r && r.exp > Date.now() / 1000 ? r.uid : null; };
  const send = (res, code, body, hdr = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...hdr }); res.end(body == null ? '' : JSON.stringify(body)); };
  const readBody = (req) => new Promise((ok) => { let s = ''; req.on('data', (c) => s += c); req.on('end', () => ok(s)); });
  const restCors = (req) => ({ 'access-control-allow-origin': req.headers.origin || '*', 'access-control-allow-headers': 'authorization, apikey, content-type, prefer, x-client-info', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'access-control-expose-headers': 'content-range' });

  /* ---------- the Edge Function (mock answers, real CORS + auth rules) ---------- */
  const sse = (events, gap = 30) => new Response(new ReadableStream({ async start(c) { for (const e of events) { c.enqueue(new TextEncoder().encode('data: ' + JSON.stringify(e) + '\n\n')); await new Promise((r) => setTimeout(r, gap)); } c.close(); } }), { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
  const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
  const saveTurn = (uid, conv, mode, q, a, citations, meta) => {
    if (conv && !db.ai_conversations.some((c) => c.id === conv && c.user_id === uid)) conv = null; // RLS: another student's id is not usable
    if (!conv) { conv = id(); db.ai_conversations.push({ id: conv, user_id: uid, mode, title: q.slice(0, 60), scope: null, updated_at: now() }); }
    db.ai_messages.push({ id: id(), conversation_id: conv, role: 'user', body: q, citations: [], meta: {}, created_at: now() });
    db.ai_messages.push({ id: id(), conversation_id: conv, role: 'assistant', body: a, citations, meta, created_at: new Date(Date.now() + 1).toISOString() });
    db.ai_conversations.find((c) => c.id === conv).updated_at = now(); return conv; };
  const fn = withCors(async (req) => {
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    const uid = who(req.headers.get('authorization'));
    if (!uid) return json({ error: 'Unauthorized' }, 401);
    if (req.headers.get('apikey') !== publishable) return json({ error: 'bad apikey' }, 401);
    const p = await req.json();
    if (p.mode === 'lab') {
      const sel = p.context && p.context.selected && (p.context.selected.ar || p.context.selected.en);
      const a = `المكوّن المحدد: ${sel || 'لا شيء'}. هذا شرح تقني عام عن «${p.question}» من المعرفة العامة (ليس من الكتاب).`;
      const conv = saveTurn(uid, p.conversation_id, 'tech', p.question, a, [], { basis: 'general' });
      return sse([{ t: 'meta', basis: 'general', label: null }, { t: 'text', text: a.slice(0, 20) }, { t: 'text', text: a }, { t: 'done', status: 'answered', mode: 'lab', basis: 'general', answer: a, citations: [], conversation_id: conv }]);
    }
    if (p.mode === 'quiz') {
      const passage = 'المعالج هو الجزء المسؤول عن تنفيذ التعليمات داخل الحاسوب، ويتكون من وحدة الحساب والمنطق ووحدة السيطرة والمسجلات. تقوم وحدة الحساب والمنطق بإجراء العمليات الحسابية مثل الجمع والطرح والعمليات المنطقية مثل المقارنة، بينما تنظم وحدة السيطرة تدفق البيانات بين أجزاء الحاسوب المختلفة وتحدد توقيت كل عملية.';
      return json({ status: 'ok', mode: 'quiz', item: { stem: 'ما الوحدة التي تجري العمليات الحسابية في المعالج؟', options: ['وحدة الحساب والمنطق', 'وحدة السيطرة', 'المسجلات', 'الذاكرة الرئيسية'], answer: 0, explanation: 'لأنها تجري الجمع والطرح.', quote: 'تقوم وحدة الحساب والمنطق بإجراء العمليات الحسابية مثل الجمع والطرح' }, passage: { text: passage, page: 12, book: 'المعالجات الدقيقة', chapter: null } });
    }
    if (p.mode === 'summarize') {
      if (!p.subject_id) return json({ error: 'subject_id is required for summarize' }, 400);
      const scope = p.page_from ? `pg:${p.page_from}-${p.page_to}` : `ch:${p.chapter_index}`;
      if (!p.state) return sse([{ t: 'meta', basis: 'book' }, { t: 'progress', phase: 'map', done: 0, total: 2 }, { t: 'progress', phase: 'map', done: 1, total: 2 }, { t: 'continue', state: { step: 1, scope }, chunks: 2 }]);
      const body = '## الفكرة الرئيسية\nملخص من الخادم للنطاق ' + scope + '.\n\n## أهم المحاور\n- المحور الأول من الكتاب';
      let row = db.book_summaries.find((r) => r.user_id === uid && r.subject_id === p.subject_id && r.scope_key === scope);
      if (!row) { row = { id: id(), user_id: uid, subject_id: p.subject_id, scope_key: scope, created_at: now() }; db.book_summaries.push(row); }
      Object.assign(row, { chapter_index: p.chapter_index ?? 0, chapter_title: 'الفصل', title: 'ملخص ' + scope, page_from: p.page_from ?? null, page_to: p.page_to ?? null, body, meta: { chunks: 2, chars: 3000, label: 'الفصل', warnings: [] }, book_title: 'كتاب', subject_name: 'مادة', updated_at: now() });
      return sse([{ t: 'progress', phase: 'map', done: 2, total: 2 }, { t: 'progress', phase: 'write', done: 0, total: 1 }, { t: 'text', text: body.slice(0, 30) }, { t: 'text', text: body }, { t: 'progress', phase: 'save', done: 1, total: 1 }, { t: 'done', status: 'answered', mode: 'summarize', cached: false, answer: body, title: row.title, chapter_title: row.chapter_title, page_from: row.page_from, page_to: row.page_to, meta: row.meta, summary_id: row.id }]);
    }
    if (!p.question) return json({ error: 'Question must be 1–1000 characters' }, 400);
    const prof = db.profiles.find((x) => x.id === uid);
    if (prof && p.grade_id && prof.grade_id && p.grade_id !== prof.grade_id) return json({ error: 'This stage is not yours' }, 403);
    const a = `إجابة من الكتاب عن «${p.question}»: المعالج ينفّذ التعليمات.`;
    const cit = [{ book: 'المعالجات الدقيقة', chapter: 'الفصل الأول', section: null, pages: '12' }];
    const conv = saveTurn(uid, p.conversation_id, 'study', p.question, a, cit, { basis: 'book', label: null });
    return sse([{ t: 'meta', basis: 'book', label: null }, { t: 'text', text: a.slice(0, 15) }, { t: 'text', text: a }, { t: 'done', status: 'answered', basis: 'book', label: null, answer: a, citations: cit, conversation_id: conv, mode: 'academic' }]);
  }, (k) => ({ ALLOWED_ORIGINS: allowedOrigins })[k]);

  /* ---------- PostgREST subset ---------- */
  function rest(method, table, q, body, uid, prefer) {
    if (!(table in db)) return [404, { message: 'unknown table' }];
    const own = table === 'ai_messages' ? (r) => db.ai_conversations.some((c) => c.id === r.conversation_id && c.user_id === uid) : table === 'profiles' ? (r) => r.id === uid : (r) => r.user_id === uid;
    const filters = [...q.entries()].filter(([k]) => !['select', 'order', 'limit', 'on_conflict'].includes(k));
    const match = (r) => own(r) && filters.every(([k, v]) => v.startsWith('eq.') ? String(r[k]) === v.slice(3) : true);
    if (method === 'GET') {
      let rows = db[table].filter(match);
      const ord = q.get('order'); if (ord) { const [c, d] = ord.split('.'); rows.sort((a, b) => (a[c] < b[c] ? -1 : 1) * (d === 'desc' ? -1 : 1)); }
      if (q.get('limit')) rows = rows.slice(0, +q.get('limit'));
      const sel = q.get('select') || '*';
      return [200, rows.map((r) => { const o = {}; for (const c of sel.split(',')) { if (c === 'ai_messages(count)') o.ai_messages = [{ count: db.ai_messages.filter((m) => m.conversation_id === r.id).length }]; else if (c === '*') Object.assign(o, r); else o[c] = r[c]; } delete o.user_id; return o; })];
    }
    if (method === 'POST') {
      const rows = Array.isArray(body) ? body : [body];
      if (table === 'profiles') { for (const r of rows) { if (r.id !== uid) return [403, { message: 'new row violates row-level security policy' }]; const ex = db.profiles.find((x) => x.id === r.id); if (ex) { if (!/merge-duplicates/.test(prefer || '')) return [409, { message: 'duplicate' }]; Object.assign(ex, r); } else db.profiles.push({ ...r }); } return [201, null]; }
      if (table === 'student_state' || table === 'student_progress') {
        if (!/merge-duplicates/.test(prefer || '')) return [409, { message: 'duplicate' }];
        const keys = table === 'student_state' ? ['user_id'] : ['user_id', 'lesson_id'];
        for (const r of rows) { if (r.user_id !== uid) return [403, { message: 'new row violates row-level security policy' }]; const ex = db[table].find((x) => keys.every((k) => x[k] === r[k])); if (ex) Object.assign(ex, r); else db[table].push({ ...r }); }
        return [201, null]; }
      if (table !== 'ai_conversations') return [403, { message: 'permission denied for table ' + table }];
      const out = rows.map((r) => { if (r.user_id !== uid) return null; const n = { id: id(), updated_at: now(), ...r }; db.ai_conversations.push(n); return n; });
      if (out.includes(null)) return [403, { message: 'new row violates row-level security policy' }];
      return [201, out];
    }
    if (method === 'PATCH') { db[table].filter(match).forEach((r) => Object.assign(r, body)); return [204, null]; }
    if (method === 'DELETE') { const del = db[table].filter(match); db[table] = db[table].filter((r) => !del.includes(r)); if (table === 'ai_conversations') db.ai_messages = db.ai_messages.filter((m) => !del.some((c) => c.id === m.conversation_id)); return [204, null]; }
    return [405, null];
  }

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'); const raw = await readBody(req);
    log.push({ method: req.method, path: u.pathname + u.search, origin: req.headers.origin || null, apikey: req.headers.apikey || null, authorization: req.headers.authorization || null, body: raw });
    if (u.pathname.startsWith('/functions/v1/study-assistant')) {
      const r = await fn(new Request('http://x' + req.url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : raw }));
      const h = {}; r.headers.forEach((v, k) => h[k] = v); res.writeHead(r.status, h);
      if (r.body) { const rd = r.body.getReader(); for (;;) { const { value, done } = await rd.read(); if (done) break; res.write(value); } } res.end(); return;
    }
    const ch = restCors(req);
    if (req.method === 'OPTIONS') return send(res, 204, null, ch);
    if (req.headers.apikey !== publishable) return send(res, 401, { message: 'No API key found in request' }, ch);
    if (/^Bearer sb_/i.test(req.headers.authorization || '')) return send(res, 401, { message: 'Invalid JWT (an API key was sent as a bearer token)' }, ch);
    const j = raw ? JSON.parse(raw) : null;
    if (u.pathname.startsWith('/auth/v1/')) {
      const ep = u.pathname.slice(9);
      if (ep === 'signup') { if ([...users.values()].some((x) => x.email === j.email)) return send(res, 422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' }, ch); if ((j.password || '').length < 6) return send(res, 422, { error_code: 'weak_password', msg: 'weak' }, ch); const nu = { id: id(), email: j.email, pw: j.password }; users.set(nu.id, nu); return send(res, 200, issue(nu), ch); }
      if (ep === 'token') { const g = u.searchParams.get('grant_type');
        if (g === 'password') { const x = [...users.values()].find((y) => y.email === j.email && y.pw === j.password); return x ? send(res, 200, issue(x), ch) : send(res, 400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, ch); }
        if (g === 'refresh_token') { const x = refresh.get(j.refresh_token); if (!x) return send(res, 400, { error_code: 'refresh_token_not_found' }, ch); refresh.delete(j.refresh_token); return send(res, 200, issue(users.get(x)), ch); } }
      if (ep === 'user') { const uid2 = who(req.headers.authorization); if (!uid2) return send(res, 401, { msg: 'invalid JWT' }, ch); const x = users.get(uid2); if (req.method === 'PUT') { if ((j.password || '').length < 6) return send(res, 422, { error_code: 'weak_password' }, ch); x.pw = j.password; } return send(res, 200, { id: x.id, email: x.email }, ch); }
      if (ep === 'recover') { recovered.push({ email: j.email, redirect: u.searchParams.get('redirect_to') }); return send(res, 200, {}, ch); }
      if (ep === 'logout') { const t = bearerToken(req.headers.authorization); tokens.delete(t); return send(res, 204, null, ch); }
      return send(res, 404, { msg: 'not found' }, ch);
    }
    if (u.pathname.startsWith('/rest/v1/')) {
      const uid = who(req.headers.authorization); if (!uid) return send(res, 401, { message: 'JWT expired' }, ch);
      const [code, out] = rest(req.method, u.pathname.slice(9), u.searchParams, j, uid, req.headers.prefer);
      return send(res, code, /return=minimal/.test(req.headers.prefer || '') ? null : out, ch);
    }
    send(res, 404, { message: 'not found' }, ch);
  });
  return new Promise((ok) => server.listen(port, () => ok({ server, log, db, users, tokens, recovered, issueFor: (email) => issue([...users.values()].find((x) => x.email === email)), close: () => new Promise((z) => { server.closeAllConnections?.(); server.close(z); }) })));
}
