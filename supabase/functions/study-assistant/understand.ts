// Query understanding: runs BEFORE retrieval / the model. Pure and deterministic (no network, no model), so it is unit-testable and cannot change the meaning by "creativity".
// It (1) normalizes the text, (2) maps Iraqi dialect to Modern Standard Arabic, (3) maps spelling variants of technical terms (Arabic and English) to one canonical term,
// (4) fixes remaining typos only when ONE close known word exists (edit distance), (5) detects the intent, (6) resolves "this part / its function" to the selected 3D component.
// It never drops words that carry meaning and never answers anything.

const DIAC = /[ً-ٰٟـ‎‏‪-‮‌‍]/g;
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩", FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
/** Same normalization the search index uses (alef/yaa/taa-marbuta unified) — duplicated here so this file has no imports. */
export function norm(t: string): string {
  return t.replace(DIAC, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ی/g, "ي").replace(/ک/g, "ك").replace(/[ڤ]/g, "ف").replace(/[پ]/g, "ب").replace(/[چ]/g, "ك").replace(/[گ]/g, "ك").toLowerCase();
}
const stripPrefix = (w: string) => w.replace(/^(وال|بال|كال|فال|لل|ال)/, "");

export type Correction = { from: string; to: string; kind: "dialect" | "term" | "typo" };
export type Intent = "define" | "function" | "how_works" | "difference" | "why" | "failure" | "steps" | "example" | "list" | "simplify" | "deepen" | "ask";
export type Understood = {
  original: string;
  /** cleaned text (diacritics/tatweel/stretched letters/digits/punctuation) — no meaning change */
  clean: string;
  /** the question in plain Modern Standard Arabic, with technical terms in their canonical spelling */
  rewritten: string;
  intent: Intent;
  /** canonical term ids found in the question (e.g. "cooler", "ram") */
  terms: string[];
  corrections: Correction[];
  /** the question points at "this part / it / its function" rather than naming something */
  refersToSelected: boolean;
  /** nothing but a pointer remains and there is no selected part to resolve it against */
  needsContext: boolean;
  /** alternative phrasings of the same question (term synonyms) to try when the first retrieval finds nothing */
  variants: string[];
};

// ---------- glossary: canonical term, written variants (Arabic dialect/typos, English typos), and book-style synonyms used only for retrieval ----------
type Term = { id: string; ar: string; en?: string; variants: string[]; syn?: string[] };
export const TERMS: Term[] = [
  { id: "cooler", ar: "المبرد", en: "CPU cooler", variants: ["المبراد", "مبراد", "مبرد", "المبرده", "مبرده", "المبرّد", "كولر", "الكولر", "cooler", "cpu cooler", "coler", "colar", "cooller", "kooler", "مبرد المعالج", "مبراد المعالج", "مروحه المعالج", "مروحة المعالج", "مروحه التبريد"], syn: ["المبرد", "مروحة التبريد", "التبريد"] },
  { id: "heatsink", ar: "المشتت الحراري", en: "Heat sink", variants: ["المشتت الحراري", "مشتت حراري", "المشتت", "هيت سينك", "هيتسينك", "heatsink", "heat sink", "heatsnik", "heat sinc", "hitsink", "زعانف التبريد", "الزعانف"], syn: ["المشتت الحراري", "التبريد", "حراري"] },
  { id: "thermalpaste", ar: "المعجون الحراري", en: "Thermal paste", variants: ["معجون حراري", "المعجون الحراري", "معجون المعالج", "المعجون", "سلكون المعالج", "thermal paste", "thermal past", "termal paste", "thermalpaste"], syn: ["معجون حراري", "معجون"] },
  { id: "fan", ar: "المروحة", en: "Fan", variants: ["مروحه", "المروحه", "فان", "الفان", "fan", "fann", "مراوح", "المراوح"], syn: ["المروحة", "مروحة"] },
  { id: "cpu", ar: "المعالج", en: "CPU", variants: ["المعالج", "معالج", "المعالج المركزي", "معالج مركزي", "بروسسر", "بروسيسر", "بروسيسور", "البروسسر", "سي بي يو", "سي بي او", "سيبيو", "سي بي يوو", "cpu", "cbu", "cpuu", "processor", "proccesor", "procesor", "prosesor", "processer", "proccessor"], syn: ["المعالج", "المعالج الدقيق", "وحدة المعالجة المركزية", "CPU"] },
  { id: "microprocessor", ar: "المعالج الدقيق", en: "Microprocessor", variants: ["المعالج الدقيق", "معالج دقيق", "المايكروبروسسر", "مايكروبروسسر", "ميكروبروسسر", "microprocessor", "micro processor", "microprocesor"], syn: ["المعالج الدقيق", "المعالجات الدقيقة"] },
  { id: "ram", ar: "الذاكرة العشوائية RAM", en: "RAM", variants: ["الرام", "رام", "الرامات", "رامات", "الذاكره العشوائيه", "ذاكره عشوائيه", "الذاكرة العشوائية", "ذاكرة الوصول العشوائي", "ذاكره الوصول العشوائي", "ram", "rram", "rama", "ramm", "رم"], syn: ["الذاكرة العشوائية", "ذاكرة الوصول العشوائي", "RAM"] },
  { id: "rom", ar: "ذاكرة القراءة فقط ROM", en: "ROM", variants: ["الروم", "روم", "ذاكره القراءه فقط", "ذاكرة القراءة فقط", "rom", "romm"], syn: ["ذاكرة القراءة فقط", "ROM"] },
  { id: "motherboard", ar: "اللوحة الأم", en: "Motherboard", variants: ["اللوحه الام", "لوحه ام", "اللوحة الام", "لوحة أم", "المذربورد", "مذربورد", "مذر بورد", "المذر بورد", "مثربورد", "مدر بورد", "الماذربورد", "ماذربورد", "motherboard", "mother board", "motherbord", "mothrboard", "mainboard", "mother bord", "motherboar", "motherbaord"], syn: ["اللوحة الأم", "اللوحه الام"] },
  { id: "gpu", ar: "بطاقة الرسوم GPU", en: "GPU", variants: ["كرت الشاشه", "كارت الشاشه", "كرت الشاشة", "كارت الشاشة", "كرت الرسوم", "كارت الرسوم", "كرت شاشه", "بطاقه الرسوم", "بطاقة الرسوم", "بطاقة العرض", "كرافك", "الكرافك", "gpu", "graphics card", "graphic card", "graphics", "vga"], syn: ["بطاقة الرسوم", "بطاقة العرض", "بطاقة الشاشة", "GPU"] },
  { id: "psu", ar: "مجهز القدرة", en: "Power supply (PSU)", variants: ["مجهز القدره", "مجهز القدرة", "الباور", "باور", "باور سبلاي", "الباور سبلاي", "مجهز الطاقه", "مجهز الطاقة", "psu", "power supply", "power suply", "powr supply", "power sply", "powersupply"], syn: ["مجهز القدرة", "مجهز القدره"] },
  { id: "hdd", ar: "القرص الصلب", en: "Hard disk", variants: ["الهارد", "هارد", "الهارد دسك", "هارد دسك", "هاردسك", "القرص الصلب", "قرص صلب", "القرص الصلد", "hdd", "hard disk", "hard disc", "harddisk", "hard drive", "harddrive", "hardisk"], syn: ["القرص الصلب", "HDD"] },
  { id: "ssd", ar: "قرص الحالة الصلبة SSD", en: "SSD", variants: ["اس اس دي", "الاس اس دي", "ssd", "sdd", "ssdd", "solid state", "solid state drive"], syn: ["SSD", "الحالة الصلبة"] },
  { id: "bios", ar: "البايوس BIOS", en: "BIOS", variants: ["البايوس", "بايوس", "البيوس", "بيوس", "بايوز", "bios", "baios", "bois", "biosс"], syn: ["BIOS", "نظام الادخال والاخراج الاساسي"] },
  { id: "alu", ar: "وحدة الحساب والمنطق ALU", en: "ALU", variants: ["الalu", "alu", "اي ال يو", "وحدة الحساب والمنطق", "وحده الحساب والمنطق", "وحدة الحساب والمنطق", "ايه ال يو"], syn: ["وحدة الحساب والمنطق", "ALU"] },
  { id: "register", ar: "المسجل", en: "Register", variants: ["المسجل", "مسجل", "المسجلات", "register", "regester", "registr", "rigister"], syn: ["المسجل", "المسجلات"] },
  { id: "bus", ar: "الناقل", en: "Bus", variants: ["الناقل", "ناقل", "النواقل", "باص", "الباص", "bus", "buss"], syn: ["الناقل", "النواقل"] },
  { id: "router", ar: "الموجه", en: "Router", variants: ["الراوتر", "راوتر", "الروتر", "روتر", "الموجه", "موجه", "router", "routar", "rooter", "ruter", "routor"], syn: ["الموجه", "الراوتر"] },
  { id: "switch", ar: "المبدل", en: "Switch", variants: ["السويج", "سويج", "السوتش", "سوتش", "السويتش", "سويتش", "المبدل", "مبدل", "switch", "swich", "swtich", "switsh"], syn: ["المبدل", "السويج", "Switch"] },
  { id: "modem", ar: "المودم", en: "Modem", variants: ["المودم", "مودم", "مودوم", "modem", "modum", "moden"], syn: ["المودم"] },
  { id: "ip", ar: "عنوان IP", en: "IP address", variants: ["اي بي", "الاي بي", "ايبي", "عنوان الاي بي", "عنوان ip", "ip adress", "ip address", "ip addres"], syn: ["عنوان IP", "عنوان البروتوكول"] },
  { id: "dns", ar: "DNS", en: "DNS", variants: ["دي ان اس", "dns", "dnss"], syn: ["DNS", "نظام اسماء النطاقات"] },
  { id: "lan", ar: "الشبكة المحلية LAN", en: "LAN", variants: ["لان", "الشبكه المحليه", "الشبكة المحلية", "lan", "lann"], syn: ["الشبكة المحلية", "LAN"] },
  { id: "transistor", ar: "الترانزستور", en: "Transistor", variants: ["الترانزستر", "ترانزستر", "الترانزستور", "ترانزستور", "ترانزيستر", "ترانسستر", "transistor", "transister", "transitor", "tranzistor", "transitsor"], syn: ["الترانزستور"] },
  { id: "capacitor", ar: "المتسعة", en: "Capacitor", variants: ["المتسعه", "المتسعة", "متسعه", "كابستر", "كاباسيتر", "المكثف", "مكثف", "capacitor", "capasitor", "capacator", "capaciter"], syn: ["المتسعة", "المكثف"] },
  { id: "resistor", ar: "المقاومة", en: "Resistor", variants: ["المقاومه", "المقاومة", "مقاومه", "ريزستر", "resistor", "resister", "resitor", "resistr"], syn: ["المقاومة", "مقاومة"] },
  { id: "gate", ar: "البوابة المنطقية", en: "Logic gate", variants: ["البوابه المنطقيه", "بوابه منطقيه", "البوابات المنطقيه", "بوابات منطقيه", "logic gate", "logic gates", "logik gate", "logic get", "gates"], syn: ["البوابة المنطقية", "بوابة"] },
  { id: "flipflop", ar: "القلاب", en: "Flip-flop", variants: ["فليب فلوب", "فلب فلوب", "فليب فلوب", "القلاب", "قلاب", "flip flop", "flipflop", "flip-flop", "flib flop", "filp flop"], syn: ["القلاب", "Flip-Flop"] },
  { id: "firmware", ar: "البرمجيات الثابتة", en: "Firmware", variants: ["فيرموير", "فيرمور", "firmware", "firmwere", "frimware"], syn: ["البرمجيات الثابتة", "Firmware"] },
  { id: "os", ar: "نظام التشغيل", en: "Operating system", variants: ["نظام تشغيل", "نضام التشغيل", "نظام التشغيل", "الويندوز", "ويندوز", "windows", "operating system", "opertaing system", "os"], syn: ["نظام التشغيل"] },
  { id: "virus", ar: "الفيروس", en: "Virus", variants: ["فايروس", "الفايروس", "فيروس", "الفيروس", "virus", "vires", "virous"], syn: ["الفيروس", "الفيروسات"] },
  { id: "case", ar: "صندوق الحاسوب (الشاصي)", en: "Computer case", variants: ["الكيس", "كيس الحاسبه", "كيس الحاسوب", "الكيس تبع الحاسبه", "الشاصي", "صندوق الحاسوب", "صندوق الحاسبه", "computer case", "pc case"], syn: ["صندوق الحاسوب", "الهيكل"] },
  { id: "pcie", ar: "فتحة التوسع PCI", en: "PCIe slot", variants: ["بي سي اي", "بي سي اي اكسبرس", "pci", "pcie", "pci express", "pci-e", "فتحه التوسع", "فتحة التوسع"], syn: ["PCI", "فتحات التوسع", "فتحة التوسع"] },
  { id: "usb", ar: "منفذ USB", en: "USB", variants: ["يو اس بي", "يوإس بي", "يو اس بى", "usb", "uzb", "usbb"], syn: ["USB", "المنفذ التسلسلي العام"] },
  { id: "cache", ar: "الذاكرة الخبيئة (Cache)", en: "Cache", variants: ["الكاش", "كاش", "ذاكره الكاش", "ذاكرة الكاش", "الذاكره الخبيئه", "cache", "cach", "cashe", "cash memory"], syn: ["الذاكرة الخبيئة", "ذاكرة الكاش", "Cache"] },
  { id: "pc", ar: "الحاسوب", en: "Computer", variants: ["الحاسبه", "حاسبه", "الحاسبة", "الكمبيوتر", "كمبيوتر", "كومبيوتر", "الكومبيوتر", "الحاسوب", "حاسوب", "الحاسب", "computer", "compuetr", "comptuer", "pc"], syn: ["الحاسوب", "الحاسبة"] },
];

// ---------- dialect / spelling → MSA (single tokens or short phrases; keys are normalized with norm()) ----------
const PHRASES: [string, string][] = [
  ["شلون يشتغل", "كيف يعمل"], ["شلون تشتغل", "كيف تعمل"], ["شلون اشتغل", "كيف يعمل"], ["شلون يعمل", "كيف يعمل"], ["شلون اسويه", "كيف افعله"], ["شلون اسوي", "كيف افعل"], ["شلون اركب", "كيف اركب"],
  ["شنو الفرق", "ما الفرق"], ["شنو يعني", "ما معنى"], ["شنو معنى", "ما معنى"], ["شنو هو", "ما هو"], ["شنو هي", "ما هي"], ["شنو هذا", "ما هذا"], ["شنو هاذا", "ما هذا"], ["شنو هاي", "ما هذه"],
  ["ليش يسخن", "لماذا ترتفع حرارته"], ["ليش تسخن", "لماذا ترتفع حرارتها"], ["ما يشتغل", "لا يعمل"], ["ميشتغل", "لا يعمل"], ["مو شغال", "لا يعمل"], ["مب شغال", "لا يعمل"],
  ["اريد افهم", "اشرح"], ["ابي افهم", "اشرح"], ["اريد اعرف", "اشرح"], ["اكو فرق", "هل يوجد فرق"], ["شكد", "كم"], ["شگد", "كم"],
  ["هذا الجزء", "هذا الجزء"], ["هاذا الجزء", "هذا الجزء"], ["هالجزء", "هذا الجزء"], ["هلجزء", "هذا الجزء"], ["هالقطعه", "هذه القطعة"], ["هلقطعه", "هذه القطعة"], ["هاي القطعه", "هذه القطعة"], ["هالمكون", "هذا المكون"], ["هلمكون", "هذا المكون"], ["هالشي", "هذا الشيء"], ["هلشي", "هذا الشيء"], ["هاذي القطعه", "هذه القطعة"],
];
const WORDS: Record<string, string> = {
  شلون: "كيف", شلونه: "كيف", شلونها: "كيف", شنو: "ما", شنهو: "ما هو", شنوهو: "ما هو", شنوهي: "ما هي", شني: "ما", ايش: "ما", وش: "ما", شو: "ما", شوله: "ما",
  ليش: "لماذا", ليه: "لماذا", لشنو: "لماذا", وين: "اين", وينه: "اين", وينها: "اين", شوكت: "متى", متى: "متى", شكو: "ماذا يوجد", اكو: "هل يوجد", ماكو: "لا يوجد",
  يشتغل: "يعمل", تشتغل: "تعمل", يشتغلون: "يعملون", اشتغل: "يعمل", شغال: "يعمل", اشغل: "اشغل", هسه: "الان", هسة: "الان", هسا: "الان", هاي: "هذه", هايه: "هذه", هاذي: "هذه", هذي: "هذه", هاذا: "هذا", هذا: "هذا", هاذه: "هذه",
  ضيفه: "وظيفة", ضيفته: "وظيفته", ضيفتها: "وظيفتها", وضيفه: "وظيفة", وضيفته: "وظيفته", وضيفتها: "وظيفتها", وظيفتو: "وظيفته", وظيفتوا: "وظيفته",
  وضح: "وضّح", وضحلي: "وضّح لي", اشرحلي: "اشرح لي", شرحلي: "اشرح لي", فهمني: "اشرح لي", افهمني: "اشرح لي", علمني: "اشرح لي", فسرلي: "فسّر لي", بسطلي: "بسّط لي", بسطها: "بسّطها", ديربالك: "انتبه", جذي: "هكذا", هيج: "هكذا", هيچ: "هكذا", هالطريقه: "بهذه الطريقة",
  خربان: "تالف", خربانه: "تالفة", خربت: "تلفت", يخرب: "يتلف", تخرب: "تتلف", يسخن: "ترتفع حرارته", تسخن: "ترتفع حرارتها", سخن: "ارتفعت حرارته", سخونه: "ارتفاع الحرارة", حرارته: "حرارته", يعلق: "يتوقف", يعلكه: "يتوقف", هنك: "يتوقف", بطيء: "بطيء", بطي: "بطيء", ثقيل: "بطيء",
  مال: "الخاص بـ", مالت: "الخاص بـ", تبع: "الخاص بـ", شكد: "كم", شكثر: "كم", اسوي: "افعل", اسويه: "افعله", سوي: "افعل", سويه: "افعله", اشوف: "ارى", اكدر: "استطيع", يكدر: "يستطيع", تكدر: "تستطيع", بيش: "بكم", لو: "او", مو: "ليس", مب: "ليس",
  فايدة: "فائدة", فايده: "فائدة", فايدته: "فائدته", فايدتها: "فائدتها", فوايد: "فوائد", فوايدها: "فوائدها", فوايده: "فوائده",   شكراً: "شكرا", الفرق: "الفرق", فرق: "الفرق", بينهم: "بينهما", بيناتهم: "بينهما", شو_الفرق: "ما الفرق",
};
const WORDS_N = new Map(Object.entries(WORDS).map(([k, v]) => [norm(k), v]));
const PHRASES_N = PHRASES.map(([k, v]) => [norm(k).split(" "), v] as [string[], string]).sort((a, b) => b[0].length - a[0].length);

// Function words and common question vocabulary: used as the "known" set for typo repair (so "كييف", "وضيفه", "الفرج" are repaired even with no book vocabulary).
const LEXICON = ["كيف", "ماذا", "لماذا", "ما", "هو", "هي", "هذا", "هذه", "الفرق", "بين", "يعمل", "تعمل", "وظيفة", "وظيفته", "وظيفتها", "عمل", "طريقة", "تعريف", "عرف", "اشرح", "وضح", "بسط", "تعمق", "مثال", "امثلة", "انواع", "اذكر", "عدد", "خطوات", "تركيب", "صيانة", "عطل", "اعطال", "مشكلة", "يحدث", "اذا", "عندما", "متى", "اين", "كم", "هل", "يوجد", "تتكون", "مكونات", "يتكون", "اجزاء", "الجزء", "القطعة", "المكون", "استخدام", "يستخدم", "فائدة", "اهمية", "مقارنة", "الحاسوب", "الجهاز", "الشبكة", "الذاكرة", "المعالج", "اللوحة", "البرنامج", "الدائرة", "الاشارة", "الحرارة", "التبريد", "الطاقة", "القدرة", "الجهد", "التيار", "البيانات", "المعلومات", "العنوان", "الاتصال", "الشبكات", "المنطقية", "الرقمية", "المسجل", "الناقل", "المنفذ", "الاقراص", "القرص", "الصلب"];

// ---------- typo repair ----------
function dl(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length, m = b.length, d: number[][] = [];
  for (let i = 0; i <= n; i++) { d[i] = [i]; }
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[n][m];
}
const maxDist = (len: number) => (len <= 3 ? 0 : len <= 7 ? 1 : 2);

const TERM_INDEX = new Map<string, Term>();         // normalized variant (no leading ال) -> term
for (const t of TERMS) for (const v of t.variants) TERM_INDEX.set(stripPrefix(norm(v)), t);
const MAX_PHRASE = Math.max(...TERMS.flatMap((t) => t.variants.map((v) => v.trim().split(/\s+/).length)));
const EN_WORDS = [...new Set(TERMS.flatMap((t) => t.variants).filter((v) => /^[a-z ]+$/i.test(v) && v.length >= 5 && !v.includes(" ")).map((v) => v.toLowerCase()))];

const LEX_N = new Map<string, string>(); // normalized -> natural spelling
for (const w of LEXICON) LEX_N.set(stripPrefix(norm(w)), w);

function prefixOf(w: string): string { const m = w.match(/^(وال|بال|كال|فال|لل|ال|و|ب|ل|ف|ك)(?=[ء-ي])/); return m ? m[1] : ""; }
function withPrefix(pref: string, canon: string): string {
  if (!pref || pref === "ال") return canon;
  const letter = pref.replace(/ال$/, "");
  if (letter === "ل" && canon.startsWith("ال")) return "ل" + canon;      // لـ + المبرد = للمبرد
  return letter + canon;                                                   // و/ب/ك/ف + canonical
}

// ---------- intent ----------
const INTENTS: [Intent, RegExp][] = [
  ["difference", /(الفرق|مقارنه|قارن|ايهما|افضل من|اختلاف|يختلف)/],
  ["failure", /(تعطل|لا يعمل|تالف|تلف|عطل|اعطال|مشكله|ارتفاع الحراره|ترتفع حرارت|يتوقف|بطيء|يحدث اذا|ماذا يحدث|ماذا لو|لو تعطل|اذا تعطل|يحترق)/],
  ["steps", /(خطوات|كيف اركب|كيف افعل|كيف اصلح|كيف اثبت|طريقه تركيب|طريقه فك|كيف احول|كيف انشئ|كيف اضبط)/],
  ["how_works", /(كيف يعمل|كيف تعمل|ميكانيكيه|اليه عمل|طريقه عمل|مبدا عمل|كيف يتم|كيف يحدث|كيف يقوم)/],
  ["function", /(وظيف|دور|ماذا يفعل|ماذا تفعل|فائده|لماذا يستخدم|لماذا تستخدم|ما فائده|ما اهميه|اهميه)/],
  ["why", /(لماذا|ما سبب|سبب)/],
  ["example", /(مثال|امثله|مثل ل)/],
  ["list", /(انواع|اذكر|عدد|مكونات|اجزاء|يتكون|تتكون|قائمه)/],
  ["define", /(ما هو|ما هي|ما المقصود|ما معني|ماذا يعني|ماذا تعني|عرف|تعريف|ما هذا|ما هذه|ما المقصود)/],
  ["simplify", /(بسط|ابسط|بشكل مبسط|ببساطه|سهل)/],
  ["deepen", /(تعمق|تفصيل|اكثر|بالتفصيل|اعمق|وسع)/],
];
const POINTER = /(^| )(هذا الجزء|هذه القطعه|هذا المكون|هذا الشيء|هذه الجزء|هذه الاداه|هذا العنصر|هذه الوحده|هذا الشيء)( |$)/;
const PRON_SUFFIX = /(^| )(وظيفته|وظيفتها|عمله|عملها|دوره|دورها|مكوناته|مكوناتها|اجزائه|اجزاءه|اهميته|اهميتها|فائدته|فائدتها|تركيبه|تركيبها|اعطاله|اعطالها|انواعه|انواعها|خصائصه|خصائصها|مشاكله|مشاكلها|هو|هي|منه|منها|به|بها|له|لها)( |$)/;
const POSS: Record<string, string> = Object.fromEntries(Object.entries({ وظيفته: "وظيفة", وظيفتها: "وظيفة", عمله: "عمل", عملها: "عمل", دوره: "دور", دورها: "دور", مكوناته: "مكونات", مكوناتها: "مكونات", اجزائه: "أجزاء", اجزاءه: "أجزاء", اهميته: "أهمية", اهميتها: "أهمية", فائدته: "فائدة", فائدتها: "فائدة", تركيبه: "تركيب", تركيبها: "تركيب", انواعه: "أنواع", انواعها: "أنواع", خصائصه: "خصائص", خصائصها: "خصائص", مشاكله: "مشاكل", مشاكلها: "مشاكل", اعطاله: "أعطال", اعطالها: "أعطال" }).map(([k, v]) => [norm(k), v]));
const intentPhrase: Record<Intent, string> = { define: "ما هو", function: "ما وظيفة", how_works: "كيف يعمل", difference: "ما الفرق بين", why: "لماذا", failure: "ماذا يحدث عند تعطل", steps: "ما خطوات", example: "اعط مثالاً على", list: "ما أجزاء", simplify: "بسّط شرح", deepen: "اشرح بتفصيل أكثر", ask: "اشرح" };

export type UOpts = { vocab?: Map<string, number> | null; selected?: { ar?: string; en?: string } | null };

export function understand(q: string, o: UOpts = {}): Understood {
  const original = q;
  // 1) clean
  let s = q.replace(DIAC, "").replace(/[٠-٩]/g, (c) => String(AR_DIGITS.indexOf(c))).replace(/[۰-۹]/g, (c) => String(FA_DIGITS.indexOf(c)));
  s = s.replace(/[؟?!،,;:؛«»"'()\[\]{}…‌‍]+/g, " ").replace(/[._/\\|]+/g, " ").replace(/(.)\1{2,}/g, "$1").replace(/\s+/g, " ").trim();
  const clean = s;
  const corrections: Correction[] = [];
  const terms: string[] = [];
  const tok = s.split(" ").filter(Boolean);
  for (let i = tok.length - 2; i >= 0; i--) if (norm(tok[i]) === "ال" && tok[i + 1]) { tok[i] = "ال" + tok[i + 1]; tok.splice(i + 1, 1); } // "ال ALU" -> "الALU"

  // 2) dialect phrases and words (match on normalized form)
  const nt = tok.map(norm);
  const out: string[] = [];
  for (let i = 0; i < tok.length;) {
    let hit = false;
    for (const [ph, val] of PHRASES_N) {
      if (ph.length <= tok.length - i && ph.every((w, k) => nt[i + k] === w)) {
        const from = tok.slice(i, i + ph.length).join(" ");
        if (norm(from) !== norm(val)) corrections.push({ from, to: val, kind: "dialect" });
        out.push(val); i += ph.length; hit = true; break;
      }
    }
    if (hit) continue;
    // 3) technical terms (1..MAX_PHRASE words, with optional prefix such as و/ب/ل/ال)
    let matched = false;
    for (let len = Math.min(MAX_PHRASE, tok.length - i); len >= 1 && !matched; len--) {
      const parts = nt.slice(i, i + len);
      const joined = parts.join(" ");
      let key = "";
      for (const k of [stripPrefix(joined), joined, (() => { const pp = prefixOf(parts[0]); return pp ? [parts[0].slice(pp.length), ...parts.slice(1)].join(" ") : joined; })()]) if (TERM_INDEX.has(k)) { key = k; break; }
      let t = key ? TERM_INDEX.get(key) : undefined;
      let usedPref = key && joined.endsWith(key) ? joined.slice(0, joined.length - key.length) : "";
      if (!t && len === 1 && /^[a-z]{5,}$/.test(joined)) { // English typo ("motherbord", "heatsnk", "procesor")
        let best: string | null = null, bd = 9;
        for (const w of EN_WORDS) { const d = dl(joined, w, 2); if (d < bd && d <= (joined.length >= 8 ? 2 : 1)) { bd = d; best = w; } }
        if (best) { t = TERM_INDEX.get(stripPrefix(norm(best))); usedPref = ""; }
      }
      if (t) {
        const natural = tok.slice(i, i + len).join(" ");
        const canon = withPrefix(usedPref, t.ar);
        if (norm(natural) !== norm(canon)) corrections.push({ from: natural, to: t.ar, kind: "term" });
        out.push(canon); if (!terms.includes(t.id)) terms.push(t.id);
        i += len; matched = true;
      }
    }
    if (matched) continue;
    const w = WORDS_N.get(nt[i]);
    if (w) { corrections.push({ from: tok[i], to: w, kind: "dialect" }); out.push(w); i++; continue; }
    out.push(tok[i]); i++;
  }

  // 4) typo repair of the remaining Arabic words: only if the word is unknown AND exactly one near word is known
  const vocab = o.vocab ?? null;
  const known = (w: string) => LEX_N.has(w) || (vocab ? vocab.has(w) : false);
  const repairedAlt = new Map<number, string>();   // vocabulary-based repairs: used only as an alternative retrieval phrasing, never shown as "what you asked"
  const fixed = out.map((raw, idx) => {
    if (!/^[ء-ي]+$/.test(raw)) return raw;
    const n = norm(raw), pref = prefixOf(n);
    const nb = stripPrefix(n);
    if (nb.length < 4 || known(nb) || known(pref ? n.slice(pref.length) : n)) return raw;
    const md = maxDist(nb.length);
    const search = (src: Iterable<[string, number]>): string | null => {
      let best: string | null = null, bd = 9, bdf = 0, tie = false;
      for (const [cand, df] of src) {
        if (cand.length < 4 || Math.abs(cand.length - nb.length) > md || (nb.length < 8 && cand[0] !== nb[0])) continue;
        const d = dl(nb, cand, md); if (d > md) continue;
        if (d < bd) { best = cand; bd = d; bdf = df; tie = false; }
        else if (d === bd && cand !== best) { if (df >= bdf * 2) { best = cand; bdf = df; tie = false; } else if (df * 2 > bdf) tie = true; }
      }
      return tie ? null : best;
    };
    const lex = search([...LEX_N.keys()].map((k) => [k, 1] as [string, number]));
    if (lex) { const nat = LEX_N.get(lex)!; corrections.push({ from: raw, to: nat, kind: "typo" }); return withPrefix(pref, nat); }
    if (vocab) { const v = search([...vocab].filter(([k]) => /^[ء-ي]+$/.test(k))); if (v) { corrections.push({ from: raw, to: v, kind: "typo" }); repairedAlt.set(idx, withPrefix(pref, v)); } }
    return raw;
  });

  let rewritten = fixed.join(" ").replace(/\s+/g, " ").trim();
  const rn = norm(rewritten);
  // 5) intent
  let intent: Intent = "ask";
  for (const [k, re] of INTENTS) if (re.test(rn)) { intent = k; break; }

  // 6) pointer resolution against the selected component
  const sel = o.selected?.ar?.trim() || "";
  const hasNamedTerm = terms.length > 0;
  const contentWords = tokenizeLite(rn);
  const pointer = POINTER.test(" " + rn + " ") || (!hasNamedTerm && PRON_SUFFIX.test(" " + rn + " ")) || (contentWords.length === 0);
  const refersToSelected = pointer && !hasNamedTerm;
  let needsContext = false;
  if (refersToSelected) {
    if (sel) {
      let r = rewritten.replace(/(هذا الجزء|هذه القطعة|هذا المكون|هذا الشيء|هذا العنصر|هذه الوحدة)/g, sel);
      if (norm(r) === rn) {
        // pronoun-only questions ("وظيفته؟", "شلون يشتغل؟") — attach the component name
        const hasQ = /(^| )(ما|كيف|لماذا|ماذا|اين|متى|كم|هل)( |$)/.test(rn);
        r = contentWords.length === 0 && !hasQ ? `${intentPhrase[intent]} ${sel}` : `${r} (${sel})`;
      }
      let poss = false;
      r = r.split(" ").map((w, i, arr) => { const st = POSS[norm(w)]; if (st) { poss = true; return arr[i + 1] === sel ? w : `${st} ${sel}`; } return w; }).join(" ");
      if (poss) r = r.replace(`(${sel})`, "");
      r = r.replace(/\s+/g, " ").trim();
      if (r !== rewritten) corrections.push({ from: "الإشارة إلى الجزء", to: sel, kind: "dialect" });
      rewritten = r;
    } else needsContext = contentWords.length === 0;
  }

  // 7) variants for retrieval (swap a canonical term for each book-style synonym; bounded)
  const variants: string[] = [];
  for (const id of terms.slice(0, 2)) {
    const t = TERMS.find((x) => x.id === id)!;
    for (const sy of t.syn ?? []) {
      const v = rewritten.includes(t.ar) ? rewritten.replace(t.ar, sy) : `${rewritten} ${sy}`;
      if (v !== rewritten && !variants.includes(v)) variants.push(v);
    }
  }
  if (sel) { const t = TERMS.find((x) => norm(x.ar).includes(norm(sel)) || norm(sel).includes(norm(x.ar.replace(/ [A-Za-z]+$/, "")))); if (t) for (const sy of t.syn ?? []) { const v = `${rewritten} ${sy}`; if (!variants.includes(v)) variants.push(v); } }
  if (repairedAlt.size && !refersToSelected) { const alt = fixed.map((w, i) => repairedAlt.get(i) ?? w).join(" "); if (alt !== rewritten) variants.unshift(alt); }
  return { original, clean, rewritten, intent, terms, corrections, refersToSelected, needsContext, variants: variants.slice(0, 6) };
}

/** content words left after removing question/pointer vocabulary — if none, the question is only a pointer ("وظيفته؟", "شلون يشتغل؟"). */
const PLAIN = new Set(["كيف", "ما", "هو", "هي", "ماذا", "لماذا", "اين", "متى", "كم", "هل", "يعمل", "تعمل", "وظيفه", "وظيفته", "وظيفتها", "عمله", "دوره", "هذا", "هذه", "الجزء", "القطعه", "المكون", "الشيء", "شرح", "اشرح", "وضح", "بسط", "تعمق", "لي", "عن", "في", "من", "الي", "على", "مع", "يوجد", "تفصيل", "اكثر", "فائدته", "اهميته", "الخاص", "ب", "بـ", "الان", "هكذا", "فرق", "الفرق", "بينهما", "يفعل", "تفعل", "ارتفاع", "الحراره", "ترتفع", "حرارته", "تالف", "يتوقف", "لا", "ليس", "بطيء", "تلفت", "يتلف"]);
function tokenizeLite(rn: string): string[] {
  return rn.split(/[^0-9a-zء-ي]+/).filter(Boolean).map(stripPrefix).filter((w) => w.length >= 3 && !PLAIN.has(w));
}
