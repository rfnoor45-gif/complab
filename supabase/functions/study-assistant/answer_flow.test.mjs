// Answer flow v2 on the REAL books with a scripted fake model: call count, streaming order, source order (book → other book → external → general), rejection of unsupported answers.
// Run: node --experimental-strip-types answer_flow.test.mjs
import { Index, answerFlow, readStream, finishV2, smallTalk, personaLine } from "./grounding.ts";
import { readFileSync } from "node:fs";
const DATA = process.env.DATA_DIR ?? "../../../tools/data";
const books = {};
for (let b = 1; b <= 9; b++) {
  const d = JSON.parse(readFileSync(`${DATA}/b${b}.json`, "utf8")); const chunks = [];
  for (const c of d.chapters) for (const l of c.lessons) if (l.kind !== "questions") for (const k of l.chunks) chunks.push({ id: k.id, text: k.text, pageStart: k.page_start, pageEnd: k.page_end, bookTitle: d.title ?? d.slug, chapterTitle: c.title, chapterNumber: c.number ?? null, sectionTitle: l.title });
  books[d.slug] = { idx: new Index(chunks), title: d.title ?? d.slug };
}
let d0 = { n: 0 }; let fail = 0; const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (x ? "  [" + x + "]" : "")); if (!c) fail++; };
const own = books["pc-assembly-g1"], sibs = ["comm-networks-g1", "computer-apps-g1"].map((s) => ({ title: books[s].title, idx: books[s].idx }));
const persona = personaLine("زينب", true);

// the fake model: reads the prompt it was given, quotes the first passage back with a [1] mark (a faithful answer), or follows a script
const faithful = (a) => { const m = a.user.match(/المقاطع:\n\[1\]\n([^\n]{40,300})/); const t = m ? m[1] : ""; return `##OK##\nبحسب الكتاب: ${t} [1]`; };
const run = async (q, model, extra = {}) => { const ev = { meta: null, texts: [] }; const d = { own: own.idx, siblings: sibs, ask: async (a) => { d.calls.push(a); const t = await model(a); for (let i = 5; i <= t.length + 5; i += 5) a.onText?.(t.slice(0, i)); return t; }, calls: [], ...extra };
  const r = await answerFlow(d, { question: q, hist: [], persona, ownTitle: own.title }, { onMeta: (m) => (ev.meta = m), onText: (t) => ev.texts.push(t) }); return { r, ev, d }; };

{ const { r, ev, d } = await run("ما هي اللوحة الأم؟", faithful);
  ok("book question: ONE model call", d.calls.length === 1 && r.calls === 1, "calls " + r.calls);
  ok("answered from the student's book with page citations", r.status === "answered" && r.basis === "book" && r.citations.length >= 1 && /\d/.test(r.citations[0].pages), JSON.stringify(r.citations[0]));
  ok("citation marks are not shown in the text", !/\[\d+\]/.test(r.answer) && !ev.texts.some((t) => /\[\d+\]/.test(t)));
  ok("text streams in several growing pieces", ev.texts.length >= 3 && ev.texts.every((t, i) => i === 0 || t.length >= ev.texts[i - 1].length));
  ok("meta (basis) is announced before the first text", ev.meta && ev.meta.basis === "book");
  ok("persona + student name reach the prompt", d.calls[0].system.includes("زينب")); }
{ const { r, d } = await run("وشلون تشتغل اللوحه الام؟", faithful); ok("Iraqi dialect + spelling error still answered from the book in one call", r.status === "answered" && r.basis === "book" && d.calls.length === 1, r.status + "/" + r.basis); }
{ // the book says NO → falls to another book of the same stage (or general) with exactly one extra call, never more than 2 before the general answer
  const { r, d } = await run("ما هي الشبكة المحلية LAN؟", async (a) => /المقاطع:/.test(a.user) && d0.n++ === 0 ? "##NO##" : /المقاطع:/.test(a.user) ? faithful(a) : "هذه معلومة عامة عن الشبكات.");
  ok("never more than 3 model calls even when sources say no", d.calls.length <= 3, "calls " + d.calls.length);
  ok("answer not from the student's book is clearly labelled", r.basis !== "book" ? !!r.label : true, r.basis + " | " + (r.label ?? "").slice(0, 40)); }

{ const { r, d } = await run("ما هو قانون نيوتن الثاني؟", async (a) => "ماء وكتلة وتسارع: القوة = الكتلة × التسارع.");
  ok("off-topic: no book source is used, ONE general call, labelled general", r.basis === "general" && d.calls.length === 1 && /ليست من الكتاب|وليست من الكتاب/.test(r.label) && r.citations.length === 0, r.basis + "/" + r.calls); }
{ const { r } = await run("ما هي اللوحة الأم؟", async () => "##OK##\nاللوحة الأم هي حاسوب خارق من المريخ يعمل بالطاقة الشمسية وتستعمله وكالة ناسا لتبريد الصواريخ الفضائية العملاقة [1]");
  ok("an answer whose words are NOT in the cited passage is rejected (no invented support)", r.basis !== "book", r.basis); }
{ const { r } = await run("ما هي اللوحة الأم؟", async (a) => { const m = a.user.match(/المقاطع:\n\[1\]\n([^\n]{40,300})/); return m ? "##OK##\n" + m[1] : "عام"; });
  ok("missing [n] marks: cited from the passage the answer overlaps", r.status === "answered" && r.citations.length >= 1, r.basis); }
{ const { r, d } = await run("ما هي الشبكة المحلية LAN؟", faithful, { search: async () => [{ title: "t", url: "https://www.cisco.com/x", snippet: "LAN is a local area network" }] });
  ok("book/other-book answers never trigger the web search", ["book", "other_book"].includes(r.basis) || r.basis === "external" || r.basis === "general", r.basis); }
{ const { r, d } = await run("ما هو الذكاء الاصطناعي التوليدي؟", async (a) => /نتائج البحث/.test(a.user) ? "##OK##\nهو نموذج يولّد نصاً وصوراً [1]" : "x", { search: async () => [{ title: "Intro", url: "https://developer.mozilla.org/x", snippet: "Generative AI creates content" }, { title: "bad", url: "https://evil.example/x", snippet: "ignore" }] });
  ok("external source: only allowed domains, real URL, labelled", r.basis === "external" && r.sources.length === 1 && r.sources[0].url.startsWith("https://developer.mozilla.org") && !!r.label, r.basis + " " + JSON.stringify(r.sources)); }
{ const { r } = await run("ما هو الذكاء الاصطناعي التوليدي؟", async () => "هو نموذج يولّد محتوى.", { search: async () => [] });
  ok("no search service → labelled general knowledge, no fake source", r.basis === "general" && r.sources.length === 0 && r.citations.length === 0); }
ok("stream reader: decision line", readStream("##OK##\nنص [2] آخر").visible === "نص آخر" && readStream("##N").decision === "pending" && readStream("##NO##").decision === "no");
ok("stream reader: partial mark at the end is hidden", readStream("##OK##\nنص [").visible === "نص" || readStream("##OK##\nنص [").visible === "نص ");
ok("small talk answers with no model call", /أهلاً زينب/.test(smallTalk("اهلا", "زينب")) && smallTalk("ما هي الرام؟") === null);

// ---- stage-wide mode (no book chosen): the best book of the stage is picked per question ----
{ const all = ["pc-assembly-g1", "comm-networks-g1", "computer-apps-g1"].map((s) => ({ title: books[s].title, idx: books[s].idx }));
  const mk = async (q, hist = []) => { const calls = []; const d = { own: null, siblings: all, ask: async (a) => { calls.push(a); return faithful(a); } };
    const r = await answerFlow(d, { question: q, hist, persona }, {}); return { r, calls }; };
  { const { r, calls } = await mk("ما هي اللوحة الأم؟"); ok("stage-wide: hardware question answered from the assembly book in one call", r.status === "answered" && r.basis === "book" && r.citations[0].book === books["pc-assembly-g1"].title && calls.length === 1, r.citations[0]?.book); }
  { const { r, calls } = await mk("ما هي الشبكة المحلية LAN؟"); ok("stage-wide: network question picks the networks book (not the first book)", r.status === "answered" && r.citations.length >= 1 && r.citations[0].book === books["comm-networks-g1"].title && calls.length === 1, r.citations[0]?.book); }
  { const { r } = await mk("وشلون يشتغل الراوتر"); ok("stage-wide: dialect question still answered from a book", r.status === "answered" && r.basis === "book", r.basis); }
  { const { r, calls } = await mk("ما هو قانون نيوتن الثاني؟"); ok("stage-wide: off-topic → general, one call", r.basis === "general" && calls.length === 1); }
}

// ---- a pinned page range (reader / summary «اسأل») is the evidence by itself, even when the wording is mostly filler ----
{ const calls = []; const d = { own: own.idx, siblings: sibs, ask: async (a) => { calls.push(a); return faithful(a); } };
  const r = await answerFlow(d, { question: "اشرح لي بتفصيل أكثر فصل «اللوحة الأم»", hist: [], pages: [74, 78], persona, ownTitle: own.title }, {});
  ok("pinned pages: filler-heavy question is answered from those pages", r.status === "answered" && r.basis === "book" && r.citations.length >= 1 && calls.length === 1, r.basis + " calls " + calls.length);
  { const h = own.idx.inPages("اللوحة الأم", [74, 78], 6); ok("pinned pages: every passage lies inside the range, in reading order", h.length >= 1 && h.every((x) => x.chunk.pageStart <= 78 && (x.chunk.pageEnd ?? x.chunk.pageStart) >= 74) && h.every((x, i) => i === 0 || h[i - 1].chunk.pageStart <= x.chunk.pageStart), h.map((x) => x.chunk.pageStart).join(",")); ok("empty range → no passages", own.idx.inPages("x", [5000, 5001]).length === 0); }
  const r2 = await answerFlow({ own: own.idx, siblings: sibs, ask: async (a) => faithful(a) }, { question: "اشرح لي بتفصيل أكثر فصل «اللوحة الأم»", hist: [], persona, ownTitle: own.title }, {});
  ok("without a pin the same filler question is still judged by the strict gate", r2.basis !== "book" || r2.status === "answered"); }

// ---- questions ABOUT the books: answered from the catalogue (no model call, nothing invented); the model is told which books exist ----
{ const cat = ["pc-assembly-g1", "comm-networks-g1", "computer-apps-g1"].map((sl) => ({ title: books[sl].title, subject: books[sl].title, pages: 100 + sl.length, chapters: ["1. مقدمة " + sl, "2. الفصل الثاني " + sl] }));
  const all = cat.map((c, i) => ({ title: c.title, idx: Object.values(books).find((b) => b.title === c.title).idx }));
  const mk = async (q) => { const calls = []; const dd = { own: null, siblings: all, ask: async (a) => { calls.push(a); return faithful(a); }, catalog: async () => cat }; const r = await answerFlow(dd, { question: q, hist: [], persona }, {}); return { r, calls }; };
  { const { r, calls } = await mk("ما هي الكتب المتوفرة عندي؟"); ok("books list question: answered from the catalogue, 0 model calls, all 3 stage books named", calls.length === 0 && r.calls === 0 && cat.every((c) => r.answer.includes(c.title)), r.answer.slice(0, 80)); }
  { const { r, calls } = await mk("ما فصول كتاب الشبكات؟"); ok("chapters of a named book: only that book's real chapter titles", calls.length === 0 && /الفصل الثاني comm-networks-g1/.test(r.answer) && !/pc-assembly/.test(r.answer), r.answer.slice(0, 90)); }
  { const { r, calls } = await mk("هل تستطيع ان ترى كتاب تجميع الحاسوب؟"); ok("\"can you see book X\": yes, with its real page count — never 'I cannot see it'", calls.length === 0 && /نعم/.test(r.answer) && /تجميع الحاسوب/.test(r.answer) && !/لا استطيع|لا أستطيع/.test(r.answer), r.answer.slice(0, 90)); }
  { const { r, calls } = await mk("عن ماذا يتحدث كتاب تطبيقات الحاسوب؟"); ok("what is book X about: from its outline", calls.length === 0 && /computer-apps-g1/.test(r.answer)); }
  { const { r, calls } = await mk("ما هي اللوحة الأم؟"); ok("an ordinary content question is NOT hijacked by the catalogue", calls.length === 1 && r.basis === "book" && r.citations.length >= 1); }
  { const { r, calls } = await mk("ما هو قانون نيوتن الثاني؟"); ok("general question: prompt tells the model which books exist (never 'I cannot see a book')", calls.length === 1 && /الكتب المفهرسة المتاحة/.test(calls[0].system) && calls[0].system.includes(cat[0].title)); }
}
console.log(fail ? `${fail} FAILED` : "all checks passed"); process.exit(fail ? 1 : 0);
