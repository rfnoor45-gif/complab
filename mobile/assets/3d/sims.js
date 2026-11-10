/* Working simulations. Pure logic (testable without a browser) + step definitions that drive the 3D flows.
   Each simulation = { id, level, build(params) -> steps[], view(state) -> html }.
   A step: { label, text, claims:[claimId], active:[partIds], flows:[{from,to,label}], state:{...} }. */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {});

  /* ---- ALU logic (8-bit). Operation classes and flag definitions follow book 1 pp.11-12 and 14. ---- */
  const ALU_OPS = [
    { id: 'add', ar: 'جمع A+B', bin: true, claim: 'alu_add', unit: 'int' },
    { id: 'sub', ar: 'طرح A−B', bin: true, claim: 'alu_sub', unit: 'int' },
    { id: 'cmp', ar: 'مقارنة A مع B', bin: true, claim: 'alu_cmp', unit: 'int' },
    { id: 'or', ar: 'OR منطقي', bin: true, claim: 'alu_or', unit: 'logic' },
    { id: 'and', ar: 'AND منطقي', bin: true, claim: 'alu_and', unit: 'logic' },
    { id: 'not', ar: 'مكمل A (عكس)', bin: false, claim: 'alu_un', unit: 'inv' },
    { id: 'inc', ar: 'زيادة A بواحد', bin: false, claim: 'alu_un', unit: 'int' },
    { id: 'dec', ar: 'إنقاص A بواحد', bin: false, claim: 'alu_un', unit: 'int' },
    { id: 'clr', ar: 'تصفير A', bin: false, claim: 'alu_un', unit: 'logic' },
    { id: 'shl', ar: 'إزاحة A يساراً', bin: false, claim: 'alu_un', unit: 'logic' },
    { id: 'shr', ar: 'إزاحة A يميناً', bin: false, claim: 'alu_un', unit: 'logic' },
  ];
  /** a, b in 0..255. Returns result, whether A is overwritten, and flags. CF only exists for add/sub/cmp (book p.14). */
  function aluOp(op, a, b) {
    a &= 255; b &= 255; let r, cf = null, write = true;
    switch (op) {
      case 'add': { const s = a + b; r = s & 255; cf = s > 255 ? 1 : 0; break; }
      case 'sub': { const d = a - b; r = d & 255; cf = d < 0 ? 1 : 0; break; }
      case 'cmp': { const d = a - b; r = d & 255; cf = d < 0 ? 1 : 0; write = false; break; } // result not stored in the accumulator (p.12)
      case 'or': r = a | b; break;
      case 'and': r = a & b; break;
      case 'not': r = ~a & 255; break;
      case 'inc': r = (a + 1) & 255; break;
      case 'dec': r = (a - 1) & 255; break;
      case 'clr': r = 0; break;
      case 'shl': r = (a << 1) & 255; break;
      case 'shr': r = a >> 1; break;
      default: throw new Error('unknown op ' + op);
    }
    return { result: r, write, zf: r === 0 ? 1 : 0, sf: (r & 128) ? 1 : 0, cf, newA: write ? r : a };
  }
  const bin8 = (n) => (n & 255).toString(2).padStart(8, '0');

  /* ---- Instruction cycle for ADD A,B (book 1 pp.28-31): state machine identical to the Dart CpuState ---- */
  function cycleStates(pc = 201, a = 4, b = 3) {
    const out = []; let s = { pc, mar: null, mbr: null, ir: null, a, b };
    out.push(s);
    s = { ...s, mar: s.pc }; out.push(s);                          // T0: MAR <- PC
    s = { ...s, pc: s.pc + 1, mbr: 'ADD A,B' }; out.push(s);        // T1: PC <- PC+1 ; MBR <- memory[MAR]
    s = { ...s, ir: s.mbr }; out.push(s);                           // T2: IR <- MBR
    out.push(s); out.push(s);                                       // T3 decode, T4 read B: no register change
    s = { ...s, a: s.a + s.b }; out.push(s);                        // T5: A <- A + B
    return out;
  }
  const CYCLE_STEPS = [
    { id: 't0', label: 'T0 — طور العنوان', claims: ['cy_t0'], active: ['pc', 'mar'], flows: [{ from: 'pc', to: 'mar', label: 'MAR ← PC' }] },
    { id: 't1', label: 'T1 — طور الزيادة', claims: ['cy_t1'], active: ['pc', 'mar', 'mem', 'mbr'], flows: [{ from: 'mar', to: 'mem', label: 'ناقل العناوين' }, { from: 'mem', to: 'mbr', label: 'ناقل البيانات' }] },
    { id: 't2', label: 'T2 — طور الذاكرة', claims: ['cy_t2'], active: ['mbr', 'ir'], flows: [{ from: 'mbr', to: 'ir', label: 'IR ← MBR' }] },
    { id: 't3', label: 'T3 — فك الشفرة', claims: ['cy_t3'], active: ['ir', 'cu'], flows: [{ from: 'ir', to: 'cu', label: 'فك الشفرة' }] },
    { id: 't4', label: 'T4 — جلب محتوى B', claims: ['cy_t4'], active: ['cu', 'b'], flows: [{ from: 'cu', to: 'b', label: 'السماح بجلب B' }] },
    { id: 't5', label: 'T5 — الجمع والخزن', claims: ['cy_t5'], active: ['alu', 'acc', 'b'], flows: [{ from: 'acc', to: 'alu', label: 'A' }, { from: 'b', to: 'alu', label: 'B' }, { from: 'alu', to: 'acc', label: 'A ← A+B' }] },
  ];

  L.Sims = {
    ALU_OPS, aluOp, bin8, cycleStates, CYCLE_STEPS,
    /** Builds the step list of a simulation. params for 'alu': {op, a, b}. */
    build(simId, params) {
      if (simId === 'cycle') {
        const st = cycleStates();
        return { intro: 'تتبّع دورة تنفيذ التعليمة ADD A,B: عنوان التعليمة 201، وA=4، وB=3 (قيم توضيحية).', caveat: 'مخطط كتلي تعليمي: المواضع ليست مواضع الشريحة الحقيقية. القيم 4 و3 افتراضية، والعنوان 201 من شكل الكتاب.',
          steps: CYCLE_STEPS.map((s, i) => ({ ...s, state: st[i + 1], regs: { PC: st[i + 1].pc, MAR: st[i + 1].mar, MBR: st[i + 1].mbr, IR: st[i + 1].ir, A: st[i + 1].a, B: st[i + 1].b } })) };
      }
      if (simId === 'alu') {
        const op = ALU_OPS.find((o) => o.id === params.op) || ALU_OPS[0], a = params.a & 255, b = params.b & 255, r = aluOp(op.id, a, b);
        const u = op.unit, ins = op.bin ? [{ from: 'acc', to: u, label: 'A' }, { from: 'aux', to: u, label: 'B' }] : [{ from: 'acc', to: u, label: 'A' }];
        const outs = [].concat(r.write ? [{ from: u, to: 'acc', label: 'A ← ' + r.result }] : [], [{ from: u, to: 'sr', label: 'الأعلام' }]);
        return { intro: 'اختر العملية والقيمتين ثم شغّل. تُحسب النتيجة والأعلام فعلياً بتمثيل 8 بت.', caveat: 'المخطط يبيّن مسار البيانات فقط: لا يحدد الكتاب أي دائرة داخلية تنفّذ كل عملية. تفسير SF بإشارة 8 بت افتراض من المحاكاة.',
          steps: [
            { id: 'load', label: 'تحميل المدخلين', claims: ['alu_work'], active: op.bin ? ['acc', 'aux'] : ['acc'], flows: [], regs: { A: a, B: op.bin ? b : '—', الناتج: '—' } },
            { id: 'sel', label: 'اختيار العملية: ' + op.ar, claims: [op.claim], active: ['acc', u].concat(op.bin ? ['aux'] : []), flows: ins, regs: { A: a, B: op.bin ? b : '—', الناتج: '—' } },
            { id: 'run', label: 'التنفيذ', claims: [op.claim], active: [u], flows: ins, regs: { A: a, B: op.bin ? b : '—', الناتج: r.result, 'الناتج (ثنائي)': bin8(r.result) } },
            { id: 'out', label: r.write ? 'كتابة الناتج في المركم وتحديث الأعلام' : 'تحديث الأعلام فقط (لا يُخزَّن الناتج في المركم)', claims: ['alu_flags', 'sr_zf', 'sr_sf'].concat(r.cf == null ? [] : ['sr_cf']), active: ['acc', 'sr'], flows: outs,
              regs: { A: r.newA, B: op.bin ? b : '—', الناتج: r.result, ZF: r.zf, SF: r.sf, CF: r.cf == null ? '—' : r.cf } },
          ] };
      }
      throw new Error('simulation غير معروفة: ' + simId);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
