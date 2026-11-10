// Pairs every "open" exercise question with the closest passage of ITS OWN book using the same grounded retrieval as the assistant (gateU).
// A question the book cannot answer is dropped (never shown), and the reference page is stored. Writes the final challenges.json.
import { readFileSync, writeFileSync } from "node:fs";
import { gateU, Index } from "../../supabase/functions/study-assistant/grounding.ts";
const A = "../../mobile/assets/content/";
const cur = JSON.parse(readFileSync(A + "curriculum.json", "utf8"));
const draft = JSON.parse(readFileSync("/tmp/challenges_draft.json", "utf8"));
const idxOf = {}; const subj = Object.fromEntries(cur.subjects.map((s) => [s.id, s]));
for (const s of cur.subjects) {
  const chunks = [];
  for (const l of cur.lessons) { if (l.subjectId !== s.id || l.kind === "questions") continue; const ch = cur.chapters.find((c) => c.id === l.chapterId);
    l.blocks.forEach((bl, k) => chunks.push({ id: l.id + "#" + k, text: bl.t.replace(/\s*\n\s*/g, " "), pageStart: bl.p[0], pageEnd: bl.p[1], bookTitle: s.name, chapterTitle: ch?.title ?? null, chapterNumber: ch?.n ?? null, sectionTitle: l.title })); }
  idxOf[s.slug] = new Index(chunks);
}
const lessonByPage = (sid, p) => cur.lessons.filter((l) => l.subjectId === sid && l.kind === "sec" && l.pages[0] <= p && p <= l.pages[1]).sort((a, b) => (a.pages[1] - a.pages[0]) - (b.pages[1] - b.pages[0]))[0];
let kept = 0, dropped = 0; const out = [];
for (const it of draft.items) {
  if (it.type === "task") { const l = lessonByPage(it.subjectId, it.page) ?? null; it.lessonId = l ? l.id : null; out.push(it); continue; }
  if (it.type !== "open") { out.push(it); continue; }
  const g = gateU(idxOf[it.bookSlug], it.stem.replace(/[؟?]$/, ""), null, null);
  if (!g.ok || !g.hits.length) { dropped++; continue; }
  const h = g.hits[0].chunk; const l = lessonByPage(it.subjectId, h.pageStart);
  it.lessonId = l ? l.id : null; it.chapterId = l ? l.chapterId : it.chapterId; it.refPage = h.pageStart; delete it.needsRef; kept++; out.push(it);
}
// the ids must be unique and stable
const ids = new Set(); for (const it of out) { if (ids.has(it.id)) throw new Error("duplicate id " + it.id); ids.add(it.id); }
writeFileSync(A + "challenges.json", JSON.stringify({ schema: 1, items: out }));
const by = {}; for (const it of out) { const k = it.bookSlug; (by[k] ||= {}); by[k][it.type] = (by[k][it.type] || 0) + 1; }
console.log(`open questions: ${kept} kept (book has a matching passage), ${dropped} dropped`); console.log(by); console.log("total", out.length);
