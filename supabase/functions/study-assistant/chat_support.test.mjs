// Run: node --experimental-strip-types chat_support.test.mjs
import { firstName, shouldUseName, personaLine, resolveFollowUp, historyText, filterResults, isAllowed, buildExternalPrompt, finalizeExternal, EXTERNAL_LABEL, GENERAL_LABEL, buildGeneralPrompt } from "./grounding.ts";
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL:", m); } else console.log("ok:", m); };
ok(firstName("محمد علي حسن") === "محمد", "first name from full name");
ok(firstName("") === null && firstName(null) === null && firstName("م") === null, "no name -> null");
ok([0, 1, 2, 3, 4, 7].map(shouldUseName).join() === "true,false,false,true,false,true", "name used on 1st, 4th, 8th answer — not in every message");
ok(/محمد/.test(personaLine("محمد", true)) && /لا تذكر اسمه/.test(personaLine("محمد", false)) && !/اسم الطالب/.test(personaLine(null, true)), "persona line");
const H = [{ role: "user", content: "ما هو مبرد المعالج؟" }, { role: "assistant", content: "هو..." }];
const f1 = resolveFollowUp("وشلون يشتغل؟", H); ok(f1.usedHistory && /مبرد|معالج/.test(f1.question), "follow-up 'وشلون يشتغل؟' inherits topic: " + f1.question);
const f2 = resolveFollowUp("وما الفرق بينه وبين مبرد الكرت؟", H); ok(/معالج/.test(f2.question) || !f2.usedHistory, "follow-up with pronoun: " + f2.question);
const f3 = resolveFollowUp("ما وظيفة الذاكرة العشوائية RAM؟", H); ok(!f3.usedHistory, "self-contained question is NOT expanded");
ok(!resolveFollowUp("وشلون يشتغل؟", []).usedHistory, "no history -> unchanged");
ok(/المحادثة السابقة/.test(historyText(H)), "history text");
ok(isAllowed("https://en.wikipedia.org/wiki/RAM") && isAllowed("https://www.intel.com/x") && !isAllowed("https://evil.example.com/ram") && !isAllowed("javascript:alert(1)") && !isAllowed("https://wikipedia.org.evil.com/"), "domain allow-list (incl. look-alike hosts)");
const R = filterResults([{ title: "RAM", url: "https://en.wikipedia.org/wiki/RAM", snippet: "RAM is memory" }, { title: "bad", url: "https://spam.biz/a", snippet: "x" }, { title: "dup", url: "https://en.wikipedia.org/wiki/RAM", snippet: "x" }, { title: "I", url: "https://www.intel.com/c", snippet: "cache" }]);
ok(R.length === 2, "search results filtered to trusted unique domains");
const p = buildExternalPrompt("ما هي RAM؟", R, personaLine("محمد", true)); ok(/\[1\]/.test(p.user) && /لا تخترع روابط/.test(p.system), "external prompt numbered");
let a = finalizeExternal(JSON.stringify({ insufficient: false, answer: "ذاكرة مؤقتة.", sources: [1, 2, 99, "x"] }), R); ok(a.status === "external" && a.sources.length === 2 && a.sources[0].url === R[0].url && a.label === EXTERNAL_LABEL, "sources rebuilt from real results only (99/'x' dropped)");
ok(finalizeExternal(JSON.stringify({ insufficient: false, answer: "x", sources: [] }), R).status === "none", "no source -> not presented as sourced");
ok(finalizeExternal(JSON.stringify({ insufficient: false, answer: "x", sources: [1], url: "https://invented.example" }), R).sources.every((s) => R.some((r) => r.url === s.url)), "model-invented URL can never appear");
ok(finalizeExternal("garbage", R).status === "none" && finalizeExternal(JSON.stringify({ insufficient: true }), R).status === "none", "garbage / insufficient");
ok(/معرفة تقنية عامة/.test(GENERAL_LABEL) && /لا تذكر أرقام صفحات/.test(buildGeneralPrompt("س", "").system), "general fallback is labelled and forbids invented references");

// ---- teacher style (v11): direct, short for simple questions, dialect-aware, no greeting/apology boilerplate, no invented sources ----
import { PERSONA as P2, smallTalk as st2, buildPromptV2 as bp2, buildExternalPromptV2 as bx2 } from "./grounding.ts";
ok(/ابدأ بالجواب مباشرة/.test(P2) && /ممنوع المقدمات/.test(P2) && /ولا تُلقِ التحية في كل رسالة/.test(P2) && /ممنوع الاعتذار/.test(P2), "persona: direct answer, no intros, no repeated greeting, no apology");
ok(/جملة إلى ثلاث/.test(P2) && /لا يتحوّل إلى محاضرة/.test(P2), "persona: simple question → 1–3 sentences, not a lecture");
ok(/لهجته العراقية/.test(P2) && /أخطاء إملائية/.test(P2), "persona: understands Iraqi dialect and typos");
ok(/لا تخترع مصدراً/.test(P2) && /إن لم تكن متأكداً فقل ذلك/.test(P2), "persona: no invented source, admits uncertainty");
const bp = bp2("س", [{ chunk: { text: "نص" }, score: 1 }], "", personaLine("علي", false), "");
ok(bp.system.includes("ابدأ بالجواب مباشرة") && /بطول السؤال/.test(bp.system), "book prompt carries the teacher persona and the length rule");
ok(bx2("س", [{ title: "t", url: "https://x.org", snippet: "s" }], personaLine("علي", true)).system.includes("ممنوع المقدمات"), "external prompt carries the persona");
ok(buildGeneralPrompt("س", personaLine("علي", true)).system.includes("ممنوع المقدمات"), "general prompt carries the persona");
ok(!/اعتذ|آسف|عذراً/.test(st2("شكرا", "علي") + st2("اهلا", "علي")) && st2("شكرا", "علي").length < 40 && st2("اهلا").length < 40, "small talk replies are one short line");
ok(!/أهلاً علي/.test(personaLine("علي", true)), "the name is never suggested as a greeting opener");
console.log(fail ? `\n${fail} FAILED` : "\nall checks passed"); process.exit(fail ? 1 : 0);
