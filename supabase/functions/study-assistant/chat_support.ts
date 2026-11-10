// Conversation support shared by both assistants (pure functions, unit-testable in Node):
//  - follow-up resolution: "وشلون يشتغل؟" / "وما الفرق بينه وبين السابق؟" after an earlier question
//  - the student's first name used naturally (not in every message)
//  - the friendly-teacher persona
//  - the external-source fallback: only URLs that were really returned by the search step, only from allowed domains, always labelled as NOT from the book.
import { tokenize } from "./grounding.ts";

export type Turn = { role: "user" | "assistant"; content: string };

/** First name only, cleaned; null when the account has no usable name. */
export function firstName(full: unknown): string | null {
  if (typeof full !== "string") return null;
  const n = full.replace(/[^\p{L}\p{M}\s'.-]/gu, " ").trim().split(/\s+/)[0] ?? "";
  return n.length >= 2 && n.length <= 24 ? n : null;
}
/** Use the name on the first answer of a conversation and then only now and then (every 4th answer), never in every message. */
export function shouldUseName(assistantAnswersSoFar: number): boolean { return assistantAnswersSoFar === 0 || assistantAnswersSoFar % 4 === 3; }

export const PERSONA = [
  "أسلوبك: مدرّس ذكي ومتمكّن يشرح لطالب التعليم المهني في العراق كما يشرح لطالبه وجهاً لوجه.",
  "ابدأ بالجواب مباشرة. ممنوع المقدمات («بالتأكيد»، «سؤال ممتاز»، «يسعدني…»)، وممنوع إعادة صياغة السؤال، وممنوع الاعتذار، ولا تُلقِ التحية في كل رسالة.",
  "السؤال البسيط يُجاب بجملة إلى ثلاث جمل فقط ولا يتحوّل إلى محاضرة. التفصيل حين يطلبه الطالب (اشرح بالتفصيل، وضّح أكثر) أو حين يحتاجه السؤال فعلاً (مقارنة، خطوات، حل مسألة).",
  "أعطِ مثالاً قصيراً من الواقع إذا كان يجعل الفكرة أوضح، ولا تضف أمثلة لا حاجة لها.",
  "الطالب قد يكتب بلهجته العراقية وبأخطاء إملائية: افهم المقصود ولا تصحّح كلامه، وأجب بالعربية الفصحى المبسّطة بكلمات سهلة.",
  "كن دقيقاً: إن لم تكن متأكداً فقل ذلك بدل التخمين، ولا تخترع مصدراً أو رقم صفحة أو رابطاً.",
].join("\n");
export function personaLine(name: string | null, useName: boolean): string {
  if (!name) return PERSONA;
  return PERSONA + "\n" + `اسم الطالب: ${name}. ` + (useName ? `يمكنك أن تنادي الطالب باسمه مرة واحدة فقط وبشكل طبيعي داخل الشرح (مثل: «انتبه يا ${name} إلى…») ومن غير تحية.` : "لا تذكر اسمه في هذه الإجابة (ذكرته مؤخراً).");
}

const ANAPHORA = /(^|\s)(هذا|هذه|هذي|هاذا|ذلك|تلك|هو|هي|هم|هما|ها|له|لها|لهم|منه|منها|عنه|عنها|فيه|فيها|به|بها|بينهما|بينهم|السابق|السابقه|السابقة|نفسه|نفسها|الاول|الاولي|الثاني|الثانيه|الثانية|الاخير|الاخيره|الاخيرة)(\s|$)/;
const CONT = /^(و|ف|طيب|طيّب|اذن|إذن|يعني|وبعدين|وكيف|وليش|ولماذا|وما|وشنو|وشلون|وين|كمل|اكمل|أكمل|زيد|زد|وضح|اشرح|بسط|مثال|عطني)/;
export type FollowUp = { question: string; usedHistory: boolean; topic: string[] };
/** If the question only makes sense with the previous turns, append the earlier topic words so retrieval (and the model) can find the right passage. */
export function resolveFollowUp(question: string, history: Turn[]): FollowUp {
  const prev = history.filter((t) => t.role === "user").slice(-2);
  const toks = tokenize(question);
  if (!prev.length) return { question, usedHistory: false, topic: [] };
  const q = question.replace(/[؟?!،.]+/g, " ").trim();
  const anaphoric = toks.length <= 1 || (toks.length <= 3 && (ANAPHORA.test(q) || CONT.test(q))) || (ANAPHORA.test(q) && toks.length <= 4);
  if (!anaphoric) return { question, usedHistory: false, topic: [] };
  const seen = new Set(toks), topic: string[] = [];
  for (let k = prev.length - 1; k >= 0 && topic.length < 5; k--) for (const w of tokenize(prev[k].content)) { if (!seen.has(w) && topic.length < 5) { seen.add(w); topic.push(w); } }
  if (!topic.length) return { question, usedHistory: false, topic: [] };
  return { question: `${question} ${topic.join(" ")}`, usedHistory: true, topic };
}

/** Compact earlier turns for the prompt (the model sees what "it / that / the previous one" refers to). */
export function historyText(history: Turn[], max = 4): string {
  const h = history.slice(-max * 2).map((t) => `${t.role === "user" ? "الطالب" : "المساعد"}: ${t.content.replace(/\s+/g, " ").slice(0, 400)}`);
  return h.length ? "المحادثة السابقة (للفهم فقط، وليست مصدراً للمعلومة):\n" + h.join("\n") : "";
}

// ------------------------- external sources (used only when the books do not contain the answer) -------------------------
export type WebResult = { title: string; url: string; snippet: string };
/** Trusted, mostly vendor/reference documentation. Anything else returned by a search engine is discarded. */
export const ALLOWED_DOMAINS = [
  "wikipedia.org", "britannica.com", "intel.com", "amd.com", "nvidia.com", "arm.com", "microsoft.com", "learn.microsoft.com", "cisco.com", "ibm.com", "oracle.com",
  "cloudflare.com", "kingston.com", "seagate.com", "westerndigital.com", "samsung.com", "techtarget.com", "howstuffworks.com", "ieee.org", "acm.org",
  "developer.mozilla.org", "w3.org", "ietf.org", "rfc-editor.org", "computerhope.com", "tutorialspoint.com", "geeksforgeeks.org", "electronics-tutorials.ws",
];
export function hostOf(u: string): string | null { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.hostname.toLowerCase() : null; } catch { return null; } }
export function isAllowed(u: string, allow = ALLOWED_DOMAINS): boolean { const h = hostOf(u); return !!h && allow.some((d) => h === d || h.endsWith("." + d)); }
export function filterResults(rs: WebResult[], allow = ALLOWED_DOMAINS, max = 5): WebResult[] {
  const seen = new Set<string>(), out: WebResult[] = [];
  for (const r of rs ?? []) { if (!r || typeof r.url !== "string" || !isAllowed(r.url, allow) || seen.has(r.url)) continue; seen.add(r.url); out.push({ title: String(r.title ?? "").slice(0, 160), url: r.url, snippet: String(r.snippet ?? "").slice(0, 600) }); if (out.length >= max) break; }
  return out;
}
export function buildExternalPrompt(question: string, results: WebResult[], persona: string, hist = ""): { system: string; user: string } {
  const system = [
    "أنت مساعد دراسي لطلاب التعليم المهني في العراق (حاسوب وتقنية معلومات). المعلومة المطلوبة لم تُوجد في الكتاب المدرسي، فستجيب الآن من مصادر خارجية معطاة لك فقط.",
    "اعتمد فقط على المقاطع المرقّمة من نتائج البحث. لا تضف معلومة من خارجها ولا تخترع روابط أو أرقام صفحات.",
    "أعد JSON فقط: {\"insufficient\":false,\"answer\":\"...\",\"sources\":[رقم المقطع المستعمل]}. إن لم تكفِ النتائج فأعد {\"insufficient\":true}.",
    "اكتب الإجابة موجزة وواضحة. لا تكتب أنها من الكتاب، ولا تذكر الروابط داخل النص (تُضاف تلقائياً).",
    persona,
  ].join("\n");
  const ctx = results.map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet}`).join("\n\n");
  return { system, user: `${hist ? hist + "\n\n" : ""}نتائج البحث:\n${ctx}\n\nسؤال الطالب: ${question}` };
}
export type ExternalAnswer = { status: "external"; answer: string; sources: { title: string; url: string }[]; label: string } | { status: "none" };
export const EXTERNAL_LABEL = "هذه المعلومة ليست من الكتاب المدرسي، بل من مصدر خارجي:";
/** Sources are rebuilt from the search results the model pointed at (never from model-written URLs). */
export function finalizeExternal(modelText: string, results: WebResult[]): ExternalAnswer {
  let j: any; try { const m = modelText.match(/\{[\s\S]*\}/); j = JSON.parse(m ? m[0] : modelText); } catch { return { status: "none" }; }
  if (!j || j.insufficient === true || typeof j.answer !== "string" || !j.answer.trim()) return { status: "none" };
  const used = [...new Set((Array.isArray(j.sources) ? j.sources : []).filter((n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= results.length) as number[])];
  if (!used.length) return { status: "none" };            // an external answer without a verifiable source is not shown as sourced
  return { status: "external", answer: j.answer.trim(), sources: used.map((n) => ({ title: results[n - 1].title, url: results[n - 1].url })), label: EXTERNAL_LABEL };
}
/** Last resort (no search service configured / nothing found): general technical knowledge, plainly labelled, with NO invented source. */
export const GENERAL_LABEL = "لم أجد هذه المعلومة في الكتاب المدرسي، وما يلي معرفة تقنية عامة وليست من الكتاب (ولا أستطيع ذكر مصدر محدد لها):";
export function buildGeneralPrompt(question: string, persona: string, hist = ""): { system: string; user: string } {
  return { system: ["أنت مساعد دراسي لطلاب التعليم المهني في العراق (حاسوب وتقنية معلومات). المعلومة لم تُوجد في الكتاب المدرسي.", "أجب من معرفتك التقنية العامة الموثوقة بإيجاز ودقة، ولا تذكر أرقام صفحات أو أسماء كتب أو روابط ولا تدّعِ أنها من الكتاب. إن لم تكن متأكداً فقل ذلك.", "إن كان السؤال خارج الحاسوب والإلكترونيات والشبكات فاعتذر بلطف في جملة.", persona].join("\n"), user: `${hist ? hist + "\n\n" : ""}سؤال الطالب: ${question}` };
}

/** v2 external prompt: plain streamed answer with the same one-line decision (##OK## / ##NO##) and [n] marks as the book prompt; sources are rebuilt from the marks. */
export function buildExternalPromptV2(question: string, results: WebResult[], persona: string, hist = ""): { system: string; user: string } {
  const system = [
    "أنت معلّم مساعد لطلاب التعليم المهني في العراق (حاسوب وتقنية معلومات). المعلومة لم تُوجد في الكتاب المدرسي، فستجيب من نتائج بحث خارجية معطاة لك فقط.",
    "اعتمد على المقاطع المرقّمة فقط، وضع رقم المقطع بين قوسين مربعين مثل [2] بعد كل جملة تعتمد عليه. لا تخترع روابط ولا أرقام صفحات ولا تضف معلومة من خارجها.",
    "السطر الأول من ردك: ##OK## إن كانت النتائج تكفي، أو ##NO## إن لم تكفِ (ولا تكتب بعده شيئاً). ثم اكتب الإجابة من السطر التالي، موجزة وواضحة، ولا تذكر الروابط داخل النص.",
    persona,
  ].join("\n");
  const ctx = results.map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet}`).join("\n\n");
  return { system, user: `${hist ? hist + "\n\n" : ""}نتائج البحث:\n${ctx}\n\nسؤال الطالب: ${question}` };
}
