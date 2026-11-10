import { progressView, PHASE_LABELS, chapters, chapterPages, chunkPages, summarizeChapter, validateSummary, unknownPages, parseSections, assemble, BATCHES, SECTIONS, NONE_TEXT } from "./summarize.ts";
import fs from "node:fs";
let pass = 0, fail = 0;
const ok = (n, c, x = "") => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + n + (x ? "  [" + x + "]" : "")); };
const dir = "../../../tools/web_preview/out/site/books/";
const idx = JSON.parse(fs.readFileSync(dir + "index.json"));
let allChapters = 0, allCovered = 0;
for (const b of idx) {
  const d = JSON.parse(fs.readFileSync(dir + b.slug + ".json"));
  const chs = chapters(d.outline, d.pdf_pages);
  // chapters are ordered, non-overlapping, inside the book
  let prevEnd = 0, good = true;
  for (const c of chs) { if (c.pdfStart <= prevEnd - 0 && c.idx > 0 && c.pdfStart < prevEnd) good = false; if (c.pdfEnd < c.pdfStart || c.pdfEnd > d.pdf_pages) good = false; prevEnd = c.pdfEnd; }
  ok(`${b.slug}: ${chs.length} chapters ordered & inside the book`, good);
  for (const c of chs) {
    const pg = chapterPages(d.pages, c);
    const ck = chunkPages(pg);
    const src = pg.reduce((a, p) => a + p.t.trim().length, 0);
    allChapters++;
    // every page with text must be inside some chunk (nothing dropped)
    const withText = pg.filter((p) => p.t.trim()).map((p) => p.p);
    const covered = new Set(); ck.forEach((c2) => { for (const p of withText) if (p >= c2.from && p <= c2.to) covered.add(p); });
    if (covered.size === withText.length) allCovered++; else console.log("  uncovered in", b.slug, c.title);
  }
}
ok(`all ${allChapters} chapters fully covered by chunks`, allCovered === allChapters, `${allCovered}/${allChapters}`);

// ---- mock model that answers what it is asked: notes for a chunk, or exactly the sections named in a batch prompt ----
const d = JSON.parse(fs.readFileSync(dir + "comm-networks-g1.json"));
const chs = chapters(d.outline, d.pdf_pages);
const body = (s) => (s === "الصفحات المرجعية" ? "الاتصالات: ص 8–10" : "نص تجريبي طويل ".repeat(40));
const wanted = (sys) => [...sys.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim()).filter((x) => SECTIONS.includes(x));
const mkSummary = () => SECTIONS.map((s) => `## ${s}\n${body(s)}`).join("\n\n");
function mock(stats = {}) {
  stats.calls = []; stats.conc = 0; stats.maxConc = 0;
  return async (p, o) => {
    const isBatch = p.system.includes("اكتب الأقسام التالية فقط");
    stats.calls.push({ batch: isBatch, stream: o.stream, len: p.user.length, secs: isBatch ? wanted(p.system) : [] });
    stats.conc++; stats.maxConc = Math.max(stats.maxConc, stats.conc); await new Promise((r) => setTimeout(r, 4)); stats.conc--;
    const t = isBatch ? wanted(p.system).map((s) => `## ${s}\n${body(s)}`).join("\n\n") : "ملاحظات الجزء مع نقاط (ص 9) ".repeat(70);
    if (o.stream) for (let i = 0; i < t.length; i += 80) o.onText?.(t.slice(0, i));
    return t;
  };
}
const size = (c) => chunkPages(chapterPages(d.pages, c)).reduce((a, k) => a + k.chars, 0);
const shortCh = chs.filter((c) => size(c) > 400 && size(c) <= 12000)[0] || chs[1];
const longest = chs.reduce((a, c) => (c.pdfEnd - c.pdfStart > a.pdfEnd - a.pdfStart ? c : a), chs[0]);
for (const [name, ch] of [["short", shortCh], ["second", chs[1]], ["longest", longest]]) {
  const stats = {}, prog = [];
  const r = await summarizeChapter(mock(stats), { book: d.title, chapter: ch, pages: d.pages, stage: "الصف الأول" }, (p) => prog.push(p));
  const maps = stats.calls.filter((c) => !c.batch).length, batches = stats.calls.filter((c) => c.batch);
  ok(`${name} chapter: summary valid and complete`, validateSummary(r.text).ok && r.warnings.every((w) => !/لم يكتمل/.test(w)));
  ok(`${name} chapter: ${r.chunks} chunk(s), ${r.chars} chars, ${maps} analysis call(s), ${batches.length} writing call(s)`, batches.length === BATCHES.length);
  ok(`${name} chapter: analysis step only for long chapters`, (r.chars > 12000) === (maps > 0), `chars=${r.chars}`);
  ok(`${name} chapter: every writing call asks for its own sections only, together all ten, none twice`, batches.every((b) => b.secs.length <= 3) && batches.flatMap((b) => b.secs).sort().join() === SECTIONS.slice().sort().join());
  ok(`${name} chapter: parallelism ≤ 5`, stats.maxConc <= 5);
  ok(`${name} chapter: progress phases reported`, prog.some((p) => p.phase === "read") && prog.some((p) => p.phase === "write"));
  const sent = stats.calls.filter((c) => !c.batch).reduce((a, c) => a + c.len, 0) + (maps ? 0 : batches[0].len);
  ok(`${name} chapter: all chapter text reached the model`, sent >= r.chars, `${sent} ≥ ${r.chars}`);
}

// ---- real progress: starts at 0, every percentage comes from counted work / streamed text, monotonic, 4 named stages, 100% only after saving ----
for (const [name, ch] of [["short", shortCh], ["long", longest]]) {
  const views = []; let prev = 0, last = null;
  const push = (p) => { last = p ?? last; const v = progressView(last, "", prev); prev = v.pct; views.push(v); };
  push(null);
  const r = await summarizeChapter(mock(), { book: d.title, chapter: ch, pages: d.pages, stage: "x" }, push);
  push({ phase: "save", done: 0, total: 1 }); const beforeSave = views.at(-1).pct; push({ phase: "save", done: 1, total: 1 });
  const distinct = [...new Set(views.map((v) => v.pct))];
  ok(`${name}: percentage never goes backwards`, views.every((v, i) => i === 0 || v.pct >= views[i - 1].pct));
  ok(`${name}: starts at 0, ends at exactly 100 and only after saving`, views[0].pct === 0 && views.at(-1).pct === 100 && views.slice(0, -1).every((v) => v.pct < 100) && beforeSave < 100, distinct.join(","));
  ok(`${name}: progress is fine-grained (no big jumps: largest step ≤ 12 points)`, distinct.every((x, i) => i === 0 || x - distinct[i - 1] <= 12) && distinct.length >= 12, `${distinct.join(",")}`);
  ok(`${name}: only the four named stages are shown`, new Set(views.map((v) => v.label)).size <= 4 && views.every((v) => Object.values(PHASE_LABELS).includes(v.label)), [...new Set(views.map((v) => v.label))].join(" | "));
  ok(`${name}: writing ends ≤ 94 before saving`, Math.max(...views.filter((v) => v.label === "إنشاء الملخص").map((v) => v.pct)) <= 94);
  if (name === "long") ok("long: analysing shows a counted detail (الجزء x من y) and the % rises with each chunk", views.filter((v) => v.label === "تحليل المحتوى" && /الجزء/.test(v.detail)).length >= 2 && new Set(views.filter((v) => v.label === "تحليل المحتوى").map((v) => v.pct)).size >= 2);
}

// ---- the real failure: a model reply that is CUT OFF (output cap) or comes back empty must not leave a half summary ----
{
  let cut = 0; const stats = {};
  const base = mock(stats);
  const ask = async (p, o) => { const t = await base(p, o); if (p.system.includes("اكتب الأقسام التالية فقط") && wanted(p.system).includes("الأمثلة") && cut++ === 0) return t.slice(0, t.indexOf("## نقاط للحفظ") > 0 ? t.indexOf("## نقاط للحفظ") : t.length).replace(/## الأمثلة[\s\S]*/, "## الأمثلة\nنص مقطوع"); return t; };
  const r = await summarizeChapter(ask, { book: "b", chapter: chs[0], pages: d.pages, stage: "x" });
  ok("batch cut off at its end → only the MISSING sections are asked again (not the whole summary)", validateSummary(r.text).ok && stats.calls.filter((c) => c.batch).length === BATCHES.length + 1 && stats.calls.filter((c) => c.batch).at(-1).secs.length <= 2, stats.calls.filter((c) => c.batch).map((c) => c.secs.length).join(","));
  let e1 = 0; const ask2 = async (p, o) => { if (p.system.includes("اكتب الأقسام التالية فقط") && e1++ === 1) throw Object.assign(new Error("net"), { text: "" }); return base(p, o); };
  const r3 = await summarizeChapter(ask2, { book: "b", chapter: chs[0], pages: d.pages, stage: "x" });
  ok("a failing call is retried automatically and the summary still completes", validateSummary(r3.text).ok);
  let allFail = false; try { await summarizeChapter(async (p) => { throw new Error("down"); }, { book: "b", chapter: chs[0], pages: d.pages, stage: "x" }); } catch (e) { allFail = true; }
  ok("a model that is down → a real error (never a fake or empty summary)", allFail);
  const bad = await summarizeChapter(async (p, o) => (p.system.includes("اكتب الأقسام التالية فقط") ? "## الفكرة الرئيسية\n" + body("الفكرة الرئيسية") : "ملاحظات الجزء مع نقاط (ص 9) ".repeat(6)), { book: "b", chapter: chs[0], pages: d.pages, stage: "x" });
  ok("sections the model never produced are reported (warning) and marked, not silently dropped", bad.warnings.some((w) => /لم يكتمل/.test(w)) && bad.text.includes(NONE_TEXT));
}

// ---- time budget: a request that must stop returns its state; the next request continues without redoing finished work ----
{
  const ch = longest; let budget = 3; const s1 = {}, s2 = {};
  const first = await summarizeChapter(mock(s1), { book: "b", chapter: ch, pages: d.pages, stage: "x" }, null, null, { shouldPause: () => budget-- <= 0 });
  ok("paused request returns a partial result with its state", first.partial === true && first.state.notes.some((n) => n) );
  let rounds = 1, cur = first, total = s1.calls.length;
  while (cur.partial && rounds < 20) { const sx = {}; budget = 4; cur = await summarizeChapter(mock(sx), { book: "b", chapter: ch, pages: d.pages, stage: "x" }, null, null, { state: cur.state, shouldPause: () => budget-- <= 0 }); total += sx.calls.length; rounds++; }
  const straight = {}; await summarizeChapter(mock(straight), { book: "b", chapter: ch, pages: d.pages, stage: "x" });
  ok(`continued in ${rounds} requests → complete summary`, !cur.partial && validateSummary(cur.text).ok);
  ok("no work was repeated across the requests (same number of model calls as one uninterrupted run)", total === straight.calls.length, `${total} vs ${straight.calls.length}`);
}
// parsing helpers
ok("parseSections keeps only known headings and drops duplicates", Object.keys(parseSections("## الأمثلة\nأأ\n## شيء\nبب\n## الأمثلة\nجج")).join() === "الأمثلة");
ok("assemble writes sections in book order", assemble({ "نقاط للحفظ": "ب", "الفكرة الرئيسية": "أ" }).indexOf("الفكرة") < assemble({ "نقاط للحفظ": "ب", "الفكرة الرئيسية": "أ" }).indexOf("نقاط"));
// structural validators
ok("validate rejects missing section", !validateSummary(mkSummary().replace("## الأمثلة", "## شيء آخر")).ok);
ok("validate rejects wrong order", !validateSummary(SECTIONS.slice().reverse().map((s) => `## ${s}\n${"x".repeat(60)}`).join("\n")).ok);
ok("unknownPages flags an invented page", unknownPages("انظر (ص 9) و(ص 400)", "[ص 9]\nنص").join() === "400");
ok("unknownPages accepts ranges inside chapter", unknownPages("(ص 9–10)", "[ص 9]\nأ\n[ص 10]\nب").length === 0);
// no text
let threw = false; try { await summarizeChapter(async () => "", { book: "b", chapter: { ...chs[0], pdfStart: 9999, pdfEnd: 9999 }, pages: d.pages, stage: "x" }); } catch (e) { threw = e.message === "no_text"; }
ok("chapter without text → no_text error (never a fake summary)", threw);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
