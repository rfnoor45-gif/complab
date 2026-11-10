/* LogicSim — a real digital-logic simulation engine (no UI). Shared by the web preview, the Flutter WebView and node tests.
   Circuit = { nodes:[{id,type,x,y,label?,n?,value?,locked?}], wires:[{id,from,to,pin}] }
     type: IN (switch, value 0/1) | OUT (lamp) | NOT | AND | OR | NAND | NOR | XOR | XNOR   (each node has exactly ONE output; wire.from = driving node, wire.to/pin = receiving node + input pin)
   Signals are three-valued: 0, 1, or null (= unknown, because an input pin is unconnected or the loop is invalid). Gates propagate unknowns with real logic rules
   (AND with a 0 input is 0 whatever the other input is). Everything shown to the student (wire colours, truth table, Boolean expression, step trace) comes from
   evaluate() / truthTable() / expressions() below — nothing is drawn from a canned picture. */
(function (g) {
  'use strict';
  const LS = {};
  const GATE_TYPES = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];
  const INFO = {
    AND: { ar: 'و (AND)', sym: '·', min: 2, max: 4, def: 'المخرج 1 فقط إذا كانت كل المداخل 1.' },
    OR: { ar: 'أو (OR)', sym: '+', min: 2, max: 4, def: 'المخرج 1 إذا كان أي مدخل 1، ويكون 0 فقط إذا كانت كل المداخل 0.' },
    NOT: { ar: 'نفي (NOT)', sym: "'", min: 1, max: 1, def: 'المخرج عكس المدخل.' },
    NAND: { ar: 'نفي و (NAND)', sym: '·', min: 2, max: 4, def: 'عكس AND: المخرج 0 فقط إذا كانت كل المداخل 1.' },
    NOR: { ar: 'نفي أو (NOR)', sym: '+', min: 2, max: 4, def: 'عكس OR: المخرج 1 فقط إذا كانت كل المداخل 0.' },
    XOR: { ar: 'أو الحصرية (XOR)', sym: '⊕', min: 2, max: 2, def: 'المخرج 1 إذا اختلف المدخلان، و0 إذا تساويا.' },
    XNOR: { ar: 'نفي أو الحصرية (XNOR)', sym: '⊙', min: 2, max: 2, def: 'المخرج 1 إذا تساوى المدخلان، و0 إذا اختلفا.' },
  };
  LS.GATE_TYPES = GATE_TYPES; LS.INFO = INFO;
  const isGate = (t) => GATE_TYPES.indexOf(t) >= 0;
  LS.isGate = isGate;
  const nPins = (node) => (node.type === 'OUT' ? 1 : node.type === 'IN' ? 0 : node.type === 'NOT' ? 1 : Math.max(INFO[node.type].min, Math.min(INFO[node.type].max, node.n || 2)));
  LS.nPins = nPins;

  /* ---------- three-valued gate functions ---------- */
  const inv = (v) => (v === null ? null : 1 - v);
  const and = (a) => (a.some((v) => v === 0) ? 0 : a.some((v) => v === null) ? null : 1);
  const or = (a) => (a.some((v) => v === 1) ? 1 : a.some((v) => v === null) ? null : 0);
  const xor = (a) => (a.some((v) => v === null) ? null : a.reduce((s, v) => s ^ v, 0));
  const FN = { AND: and, OR: or, NOT: (a) => inv(a[0]), NAND: (a) => inv(and(a)), NOR: (a) => inv(or(a)), XOR: xor, XNOR: (a) => inv(xor(a)) };
  LS.gateFn = (type, ins) => FN[type](ins);

  /* ---------- circuit helpers ---------- */
  let _id = 0;
  LS.uid = (p) => (p || 'n') + (++_id).toString(36) + Math.random().toString(36).slice(2, 4);
  LS.create = () => ({ nodes: [], wires: [] });
  LS.clone = (c) => JSON.parse(JSON.stringify(c));
  const byId = (c) => { const m = {}; c.nodes.forEach((n) => (m[n.id] = n)); return m; };
  LS.nodeById = (c, id) => c.nodes.find((n) => n.id === id) || null;
  const inWires = (c) => { const m = {}; c.wires.forEach((w) => { (m[w.to] = m[w.to] || [])[w.pin] = w; }); return m; };
  const outWires = (c) => { const m = {}; c.wires.forEach((w) => { (m[w.from] = m[w.from] || []).push(w); }); return m; };

  /* next free letter: inputs A,B,C…  outputs Y,Z,X…  gates G1,G2… */
  LS.nextLabel = (c, type) => {
    const used = new Set(c.nodes.filter((n) => n.type === type).map((n) => n.label));
    if (type === 'IN') { for (const L of 'ABCDEFGH') if (!used.has(L)) return L; return 'I' + (used.size + 1); }
    if (type === 'OUT') { for (const L of 'YZWVUTS') if (!used.has(L)) return L; return 'O' + (used.size + 1); }
    let k = 1; const names = new Set(c.nodes.map((n) => n.label)); while (names.has('G' + k)) k++; return 'G' + k;
  };
  LS.addNode = (c, type, x, y, o) => {
    const n = Object.assign({ id: LS.uid('n'), type, x, y, label: LS.nextLabel(c, type === 'IN' || type === 'OUT' ? type : 'G') }, o || {});
    if (type === 'IN' && n.value == null) n.value = 0;
    if (isGate(type) && INFO[type].max > INFO[type].min && n.n == null) n.n = 2;
    c.nodes.push(n); return n;
  };
  LS.removeNode = (c, id) => { c.nodes = c.nodes.filter((n) => n.id !== id); c.wires = c.wires.filter((w) => w.from !== id && w.to !== id); };
  LS.removeWire = (c, id) => { c.wires = c.wires.filter((w) => w.id !== id); };
  /* changing a gate's input count drops the wires that lose their pin */
  LS.setInputs = (c, id, n) => { const nd = LS.nodeById(c, id); if (!nd || !isGate(nd.type)) return false; const I = INFO[nd.type]; n = Math.max(I.min, Math.min(I.max, n)); nd.n = n; c.wires = c.wires.filter((w) => w.to !== id || w.pin < n); return true; };
  LS.rename = (c, id, label) => {
    const nd = LS.nodeById(c, id); label = String(label || '').trim().slice(0, 4); if (!nd || !label) return { ok: false, reason: 'اكتب اسماً من حرف إلى أربعة أحرف.' };
    if (c.nodes.some((n) => n.id !== id && n.type === nd.type && n.label === label)) return { ok: false, reason: 'هذا الاسم مستخدم لعنصر آخر من النوع نفسه.' };
    nd.label = label; return { ok: true };
  };

  /* does a path exist from node `a` to node `b` following wires forward? */
  const reaches = (c, a, b) => { const ow = outWires(c), seen = new Set(), st = [a]; while (st.length) { const x = st.pop(); if (x === b) return true; if (seen.has(x)) continue; seen.add(x); (ow[x] || []).forEach((w) => st.push(w.to)); } return false; };
  LS.wouldCycle = (c, from, to) => from === to || reaches(c, to, from);
  /* may `from` (output) be wired into pin `pin` of `to`?  Occupied pin ⇒ the old wire is replaced (reported). */
  LS.canConnect = (c, from, to, pin) => {
    const a = LS.nodeById(c, from), b = LS.nodeById(c, to);
    if (!a || !b) return { ok: false, reason: 'عنصر غير موجود.' };
    if (a.type === 'OUT') return { ok: false, reason: 'المخرج (المصباح) نهاية الدائرة؛ لا يخرج منه سلك. ابدأ السلك من مخرج بوابة أو من مدخل.' };
    if (b.type === 'IN') return { ok: false, reason: 'المدخل (المفتاح) مصدر إشارة؛ لا يستقبل سلكاً. صِل السلك بمدخل بوابة أو بمخرج.' };
    if (pin < 0 || pin >= nPins(b)) return { ok: false, reason: 'هذا الطرف غير موجود في العنصر.' };
    if (LS.wouldCycle(c, from, to)) return { ok: false, reason: 'هذا التوصيل يكوّن حلقة مغلقة (تغذية راجعة). الدوائر التوافقية في هذا المختبر لا تحتوي حلقات لأن قيمة الخرج تصبح غير محدّدة.' };
    const ex = c.wires.find((w) => w.to === to && w.pin === pin);
    if (ex && ex.from === from) return { ok: false, reason: 'هذا السلك موجود فعلاً.' };
    return { ok: true, replaces: ex ? ex.id : null };
  };
  LS.connect = (c, from, to, pin) => {
    const r = LS.canConnect(c, from, to, pin); if (!r.ok) return r;
    if (r.replaces) LS.removeWire(c, r.replaces);
    const w = { id: LS.uid('w'), from, to, pin }; c.wires.push(w); return { ok: true, wire: w, replaced: r.replaces };
  };

  /* ---------- simulation ---------- */
  /* evaluate(c, ov): ov = {inputId or label: 0|1} overrides the switch values (used for truth tables) */
  LS.evaluate = (c, ov) => {
    ov = ov || {}; const nodes = byId(c), iw = inWires(c), ow = outWires(c);
    const val = {}, pins = {}, state = {}, order = [], cyc = new Set(), issues = [];
    const getIn = (n) => { if (ov[n.id] != null) return ov[n.id]; if (ov[n.label] != null && n.type === 'IN') return ov[n.label]; return n.value ? 1 : 0; };
    const visit = (id) => {
      if (state[id] === 2) return val[id];
      const n = nodes[id]; if (!n) return null;
      if (state[id] === 1) { cyc.add(id); return null; }
      state[id] = 1;
      let out;
      if (n.type === 'IN') { out = getIn(n); pins[id] = []; }
      else {
        const k = nPins(n), arr = []; const ws = iw[id] || [];
        for (let i = 0; i < k; i++) { const w = ws[i]; arr.push(w && nodes[w.from] ? visit(w.from) : null); }
        pins[id] = arr; out = n.type === 'OUT' ? arr[0] : FN[n.type](arr);
        if (cyc.has(id)) out = null;
      }
      val[id] = out; state[id] = 2; order.push(id); return out;
    };
    c.nodes.forEach((n) => visit(n.id));
    const wires = {}; c.wires.forEach((w) => { wires[w.id] = val[w.from] == null ? null : val[w.from]; });
    /* issues */
    c.nodes.forEach((n) => {
      if (n.type === 'IN') { if (!(ow[n.id] || []).length) issues.push({ level: 'warn', code: 'unused_input', node: n.id, text: `المدخل ${n.label} غير موصول بأي شيء.` }); return; }
      const k = nPins(n), ws = iw[n.id] || [];
      for (let i = 0; i < k; i++) if (!ws[i]) issues.push({ level: 'error', code: 'unconnected', node: n.id, pin: i, text: n.type === 'OUT' ? `المخرج ${n.label} غير موصول بأي إشارة.` : `${n.label} (${n.type}): المدخل ${i + 1} غير موصول، فالخرج غير محدّد.` });
      if (isGate(n.type) && !(ow[n.id] || []).length) issues.push({ level: 'warn', code: 'unused_output', node: n.id, text: `مخرج ${n.label} (${n.type}) لا يغذّي شيئاً.` });
    });
    if (cyc.size) issues.push({ level: 'error', code: 'cycle', nodes: [...cyc], text: 'توجد حلقة مغلقة في الدائرة (خرج يعود إلى مدخله). أزل أحد الأسلاك.' });
    if (!c.nodes.some((n) => n.type === 'IN')) issues.push({ level: 'info', code: 'no_input', text: 'أضف مدخلاً (مفتاحاً) أولاً.' });
    if (!c.nodes.some((n) => n.type === 'OUT')) issues.push({ level: 'info', code: 'no_output', text: 'أضف مخرجاً (مصباحاً) لترى النتيجة.' });
    return { val, pins, wires, order, issues, cyc, ok: !issues.some((i) => i.level === 'error') };
  };

  const byLabel = (a, b) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
  LS.inputsOf = (c) => c.nodes.filter((n) => n.type === 'IN').sort(byLabel);
  LS.outputsOf = (c) => c.nodes.filter((n) => n.type === 'OUT').sort(byLabel);
  const MAXIN = 6; LS.MAX_INPUTS = MAXIN;

  /* truth table over the circuit's switches (first input = most significant). Rows with an unconnected path have null outputs (shown X). */
  LS.truthTable = (c) => {
    const ins = LS.inputsOf(c), outs = LS.outputsOf(c), n = Math.min(ins.length, MAXIN);
    const rows = [];
    for (let r = 0; r < (1 << n); r++) {
      const ov = {}, iv = []; for (let i = 0; i < n; i++) { const v = (r >> (n - 1 - i)) & 1; ov[ins[i].id] = v; iv.push(v); }
      for (let i = n; i < ins.length; i++) ov[ins[i].id] = ins[i].value ? 1 : 0;
      const ev = LS.evaluate(c, ov); rows.push({ in: iv, out: outs.map((o) => ev.val[o.id]) });
    }
    return { inputs: ins.slice(0, n).map((x) => x.label), outputs: outs.map((x) => x.label), rows, truncated: ins.length > MAXIN, complete: rows.every((r) => r.out.every((v) => v !== null)) };
  };
  /* index of the truth-table row matching the current switch positions (or -1) */
  LS.currentRow = (c) => { const ins = LS.inputsOf(c).slice(0, MAXIN); let r = 0; ins.forEach((x) => { r = (r << 1) | (x.value ? 1 : 0); }); return ins.length ? r : -1; };

  /* ---------- Boolean expressions ---------- */
  /* expression tree of what drives node `id` (shared sub-circuits are expanded) */
  LS.exprTree = (c, id, seen) => {
    const nodes = byId(c), iw = inWires(c); seen = seen || new Set();
    const rec = (nid, path) => {
      const n = nodes[nid]; if (!n) return { op: '?' };
      if (n.type === 'IN') return { v: n.label };
      if (path.has(nid)) return { op: '?' };
      const p2 = new Set(path); p2.add(nid);
      const ws = iw[nid] || []; const args = []; for (let i = 0; i < nPins(n); i++) args.push(ws[i] && nodes[ws[i].from] ? rec(ws[i].from, p2) : { op: '?' });
      if (n.type === 'OUT') return args[0];
      return { op: n.type, args };
    };
    return rec(id, seen);
  };
  const LEVEL = { OR: 1, XOR: 2, XNOR: 2, AND: 3 };
  const hasUnknown = (t) => (t.v ? false : t.op === '?' ? true : t.args.some(hasUnknown));
  /* mode 'txt' (A · B)'   |  'html' with an overline for NOT */
  LS.fmtExpr = (t, mode) => {
    const html = mode === 'html';
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const ov = (s) => (html ? `<span class="ov">${s}</span>` : null);
    const f = (t, parent) => {
      if (t.v) return esc(t.v);
      if (t.op === '?') return '؟';
      const a = t.args;
      const join = (sym, kids, lvl) => {
        const parts = []; kids.forEach((k) => { if (k.op === t.op && (t.op === 'AND' || t.op === 'OR')) k.args.forEach((x) => parts.push(x)); else parts.push(k); });
        const s = parts.map((k) => { const kl = k.v ? 9 : k.op === 'NOT' || k.op === 'NAND' || k.op === 'NOR' || k.op === 'XNOR' ? 9 : LEVEL[k.op] || 9; const str = f(k, lvl); return kl < lvl || (kl === lvl && k.op !== t.op && kl < 9) || (t.op === 'OR' && k.op === 'XOR') ? '(' + str + ')' : str; }).join(sym);
        return s;
      };
      switch (t.op) {
        case 'NOT': { const k = a[0]; const inner = f(k, 0); if (k.v) return html ? ov(inner) : inner + "'"; const need = !(k.op === 'NOT' || k.op === 'NAND' || k.op === 'NOR' || k.op === 'XNOR'); return html ? ov(inner) : (need ? '(' + inner + ")'" : inner + "'"); }
        case 'AND': return join(' · ', a, 3);
        case 'OR': return join(' + ', a, 1);
        case 'XOR': return join(' ⊕ ', a, 2);
        case 'NAND': { const inner = join(' · ', a, 3); return html ? ov(inner) : '(' + inner + ")'"; }
        case 'NOR': { const inner = join(' + ', a, 1); return html ? ov(inner) : '(' + inner + ")'"; }
        case 'XNOR': { const inner = join(' ⊕ ', a, 2); return html ? ov(inner) : '(' + inner + ")'"; }
        default: return '؟';
      }
    };
    return f(t, 0);
  };
  /* minimal sum-of-products from a list of minterm numbers (Quine–McCluskey, n ≤ 6) */
  LS.minimize = (minterms, n) => {
    if (!minterms.length) return [];
    if (minterms.length === 1 << n) return [{ mask: (1 << n) - 1, bits: 0 }];
    let cur = new Map(); minterms.forEach((m) => cur.set(m + ':0', { bits: m, mask: 0 })); const primes = [];
    while (cur.size) {
      const next = new Map(), used = new Set(), arr = [...cur.values()];
      for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i], b = arr[j]; if (a.mask !== b.mask) continue; const d = a.bits ^ b.bits; if (d && (d & (d - 1)) === 0) { const nb = { bits: a.bits & ~d, mask: a.mask | d }; next.set(nb.bits + ':' + nb.mask, nb); used.add(a.bits + ':' + a.mask); used.add(b.bits + ':' + b.mask); }
      }
      arr.forEach((a) => { if (!used.has(a.bits + ':' + a.mask)) primes.push(a); });
      cur = next;
    }
    const covers = (p, m) => ((m & ~p.mask) === (p.bits & ~p.mask));
    const chosen = []; let left = new Set(minterms);
    minterms.forEach((m) => { const cp = primes.filter((p) => covers(p, m)); if (cp.length === 1 && !chosen.includes(cp[0])) chosen.push(cp[0]); });
    chosen.forEach((p) => minterms.forEach((m) => covers(p, m) && left.delete(m)));
    while (left.size) { let best = null, bc = -1; primes.forEach((p) => { if (chosen.includes(p)) return; const k = [...left].filter((m) => covers(p, m)).length; if (k > bc) { bc = k; best = p; } }); if (!best || bc <= 0) break; chosen.push(best); [...left].forEach((m) => covers(best, m) && left.delete(m)); }
    return chosen;
  };
  LS.sopString = (terms, labels, mode) => {
    const html = mode === 'html', n = labels.length; if (!terms.length) return '0';
    if (terms.length === 1 && terms[0].mask === (1 << n) - 1) return '1';
    const lit = (L, neg) => (neg ? (html ? `<span class="ov">${L}</span>` : L + "'") : L);
    return terms.map((t) => { const ls = []; for (let i = 0; i < n; i++) { const bit = 1 << (n - 1 - i); if (t.mask & bit) continue; ls.push(lit(labels[i], !(t.bits & bit))); } return ls.join(html ? '' : ' · '); }).join(' + ');
  };
  /* everything the expression panel shows, per output */
  LS.expressions = (c) => {
    const tt = LS.truthTable(c), outs = LS.outputsOf(c);
    return outs.map((o, k) => {
      const tree = LS.exprTree(c, o.id), unk = hasUnknown(tree);
      const mins = []; tt.rows.forEach((r, i) => { if (r.out[k] === 1) mins.push(i); });
      const complete = tt.rows.every((r) => r.out[k] !== null);
      const min = complete && !tt.truncated ? LS.minimize(mins, tt.inputs.length) : null;
      return { label: o.label, id: o.id, tree, unknown: unk, txt: unk ? '؟' : LS.fmtExpr(tree, 'txt'), html: unk ? '؟' : LS.fmtExpr(tree, 'html'),
        minTxt: min ? LS.sopString(min, tt.inputs, 'txt') : null, minHtml: min ? LS.sopString(min, tt.inputs, 'html') : null, minterms: complete ? mins : null };
    });
  };

  /* ---------- explanation of what happens for the CURRENT switch positions ---------- */
  const bits = (a) => a.map((v) => (v === null ? 'X' : v)).join('، ');
  LS.gateWhy = (type, ins, out) => {
    const s = bits(ins), o = out === null ? 'غير محدّد' : out;
    switch (type) {
      case 'AND': return `AND لا يعطي 1 إلا إذا كانت كل مداخله 1. المداخل (${s}) ← ${ins.some((v) => v === 0) ? 'يوجد مدخل 0 فالخرج 0' : out === 1 ? 'كلها 1 فالخرج 1' : 'مدخل غير موصول'}`;
      case 'OR': return `OR يعطي 1 إذا كان أي مدخل 1. المداخل (${s}) ← ${ins.some((v) => v === 1) ? 'يوجد مدخل 1 فالخرج 1' : out === 0 ? 'كلها 0 فالخرج 0' : 'مدخل غير موصول'}`;
      case 'NOT': return `NOT يعكس مدخله. المدخل (${s}) ← الخرج ${o}`;
      case 'NAND': return `NAND هو AND ثم نفي. المداخل (${s}): AND = ${bits([and(ins)])} فالخرج ${o}`;
      case 'NOR': return `NOR هو OR ثم نفي. المداخل (${s}): OR = ${bits([or(ins)])} فالخرج ${o}`;
      case 'XOR': return `XOR يعطي 1 إذا اختلف المدخلان. المداخل (${s}) ← ${out === null ? 'مدخل غير موصول' : ins[0] === ins[1] ? 'متساويان فالخرج 0' : 'مختلفان فالخرج 1'}`;
      case 'XNOR': return `XNOR يعطي 1 إذا تساوى المدخلان. المداخل (${s}) ← ${out === null ? 'مدخل غير موصول' : ins[0] === ins[1] ? 'متساويان فالخرج 1' : 'مختلفان فالخرج 0'}`;
      default: return '';
    }
  };
  /* ordered signal-flow trace: inputs → gates (topological order) → outputs */
  LS.trace = (c) => {
    const ev = LS.evaluate(c), nodes = byId(c), iw = inWires(c); const steps = [];
    const rank = {}; ev.order.forEach((id, i) => (rank[id] = i));
    ev.order.forEach((id) => {
      const n = nodes[id]; const out = ev.val[id];
      if (n.type === 'IN') steps.push({ id, kind: 'in', label: n.label, out, text: `المدخل ${n.label} = ${out}` });
      else if (n.type === 'OUT') { const src = (iw[id] || [])[0]; steps.push({ id, kind: 'out', label: n.label, out, text: `المخرج ${n.label} = ${out === null ? 'غير محدّد' : out}${src && nodes[src.from] ? ' (يأتيه من ' + nodes[src.from].label + ')' : ''}` }); }
      else { const ins = ev.pins[id]; steps.push({ id, kind: 'gate', label: n.label, type: n.type, ins, out, from: (iw[id] || []).map((w) => (w && nodes[w.from] ? nodes[w.from].label : '؟')), text: `${n.label} [${n.type}] ← ${(iw[id] || []).concat([]).map((w) => (w && nodes[w.from] ? nodes[w.from].label : '؟')).join('، ') || '؟'}: ${LS.gateWhy(n.type, ins, out)} = ${out === null ? 'X' : out}` }); }
    });
    return { steps, ev };
  };
  /* which switches influence each output (so the student sees the real dependency) */
  LS.support = (c, id) => {
    const nodes = byId(c), iw = inWires(c), seen = new Set(), res = new Set(); const rec = (x) => { if (seen.has(x)) return; seen.add(x); const n = nodes[x]; if (!n) return; if (n.type === 'IN') { res.add(n.label); return; } (iw[x] || []).forEach((w) => w && rec(w.from)); }; rec(id); return [...res].sort();
  };

  /* ---------- circuits written compactly (used by the exercises' reference solutions and the examples) ---------- */
  /* spec: { in:['A','B'], out:['Y'], gates:{g1:['AND','A','B'], g2:['NOT','g1']}, drive:{Y:'g2'} } → laid out left→right by depth */
  LS.build = (spec) => {
    const c = LS.create(), ids = {}; let col = {};
    const depth = {}; const dep = (k) => { if (k in depth) return depth[k]; if (spec.in.indexOf(k) >= 0) return (depth[k] = 0); const d = 1 + Math.max(...spec.gates[k].slice(1).map(dep)); return (depth[k] = d); };
    Object.keys(spec.gates).forEach(dep); const maxd = Math.max(0, ...Object.values(depth));
    spec.in.forEach((L, i) => { ids[L] = LS.addNode(c, 'IN', 40, 50 + i * 70, { label: L }).id; });
    const cnt = {}; Object.keys(spec.gates).forEach((k) => { const d = depth[k]; cnt[d] = (cnt[d] || 0); const ty = spec.gates[k][0]; const nd = LS.addNode(c, ty, 40 + d * 100, 40 + cnt[d]++ * 80, { label: k.toUpperCase() }); const arity = spec.gates[k].length - 1; if (isGate(ty) && INFO[ty].max > INFO[ty].min) nd.n = arity; ids[k] = nd.id; });
    spec.out.forEach((L, i) => { ids['out:' + L] = LS.addNode(c, 'OUT', 40 + (maxd + 1) * 100, 60 + i * 90, { label: L }).id; });
    Object.keys(spec.gates).forEach((k) => spec.gates[k].slice(1).forEach((src, pin) => LS.connect(c, ids[src], ids[k], pin)));
    spec.out.forEach((L) => LS.connect(c, ids[spec.drive[L]], ids['out:' + L], 0));
    return c;
  };

  g.LogicSim = LS;
  if (typeof module !== 'undefined' && module.exports) module.exports = LS;
})(typeof window !== 'undefined' ? window : globalThis);
