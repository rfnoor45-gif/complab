/* LogicEx — graded circuit-building exercises for the logic lab. Every exercise's expected behaviour is a FUNCTION (the target truth table is computed, never typed),
   and every reference solution is a real circuit that the unit tests run through LogicSim, so a wrong exercise cannot ship.
   The exercises are general digital-logic practice: they are not claims from the textbook (the lab labels them as such). */
(function (g) {
  'use strict';
  const LS = g.LogicSim || (typeof require !== 'undefined' ? require('./logicsim.js') : null);
  const EX = {};
  const b = (x) => x ? 1 : 0;
  /* f(ins:number[]) -> number[]  (one value per output) */
  const LIST = [
    { id: 'not', level: 1, title: 'اعكس الإشارة', inputs: ['A'], outputs: ['Y'], allowed: ['NOT'], max: 1, f: (i) => [1 - i[0]],
      goal: 'ابنِ دائرة يكون فيها Y عكس A تماماً: عندما A = 0 يكون Y = 1 وعندما A = 1 يكون Y = 0.',
      hints: ['تحتاج بوابة واحدة تعكس الإشارة.', 'بوابة NOT لها مدخل واحد: صِل A بمدخلها.', 'صِل مخرج NOT بالمخرج Y.'],
      why: 'بوابة NOT تعطي عكس مدخلها، فهي الدائرة المطلوبة بذاتها: Y = A\'.',
      sol: { in: ['A'], out: ['Y'], gates: { g1: ['NOT', 'A'] }, drive: { Y: 'g1' } } },
    { id: 'and3', level: 1, title: 'ثلاثة مفاتيح معاً', inputs: ['A', 'B', 'C'], outputs: ['Y'], allowed: ['AND'], max: 1, f: (i) => [i[0] & i[1] & i[2]],
      goal: 'المصباح Y لا يضيء إلا إذا كانت المفاتيح الثلاثة A وB وC كلها 1. استعمل بوابة AND واحدة.',
      hints: ['كل المفاتيح يجب أن تكون 1 معاً: أي عملية منطقية هذه؟', 'بوابة AND تقبل أكثر من مدخلين: اضغط «+ مدخل» بعد تحديدها لتصبح بثلاثة مداخل.', 'صِل A وB وC بمداخلها الثلاثة ثم مخرجها بـ Y.'],
      why: 'AND تعطي 1 فقط إذا كانت كل مداخلها 1، ويمكن أن يزيد عدد مداخلها على اثنين: Y = A · B · C.',
      sol: { in: ['A', 'B', 'C'], out: ['Y'], gates: { g1: ['AND', 'A', 'B', 'C'] }, drive: { Y: 'g1' } } },
    { id: 'nand_from', level: 1, title: 'NAND من AND وNOT', inputs: ['A', 'B'], outputs: ['Y'], allowed: ['AND', 'NOT'], max: 2, f: (i) => [1 - (i[0] & i[1])],
      goal: 'ابنِ دائرة تعمل مثل بوابة NAND باستعمال AND وNOT فقط: Y = (A · B)\'.',
      hints: ['NAND هي AND يتبعها نفي.', 'ضع AND أولاً وصِل A وB بها.', 'صِل مخرج AND بمدخل NOT، ومخرج NOT بـ Y.'],
      why: 'NAND = AND ثم NOT، ولذلك يكون خرجها 0 فقط عندما يكون المدخلان 1: Y = (A · B)\'.',
      sol: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['AND', 'A', 'B'], g2: ['NOT', 'g1'] }, drive: { Y: 'g2' } } },
    { id: 'nand_not', level: 1, title: 'NOT من NAND فقط', inputs: ['A'], outputs: ['Y'], allowed: ['NAND'], max: 1, f: (i) => [1 - i[0]],
      goal: 'استعمل بوابة NAND واحدة فقط لتجعل Y = A\'.',
      hints: ['ماذا يحدث لـ NAND إذا وصلت المدخلين بالإشارة نفسها؟', 'NAND(A, A) = (A · A)\' وبما أن A · A = A فالخرج A\'.', 'صِل A بكلا مدخلي NAND.'],
      why: 'عندما يتساوى المدخلان تصبح NAND نافية: (A · A)\' = A\'. لهذا تسمى NAND بوابة شاملة.',
      sol: { in: ['A'], out: ['Y'], gates: { g1: ['NAND', 'A', 'A'] }, drive: { Y: 'g1' } } },
    { id: 'xor_basic', level: 2, title: 'XOR من بوابات أساسية', inputs: ['A', 'B'], outputs: ['Y'], allowed: ['AND', 'OR', 'NOT'], max: 5, f: (i) => [i[0] ^ i[1]],
      goal: 'ابنِ XOR (Y = 1 إذا اختلف A وB) باستعمال AND وOR وNOT فقط.',
      hints: ['اكتب الحالات التي يكون فيها Y = 1: (A=0,B=1) أو (A=1,B=0).', 'كل حالة تصبح حداً: A\'·B و A·B\'، ثم نجمعهما بـ OR.', 'تحتاج NOT لكل من A وB، وبوابتي AND، وبوابة OR واحدة.'],
      why: 'Y = A\'·B + A·B\' : الحد الأول يتحقق عندما A=0 وB=1، والثاني عندما A=1 وB=0، وجمعهما يعطي 1 كلما اختلف المدخلان.',
      sol: { in: ['A', 'B'], out: ['Y'], gates: { n1: ['NOT', 'A'], n2: ['NOT', 'B'], g1: ['AND', 'n1', 'B'], g2: ['AND', 'A', 'n2'], g3: ['OR', 'g1', 'g2'] }, drive: { Y: 'g3' } } },
    { id: 'half', level: 2, title: 'الجامع النصفي (Half Adder)', inputs: ['A', 'B'], outputs: ['C', 'S'], allowed: null, max: 2, f: (i) => [i[0] & i[1], i[0] ^ i[1]],
      goal: 'اجمع بتّين A وB: المخرج S هو ناتج الجمع (بت المجموع) والمخرج C هو بت الحمل (Carry). استعمل بوابتين فقط.',
      hints: ['اكتب جدول جمع بتين: 0+0=00، 0+1=01، 1+0=01، 1+1=10 (الحمل ثم المجموع).', 'المجموع S يساوي 1 عندما يختلف البتان: أي بوابة هذه؟', 'الحمل C يساوي 1 فقط عندما يكون البتان 1: أي بوابة هذه؟'],
      why: 'S = A ⊕ B (بوابة XOR) و C = A · B (بوابة AND). مثلاً 1 + 1 = 10 بالثنائي: المجموع 0 والحمل 1.',
      sol: { in: ['A', 'B'], out: ['C', 'S'], gates: { g1: ['XOR', 'A', 'B'], g2: ['AND', 'A', 'B'] }, drive: { S: 'g1', C: 'g2' } } },
    { id: 'equal', level: 2, title: 'مقارن تساوٍ', inputs: ['A', 'B'], outputs: ['Y'], allowed: null, max: 1, f: (i) => [b(i[0] === i[1])],
      goal: 'اجعل Y = 1 عندما يتساوى A وB (كلاهما 0 أو كلاهما 1) و Y = 0 عندما يختلفان. استعمل بوابة واحدة.',
      hints: ['المطلوب عكس XOR.', 'بوابة XNOR تعطي 1 عند تساوي المدخلين.'],
      why: 'XNOR = XOR ثم NOT: Y = (A ⊕ B)\' ويساوي 1 عندما يتساوى المدخلان.',
      sol: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['XNOR', 'A', 'B'] }, drive: { Y: 'g1' } } },
    { id: 'nand_and', level: 2, title: 'AND من NAND فقط', inputs: ['A', 'B'], outputs: ['Y'], allowed: ['NAND'], max: 2, f: (i) => [i[0] & i[1]],
      goal: 'ابنِ بوابة AND باستعمال بوابتي NAND فقط.',
      hints: ['NAND هي AND ثم نفي، فنحتاج نفياً آخر لإلغاء الأول.', 'يمكن جعل NAND ثانية تعمل نافية (دخلاها الإشارة نفسها).', 'مخرج NAND الأولى يدخل إلى كلا مدخلي NAND الثانية.'],
      why: 'NAND الأولى تعطي (A·B)\'، والثانية تنفيها: ((A·B)\')\' = A·B.',
      sol: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['NAND', 'A', 'B'], g2: ['NAND', 'g1', 'g1'] }, drive: { Y: 'g2' } } },
    { id: 'majority', level: 3, title: 'دائرة الأغلبية', inputs: ['A', 'B', 'C'], outputs: ['Y'], allowed: null, max: 4, f: (i) => [b(i[0] + i[1] + i[2] >= 2)],
      goal: 'Y = 1 عندما يكون اثنان على الأقل من المداخل الثلاثة A وB وC يساويان 1.',
      hints: ['الأغلبية تتحقق إذا كان (A وB) أو (B وC) أو (A وC) كلها 1.', 'تحتاج ثلاث بوابات AND (لكل زوج) وبوابة OR تجمعها.', 'بوابة OR تقبل ثلاثة مداخل: صِل بها مخارج بوابات AND الثلاث.'],
      why: 'Y = A·B + B·C + A·C : أي زوج من المفاتيح مفعّل يكفي لإضاءة المصباح.',
      sol: { in: ['A', 'B', 'C'], out: ['Y'], gates: { g1: ['AND', 'A', 'B'], g2: ['AND', 'B', 'C'], g3: ['AND', 'A', 'C'], g4: ['OR', 'g1', 'g2', 'g3'] }, drive: { Y: 'g4' } } },
    { id: 'mux', level: 3, title: 'مُنتقي 2→1 (Multiplexer)', inputs: ['A', 'B', 'S'], outputs: ['Y'], allowed: null, max: 4, f: (i) => [i[2] ? i[1] : i[0]],
      goal: 'المفتاح S يختار أي مدخل يظهر في Y: عندما S = 0 يكون Y = A، وعندما S = 1 يكون Y = B.',
      hints: ['عندما S = 0 نريد A فقط، وعندما S = 1 نريد B فقط.', 'ابنِ حدّين: A·S\' و B·S ثم اجمعهما.', 'تحتاج NOT على S، وبوابتي AND، وبوابة OR.'],
      why: 'Y = A·S\' + B·S : عندما S=0 يمر A فقط (والحد الثاني صفر)، وعندما S=1 يمر B فقط.',
      sol: { in: ['A', 'B', 'S'], out: ['Y'], gates: { n1: ['NOT', 'S'], g1: ['AND', 'A', 'n1'], g2: ['AND', 'B', 'S'], g3: ['OR', 'g1', 'g2'] }, drive: { Y: 'g3' } } },
    { id: 'full', level: 3, title: 'الجامع الكامل (Full Adder)', inputs: ['A', 'B', 'Cin'], outputs: ['Cout', 'S'], allowed: null, max: 5, f: (i) => { const s = i[0] + i[1] + i[2]; return [s >> 1, s & 1]; },
      goal: 'اجمع ثلاثة بتات: A وB وحمل قادم Cin. المخرج S بت المجموع والمخرج Cout بت الحمل الخارج. يمكنك استعمال جامعين نصفيين وبوابة OR.',
      hints: ['المجموع S يساوي 1 عندما يكون عدد الواحدات بين المداخل الثلاثة فردياً: A ⊕ B ⊕ Cin.', 'ابنِ جامعاً نصفياً أولاً لـ A وB، ثم جامعاً نصفياً ثانياً لناتجه مع Cin.', 'الحمل الخارج Cout = (A·B) + (Cin·(A⊕B)) أي OR بين حملي الجامعين النصفيين.'],
      why: 'S = A ⊕ B ⊕ Cin و Cout = A·B + Cin·(A ⊕ B). الجامع الكامل يتكون من جامعين نصفيين وبوابة OR تجمع الحملين.',
      sol: { in: ['A', 'B', 'Cin'], out: ['Cout', 'S'], gates: { x1: ['XOR', 'A', 'B'], x2: ['XOR', 'x1', 'Cin'], a1: ['AND', 'A', 'B'], a2: ['AND', 'x1', 'Cin'], o1: ['OR', 'a1', 'a2'] }, drive: { S: 'x2', Cout: 'o1' } } },
    { id: 'xor_nand', level: 3, title: 'XOR من أربع NAND', inputs: ['A', 'B'], outputs: ['Y'], allowed: ['NAND'], max: 4, f: (i) => [i[0] ^ i[1]],
      goal: 'ابنِ XOR باستعمال أربع بوابات NAND فقط (لا أكثر).',
      hints: ['ابدأ بـ N1 = NAND(A, B) وسيُستعمل في فرعين.', 'N2 = NAND(A, N1) و N3 = NAND(B, N1).', 'ثم Y = NAND(N2, N3).'],
      why: 'N1 = (AB)\' ثم N2 = (A·N1)\' و N3 = (B·N1)\' و Y = (N2·N3)\' = A ⊕ B. هذا هو أقل بناء معروف لـ XOR بـ NAND.',
      sol: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['NAND', 'A', 'B'], g2: ['NAND', 'A', 'g1'], g3: ['NAND', 'B', 'g1'], g4: ['NAND', 'g2', 'g3'] }, drive: { Y: 'g4' } } },
  ];
  EX.LIST = LIST; EX.LEVELS = { 1: 'مبتدئ', 2: 'متوسط', 3: 'متقدم' };
  EX.get = (id) => LIST.find((e) => e.id === id) || null;
  /* sorted label order = the order LogicSim.truthTable uses */
  const sortedIn = (e) => e.inputs.slice().sort();
  const sortedOut = (e) => e.outputs.slice().sort();
  /* the target table for an exercise: rows over inputs in sorted-label order (MSB first) */
  EX.target = (e) => { const ins = sortedIn(e), outs = sortedOut(e), rows = []; for (let r = 0; r < (1 << ins.length); r++) { const v = {}, iv = []; ins.forEach((L, k) => { const bit = (r >> (ins.length - 1 - k)) & 1; v[L] = bit; iv.push(bit); }); const raw = e.f(e.inputs.map((L) => v[L])); const o = {}; e.outputs.forEach((L, k) => (o[L] = raw[k])); rows.push({ in: iv, out: outs.map((L) => o[L]) }); } return { inputs: ins, outputs: outs, rows }; };
  /* empty workspace for an exercise: locked, labelled switches and lamps */
  EX.scaffold = (e) => { const c = LS.create(); e.inputs.forEach((L, i) => LS.addNode(c, 'IN', 36, 40 + i * 80, { label: L, locked: true })); e.outputs.forEach((L, i) => LS.addNode(c, 'OUT', 400, 60 + i * 90, { label: L, locked: true })); return c; };
  EX.solution = (e) => LS.build(e.sol);
  /* grade a circuit */
  EX.check = (c, e) => {
    const out = { pass: false, problems: [], rows: [], gates: c.nodes.filter((n) => LS.isGate(n.type)).length, used: {}, diag: [] };
    const miss = e.inputs.filter((L) => !c.nodes.some((n) => n.type === 'IN' && n.label === L)), missO = e.outputs.filter((L) => !c.nodes.some((n) => n.type === 'OUT' && n.label === L));
    if (miss.length || missO.length) { out.problems.push('عناصر التمرين الأساسية ناقصة: ' + miss.concat(missO).join('، ') + '. ابدأ التمرين من جديد.'); return out; }
    const ev = LS.evaluate(c); const errs = ev.issues.filter((i) => i.level === 'error');
    if (errs.length) { out.problems.push('الدائرة غير مكتملة: ' + errs.map((i) => i.text).join(' ')); out.diag = errs; }
    c.nodes.forEach((n) => { if (LS.isGate(n.type)) out.used[n.type] = (out.used[n.type] || 0) + 1; });
    if (e.allowed) { const bad = Object.keys(out.used).filter((t) => e.allowed.indexOf(t) < 0); if (bad.length) out.problems.push('هذا التمرين يسمح بالبوابات: ' + e.allowed.join('، ') + ' فقط، وقد استعملت ' + bad.join('، ') + '.'); }
    const tt = EX.target(e), ins = LS.inputsOf(c).filter((n) => e.inputs.indexOf(n.label) >= 0).sort((a, b) => (a.label < b.label ? -1 : 1)); let wrong = 0;
    tt.rows.forEach((row) => { const ov = {}; ins.forEach((n, k) => (ov[n.id] = row.in[k])); const r = LS.evaluate(c, ov); const got = tt.outputs.map((L) => { const o = c.nodes.find((n) => n.type === 'OUT' && n.label === L); return r.val[o.id]; }); const ok = got.every((v, k) => v === row.out[k]); if (!ok) wrong++; out.rows.push({ in: row.in, exp: row.out, got, ok }); });
    out.wrong = wrong; out.table = tt;
    if (wrong) out.problems.push(wrong === tt.rows.length ? 'نتائج كل الحالات مختلفة عن المطلوب.' : `${wrong} من ${tt.rows.length} حالات تعطي نتيجة مختلفة عن المطلوب.`);
    /* a short, truthful diagnosis from the real differences */
    if (wrong && !errs.length) {
      const all = out.rows.every((r) => !r.ok && r.got.every((v, k) => v === 1 - r.exp[k]));
      if (all) out.diag.push({ text: 'كل المخارج عكس المطلوب تماماً في كل الحالات: ربما يلزمك نفي (NOT) في النهاية أو استبدال البوابة بنظيرتها المنفية.' });
      else { const w = out.rows.filter((r) => !r.ok); const f = w[0]; out.diag.push({ text: `مثال على الخطأ: عندما ${tt.inputs.map((L, k) => L + ' = ' + f.in[k]).join('، ')} المطلوب ${tt.outputs.map((L, k) => L + ' = ' + f.exp[k]).join('، ')} لكن دائرتك تعطي ${tt.outputs.map((L, k) => L + ' = ' + (f.got[k] === null ? 'X' : f.got[k])).join('، ')}.` }); }
    }
    if (!wrong && !errs.length && e.max && out.gates > e.max) out.problems.push(`النتيجة صحيحة لكن المطلوب بناؤها بـ ${e.max} بوابات على الأكثر وقد استعملت ${out.gates}. حاول تبسيطها.`);
    out.pass = out.problems.length === 0; return out;
  };
  g.LogicEx = EX; if (typeof module !== 'undefined' && module.exports) module.exports = EX;
})(typeof window !== 'undefined' ? window : globalThis);
