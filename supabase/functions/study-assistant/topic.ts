// Conversation topic → suggestions, and "does this question need a clarification first?". Pure and deterministic (no model, no network) so it is unit-tested
// and shared by the Edge Function, the web preview and the Flutter WebView chat.
import { norm, understand } from "./understand.ts";

export type Domain = "network" | "cpu" | "memory" | "storage" | "hardware" | "maintenance" | "logic" | "software" | "security" | "general";

// canonical glossary ids (understand.ts TERMS) → domain
const BY_TERM: Record<string, Domain> = {
  router: "network", switch: "network", modem: "network", ip: "network", dns: "network", lan: "network",
  cpu: "cpu", microprocessor: "cpu", alu: "cpu", register: "cpu", bus: "cpu",
  ram: "memory", rom: "memory", cache: "memory",
  hdd: "storage", ssd: "storage",
  motherboard: "hardware", gpu: "hardware", psu: "hardware", case: "hardware", pcie: "hardware", usb: "hardware", bios: "hardware", cooler: "maintenance", heatsink: "maintenance", thermalpaste: "maintenance", fan: "maintenance",
  gate: "logic", flipflop: "logic", transistor: "logic",
  os: "software", firmware: "software", virus: "security",
};
// extra words that the glossary does not carry
const WORDS: [RegExp, Domain][] = [
  [/(شبك|انترنت|الانترنت|واي فاي|wifi|wi fi|بروتوكول|tcp|udp|http|ping|بنك|كيبل|كابل|اتصال|اتصالات|محول شبك|نطاق|اقنعه|قناع|بوابه افتراض|firewall|جدار ناري|topology|توبولوجي)/, "network"],
  [/(معالج|cpu|8085|8086|assembly|اسمبلي|تجميع برمج|تعليمه|تعليمات|مسجل|ناقل|دورة التنفيذ|fetch|decode|المعالجات)/, "cpu"],
  [/(ذاكر|ram|rom|كاش|cache|ddr)/, "memory"],
  [/(هارد|قرص|ssd|hdd|تخزين|nvme|sata|تقسيم|partition|فورمات|format)/, "storage"],
  [/(لوحه ام|motherboard|مجهز|باور|psu|كرت|فتحه|منفذ|usb|تجميع الحاسوب|تركيب)/, "hardware"],
  [/(صيانه|عطل|اعطال|لا يعمل|مشكله|فحص|تشخيص|صوت بيب|beep|حراره|تسخين|مبرد|غبار)/, "maintenance"],
  [/(بوابه|بوابات|منطق|منطقي|and|or|not|nand|nor|xor|جدول الحقيقه|ثنائي|عشري|سداسي|boolean|بولي|قلاب|flip|مبسط|كارنو|karnaugh|جمع|عداد)/, "logic"],
  [/(نظام التشغيل|windows|ويندوز|وورد|word|اكسل|excel|باوربوينت|powerpoint|برنامج|تطبيق|ملف|مجلد|طباعه|انشاء مستند)/, "software"],
  [/(فيروس|حمايه|امن|اختراق|كلمه مرور|باسورد|antivirus|مضاد|تشفير|نسخ احتياط)/, "security"],
];

/** Domain of one piece of text, or null when nothing recognisable is in it. */
const memo = new Map<string, Domain | null>();
export function domainOf(text: string): Domain | null {
  const key = String(text ?? "").slice(0, 600);
  if (memo.has(key)) return memo.get(key)!;
  const d = domainOf0(key);
  if (memo.size > 300) memo.clear();
  memo.set(key, d); return d;
}
function domainOf0(text: string): Domain | null {
  const t = norm(String(text ?? ""));
  if (!t.trim()) return null;
  try { for (const id of understand(text).terms) if (BY_TERM[id]) return BY_TERM[id]; } catch { /* fall through to the word patterns */ }
  for (const [re, d] of WORDS) if (re.test(t)) return d;
  return null;
}

/** The domain of the conversation so far: the most recent question that names something recognisable wins (a topic change is followed at once), then the answers. */
export function conversationDomain(turns: { role: string; text?: string; content?: string }[]): Domain {
  const txt = (m: { text?: string; content?: string }) => String(m.text ?? m.content ?? "");
  const users = turns.filter((m) => m.role === "user").slice(-3).reverse();
  for (const m of users) { const d = domainOf(txt(m)); if (d) return d; }
  const ai = turns.filter((m) => m.role !== "user").slice(-1);
  for (const m of ai) { const d = domainOf(txt(m).slice(0, 600)); if (d) return d; }
  return "general";
}

const BANK: Record<Domain, string[]> = {
  network: ["ما الفرق بين الموجّه والمبدّل؟", "كيف يصل الجهاز إلى الإنترنت؟", "ما هو عنوان IP؟", "ما وظيفة DNS؟", "اشرح لي أنواع الشبكات"],
  cpu: ["ما وظيفة وحدة الحساب والمنطق؟", "اشرح دورة جلب وتنفيذ التعليمة", "ما الفرق بين المسجلات والذاكرة؟", "ما هي النواقل في المعالج؟", "كيف يتعامل المعالج مع التعليمات؟"],
  memory: ["ما الفرق بين RAM وROM؟", "ما هي ذاكرة الكاش ولماذا تُستخدم؟", "ماذا يحدث للرام عند إطفاء الجهاز؟", "كيف أعرف حجم الذاكرة المناسب؟"],
  storage: ["ما الفرق بين HDD وSSD؟", "كيف يخزّن القرص الصلب البيانات؟", "ما معنى تقسيم القرص؟", "ما هي واجهات التوصيل SATA وNVMe؟"],
  hardware: ["ما وظيفة اللوحة الأم؟", "كيف أركّب المعالج بشكل صحيح؟", "ما وظيفة مجهز القدرة؟", "ما أنواع فتحات التوسع؟"],
  maintenance: ["الجهاز لا يعمل، من أين أبدأ الفحص؟", "ما أسباب ارتفاع حرارة المعالج؟", "كيف أنظّف الحاسوب بأمان؟", "ماذا تعني أصوات البيب عند التشغيل؟"],
  logic: ["اشرح البوابات المنطقية الأساسية", "كيف أبسّط دالة منطقية؟", "ما الفرق بين الدارة التوافقية والتتابعية؟", "كيف أحوّل رقماً من العشري إلى الثنائي؟"],
  software: ["ما وظيفة نظام التشغيل؟", "ما الفرق بين البرنامج والتطبيق؟", "كيف أنظّم الملفات والمجلدات؟", "أعطني نصيحة لاستخدام المحرّر النصي"],
  security: ["كيف أحمي جهازي من الفيروسات؟", "ما الفرق بين الفيروس والديدان؟", "كيف أختار كلمة مرور قوية؟", "لماذا نأخذ نسخة احتياطية؟"],
  general: ["ما أهم أجزاء الحاسوب؟", "اشرح لي كيف يعمل الحاسوب ببساطة", "ما الفرق بين العتاد والبرمجيات؟", "ما أهم ما يتناوله منهج مرحلتي؟"],
};

/** Suggested questions for this conversation; never repeats a question already asked. */
export function suggestionsFor(turns: { role: string; text?: string; content?: string }[], max = 4): string[] {
  const d = conversationDomain(turns);
  const asked = new Set(turns.filter((m) => m.role === "user").map((m) => norm(String(m.text ?? m.content ?? "")).replace(/[؟?\s]+/g, "")));
  const out = BANK[d].filter((q) => !asked.has(norm(q).replace(/[؟?\s]+/g, "")));
  return out.slice(0, max);
}

/** A question that names nothing ("اشرح لي هذا", "كيف يعمل؟") and has no earlier turn to lean on → ask which topic, instead of guessing or calling the model. */
export function clarification(question: string, hasHistory: boolean, name?: string | null): string | null {
  if (hasHistory) return null;
  let u; try { u = understand(question, { selected: null }); } catch { return null; }
  const vague = u.needsContext || (u.terms.length === 0 && u.clean.split(" ").filter((w) => w.length > 2).length <= 1 && /^(اشرح|وضح|فسر|شرح|ساعدني|اريد|بدي|شنو|ايش|كيف|وين|ليش)?\s*(لي|لي هذا|هذا|هذه|ذاك|شي|شيء)?$/.test(norm(u.clean).trim()));
  if (!vague) return null;
  return `${name ? name + "، " : ""}أي موضوع تقصد؟ اكتب اسمه، مثل: «ما هي الذاكرة العشوائية؟» أو «كيف يعمل الموجّه؟»، وسأشرحه لك.`;
}
