import { groundCheck, coverage, sourceIndex } from "./ground_check.js";
import { chapters, chapterPages, chunkPages } from "./summarize.ts";
import fs from "node:fs";
let pass = 0, fail = 0; const ok = (n, c, x = "") => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + n + (x ? "  [" + x + "]" : "")); };
const NONE = "لا يوجد في هذا الفصل.";
for (const slug of ["comm-networks-g1", "pc-assembly-g1", "logic-design-g2"]) {
  const d = JSON.parse(fs.readFileSync(`../../../tools/web_preview/out/site/books/${slug}.json`));
  const ch = chapters(d.outline, d.pdf_pages)[1] || chapters(d.outline, d.pdf_pages)[0];
  const src = chunkPages(chapterPages(d.pages, ch)).map((c) => c.text).join("");
  /* real bullets: sentences of the chapter, lightly re-worded the way a summary does (some words dropped, a connective added, page cited) */
  const sents = src.replace(/\[ص \d+\]/g, " ").split(/[.:؟!\n]/).map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x.split(" ").length >= 8 && /[ء-ي]{3}/.test(x) && (x.match(/[ء-ي]/g) || []).length / x.length > 0.6).slice(0, 40);
  const real = sents.map((x, i) => { const w = x.split(" "); const k = w.filter((_, j) => j % 5 !== 3).slice(0, 14); return `- ${i % 2 ? "يُعدّ " : ""}${k.join(" ")} (ص 30)`; });
  const fake = [
    "- تستخدم الحواسيب الكمومية الكيوبتات لتنفيذ عمليات متوازية فائقة السرعة في المختبرات الحديثة (ص 30)",
    "- يتكون قلب الإنسان من أربع حجرات تضخ الدم المؤكسج إلى أنحاء الجسم المختلفة (ص 31)",
    "- اخترع العالم نيوتن قانون الجاذبية بعد سقوط التفاحة فوق رأسه في الحديقة (ص 30)",
    "- تزرع النخيل بكثرة في جنوب العراق ويصدر التمر إلى دول العالم المختلفة سنوياً (ص 32)",
    "- البروتوكول QUIC يعتمد على UDP ويستخدمه HTTP/3 لتقليل زمن المصافحة المشفرة (ص 30)",
    "- يشترط الدستور انتخاب البرلمان كل أربع سنوات بالاقتراع السري المباشر للمواطنين (ص 31)",
  ];
  const md = `## الفكرة الرئيسية\nفقرة عامة لا تُفحص لأنها ليست نقطة.\n\n## نقاط للحفظ\n${real.join("\n")}\n\n## الأمثلة\n${fake.join("\n")}\n\n## الصفحات المرجعية\n- محور خيالي تماماً بلا علاقة: ص 30`;
  const r = groundCheck(md, src, NONE);
  const keptReal = real.filter((l) => r.text.includes(l)).length, droppedFake = fake.filter((l) => !r.text.includes(l)).length;
  ok(`${slug}: real bullets from the pages are kept (${keptReal}/${real.length})`, real.length >= 15 && keptReal / real.length >= 0.95, `${keptReal}/${real.length}`);
  ok(`${slug}: bullets that are not in the pages are removed (${droppedFake}/${fake.length})`, droppedFake >= fake.length - 1, `${droppedFake}/${fake.length}`);
  ok(`${slug}: a section left empty says «${NONE}»`, droppedFake < fake.length || /## الأمثلة\n لا يوجد|## الأمثلة\nلا يوجد/.test(r.text));
  ok(`${slug}: paragraphs and the page index are not touched`, r.text.includes("فقرة عامة لا تُفحص") && r.text.includes("محور خيالي تماماً"));
  { const ex = `## شرح المفاهيم\n${fake[0]}\n\n## نقاط للحفظ\n${fake[1]}`; const r2 = groundCheck(ex, src, NONE); ok(`${slug}: explanation sections keep their own wording; extraction sections are checked`, r2.text.includes(fake[0]) && !r2.text.includes(fake[1])); }
  ok(`${slug}: section order is kept`, r.text.indexOf("## الفكرة الرئيسية") < r.text.indexOf("## نقاط للحفظ") && r.text.indexOf("## نقاط للحفظ") < r.text.indexOf("## الأمثلة"));
}
ok("short bullets are not judged", coverage("- شبكة LAN", sourceIndex("نص لا علاقة له")) === null);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
