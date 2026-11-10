import { parsePageRequest, rangeChapter, printedBounds, normCmd } from "./pagerange.js";
let pass = 0, fail = 0;
const ok = (n, c, x = "") => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + n + (x ? "  [" + x + "]" : "")); };
const P = (t, f, to) => { const r = parsePageRequest(t); ok(`«${t}» → ص ${f}–${to}`, r && r.kind === "pages" && r.from === f && r.to === to, JSON.stringify(r)); };
const C = (t, c) => { const r = parsePageRequest(t); ok(`«${t}» → الفصل ${c}`, r && r.kind === "chapter" && r.chapter === c, JSON.stringify(r)); };
const E = (t, e) => { const r = parsePageRequest(t); ok(`«${t}» → خطأ ${e}`, r && r.kind === "error" && r.error === e, JSON.stringify(r)); };
P("لخص الصفحات من 7 إلى 12", 7, 12);
P("لخّص الصفحات من ٧ إلى ١٢", 7, 12);
P("لخص الصفحات من 7 الي 12", 7, 12);
P("لخص الصفحاة من 7 الى 12", 7, 12);       // typo
P("الخص الصفخات من 7 لل 12", 7, 12);        // typos
P("لخض صفحت 7 - 12", 7, 12);               // typos + dash
P("ص 7-12", 7, 12);
P("ص7–12", 7, 12);
P("صفحات 30 حتى 25", 25, 30);              // reversed → sorted
P("من الصفحة 15 لغاية الصفحة 18", 15, 18);
P("لخص صفحة 40", 40, 40);
P("لخص الصفحه رقم ٤٠", 40, 40);
P("pages 7 to 12", 7, 12);
P("summarize p 7-12", 7, 12);
P("لخصلي من صفحه سبعه الى صفحه عشره", 7, 10); // number words
P("لخص الصفحات بين 7 و 12", 7, 12);
P("لخص الصفحات من 7 و12", 7, 12);
C("لخص الفصل الثاني", 2);
C("لخص الفصل 3", 3);
C("لخّص الفصل الاول", 1);
C("لخص الفضل الثالث", 3);                  // typo
E("لخص الصفحات من 1 إلى 200", "too_long");
E("لخص الصفحات", "no_number");
E("لخص حتى الصفحة 12", "no_start");
ok("unrelated text → null", parsePageRequest("مرحبا كيف حالك") === null);
ok("normCmd converts Arabic-Indic digits", normCmd("٧-١٢") === "7 الى 12", normCmd("٧-١٢"));
const pages = [{ p: 1, n: null, t: "" }, { p: 2, n: null, t: "" }, ...Array.from({ length: 20 }, (_, i) => ({ p: i + 3, n: i + 1, t: "x" }))];
const ch = rangeChapter(pages, 7, 12);
ok("rangeChapter maps printed 7–12 to PDF 9–14", ch && ch.pdfStart === 9 && ch.pdfEnd === 14 && ch.pageStart === 7 && ch.pageEnd === 12, JSON.stringify(ch));
ok("rangeChapter outside the book → null", rangeChapter(pages, 300, 310) === null);
ok("printedBounds", JSON.stringify(printedBounds(pages)) === '{"min":1,"max":20}');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
