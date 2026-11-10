// Questions ABOUT the books themselves ("ما هي كتبي؟"، "ما فصول كتاب الشبكات؟"، "هل ترى كتاب الصيانة؟"، "عن ماذا يتحدث هذا الكتاب؟") are answered from the catalogue of the student's
// stage — the same uploaded/indexed books the assistant retrieves from — with NO model call and nothing invented (only titles, page counts and chapter titles that really exist).
// Before this, such questions went through the passage gate, found no "content words", fell to general knowledge and the assistant seemed unable to see books that are uploaded.
import { norm } from "./understand.ts";

export type BookInfo = { title: string; subject?: string; pages?: number; indexedPages?: number; chapters: string[] };

const BOOK_NOUN = /(^| )(ال)?(كتاب|كتب|كتابي|كتبي|كتابك|كتبك|المنهج|منهج|مناهج|المناهج|مرحلتي)( |$)/;
const META = /(فصول|فصل كم|كم فصل|محتويات|محتوي|فهرس|عناوين|مواضيع|ابواب|يتحدث|يتناول|يحتوي|يشرح|يتكلم|موجود|موجوده|متوفر|متوفره|مرفوع|مرفوعه|مفهرس|ترى|تري|تشوف|تقرا|تقراء|تشوفون|عندك|عندي|لدي|لديك|اعرض|اعرضلي|اظهر|شنو|ايش|ما هي|ماهي|كم كتاب|اي كتب|اي كتاب|قائمه|قائمة)/;
const CONTENT_Q = /(ما هو|ما هي|ماهو|ماهي|شنو هو|شنو هي|اشرح|وضح|عرف|كيف|لماذا|ليش)\s+(ال)?(?!كتاب|كتب|منهج|مناهج)\S+/;
const STOP = new Set(["كتاب", "كتب", "الكتاب", "الكتب", "ال", "في", "من", "عن", "على", "مع", "هذا", "هذه", "ما", "هي", "هو", "ماهي", "ماذا", "شنو", "ايش", "كم", "اي", "هل", "الحاسوب", "حاسوب", "المرحله", "مرحله", "مرحلتي", "المنهج", "منهج", "المادة", "ماده", "فصول", "محتويات", "مواضيع", "فهرس", "عناوين", "يتحدث", "يتناول", "يحتوي", "يشرح"]);
const toks = (s: string) => norm(s).replace(/[؟?!،.,:;«»"'()\[\]]+/g, " ").split(/\s+/).map((w) => w.replace(/^(وال|بال|كال|فال|لل|ال)/, "")).filter((w) => w.length >= 3 && !STOP.has(w));

/** Cheap pre-check (no data needed): could this question be about the books themselves? */
export function looksLikeBookQuestion(q: string): boolean {
  const n = norm(q).replace(/[؟?!،.]+/g, " ").replace(/\s+/g, " ").trim();
  return BOOK_NOUN.test(n) && META.test(n);
}

/** Books of the stage whose title/subject share words with the question, best first. */
export function matchBooks(q: string, books: BookInfo[]): BookInfo[] {
  const qt = new Set(toks(q));
  const scored = books.map((b) => { const bt = new Set(toks(b.title + " " + (b.subject ?? ""))); let s = 0; for (const w of bt) if (qt.has(w)) s += w.length >= 5 ? 2 : 1; return { b, s }; }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  if (!scored.length) return [];
  return scored.filter((x) => x.s === scored[0].s).map((x) => x.b);
}

const num = (n: number) => String(n);
const fusul = (n: number) => (n === 1 ? "فصل واحد" : n === 2 ? "فصلان" : n <= 10 ? `${n} فصول` : `${n} فصلاً`);
const bookLine = (b: BookInfo) => `- **${b.title}**${b.chapters.length ? ` — ${fusul(b.chapters.length)}` : ""}${b.pages ? `، ${num(b.pages)} صفحة` : ""}`;
const chapterList = (b: BookInfo, max = 24) => b.chapters.slice(0, max).map((c, i) => `${i + 1}. ${c.replace(/^\d+\.\s*/, "")}`).join("\n") + (b.chapters.length > max ? `\n… و${num(b.chapters.length - max)} فصلاً آخر` : "");

/** The answer (markdown) when the question is about the books, or null when it is an ordinary content question. */
export function bookQuestion(q: string, books: BookInfo[]): string | null {
  if (!looksLikeBookQuestion(q) || !books.length) return null;
  const n = norm(q).replace(/[؟?!،.]+/g, " ").replace(/\s+/g, " ").trim();
  if (CONTENT_Q.test(n) && !/(فصول|محتويات|فهرس|مواضيع|ابواب|يتحدث|يتناول|يحتوي|موجود|متوفر|مرفوع|ترى|تشوف|عندك|عندي|كم كتاب|اي كتب)/.test(n)) return null;
  const m = matchBooks(q, books);
  const wantsContents = /(فصول|محتويات|محتوي|فهرس|عناوين|مواضيع|ابواب|يتحدث|يتناول|يحتوي|يشرح|يتكلم|كم فصل)/.test(n);
  const wantsSee = /(ترى|تري|تشوف|تقرا|تقراء|موجود|موجوده|متوفر|متوفره|مرفوع|مرفوعه|مفهرس|عندك|عندي|لدي|لديك)/.test(n);
  const pick = m.length === 1 ? m[0] : (books.length === 1 ? books[0] : null);
  if (pick && wantsContents && pick.chapters.length) return `**${pick.title}** يضم ${fusul(pick.chapters.length)}:\n${chapterList(pick)}\n\nاسألني عن أي موضوع منها وسأشرحه لك.`;
  if (pick && wantsSee) return `نعم، «${pick.title}» متوفر ومفهرس عندي${pick.pages ? ` (${num(pick.pages)} صفحة)` : ""}، وأجيبك منه مباشرة مع ذكر الصفحة.`;
  if (pick) return `**${pick.title}**${pick.pages ? ` — ${num(pick.pages)} صفحة` : ""}${pick.chapters.length ? `\n${chapterList(pick)}` : ""}`;
  if (m.length > 1) return `عندك أكثر من كتاب بهذا الاسم تقريباً:\n${m.map(bookLine).join("\n")}\nأيّها تقصد؟`;
  // no particular book named: the whole list for the stage
  return `الكتب المتوفرة لمرحلتك (${num(books.length)}):\n${books.map(bookLine).join("\n")}\n\nأستطيع الإجابة من أي منها، فقط اسأل عن الموضوع.`;
}

/** One line for the prompts, so the model never claims it cannot see a book that is uploaded. */
export function catalogNote(books: BookInfo[]): string {
  if (!books.length) return "";
  return `الكتب المفهرسة المتاحة لهذا الطالب الآن: ${books.map((b) => `«${b.title}»`).join("، ")}. لا تقل إنك لا ترى كتاباً منها؛ إن لم تجد المعلومة فقل «لم أجدها في كتبك» فقط.`;
}
