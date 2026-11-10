// mode "quiz": ONE multiple-choice question written by the model from ONE passage of the student's own book (chosen here, on the
// server, from the same index the academic assistant uses). The question is only returned if it passes the same checks the app
// applies (tools/web_preview/main4_challenges.js validateGen): exact format, 4 distinct options, the quote is verbatim in the
// passage and the correct option is supported by the passage. Otherwise the client is told it was rejected — nothing is invented.
import { normalizeAr, quoteInChunk, tokenize, type Chunk } from "./grounding.ts";

export type QuizItem = { stem: string; options: string[]; answer: number; explanation: string; quote: string };

/** clean Arabic passages of a reasonable length, optionally restricted to a printed page range (a lesson / the current section) */
export function quizPassages(docs: Chunk[], pages: [number, number] | null): Chunk[] {
  const ok = (c: Chunk) => {
    const t = c.text.replace(/\s+/g, " ").trim();
    if (t.length <= 220 || t.length >= 1400) return false;
    if ((t.match(/[ء-ي]/g) ?? []).length / t.length <= 0.6) return false;
    if (pages && c.pageStart != null) { const e = c.pageEnd ?? c.pageStart; if (e < pages[0] || c.pageStart > pages[1]) return false; }
    if (pages && c.pageStart == null) return false;
    return true;
  };
  return docs.filter(ok);
}

export function quizPrompt(passage: string): { system: string; user: string } {
  return {
    system: "أنت تصمّم سؤال اختيار من متعدد لطالب في التعليم المهني (الحاسوب). استعمل المقطع المعطى فقط ولا تضف أي معلومة من خارجه. أعد JSON فقط دون أي نص آخر.",
    user: `المقطع:\n${passage}\n\nأعد JSON فقط بالشكل: {"stem":"نص السؤال","options":["أ","ب","ج","د"],"answer":رقم الخيار الصحيح من 0 إلى 3,"explanation":"سبب الإجابة بجملة واحدة","quote":"جملة منسوخة حرفياً من المقطع (6 كلمات فأكثر) تدعم الإجابة الصحيحة"}. يجب أن يكون خيار واحد فقط صحيحاً بحسب المقطع، والخيارات الأخرى معقولة لكنها خاطئة بحسب المقطع.`,
  };
}

export function parseQuiz(raw: string): unknown {
  const m = String(raw ?? "").match(/\{[\s\S]*\}/);
  try { return JSON.parse(m ? m[0] : raw); } catch (_) { return null; }
}

/** null = accepted; otherwise the reason it was rejected (same codes as the app) */
export function validateQuiz(j: unknown, passage: string): string | null {
  const o = j as Partial<QuizItem> | null;
  if (!o || typeof o.stem !== "string" || !Array.isArray(o.options) || o.options.length !== 4 || !Number.isInteger(o.answer) || (o.answer as number) < 0 || (o.answer as number) > 3 || typeof o.quote !== "string") return "format";
  const opts = o.options.map((x) => String(x).trim());
  if (new Set(opts.map(normalizeAr)).size !== 4 || opts.some((x) => !x || x.length > 140)) return "options";
  if (o.stem.length < 12 || o.stem.length > 240) return "stem";
  if (!quoteInChunk(o.quote, passage)) return "quote";
  const tk = tokenize(opts[o.answer as number]);
  if (tk.length) { const pt = new Set(tokenize(passage)); if (tk.filter((w) => pt.has(w)).length / tk.length < 0.5) return "unsupported"; }
  return null;
}

export function cleanItem(j: QuizItem): QuizItem {
  return { stem: j.stem.trim(), options: j.options.map((x) => String(x).trim()), answer: j.answer, explanation: String(j.explanation ?? "").trim().slice(0, 400), quote: j.quote.trim() };
}
