// Two independent assistants behind one endpoint (request field `mode`):
//  - "academic" (default): answers ONLY from the student's selected books, with book / chapter / page citations (grounded pipeline, abstains otherwise).
//  - "lab": the technical lab assistant (hardware / electronics) — answers from general technical knowledge, NOT tied to the books, no citations, separate history.
// They share nothing but the query-understanding step (dialect / spelling normalisation).
// Secrets (supabase secrets set ...): ANTHROPIC_API_KEY (required for answers), ASSISTANT_MODEL (optional).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { BookInfo } from "./grounding.ts";
import { parsePageRequest, rangeChapter, printedBounds } from "./pagerange.js";
import { bearerToken, projectKeys, withCors } from "./http_edge.js";
import { cleanItem, parseQuiz, quizPassages, quizPrompt, validateQuiz, type QuizItem } from "./quiz.ts";
import { answerFlow, chapters, cleanState, outlineFromPrinted, summarizeChapter, ALLOWED_DOMAINS, buildLabMessages, firstName, Index, personaLine, resolveFollowUp, sanitizeHistory, sanitizeLabContext, sanitizeLabCtx, shouldUseName, smallTalk, understand, type Chunk, type Turn, type WebResult } from "./grounding.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });
type Admin = ReturnType<typeof createClient>;
// ---- caches (per warm instance): the book index is built once per subject and reused by every question; the student's first name is looked up once ----
const cache = new Map<string, { idx: Index; at: number }>();
const TTL_MS = 30 * 60 * 1000;
const nameCache = new Map<string, { name: string | null; at: number }>();
const stageCache = new Map<string, { subjects: { id: string; name: string }[]; at: number }>();
const subjCache = new Map<string, { row: { id: string; grade_id: string; is_active: boolean; name: string } | null; sibs: { id: string; name: string }[]; at: number }>();

/** Chunks of one subject. Source 1: the uploaded books (`book_pages`: one passage per page, chapter titles from `book_outline`). Source 2: the older `document_chunks`. */
const catCache = new Map<string, { cat: BookInfo[]; at: number }>();
/** The catalogue of the stage's books (title, page count, chapter titles) — answers questions about the books themselves; loaded only when such a question is asked. */
async function loadCatalog(admin: Admin, subjects: { id: string; name: string }[]): Promise<BookInfo[]> {
  const key = subjects.map((s) => s.id).sort().join(",");
  const hit = catCache.get(key); if (hit && Date.now() - hit.at < TTL_MS) return hit.cat;
  const out: BookInfo[] = [];
  for (const sj of subjects) {
    const { data: bks } = await admin.from("books").select("id,title").eq("subject_id", sj.id).eq("is_active", true).order("created_at");
    for (const b of bks ?? []) {
      const { data: ol } = await admin.from("book_outline").select("title").eq("book_id", b.id).eq("level", 1).order("sort_order");
      const { count } = await admin.from("book_pages").select("id", { count: "exact", head: true }).eq("book_id", b.id);
      out.push({ title: b.title, subject: sj.name, pages: count ?? undefined, chapters: (ol ?? []).map((o: { title: string }) => o.title) });
    }
  }
  catCache.set(key, { cat: out, at: Date.now() }); return out;
}
async function loadIndex(admin: Admin, subjectId: string): Promise<Index> {
  const hit = cache.get(subjectId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.idx;
  const chunks: Chunk[] = [];
  const { data: books } = await admin.from("books").select("id,title").eq("subject_id", subjectId).eq("is_active", true);
  for (const b of books ?? []) {
    const { data: ol } = await admin.from("book_outline").select("level,title,page_start").eq("book_id", b.id).order("page_start");
    const outline = (ol ?? []) as { level: number; title: string; page_start: number }[];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from("book_pages").select("page_no,body").eq("book_id", b.id).order("page_no").range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const r of data ?? []) {
        const body = String(r.body ?? "").trim(); if (body.length < 40) continue;
        let ch: string | null = null, sec: string | null = null;
        for (const o of outline) { if (o.page_start > r.page_no) break; if (o.level === 1) { ch = o.title; sec = null; } else sec = o.title; }
        for (let i = 0; i < body.length; i += 1400) chunks.push({ id: `${b.id}:${r.page_no}:${i}`, text: body.slice(i, i + 1400), pageStart: r.page_no, pageEnd: r.page_no, bookTitle: b.title, chapterTitle: ch, chapterNumber: null, sectionTitle: sec });
      }
      if (!data || data.length < 1000) break;
    }
  }
  if (!chunks.length) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from("document_chunks")
        .select("id,chunk_text,page_start,page_end,section_title,metadata,books(title),chapters(title,chapter_number)")
        .eq("subject_id", subjectId).order("chunk_index").range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const r of data ?? []) {
        if ((r.metadata as { kind?: string } | null)?.kind === "questions") continue; // question lists are not answer sources
        const book = r.books as unknown as { title: string } | null;
        const ch = r.chapters as unknown as { title: string; chapter_number: number } | null;
        chunks.push({ id: r.id, text: r.chunk_text, pageStart: r.page_start, pageEnd: r.page_end, bookTitle: book?.title ?? "", chapterTitle: ch?.title ?? null, chapterNumber: ch?.chapter_number ?? null, sectionTitle: r.section_title });
      }
      if (!data || data.length < 1000) break;
    }
  }
  const idx = new Index(chunks);
  cache.set(subjectId, { idx, at: Date.now() });
  return idx;
}

/** One model call with streaming. A network error / 429 / 5xx before the first byte is retried once; a hard timeout stops a hung request. */
async function askModel(system: string, user: string | { role: string; content: string }[], maxTokens = 900, onText?: (whole: string) => void, timeoutMs = 60000): Promise<string> {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("not_configured");
  const body = JSON.stringify({ model: Deno.env.get("ASSISTANT_MODEL") ?? "claude-sonnet-5-5", max_tokens: maxTokens, temperature: 0.3, stream: true, system, messages: typeof user === "string" ? [{ role: "user", content: user }] : user });
  let r: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body, signal: AbortSignal.timeout(timeoutMs) });
      if (r.ok) break;
      if (r.status !== 429 && r.status < 500) throw new Error(`model_http_${r.status}`);
    } catch (e) { if ((e as Error).message.startsWith("model_http_") || attempt === 1) throw e; }
    await new Promise((res) => setTimeout(res, 600));
  }
  if (!r || !r.ok || !r.body) throw new Error(`model_http_${r?.status ?? 0}`);
  const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "", full = "";
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const ev = buf.slice(0, i); buf = buf.slice(i + 2);
      const line = ev.split("\n").find((l) => l.startsWith("data:")); if (!line) continue;
      try { const j = JSON.parse(line.slice(5)); if (j.type === "content_block_delta" && j.delta?.text) { full += j.delta.text; onText?.(full); } else if (j.type === "error") throw new Error("model_stream_error"); } catch (e) { if ((e as Error).message === "model_stream_error") throw e; }
    }
  }
  return full;
}

/** External search (only when the books have nothing). Needs TAVILY_API_KEY (preferred) or BRAVE_API_KEY; without either the answer falls back to labelled general knowledge. */
async function webSearch(q: string): Promise<WebResult[]> {
  try {
    const tav = Deno.env.get("TAVILY_API_KEY"), brave = Deno.env.get("BRAVE_API_KEY");
    if (tav) {
      const r = await fetch("https://api.tavily.com/search", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tav}` }, body: JSON.stringify({ query: q, max_results: 8, search_depth: "basic", include_domains: ALLOWED_DOMAINS }) });
      if (!r.ok) return [];
      const j = await r.json(); return (j.results ?? []).map((x: { title?: string; url?: string; content?: string }) => ({ title: x.title ?? "", url: x.url ?? "", snippet: x.content ?? "" }));
    }
    if (brave) {
      const r = await fetch("https://api.search.brave.com/res/v1/web/search?count=12&q=" + encodeURIComponent(q), { headers: { "x-subscription-token": brave, accept: "application/json" } });
      if (!r.ok) return [];
      const j = await r.json(); return (j.web?.results ?? []).map((x: { title?: string; url?: string; description?: string }) => ({ title: x.title ?? "", url: x.url ?? "", snippet: x.description ?? "" }));
    }
  } catch (_) { /* search is best-effort */ }
  return [];
}
/** History: the app already holds the conversation, so it sends the last turns and no database read is needed. Only when it sends none (older clients) the last 6 stored messages are read. */
async function recentTurns(userClient: Admin, conv: string | undefined, fallback: unknown): Promise<Turn[]> {
  const sent = sanitizeHistory(fallback, 6);
  if (sent.length || !conv) return sent;
  const { data } = await userClient.from("ai_messages").select("role,body").eq("conversation_id", conv).order("created_at", { ascending: false }).limit(6); // RLS: only the student's own conversation
  return (data ?? []).reverse().map((r: { role: string; body: string }) => ({ role: r.role as "user" | "assistant", content: String(r.body).slice(0, 1200) }));
}
async function studentName(admin: Admin, uid: string): Promise<string | null> {
  const hit = nameCache.get(uid); if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.name;
  const { data: pr } = await admin.from("profiles").select("full_name,display_name").eq("id", uid).maybeSingle();
  const name = firstName(pr?.full_name ?? pr?.display_name); nameCache.set(uid, { name, at: Date.now() }); return name;
}
async function saveTurn(userClient: ReturnType<typeof createClient>, userId: string, conv: string | undefined, mode: "study" | "tech", subjectId: string | null, q: string, a: string, citations: unknown, meta: unknown = {}): Promise<string | null> {
  try {
    if (!conv) { const { data: c } = await userClient.from("ai_conversations").insert({ user_id: userId, mode, subject_id: subjectId, title: q.slice(0, 60) }).select("id").single(); conv = c?.id; }
    if (conv) { await userClient.from("ai_messages").insert([{ conversation_id: conv, role: "user", body: q }, { conversation_id: conv, role: "assistant", body: a, citations, meta }]); await userClient.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conv); }
    return conv ?? null;
  } catch (_) { return conv ?? null; } // history must never break an answer
}

const enc = new TextEncoder();
/** Server-sent events: {t:"meta"} once the source is known, {t:"text",text:<whole visible answer so far>} while generating, {t:"done",...result} at the end, {t:"error"} on failure. */
function sse(run: (send: (o: unknown) => void) => Promise<void>): Response {
  const stream = new ReadableStream({ async start(c) {
    const send = (o: unknown) => { try { c.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`)); } catch (_) { /* client went away */ } };
    try { await run(send); } catch (e) { const m = (e as Error).message; send({ t: "error", status: m === "not_configured" ? "not_configured" : "error", answer: m === "not_configured" ? "خدمة المساعد غير مفعّلة بعد على الخادم (مفتاح النموذج غير مضبوط)." : "تعذّر إكمال الطلب الآن. حاول لاحقاً." }); }
    try { c.close(); } catch (_) { /* closed */ }
  } });
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache", "x-accel-buffering": "no" } });
}
/** Throttle: the student sees text appear smoothly without a message per token. */
const throttled = (send: (o: unknown) => void) => { let last = 0, pending: string | null = null; const flush = () => { if (pending !== null) { send({ t: "text", text: pending }); pending = null; last = Date.now(); } }; return { push(t: string) { pending = t; if (Date.now() - last > 70) flush(); }, flush }; };

/* verify_jwt is off for this function (supabase/config.toml): the platform check does not understand the new API keys, so the
   signed-in student is verified HERE, on every request, with Supabase Auth (getUser) — an API key alone is never a student. */
const handle = async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authHeader = req.headers.get("Authorization");
  const token = bearerToken(authHeader);
  if (!token) return json({ error: "Unauthorized" }, 401);
  const { url, anon, service } = projectKeys((k: string) => Deno.env.get(k));
  if (!url || !anon || !service) return json({ error: "Server configuration missing" }, 500);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u, error: ue } = await userClient.auth.getUser(token);
  if (ue || !u.user) return json({ error: "Unauthorized" }, 401);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  let p: { mode?: string; question?: string; subject_id?: string; grade_id?: string; pages?: unknown; conversation_id?: string; context?: unknown; history?: unknown; stream?: boolean };
  try { p = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const question = p.question?.trim() ?? "";
  if (p.mode !== "summarize" && p.mode !== "quiz" && (!question || question.length > 1000)) return json({ error: "Question must be 1–1000 characters" }, 400);
  const wantStream = p.stream === true;

  // ---- Technical lab assistant: general technical knowledge, independent from the books ----
  if (p.mode === "lab") {
    const ctx = sanitizeLabCtx(p.context);
    const un = understand(question, { selected: ctx?.selected ?? null });
    if (un.needsContext) return json({ status: "needs_context", mode: "lab", answer: "اضغط على قطعة في المجسم أولاً، أو اكتب اسمها في سؤالك (مثلاً: كيف يعمل المبرد؟).", citations: [] });
    const run = async (send: (o: unknown) => void) => {
      const [hist, name] = await Promise.all([recentTurns(userClient, p.conversation_id, p.history), studentName(admin, u.user.id)]);
      const st = smallTalk(question, name);
      const persona = personaLine(name, shouldUseName(hist.filter((t) => t.role === "assistant").length));
      const fq = resolveFollowUp(question, hist);
      const th = throttled(send); send({ t: "meta", basis: "general", label: null });
      let answer: string;
      if (st) answer = st; else {
        const m = buildLabMessages(fq.usedHistory ? `${question}\n(يتعلق بالموضوع: ${fq.topic.join("، ")})` : question, un, ctx, hist, persona);
        answer = (await askModel(m.system, m.messages, 900, wantStream ? (w) => th.push(w) : undefined)).trim();
      }
      if (!answer) throw new Error("empty"); th.flush();
      const conv = await saveTurn(userClient, u.user.id, p.conversation_id, "tech", null, question, answer, []);
      send({ t: "done", status: "answered", mode: "lab", basis: "general", answer, citations: [], understood: un.rewritten !== question ? un.rewritten : null, conversation_id: conv });
    };
    if (wantStream) return sse(run);
    let out: Record<string, unknown> | null = null;
    try { await run((o) => { const x = o as Record<string, unknown>; if (x.t === "done") out = x; }); } catch (e) {
      if ((e as Error).message === "not_configured") return json({ status: "not_configured", mode: "lab", answer: "خدمة المساعد غير مفعّلة بعد على الخادم (مفتاح النموذج غير مضبوط).", citations: [] }, 503);
      return json({ status: "error", mode: "lab", answer: "تعذّر إكمال الطلب الآن. حاول لاحقاً.", citations: [] }, 502);
    }
    return json(out);
  }

  // ---- Academic assistant ----
  // Two scopes: ONE subject (the book the app sends — e.g. a summary's «اسأل» button) or the whole STAGE (no subject_id: the assistant page has no book picker;
  // the best-matching book of the student's stage is chosen per question by answerFlow). In both a book of another stage is never used.
  const { data: prof } = await admin.from("profiles").select("grade_id").eq("id", u.user.id).maybeSingle();
  let subj: { id: string; grade_id: string; is_active: boolean; name: string } | null = null;
  let sib: { id: string; name: string }[] = [];
  if (!p.subject_id) {
    if (p.mode === "summarize" || p.mode === "quiz") return json({ error: "subject_id is required for " + p.mode }, 400);
    const gid = prof?.grade_id ?? p.grade_id;
    if (!gid) return json({ error: "grade_id is required when no subject is given" }, 400);
    if (prof?.grade_id && p.grade_id && p.grade_id !== prof.grade_id) return json({ error: "This stage is not yours" }, 403);
    let st = stageCache.get(gid);
    if (!st || Date.now() - st.at > TTL_MS) {
      const { data: all } = await admin.from("subjects").select("id,name").eq("grade_id", gid).eq("is_active", true).order("sort_order");
      st = { subjects: (all ?? []) as never, at: Date.now() }; stageCache.set(gid, st);
    }
    if (!st.subjects.length) return json({ status: "no_book", answer: "لا توجد كتب مرفوعة لمرحلتك بعد.", citations: [] }, 404);
    sib = st.subjects;
  } else {
    // Scope: subject must exist and, if the student has a grade on their profile, belong to that grade. One round trip for subject + siblings (cached), one for the profile grade.
    let sc = subjCache.get(p.subject_id);
    if (!sc || Date.now() - sc.at > TTL_MS) {
      const { data: row } = await admin.from("subjects").select("id,grade_id,is_active,name").eq("id", p.subject_id).maybeSingle();
      const { data: sibs } = row ? await admin.from("subjects").select("id,name").eq("grade_id", row.grade_id).eq("is_active", true).neq("id", row.id) : { data: [] };
      sc = { row: row as never, sibs: (sibs ?? []) as never, at: Date.now() }; subjCache.set(p.subject_id, sc);
    }
    subj = sc.row;
    if (!subj || !subj.is_active) return json({ error: "Unknown subject" }, 404);
    if (prof?.grade_id && prof.grade_id !== subj.grade_id) return json({ error: "This subject is outside your grade" }, 403);
    // The app also sends the stage the student selected: a book from another stage is never used as a source.
    if (p.grade_id && p.grade_id !== subj.grade_id) return json({ error: "This book does not belong to the selected stage" }, 403);
    sib = sc.sibs;
  }
  // Optional lesson scope: [firstPage, lastPage]. It only boosts passages of that lesson; the scope stays the one selected book.
  const pg = Array.isArray(p.pages) && p.pages.length === 2 && p.pages.every((n) => Number.isInteger(n)) ? [p.pages[0], p.pages[1]] as [number, number] : null;

  // ---- Practice question («سؤال من الكتاب»): one MCQ from one passage of the student's own book, checked before it is returned ----
  if (p.mode === "quiz" && subj) {
    const idx = await loadIndex(admin, subj.id);
    const pool = quizPassages(idx.docs, pg);
    if (!pool.length) return json({ status: "no_passage", answer: "لا توجد مقاطع نظيفة كافية من الكتاب في هذا النطاق." });
    let why = "";
    for (let k = 0; k < 3; k++) {
      const c = pool[Math.floor(Math.random() * pool.length)];
      const pr = quizPrompt(c.text);
      let raw: string;
      try { raw = await askModel(pr.system, pr.user, 700, undefined, 45000); } catch (e) {
        if ((e as Error).message === "not_configured") return json({ status: "not_configured", answer: "خدمة المساعد غير مفعّلة بعد على الخادم (مفتاح النموذج غير مضبوط)." }, 503);
        return json({ status: "error", answer: "تعذّر التوليد الآن. حاول لاحقاً." }, 502);
      }
      const j = parseQuiz(raw);
      why = validateQuiz(j, c.text) ?? "";
      if (!why) return json({ status: "ok", mode: "quiz", item: cleanItem(j as QuizItem), passage: { text: c.text, page: c.pageStart, book: c.bookTitle, chapter: c.chapterTitle } });
    }
    return json({ status: "rejected", mode: "quiz", why, answer: "رُفض ما صاغه المساعد لأنه لم يجتز التحقق من نص الكتاب (" + why + "). حاول مرة أخرى." });
  }

  // ---- Chapter summary: reads the WHOLE chapter from the student's stage book (map → reduce), streams the result, keeps it per student ----
  const subjK = subj; // const: its narrowing survives inside the closures below
  if (p.mode === "summarize" && subjK) {
    let idx = Number.isInteger((p as { chapter_index?: number }).chapter_index) ? (p as { chapter_index: number }).chapter_index : -1;
    const regenerate = (p as { regenerate?: boolean }).regenerate === true;
    /* a manual page range: explicit numbers, or a natural request such as «لخص الصفحات من 7 إلى 12» (typos tolerated) */
    const pr = p as { page_from?: number; page_to?: number; page_request?: string };
    let range: { from: number; to: number } | null = null;
    if (Number.isInteger(pr.page_from) && Number.isInteger(pr.page_to)) range = { from: Math.min(pr.page_from!, pr.page_to!), to: Math.max(pr.page_from!, pr.page_to!) };
    else if (typeof pr.page_request === "string" && pr.page_request.trim()) {
      const r = parsePageRequest(pr.page_request.slice(0, 300));
      if (!r) return json({ status: "not_understood", answer: "لم أفهم الطلب. اكتب مثلاً: لخص الصفحات من 7 إلى 12، أو لخص الفصل الثاني." }, 400);
      if (r.kind === "error") return json({ status: r.error, answer: r.message }, 400);
      if (r.kind === "chapter") idx = r.chapter - 1; else range = { from: r.from, to: r.to };
    }
    if (range && (range.from < 1 || range.to - range.from + 1 > 60)) return json({ status: "bad_range", answer: "النطاق غير صالح (الحد الأقصى 60 صفحة)." }, 400);
    if (!range && idx < 0) return json({ error: "chapter_index or a page range is required" }, 400);
    const scopeKey = range ? `pg:${range.from}-${range.to}` : `ch:${idx}`;
    const { data: bk } = await admin.from("books").select("id,title,grade_id").eq("subject_id", subjK.id).eq("is_active", true).order("created_at").limit(1).maybeSingle();
    if (!bk) return json({ status: "no_book", answer: "لا يوجد كتاب مرفوع لهذه المادة بعد." }, 404);
    if (prof?.grade_id && bk.grade_id !== prof.grade_id) return json({ error: "This book is outside your stage" }, 403);
    const run = async (send: (o: unknown) => void) => {
      if (!regenerate) {
        const { data: old } = await admin.from("book_summaries").select("id,body,meta,chapter_title,title,page_from,page_to,updated_at").eq("user_id", u.user.id).eq("book_id", bk.id).eq("scope_key", scopeKey).maybeSingle();
        if (old) { send({ t: "done", status: "answered", mode: "summarize", cached: true, answer: old.body, chapter_title: old.chapter_title, title: old.title, page_from: old.page_from, page_to: old.page_to, meta: old.meta, updated_at: old.updated_at, summary_id: old.id }); return; }
      }
      const pages: { p: number; n: number | null; t: string }[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await admin.from("book_pages").select("page_no,pdf_page,body").eq("book_id", bk.id).order("pdf_page").range(from, from + 999);
        if (error) throw new Error(error.message);
        for (const r of data ?? []) pages.push({ p: r.pdf_page, n: r.page_no >= 1000 && r.page_no - 1000 === r.pdf_page ? null : r.page_no, t: String(r.body ?? "") });
        if ((data ?? []).length < 1000) break;
      }
      const { data: ol } = await admin.from("book_outline").select("level,title,page_start,page_end").eq("book_id", bk.id).order("sort_order");
      const chs = chapters(outlineFromPrinted((ol ?? []) as never, pages), Math.max(1, ...pages.map((x) => x.p)));
      let ch = range ? rangeChapter(pages, range.from, range.to) : chs[idx];
      if (range && !ch) { const b = printedBounds(pages); send({ t: "error", status: "no_pages", answer: b ? `هذه الصفحات غير موجودة في الكتاب. صفحاته المرقّمة من ${b.min} إلى ${b.max}.` : "لا توجد صفحات مرقّمة في هذا الكتاب." }); return; }
      if (!ch) { send({ t: "error", status: "no_chapter", answer: "هذا الفصل غير موجود في الكتاب." }); return; }
      /* a range belongs to the chapter where it starts (kept in chapter_index, which must be ≥ 0) */
      const homeIdx = range ? Math.max(0, chs.findIndex((c) => c.pdfStart <= ch!.pdfStart && ch!.pdfStart <= c.pdfEnd)) : idx;
      const title = range ? `${ch.title} — ${chs[homeIdx]?.title ?? ""}`.replace(/ — $/, "") : ch.title;
      send({ t: "meta", basis: "book", label: null, chapter: ch.title });
      const th = throttled(send);
      /* progress events come with every streamed fragment: send at most ~5 per second (always when a unit of work finishes or the phase changes) */
      let lastP = 0, lastKey = "";
      const sendProgress = (pg: { phase: string; done: number; total: number }) => { const k = pg.phase + ":" + pg.done; const now = Date.now(); if (k !== lastKey || now - lastP > 200) { lastKey = k; lastP = now; send({ t: "progress", ...pg }); } };
      /* Edge Functions have a wall-clock limit: after ~70 s the request stops BEFORE starting new work and hands its state to the client, which continues with a new request (nothing is redone) */
      const t0 = Date.now();
      const resume = cleanState((p as { state?: unknown }).state);
      let out;
      try {
        out = await summarizeChapter(
          (pr, o) => askModel(pr.system, pr.user, o.kind === "write" ? 2600 : 1800, o.stream ? o.onText : undefined, 90000),
          { book: bk.title, chapter: ch, pages, stage: "" },
          sendProgress,
          (txt) => th.push(txt),
          { state: resume, shouldPause: () => Date.now() - t0 > 70000 },
        );
      } catch (e) {
        if ((e as Error).message === "no_text") { send({ t: "error", status: "no_text", answer: "لا يوجد نص مقروء لهذا الفصل في الكتاب، لذلك لن أكتب ملخصاً غير مبني عليه." }); return; }
        throw e;
      }
      th.flush();
      if (out.partial) { send({ t: "continue", state: out.state, chunks: out.chunks }); return; }
      const meta = { chunks: out.chunks, chars: out.chars, label: out.label, warnings: out.warnings };
      send({ t: "progress", phase: "save", done: 0, total: 1 });
      /* the summary is stored (and the write CHECKED) before «done» is sent: a failed save is an error the student sees, never a silent loss */
      const saved = await admin.from("book_summaries").upsert({ user_id: u.user.id, book_id: bk.id, scope_key: scopeKey, chapter_index: homeIdx, chapter_title: range ? (chs[homeIdx]?.title ?? "") : ch.title, title, page_from: range?.from ?? null, page_to: range?.to ?? null, body: out.text, meta, book_title: bk.title, subject_id: subjK.id, subject_name: subjK.name, updated_at: new Date().toISOString() }, { onConflict: "user_id,book_id,scope_key" }).select("id").single();
      if (saved.error || !saved.data) { send({ t: "error", status: "save_failed", answer: "اكتمل الملخص لكن تعذّر حفظه. أعد المحاولة." }); return; }
      send({ t: "progress", phase: "save", done: 1, total: 1 });
      send({ t: "done", status: "answered", mode: "summarize", cached: false, answer: out.text, chapter_title: ch.title, title, page_from: range?.from ?? null, page_to: range?.to ?? null, meta, summary_id: saved.data.id });
    };
    if (wantStream) return sse(run);
    let res: Record<string, unknown> | null = null;
    try { await run((o) => { const x = o as Record<string, unknown>; if (x.t === "done" || x.t === "error") res = x; }); } catch (e) {
      return json({ status: "error", answer: (e as Error).message === "not_configured" ? "خدمة المساعد غير مفعّلة بعد على الخادم." : "تعذّر إكمال التلخيص الآن. حاول لاحقاً." }, 502);
    }
    return json(res ?? { status: "error", answer: "تعذّر إكمال التلخيص." }, 200);
  }

  const run = async (send: (o: unknown) => void) => {
    const lab = ((): unknown => p.context)();
    const [hist, name, own, ...sibIdx] = await Promise.all([recentTurns(userClient, p.conversation_id, p.history), studentName(admin, u.user.id), subj ? loadIndex(admin, subj.id) : Promise.resolve(null), ...sib.map((s) => loadIndex(admin, s.id))]);
    const persona = personaLine(name, shouldUseName(hist.filter((t) => t.role === "assistant").length));
    const th = throttled(send);
    const st = smallTalk(question, name);
    let result: Awaited<ReturnType<typeof answerFlow>>;
    if (st) { send({ t: "meta", basis: "none", label: null }); th.push(st); result = { status: "general", basis: "none" as never, answer: st, citations: [], sources: [], label: null, understood: null, calls: 0 }; }
    else result = await answerFlow({
      own, siblings: sib.map((s, i) => ({ title: s.name, idx: sibIdx[i] })),
      ask: (a) => askModel(a.system, a.user, a.maxTokens, wantStream ? a.onText : undefined),
      search: webSearch,
      catalog: () => loadCatalog(admin, [...(subj ? [{ id: subj.id, name: subj.name }] : []), ...sib]),
    }, { question, hist, lab: sanitizeLabContext(lab), pages: pg, persona, ownTitle: subj?.name }, { onMeta: (m) => send({ t: "meta", ...m }), onText: (t) => th.push(t) });
    th.flush();
    const conv = await saveTurn(userClient, u.user.id, p.conversation_id, "study", subj?.id ?? null, question, result.answer, result.citations, { sources: result.sources ?? [], basis: result.basis, label: result.label ?? null });
    send({ t: "done", ...result, mode: "academic", conversation_id: conv });
  };
  if (wantStream) return sse(run);
  let out: Record<string, unknown> | null = null;
  try { await run((o) => { const x = o as Record<string, unknown>; if (x.t === "done") out = x; }); } catch (e) {
    if ((e as Error).message === "not_configured") return json({ status: "not_configured", answer: "خدمة المساعد غير مفعّلة بعد على الخادم (مفتاح النموذج غير مضبوط).", citations: [] }, 503);
    return json({ status: "error", answer: "تعذّر إكمال الطلب الآن. حاول لاحقاً.", citations: [] }, 502);
  }
  return json(out);
};

Deno.serve(withCors(handle, (k: string) => Deno.env.get(k)));
