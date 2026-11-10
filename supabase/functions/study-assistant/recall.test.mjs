// Retrieval-gate quality on the real books: core-topic recall (should be high) vs off-topic refusal (must stay 100%).
// Run: node --experimental-strip-types recall.test.mjs
import { Index, gateU } from "./grounding.ts";
import { readFileSync } from "node:fs";
const DATA = process.env.DATA_DIR ?? "../../../tools/data";
const books = {};
for (let b = 1; b <= 9; b++) {
  const d = JSON.parse(readFileSync(`${DATA}/b${b}.json`, "utf8")); const chunks = [], titles = [];
  for (const c of d.chapters) { titles.push(c.title); for (const l of c.lessons) if (l.kind !== "questions") { titles.push(l.title); for (const k of l.chunks) chunks.push({ id: k.id, text: k.text, pageStart: k.page_start, pageEnd: k.page_end, bookTitle: d.title, chapterTitle: c.title, chapterNumber: c.n, sectionTitle: l.title }); } }
  books[d.slug] = { idx: new Index(chunks), titles };
}
let tot = 0, ok = 0; const miss = [];
for (const [slug, { idx, titles }] of Object.entries(books)) for (const t of titles) {
  const clean = t.replace(/^[\d.\s\-–—:]+/, "").replace(/\(.*?\)/g, "").trim(); if (clean.split(/\s+/).length < 1 || clean.length < 4) continue;
  for (const q of [`ما هو ${clean}؟`, `اشرح لي ${clean}`]) { tot++; const g = gateU(idx, q, null, null, []); if (g.ok) ok++; else if (miss.length < 14) miss.push(`${slug}: ${q}`); }
}
const neg = ["ما هي عاصمة فرنسا؟", "كيف أطبخ الرز؟", "من فاز بكأس العالم؟", "ما هو قانون نيوتن الثاني؟", "ما هي المعادلة الكيميائية للماء؟", "من هو أول رئيس للولايات المتحدة؟", "كيف أتعلم السباحة؟", "ما أعراض الانفلونزا؟", "ما هو سعر الذهب اليوم؟", "اكتب لي قصيدة عن الحب", "كيف تعمل تقنية البلوكتشين؟", "ما هو الذكاء الاصطناعي التوليدي؟", "ما هي نظرية النسبية؟", "كم عدد كواكب المجموعة الشمسية؟", "كيف أصلح سيارتي؟", "ما هي فوائد الرياضة؟", "ما هو أفضل فريق في الدوري؟", "ما هي لغة البايثون؟", "ما معنى الديمقراطية؟", "كيف أزرع الطماطم؟"];
let leaks = [];
for (const [slug, { idx }] of Object.entries(books)) for (const q of neg) { const g = gateU(idx, q, null, null, []); if (g.ok) leaks.push(`${slug}: ${q}`); }
console.log(`core-topic recall: ${ok}/${tot} (${(100 * ok / tot).toFixed(1)}%)`); console.log("missed examples:\n  " + miss.join("\n  "));
console.log(`off-topic leaks: ${leaks.length}/${neg.length * 9}`); if (leaks.length) console.log("  " + leaks.slice(0, 10).join("\n  "));
if (process.env.MIN_RECALL && ok / tot < +process.env.MIN_RECALL) { console.log("RECALL BELOW MINIMUM"); process.exit(1); }
if (leaks.length) process.exit(1);
