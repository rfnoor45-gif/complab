// @ts-nocheck — plain JavaScript shared with the web preview
// «لخص الصفحات من 7 إلى 12» — understands a student's summary request written in natural Arabic (or English), tolerant of small spelling mistakes,
// and extracts the page numbers exactly. Shared by the Edge Function (Deno imports this file) and the web preview (build3.py strips the `export`
// keywords and inlines it), so it is written in plain JavaScript syntax with no type annotations.
// Result: { kind: "pages", from, to } | { kind: "chapter", chapter } (1-based) | { kind: "error", error, message } | null (nothing understood).

export const MAX_RANGE_PAGES = 60;

const DIGITS = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9" };
const ORD = [["اول", 1], ["اولي", 1], ["ثاني", 2], ["ثانيه", 2], ["ثالث", 3], ["ثالثه", 3], ["رابع", 4], ["رابعه", 4], ["خامس", 5], ["خامسه", 5], ["سادس", 6], ["سادسه", 6], ["سابع", 7], ["سابعه", 7], ["ثامن", 8], ["ثامنه", 8], ["تاسع", 9], ["تاسعه", 9], ["عاشر", 10], ["عاشره", 10]];
const WORDS = [["واحد", 1], ["اثنين", 2], ["اثنان", 2], ["ثلاثه", 3], ["ثلاث", 3], ["اربعه", 4], ["اربع", 4], ["خمسه", 5], ["خمس", 5], ["سته", 6], ["ست", 6], ["سبعه", 7], ["سبع", 7], ["ثمانيه", 8], ["ثماني", 8], ["ثمان", 8], ["تسعه", 9], ["تسع", 9], ["عشره", 10], ["عشر", 10], ["عشرين", 20], ["عشرون", 20], ["ثلاثين", 30], ["ثلاثون", 30], ["اربعين", 40], ["خمسين", 50]];

/** Arabic normalisation: digits → ASCII, no diacritics/tatweel, one form of alef/ya/ta marbuta, punctuation → spaces */
export function normCmd(s) {
  return String(s || "")
    .replace(/[٠-٩۰-۹]/g, (d) => DIGITS[d])
    .replace(/[ً-ٰٟـ‎‏]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .toLowerCase()
    .replace(/(\d)\s*[-–—_~]\s*(\d)/g, "$1 الى $2")
    .replace(/[،,؛;:!؟?()\[\]«»"'.\/\\]/g, " ")
    .replace(/\s+/g, " ").trim();
}

/** edit distance ≤ 1 (one letter missing, extra or changed) — tolerates typos like «صفحت», «الصفخات», «لخض» */
function near(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, e = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++e > 1) return false;
    if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
  }
  return e + (la - i) + (lb - j) <= 1;
}
const strip = (w) => w.replace(/^(و|ف|ب|ل)?(ال)?/, "");
const isPageWord = (w) => { const s = strip(w); return /^(صفح|صفه|صحف|صفج|صفخ)/.test(s) || ["ص", "صص", "page", "pages", "pg", "p", "pp"].includes(w) || near(s, "صفحه") || near(s, "صفحات"); };
const isChapterWord = (w) => [w, strip(w), w.replace(/^ال/, "")].some((s) => s === "فصل" || s === "فصول" || (s.length >= 3 && near(s, "فصل") && !/^\d/.test(s)) || near(s, "وحده")) || w === "chapter" || w === "unit";
const isToWord = (w) => ["الى", "الي", "ل", "لل", "حتى", "حتي", "لغايه", "غايه", "لحد", "to", "until", "و", "-"].includes(w) || near(w, "الى") || near(w, "حتى");
const lookup = (list, w) => { const s = strip(w); for (const [k, v] of list) if (s === k || w === k) return v; for (const [k, v] of list) if (k.length > 3 && near(s, k)) return v; return null; };
const wordNum = (w) => { const s = strip(w); for (const [k, v] of WORDS) if (s === k || w === k) return v; if (ORD.some(([k]) => s === k || w === k)) return null; for (const [k, v] of WORDS) if (k.length > 3 && near(s, k) && !ORD.some(([o]) => near(s, o) && !near(s, k))) return v; return null; };
const ordNum = (w) => lookup(ORD, w);

export function parsePageRequest(text) {
  const t = normCmd(text); if (!t) return null;
  const toks = t.split(" ");
  // numbers with their positions (digits first; number words only when no digit is present)
  let nums = [];
  toks.forEach((w, i) => { const m = w.match(/^(\d{1,4})$/) || w.match(/^[^\d]*?(\d{1,4})[^\d]*$/); if (m) nums.push({ v: +m[1], i }); });
  if (!nums.length) toks.forEach((w, i) => { const v = wordNum(w); if (v != null) nums.push({ v, i }); });
  const pageAt = toks.findIndex(isPageWord), chapAt = toks.findIndex(isChapterWord);
  // «الفصل الثاني» / «الفصل 3» (and no page word): a chapter request
  if (chapAt >= 0 && (pageAt < 0 || chapAt < pageAt)) {
    const after = nums.find((n) => n.i > chapAt && n.i <= chapAt + 2);
    const ord = toks.slice(chapAt + 1, chapAt + 3).map(ordNum).find((v) => v != null);
    const c = after ? after.v : ord;
    if (c != null && (pageAt < 0 || !nums.some((n) => n.i > pageAt))) return c >= 1 ? { kind: "chapter", chapter: c } : { kind: "error", error: "bad_chapter", message: "رقم الفصل غير صحيح." };
  }
  if (!nums.length) return pageAt >= 0 ? { kind: "error", error: "no_number", message: "لم أجد أرقام الصفحات. اكتب مثلاً: لخص الصفحات من 7 إلى 12." } : null;
  // prefer the numbers that come after the page word
  const scoped = pageAt >= 0 ? nums.filter((n) => n.i > pageAt) : nums;
  if (scoped.length) nums = scoped;
  let from, to;
  if (nums.length >= 2) {
    from = nums[0].v; to = nums[1].v;
  } else {
    const n = nums[0];
    const before = toks.slice(Math.max(0, n.i - 3), n.i).filter((w) => !isPageWord(w) && w !== "رقم");
    if (before.length && isToWord(before[before.length - 1]) && !before.some((w) => w === "من" || w === "from")) { /* «حتى الصفحة 12» with no start */
      return { kind: "error", error: "no_start", message: "حدّد بداية النطاق أيضاً، مثل: من 7 إلى " + n.v + "." };
    }
    from = to = n.v;
  }
  if (from > to) { const x = from; from = to; to = x; }
  if (from < 1) return { kind: "error", error: "bad_page", message: "أرقام الصفحات تبدأ من 1." };
  if (to - from + 1 > MAX_RANGE_PAGES) return { kind: "error", error: "too_long", message: "النطاق طويل جداً (" + (to - from + 1) + " صفحة). الحد الأقصى " + MAX_RANGE_PAGES + " صفحة في الملخص الواحد." };
  return { kind: "pages", from, to };
}

/** the printed-page range as a chapter-like scope over the book's pages (printed numbers → PDF pages); null when the book has none of those pages */
export function rangeChapter(pages, from, to) {
  const hit = pages.filter((p) => p.n != null && p.n >= from && p.n <= to);
  if (!hit.length) return null;
  const ps = hit.map((p) => p.p);
  return { idx: -1, title: from === to ? "الصفحة " + from : "الصفحات " + from + "–" + to, pdfStart: Math.min(...ps), pdfEnd: Math.max(...ps), pageStart: from, pageEnd: to };
}

/** the printed page numbers this book really has (for the «من … إلى …» limits) */
export function printedBounds(pages) {
  const ns = pages.map((p) => p.n).filter((n) => n != null);
  return ns.length ? { min: Math.min(...ns), max: Math.max(...ns) } : null;
}

export const scopeKey = (o) => (o.kind === "pages" ? "pg:" + o.from + "-" + o.to : "ch:" + o.chapter_index);
