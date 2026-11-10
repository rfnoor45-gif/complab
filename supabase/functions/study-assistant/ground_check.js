// @ts-nocheck — plain JavaScript shared with the web preview (build3.py strips `export` and inlines it as GroundCheck)
// After a summary is written, every bullet line is checked against the text of the pages that were actually read: a bullet whose
// content words are (almost) absent from those pages is not from the source — it is removed, and the section says so if nothing is left.
// Arabic-aware: diacritics/tatweel removed, alef/ya/ta-marbuta unified, the usual prefixes (ال، و، ب، ل، ف، ك) and suffixes (ات، ين، ون، ها، ه، ي) tolerated,
// OCR noise tolerated by matching a 4-letter stem. Paragraphs, headings and «لا يوجد» lines are kept as they are.

export const CHECKED = ['أهم المحاور', 'التعريفات', 'القوانين', 'الأمثلة', 'نقاط للحفظ'];
export const MIN_WORDS = 4;       // shorter bullets are not judged (too little evidence either way)
export const MIN_COVER = 0.5;     // at least half of the content words must occur in the pages

const STOP = new Set("في من على الى إلى عن ان أن إن او أو ثم مع هذا هذه ذلك تلك التي الذي الذين اللتي هو هي هم كان كانت يكون تكون كل بعض عند حيث لكن بين قد لا لم لن ما ماذا كما ايضا أيضا او غير اي أي يتم تم وهو وهي فهو فهي حتى منها منه فيها فيه عليها عليه به بها له لها لهم كذلك مثل خلال اذا إذا عندما بعد قبل حول ضمن نحو يمكن تعد يعد يعتبر تعتبر وذلك ولذلك لذلك وهذا وهذه the and of to in is a an for on with as by or".split(/\s+/).map((w) => w.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي")));

export function normAr(s) {
  return String(s || "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[ً-ٰٟـ‎‏]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .toLowerCase();
}
const words = (s) => normAr(s).split(/[^a-z0-9ء-ي]+/).filter(Boolean);
function variants(w) {
  const out = new Set([w]);
  let b = w;
  for (const p of ["وبال", "وال", "بال", "كال", "فال", "لل", "ال", "و", "ب", "ل", "ف", "ك"]) if (b.startsWith(p) && b.length - p.length >= 3) { b = b.slice(p.length); out.add(b); break; }
  for (const s of ["ات", "ين", "ون", "ان", "ها", "هم", "ه", "ي", "يه"]) if (b.endsWith(s) && b.length - s.length >= 3) { out.add(b.slice(0, -s.length)); }
  /* (no loose stem matching: it let unrelated sentences through) */
  return [...out];
}
/** the searchable vocabulary of the pages that were read */
export function sourceIndex(text) {
  const set = new Set();
  for (const w of words(text)) for (const v of variants(w)) set.add(v);
  return set;
}
/** share of a line's content words that occur in the source (null when the line has too few content words to judge) */
export function coverage(line, idx) {
  const cw = words(line.replace(/\(\s*ص[^)]*\)/g, " ")).filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
  if (cw.length < MIN_WORDS) return null;
  let hit = 0; for (const w of cw) if (variants(w).some((v) => idx.has(v))) hit++;
  return hit / cw.length;
}
/** content words of a line that do not occur in the source at all */
export function absent(line, idx) {
  return words(line.replace(/\(\s*ص[^)]*\)/g, " ")).filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w) && !variants(w).some((v) => idx.has(v)));
}
/** a bullet is unsupported when most of its words are missing, or when several specific words are missing and the rest is only common vocabulary */
export const unsupported = (line, idx) => { const c = coverage(line, idx); if (c === null) return false; return c < MIN_COVER || (absent(line, idx).length >= 4 && c < 0.8); };
/**
 * @param {string} summary  Markdown with "## section" headings
 * @param {string} source   the text of the pages that were read
 * @param {string} noneText what an empty section says
 * @returns {{ text: string, removed: string[] }}
 */
export function groundCheck(summary, source, noneText) {
  const idx = sourceIndex(source), removed = [];
  const parts = String(summary || "").split(/^(?=#{1,3}\s)/m);
  const out = parts.map((sec) => {
    const lines = sec.split("\n"); const head = /^#{1,3}\s/.test(lines[0]) ? lines.shift() : null;
    /* only the sections that must be lifted from the pages are checked word by word; the simplified explanations («شرح المفاهيم», «نقاط للفهم»,
       «العلاقات بين المواضيع») are allowed their own wording, and the page index holds only titles and numbers */
    if (!head || !CHECKED.some((k) => head.includes(k))) return sec;
    const kept = lines.filter((l) => {
      if (!/^\s*([-*•]|\d+[.)])\s+/.test(l)) return true;
      if (!unsupported(l, idx)) return true;
      removed.push(l.trim()); return false;
    });
    const body = kept.join("\n");
    if (head && !body.replace(/\s+/g, "") && noneText) return head + "\n" + noneText + "\n";
    return (head ? head + "\n" : "") + body;
  });
  return { text: out.join("").replace(/\n{3,}/g, "\n\n").trim(), removed };
}
