/* «مختبر البوابات المنطقية» — GateX: an interactive explorer for ONE gate at a time (AND, OR, NOT, NAND, NOR, XOR, XNOR).
   Everything shown is computed from the gate's logic on every change — nothing is a picture:
   - tap an input switch (in the drawing or the buttons) → its wire, the gate and the output lamp update at once;
   - «داخل البوابة» shows HOW the output is produced: switches in series (AND) / in parallel (OR) / a normally-closed switch (NOT),
     and the compound gates as the basic gates they are made of (NAND = AND→NOT, NOR = OR→NOT, XOR = (A+B)·(A·B)', XNOR = XOR→NOT),
     every internal wire carrying its real value;
   - «تتبّع الإشارة» animates the signal stage by stage (inputs → inside → output);
   - the truth table (current row highlighted; tap a row to set the inputs), the Boolean expression and a «why» line are live;
   - «اكتشف البوابة المجهولة»: the gate is hidden, the student tries inputs, the table fills only with what they tried, then they name the gate.
   Book text (with page numbers) comes from modules.json through `claims`; the rule lines are general logic definitions and are labelled as such.
   Shared by the web preview and the Flutter WebView (assets/logic/viewer.html → startGateExplorer). */
(function (g) {
  const NS = (g.GateX = g.GateX || {});
  const IDS = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];
  const AR = { AND: 'و', OR: 'أو', NOT: 'النفي', NAND: 'نفي و', NOR: 'نفي أو', XOR: 'أو الحصرية', XNOR: 'نفي أو الحصرية' };
  const MULTI = { AND: 1, OR: 1, NAND: 1, NOR: 1 }; /* may have 3 inputs here */
  const F = {
    AND: (x) => x.every(Boolean), OR: (x) => x.some(Boolean), NOT: (x) => !x[0],
    NAND: (x) => !x.every(Boolean), NOR: (x) => !x.some(Boolean), XOR: (x) => x.filter(Boolean).length % 2 === 1, XNOR: (x) => x.filter(Boolean).length % 2 === 0,
  };
  NS.evalGate = (id, ins) => (F[id] ? (F[id](ins.map(Boolean)) ? 1 : 0) : 0);
  NS.truthTable = (id, n) => { const rows = []; for (let k = 0; k < 1 << n; k++) { const x = []; for (let i = 0; i < n; i++) x.push((k >> (n - 1 - i)) & 1); rows.push({ x, y: NS.evalGate(id, x) }); } return rows; };
  const L = (i) => 'ABC'[i];
  const RULE = {
    AND: 'الخرج 1 فقط عندما تكون كل المداخل 1؛ يكفي مدخل واحد = 0 ليصبح الخرج 0.',
    OR: 'الخرج 1 عندما يكون مدخل واحد على الأقل = 1؛ ويكون 0 فقط عندما تكون كل المداخل 0.',
    NOT: 'الخرج عكس المدخل دائماً: 0 يصبح 1، و1 يصبح 0.',
    NAND: 'عكس AND: الخرج 0 فقط عندما تكون كل المداخل 1، وفي كل الحالات الأخرى 1.',
    NOR: 'عكس OR: الخرج 1 فقط عندما تكون كل المداخل 0.',
    XOR: 'الخرج 1 عندما يختلف المدخلان (عدد الآحاد فردي)، و0 عندما يتساويان.',
    XNOR: 'الخرج 1 عندما يتساوى المدخلان، و0 عندما يختلفان (عكس XOR).',
  };
  function expr(id, n) {
    const v = Array.from({ length: n }, (_, i) => L(i));
    switch (id) {
      case 'AND': return 'Y = ' + v.join(' · '); case 'OR': return 'Y = ' + v.join(' + '); case 'NOT': return "Y = A'";
      case 'NAND': return "Y = (" + v.join(' · ') + ")'"; case 'NOR': return "Y = (" + v.join(' + ') + ")'";
      case 'XOR': return 'Y = A ⊕ B'; case 'XNOR': return "Y = (A ⊕ B)'";
    }
    return '';
  }
  /** one sentence: why the output has this value for these inputs */
  function why(id, ins) {
    const n = ins.length, y = NS.evalGate(id, ins), z = ins.map((v, i) => (v ? null : L(i))).filter(Boolean), o = ins.map((v, i) => (v ? L(i) : null)).filter(Boolean);
    const all1 = !z.length, all0 = !o.length, s = ins.map((v, i) => `${L(i)} = ${v}`).join('، ');
    switch (id) {
      case 'AND': return all1 ? `${s}: كل المداخل 1، لذلك Y = 1.` : `${s}: المدخل ${z[0]} = 0 يكفي ليجعل خرج AND صفراً، لذلك Y = 0.`;
      case 'OR': return all0 ? `${s}: لا يوجد أي مدخل = 1، لذلك Y = 0.` : `${s}: المدخل ${o[0]} = 1 يكفي ليجعل خرج OR واحداً، لذلك Y = 1.`;
      case 'NOT': return `A = ${ins[0]}، والنفي يعكسه، لذلك Y = ${y}.`;
      case 'NAND': return `${s}: ناتج AND الداخلي = ${all1 ? 1 : 0}، ثم يعكسه النفي، لذلك Y = ${y}.`;
      case 'NOR': return `${s}: ناتج OR الداخلي = ${all0 ? 0 : 1}، ثم يعكسه النفي، لذلك Y = ${y}.`;
      case 'XOR': return `${s}: المدخلان ${ins[0] === ins[1] ? 'متساويان' : 'مختلفان'}، لذلك Y = ${y}.`;
      case 'XNOR': return `${s}: المدخلان ${ins[0] === ins[1] ? 'متساويان' : 'مختلفان'}، لذلك Y = ${y}.`;
    }
    return '';
  }
  NS.why = why; NS.expr = expr;

  /* ---------- drawing ---------- */
  const C1 = '#22d3ee', C0 = '#4b5d78', CB = '#0e1b2e', FG = '#e6f1ff';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wire = (d, v, st) => `<path class="gx-w ${v ? 'on' : ''}" data-st="${st}" d="${d}" stroke="${v ? C1 : C0}"/>`;
  const badge = (x, y, v, st) => `<g class="gx-b" data-st="${st}"><rect x="${x - 9}" y="${y - 9}" width="18" height="18" rx="5" fill="${v ? C1 : '#1b2a42'}"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="800" fill="${v ? '#001018' : '#9fb3cc'}">${v}</text></g>`;
  /* gate body (ANSI shapes), pointing right; in at x, out at x+w */
  function body(id, x, y, w, h, st, opts) {
    opts = opts || {}; const base = id.replace(/^N(?=AND|OR)/, '').replace(/^XN/, 'X'), inv = /^N(AND|OR)$|XNOR|NOT/.test(id);
    const bw = inv ? w - 12 : w, top = y - h / 2, bot = y + h / 2; let p = '';
    if (base === 'AND') p = `M${x},${top} H${x + bw * 0.5} A${h / 2},${h / 2} 0 0 1 ${x + bw * 0.5},${bot} H${x} Z`;
    else if (base === 'OR' || base === 'XOR') p = `M${x},${top} Q${x + bw * 0.62},${top} ${x + bw},${y} Q${x + bw * 0.62},${bot} ${x},${bot} Q${x + bw * 0.28},${y} ${x},${top} Z`;
    else if (base === 'NOT') p = `M${x},${top} L${x + bw},${y} L${x},${bot} Z`;
    let s = `<g class="gx-g" data-st="${st}"><path d="${p}" fill="${opts.fill || CB}" stroke="${opts.stroke || '#7dd3fc'}" stroke-width="2.4"/>`;
    if (base === 'XOR') s += `<path d="M${x - 7},${top} Q${x + bw * 0.28 - 7},${y} ${x - 7},${bot}" fill="none" stroke="${opts.stroke || '#7dd3fc'}" stroke-width="2.4"/>`;
    if (inv) s += `<circle cx="${x + bw + 6}" cy="${y}" r="5.5" fill="${opts.fill || CB}" stroke="${opts.stroke || '#7dd3fc'}" stroke-width="2.4"/>`;
    if (opts.label !== false) s += `<text x="${x + (base === 'NOT' ? bw * 0.33 : bw * 0.42)}" y="${y + 4.5}" text-anchor="middle" font-size="${opts.fs || 13}" font-weight="800" fill="${FG}">${esc(opts.label || id)}</text>`;
    return s + '</g>';
  }
  /** the input pins' y positions for a body of height h centred at y */
  const pinsY = (n, y, h) => (n === 1 ? [y] : Array.from({ length: n }, (_, i) => y - h / 2 + (h * (i + 1)) / (n + 1)));
  function sw(x, y, v, i, st) { /* the clickable input switch */
    return `<g class="gx-in" data-in="${i}" role="button" tabindex="0" aria-label="المدخل ${L(i)} = ${v}، المس للتبديل" data-st="${st}"><rect x="${x - 26}" y="${y - 17}" width="52" height="34" rx="17" fill="${v ? 'rgba(34,211,238,.18)' : '#132238'}" stroke="${v ? C1 : C0}" stroke-width="2"/><circle cx="${v ? x + 9 : x - 9}" cy="${y}" r="11" fill="${v ? C1 : '#5b6d88'}"/><text x="${x - 40}" y="${y + 5}" text-anchor="middle" font-size="15" font-weight="800" fill="${FG}">${L(i)}</text><text x="${v ? x - 9 : x + 9}" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="800" fill="${v ? C1 : '#9fb3cc'}">${v}</text></g>`;
  }
  function lamp(x, y, v, st) {
    return `<g class="gx-lamp" data-st="${st}"><circle cx="${x}" cy="${y}" r="20" fill="${v ? '#fde68a' : '#1b2a42'}" stroke="${v ? '#fbbf24' : C0}" stroke-width="2.5"/><path d="M${x - 7},${y + 2} l4,-6 l3,6 l3,-6 l4,6" fill="none" stroke="${v ? '#92400e' : '#5b6d88'}" stroke-width="1.8"/><text x="${x}" y="${y + 40}" text-anchor="middle" font-size="15" font-weight="800" fill="${FG}">Y = ${v}</text></g>`;
  }
  /* the outside view: switches → gate symbol → lamp */
  function viewSymbol(id, ins, hidden) {
    const n = ins.length, y = NS.evalGate(id, ins), gy = 110, gx = 150, gw = 96, gh = n === 3 ? 96 : 76, py = pinsY(n, gy, gh), sy = n === 1 ? [gy] : n === 2 ? [62, 158] : [42, 110, 178];
    let s = '';
    ins.forEach((v, i) => { s += wire(`M78,${sy[i]} H112 V${py[i]} H${gx + (id.startsWith('X') ? -6 : 4)}`, v, 0); });
    s += wire(`M${gx + gw + (/^N|XN|NOT/.test(id) ? 0 : 0)},${gy} H${300}`, y, 2);
    s += hidden ? `<g class="gx-g" data-st="1"><rect x="${gx}" y="${gy - gh / 2}" width="${gw}" height="${gh}" rx="14" fill="${CB}" stroke="#fbbf24" stroke-width="2.4" stroke-dasharray="6 5"/><text x="${gx + gw / 2}" y="${gy + 9}" text-anchor="middle" font-size="30" font-weight="900" fill="#fbbf24">؟</text></g>` : body(id, gx, gy, gw, gh, 1);
    ins.forEach((v, i) => { s += sw(52, sy[i], v, i, 0); });
    s += lamp(326, gy, y, 2);
    return s;
  }
  /* inside the gate: how the output is produced */
  function viewInside(id, ins) {
    const n = ins.length, y = NS.evalGate(id, ins); let s = '';
    const frame = (t) => `<rect x="96" y="14" width="200" height="192" rx="16" fill="none" stroke="#2b4266" stroke-width="1.6" stroke-dasharray="5 5"/><text x="196" y="30" text-anchor="middle" font-size="11.5" fill="#8da2bd">${t}</text>`;
    const sy = n === 1 ? [110] : n === 2 ? [70, 150] : [50, 110, 170];
    if (id === 'AND' || id === 'OR' || id === 'NOT') {
      /* switch analogy: a supply of 1 on the left, contacts closed by inputs, the lamp lights when current reaches it */
      s += frame(id === 'AND' ? 'مفاتيح على التوالي: يمر التيار فقط إذا أُغلقت كلها' : id === 'OR' ? 'مفاتيح على التوازي: يكفي مفتاح مغلق واحد' : 'مفتاح مغلق عادةً: يفتحه المدخل A = 1');
      const contact = (x, yy, closed, lab, st) => `<g class="gx-c" data-st="${st}"><circle cx="${x}" cy="${yy}" r="4" fill="${FG}"/><circle cx="${x + 34}" cy="${yy}" r="4" fill="${FG}"/><line x1="${x}" y1="${yy}" x2="${closed ? x + 34 : x + 28}" y2="${closed ? yy : yy - 16}" stroke="${closed ? C1 : '#fb7185'}" stroke-width="4" stroke-linecap="round"/><text x="${x + 17}" y="${yy + 22}" text-anchor="middle" font-size="12" font-weight="800" fill="${FG}">${lab}</text></g>`;
      if (id === 'AND') {
        const xs = n === 3 ? [118, 172, 226] : [128, 210]; let live = 1;
        s += `<text x="104" y="104" font-size="11" fill="#8da2bd">1</text>`;
        let px = 100; xs.forEach((x, i) => { s += wire(`M${px},110 H${x}`, live, i); const c = !!ins[i]; s += contact(x, 110, c, `${L(i)}=${ins[i]}`, i); live = live && c ? 1 : 0; px = x + 34; });
        s += wire(`M${px},110 H300`, y, n); s += lamp(326, 110, y, n + 1);
      } else if (id === 'OR') {
        s += wire('M100,110 H124', 1, 0); s += wire(`M124,${sy[0]} V${sy[n - 1]}`, 1, 0);
        sy.forEach((yy, i) => { s += wire(`M124,${yy} H156`, 1, 0); s += contact(156, yy, !!ins[i], `${L(i)}=${ins[i]}`, 1); s += wire(`M190,${yy} H250`, ins[i], 2); });
        s += wire(`M250,${sy[0]} V${sy[n - 1]}`, y, 2); s += wire('M250,110 H300', y, 3); s += lamp(326, 110, y, 4);
      } else {
        s += wire('M100,110 H156', 1, 0); s += contact(156, 110, !ins[0], 'A=' + ins[0], 1); s += wire('M190,110 H300', y, 2); s += lamp(326, 110, y, 3);
        s += `<text x="173" y="160" text-anchor="middle" font-size="11.5" fill="#8da2bd">${ins[0] ? 'A = 1 فتح المفتاح ← لا تيار' : 'A = 0 ← المفتاح مغلق ← يمر التيار'}</text>`;
      }
      ins.forEach((v, i) => { s += sw(48, id === 'AND' ? 50 + i * 60 : sy[i], v, i, 0); });
      if (id === 'AND') ins.forEach((v, i) => { s += wire(`M74,${50 + i * 60} H${(n === 3 ? [118, 172, 226] : [128, 210])[i] + 17} V${100}`, v, 0).replace('class="gx-w', 'class="gx-w gx-ctl'); });
      else ins.forEach((v, i) => { s += wire(`M74,${sy[i]} H${id === 'NOT' ? 173 : 173} V${sy[i] - 10}`, v, 0).replace('class="gx-w', 'class="gx-w gx-ctl'); });
      return s;
    }
    /* compound gates: drawn as the basic gates they are made of */
    s += frame(id === 'NAND' ? 'NAND = AND ثم NOT' : id === 'NOR' ? 'NOR = OR ثم NOT' : id === 'XOR' ? "XOR = (A + B) · (A · B)'" : 'XNOR = XOR ثم NOT');
    const A = ins[0], B = ins[1];
    if (id === 'NAND' || id === 'NOR') {
      const inner = id === 'NAND' ? 'AND' : 'OR', q = NS.evalGate(inner, ins), gh = n === 3 ? 80 : 64, py = pinsY(n, 110, gh);
      ins.forEach((v, i) => { s += wire(`M74,${sy[i]} H100 V${py[i]} H122`, v, 0); });
      s += body(inner, 122, 110, 70, gh, 1, { fs: 12 }); s += wire('M192,110 H222', q, 1); s += badge(207, 92, q, 1);
      s += body('NOT', 222, 110, 46, 38, 2, { label: false }); s += wire('M268,110 H300', y, 3); s += lamp(326, 110, y, 3);
    } else {
      const o = A || B ? 1 : 0, a = A && B ? 1 : 0, na = a ? 0 : 1, x = o && na ? 1 : 0;
      s += wire('M74,70 H96 V58 H118', A, 0); s += wire('M74,150 H86 V78 H118', B, 0); /* → OR (top) */
      s += wire('M96,70 V142 H118', A, 0); s += wire('M86,150 V162 H118', B, 0); /* → AND (bottom) */
      s += body('OR', 114, 68, 56, 40, 1, { fs: 11 }); s += body('AND', 118, 152, 52, 40, 1, { fs: 11 });
      s += body('NOT', 182, 152, 34, 28, 2, { label: false }); s += wire('M170,152 H182', a, 1); s += badge(176, 134, a, 1);
      s += wire('M170,68 H224 V100 H232', o, 2); s += badge(200, 52, o, 2); s += wire('M222,152 H224 V120 H232', na, 2); s += badge(240, 166, na, 2);
      s += body('AND', 232, 110, 40, 40, 3, { fs: 10 });
      if (id === 'XOR') { s += wire('M272,110 H300', y, 4); s += lamp(326, 110, y, 4); }
      else { s += wire('M272,110 H276', x, 3); s += badge(278, 88, x, 3); s += body('NOT', 276, 110, 22, 22, 4, { label: false }); s += wire('M298,110 H304', y, 4); s += lamp(326, 110, y, 4); }
    }
    ins.forEach((v, i) => { s += sw(48, sy[i], v, i, 0); });
    return s;
  }

  /* ---------- mount ---------- */
  NS.mount = function (root, o) {
    o = o || {}; const claims = o.claims || {}; const KEY = 'cyberlab_gatex_v1';
    let st = { g: 'AND', n: 2, ins: [0, 0, 0], view: 'symbol', mode: 'explore', trace: -1, disc: null };
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && IDS.includes(s.g)) st = Object.assign(st, { g: s.g, n: s.n || 2, view: s.view === 'inside' ? 'inside' : 'symbol' }); } catch (e) { /* storage unavailable */ }
    if (!MULTI[st.g]) st.n = st.g === 'NOT' ? 1 : 2;
    let timer = 0; const emit = (e) => { try { o.onEvent && o.onEvent(e); } catch (_) {} };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ g: st.g, n: st.n, view: st.view })); } catch (e) { /* storage unavailable */ } };
    const gid = () => (st.mode === 'discover' ? st.disc.secret : st.g);
    const nOf = (id) => (id === 'NOT' ? 1 : MULTI[id] ? st.n : 2);
    const ins = () => st.ins.slice(0, nOf(gid()));
    root.classList.add('gx');
    root.innerHTML = `<style>${CSS}</style><div class="gx-modes" role="tablist" aria-label="طريقة التعلّم"><button role="tab" data-mode="explore">استكشف البوابات</button><button role="tab" data-mode="discover">اكتشف البوابة المجهولة</button></div>
      <div class="gx-gates" id="gx-gates" role="radiogroup" aria-label="اختر البوابة"></div><div class="gx-tools" id="gx-tools"></div>
      <div class="gx-stage"><svg id="gx-svg" viewBox="0 0 360 220" dir="ltr" role="img" aria-label="رسم البوابة ومدخلاتها وخرجها"></svg></div>
      <div class="gx-btns" id="gx-btns"></div><div class="gx-now" id="gx-now" aria-live="polite"></div>
      <div class="gx-cols"><div class="gx-tt" id="gx-tt"></div><div class="gx-info" id="gx-info"></div></div><div class="gx-disc" id="gx-disc" hidden></div>`;
    const $ = (s) => root.querySelector(s);
    function gatesHtml() {
      return IDS.map((id) => `<button type="button" role="radio" class="gx-gb" data-g="${id}" aria-checked="${st.mode === 'explore' && st.g === id}" ${st.mode === 'discover' ? 'disabled' : ''}><svg viewBox="0 0 70 40" width="54" height="31" aria-hidden="true">${body(id, 10, 20, 46, 28, 0, { label: false, stroke: st.g === id ? '#001018' : '#7dd3fc', fill: 'transparent' })}</svg><b>${id}</b><small>${AR[id]}</small></button>`).join('');
    }
    function draw() {
      const id = gid(), x = ins(), y = NS.evalGate(id, x), disc = st.mode === 'discover';
      root.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === st.mode)));
      $('#gx-gates').innerHTML = gatesHtml(); $('#gx-gates').classList.toggle('dis', disc);
      $('#gx-tools').innerHTML = `${disc ? '' : `<div class="gx-seg" role="radiogroup" aria-label="العرض"><button role="radio" data-view="symbol" aria-checked="${st.view === 'symbol'}">الرمز</button><button role="radio" data-view="inside" aria-checked="${st.view === 'inside'}">داخل البوابة</button></div>`}${MULTI[id] && !disc ? `<div class="gx-seg" role="radiogroup" aria-label="عدد المداخل"><button role="radio" data-n="2" aria-checked="${st.n === 2}">مدخلان</button><button role="radio" data-n="3" aria-checked="${st.n === 3}">3 مداخل</button></div>` : ''}<button type="button" class="gx-trace" data-trace ${st.trace >= 0 ? 'disabled' : ''}>▶ تتبّع الإشارة</button>`;
      const svg = $('#gx-svg'); svg.innerHTML = disc || st.view === 'symbol' ? viewSymbol(id, x, disc) : viewInside(id, x);
      svg.classList.toggle('tracing', st.trace >= 0);
      if (st.trace >= 0) svg.querySelectorAll('[data-st]').forEach((e) => { const k = +e.dataset.st; e.classList.toggle('later', k > st.trace); e.classList.toggle('now', k === st.trace); });
      $('#gx-btns').innerHTML = x.map((v, i) => `<button type="button" class="gx-ib ${v ? 'on' : ''}" data-in="${i}" aria-pressed="${!!v}">${L(i)} = <b>${v}</b></button>`).join('') + `<span class="gx-arrow" aria-hidden="true">←</span><span class="gx-out ${y ? 'on' : ''}" role="status">Y = <b>${st.trace >= 0 && st.trace < 2 ? '…' : y}</b></span>`;
      $('#gx-now').innerHTML = `<b>ما يحدث الآن:</b> ${disc ? `${x.map((v, i) => `${L(i)} = ${v}`).join('، ')} ← البوابة المجهولة أعطت Y = ${y}.` : esc(why(id, x))}`;
      /* truth table */
      const rows = NS.truthTable(id, x.length), seen = disc ? st.disc.tried : null;
      $('#gx-tt').innerHTML = `<div class="gx-h">جدول الحقيقة${disc ? ' <small>(يمتلئ بما جرّبته فقط)</small>' : ' <small>(المس صفاً لتجربته)</small>'}</div><div class="gx-tw"><table dir="ltr"><thead><tr>${x.map((_, i) => `<th>${L(i)}</th>`).join('')}<th>Y</th></tr></thead><tbody>${rows.map((r) => { const k = r.x.join(''), cur = r.x.every((v, i) => v === x[i]), known = !disc || seen.has(k); return `<tr data-row="${k}" class="${cur ? 'cur' : ''}">${r.x.map((v) => `<td>${v}</td>`).join('')}<td class="y ${known && r.y ? 'one' : ''}">${known ? r.y : '؟'}</td></tr>`; }).join('')}</tbody></table></div>`;
      /* info */
      if (disc) { $('#gx-info').innerHTML = `<div class="gx-h">كيف تكتشفها؟</div><p>غيّر المداخل وجرّب كل الحالات. راقب متى يصبح الخرج 1 ومتى يصبح 0، ثم اختر اسم البوابة أدناه.</p><p class="gx-m">جرّبت ${st.disc.tried.size} من ${rows.length} حالات.</p>`; }
      else {
        const c = claims[id];
        $('#gx-info').innerHTML = `<div class="gx-h">${id} — ${AR[id]}</div><div class="gx-expr" dir="ltr">${esc(expr(id, x.length))}</div><p><b>القاعدة:</b> ${esc(RULE[id])}</p>${c ? `<div class="gx-book"><small>من الكتاب${c.book ? ' «' + esc(c.book) + '»' : ''}${c.page ? ' ص ' + c.page : ''}:</small><p>${esc(c.text)}</p></div>` : ''}<small class="gx-m">القاعدة والمعادلة تعريف منطقي عام؛ والنص المقتبس أعلاه من الكتاب مع رقم صفحته.</small>${o.ask ? '<button type="button" class="gx-ai" data-ai>اسأل المساعد عن هذه البوابة</button>' : ''}`;
      }
      /* discover panel */
      const dp = $('#gx-disc'); dp.hidden = !disc;
      if (disc) { const d = st.disc; dp.innerHTML = `<div class="gx-h">ما اسم هذه البوابة؟</div><div class="gx-guess">${IDS.filter((k) => (nOf(k) === x.length) || (x.length === 2 && k !== 'NOT')).map((k) => `<button type="button" data-guess="${k}" class="${d.guess === k ? (k === d.secret ? 'right' : 'wrong') : ''}" ${d.solved ? 'disabled' : ''}>${k}</button>`).join('')}</div>${d.msg ? `<p class="gx-msg ${d.solved ? 'ok' : 'no'}">${d.msg}</p>` : ''}<div class="gx-row"><button type="button" class="gx-new" data-newdisc>${d.solved ? 'بوابة مجهولة جديدة' : 'بوابة أخرى'}</button>${d.solved ? `<button type="button" class="gx-new" data-explore="${d.secret}">افتحها في الاستكشاف</button>` : ''}</div>`; }
    }
    function newDisc() { const pool = IDS.filter((k) => k !== 'NOT') /* one input would give NOT away */, prev = st.disc && st.disc.secret; let s; do { s = pool[Math.floor(Math.random() * pool.length)]; } while (s === prev && pool.length > 1); st.disc = { secret: s, tried: new Set(), guess: null, solved: false, msg: '', wrong: 0 }; st.n = 2; st.ins = [0, 0, 0]; markTried(); }
    function markTried() { if (st.mode === 'discover') st.disc.tried.add(ins().join('')); }
    function toggle(i) { if (i >= nOf(gid())) return; stopTrace(); st.ins[i] = st.ins[i] ? 0 : 1; markTried(); draw(); emit({ type: 'toggle', gate: gid(), input: L(i), ins: ins(), out: NS.evalGate(gid(), ins()) }); }
    function setGate(id) { if (!IDS.includes(id)) return; stopTrace(); st.g = id; if (!MULTI[id]) st.n = id === 'NOT' ? 1 : 2; else if (st.n < 2) st.n = 2; save(); draw(); emit({ type: 'gate', gate: id }); }
    function stopTrace() { clearTimeout(timer); st.trace = -1; }
    function trace() { stopTrace(); const last = st.mode === 'discover' || st.view === 'symbol' ? 2 : 4; st.trace = 0; draw(); const step = () => { if (st.trace >= last) { st.trace = -1; draw(); return; } st.trace++; draw(); timer = setTimeout(step, 650); }; timer = setTimeout(step, 650); emit({ type: 'trace', gate: gid() }); }
    function guess(k) {
      const d = st.disc; if (!d || d.solved) return; d.guess = k; const total = 1 << ins().length;
      if (k === d.secret) { d.solved = true; d.msg = `صحيح! إنها ${k}. ${RULE[k]}${d.tried.size < total ? ` (اكتشفتها بعد ${d.tried.size} من ${total} حالات.)` : ''}`; emit({ type: 'discover_ok', gate: k, tries: d.tried.size, wrong: d.wrong }); }
      else {
        d.wrong++; /* say which tried row contradicts the guess — the student learns from evidence, not from being told the answer */
        const bad = [...d.tried].map((r) => r.split('').map(Number)).find((x) => NS.evalGate(k, x) !== NS.evalGate(d.secret, x));
        d.msg = bad ? `ليست ${k}: عندما ${bad.map((v, i) => `${L(i)} = ${v}`).join(' و')} كانت ${k} ستعطي ${NS.evalGate(k, bad)} لكن البوابة المجهولة أعطت ${NS.evalGate(d.secret, bad)}.` : `لا تكفي الحالات التي جرّبتها للتأكد. جرّب حالات أخرى قبل أن تختار.`;
        emit({ type: 'discover_wrong', guess: k });
      }
      draw();
    }
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-in]'); if (t) { toggle(+t.dataset.in); return; }
      const gb = e.target.closest('[data-g]'); if (gb && !gb.disabled) { setGate(gb.dataset.g); return; }
      const m = e.target.closest('[data-mode]'); if (m) { stopTrace(); st.mode = m.dataset.mode; if (st.mode === 'discover') newDisc(); draw(); emit({ type: 'mode', mode: st.mode }); return; }
      const v = e.target.closest('[data-view]'); if (v) { stopTrace(); st.view = v.dataset.view; save(); draw(); emit({ type: 'view', view: st.view }); return; }
      const n = e.target.closest('[data-n]'); if (n) { stopTrace(); st.n = +n.dataset.n; save(); draw(); return; }
      const r = e.target.closest('[data-row]'); if (r) { stopTrace(); r.dataset.row.split('').forEach((c, i) => { st.ins[i] = +c; }); markTried(); draw(); return; }
      if (e.target.closest('[data-trace]')) { trace(); return; }
      const gs = e.target.closest('[data-guess]'); if (gs && !gs.disabled) { guess(gs.dataset.guess); return; }
      if (e.target.closest('[data-newdisc]')) { newDisc(); draw(); return; }
      const ex = e.target.closest('[data-explore]'); if (ex) { st.mode = 'explore'; setGate(ex.dataset.explore); return; }
      if (e.target.closest('[data-ai]') && o.ask) { const x = ins(); o.ask(`اشرح لي بوابة ${gid()} بمثال بسيط: لماذا يكون خرجها ${NS.evalGate(gid(), x)} عندما ${x.map((v, i) => `${L(i)} = ${v}`).join(' و')}؟`, context()); emit({ type: 'ask' }); }
    });
    root.addEventListener('keydown', (e) => { const t = e.target.closest && e.target.closest('g[data-in]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(+t.dataset.in); } });
    function context() { const id = gid(), x = ins(); return { gate: st.mode === 'discover' ? null : id, inputs: x, output: NS.evalGate(id, x), expression: st.mode === 'discover' ? null : expr(id, x.length), mode: st.mode, view: st.view }; }
    draw();
    return { get state() { return { gate: gid(), shown: st.mode === 'discover' ? null : st.g, n: ins().length, ins: ins(), out: NS.evalGate(gid(), ins()), view: st.view, mode: st.mode, trace: st.trace, disc: st.disc ? { secret: st.disc.secret, tried: [...st.disc.tried], solved: st.disc.solved } : null }; },
      setGate, toggle, trace, guess, context, setView: (v) => { st.view = v; draw(); }, setMode: (m) => { st.mode = m; if (m === 'discover') newDisc(); draw(); }, setN: (k) => { st.n = k; draw(); },
      dispose: () => { clearTimeout(timer); } };
  };

  const CSS = `
.gx{color:var(--fg,#e6f1ff)}
.gx-modes{display:flex;gap:6px;margin:4px 0 10px}.gx-modes button{flex:1;font:inherit;font-size:13px;font-weight:700;color:inherit;background:var(--panel,#0e1b2e);border:1px solid var(--line2,rgba(76,201,255,.38));border-radius:12px;padding:9px 6px;cursor:pointer}.gx-modes button[aria-selected=true]{background:var(--accent,#22d3ee);color:#001018;border-color:transparent}
.gx-gates{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.gx-gates.dis{opacity:.45}
.gx-gb{font:inherit;color:inherit;background:var(--panel,#0e1b2e);border:1px solid var(--line,rgba(76,201,255,.2));border-radius:12px;padding:5px 2px 6px;display:flex;flex-direction:column;align-items:center;gap:1px;cursor:pointer;min-width:0}.gx-gb b{font-size:12.5px}.gx-gb small{font-size:10.5px;color:var(--muted,#8da2bd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.gx-gb[aria-checked=true]{background:var(--accent,#22d3ee);color:#001018;border-color:transparent}.gx-gb[aria-checked=true] small{color:#063042}
.gx-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:10px 0 6px}.gx-seg{display:inline-flex;border:1px solid var(--line2,rgba(76,201,255,.38));border-radius:11px;overflow:hidden}.gx-seg button{font:inherit;font-size:12.5px;color:inherit;background:transparent;border:0;padding:7px 11px;cursor:pointer}.gx-seg button[aria-checked=true]{background:rgba(34,211,238,.18);color:var(--accent,#22d3ee);font-weight:800}
.gx-trace{font:inherit;font-size:12.5px;font-weight:700;color:#001018;background:#fbbf24;border:0;border-radius:11px;padding:7px 12px;cursor:pointer;margin-inline-start:auto}.gx-trace:disabled{opacity:.5}
.gx-stage{background:radial-gradient(400px 200px at 50% 40%,rgba(34,211,238,.06),transparent),#081221;border:1px solid var(--line,rgba(76,201,255,.2));border-radius:16px;padding:4px}
.gx-stage svg{display:block;width:100%;height:auto;max-height:46vh;touch-action:manipulation}.gx-stage svg text{unicode-bidi:plaintext}
.gx-w{fill:none;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;transition:stroke .2s}.gx-w.on{stroke-dasharray:10 7;animation:gxflow .7s linear infinite}.gx-w.gx-ctl{stroke-width:2;stroke-dasharray:3 4;opacity:.55;animation:none}
@keyframes gxflow{to{stroke-dashoffset:-17}}
.gx-in{cursor:pointer}.gx-in:focus{outline:none}.gx-in:focus-visible rect{stroke:#fbbf24;stroke-width:3}
.tracing .later{opacity:.18}.tracing .later.gx-w{stroke:${C0}!important;animation:none}.tracing .now{filter:drop-shadow(0 0 0 transparent)}.tracing .now.gx-g path,.tracing .now .gx-g path{stroke:#fbbf24}
.gx-btns{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 6px}.gx-ib{font:inherit;font-size:15px;color:inherit;min-width:74px;min-height:44px;border-radius:12px;border:1px solid var(--line2,rgba(76,201,255,.38));background:#132238;cursor:pointer;direction:ltr}.gx-ib.on{background:rgba(34,211,238,.18);border-color:var(--accent,#22d3ee);color:var(--accent,#22d3ee)}
.gx-arrow{color:var(--muted,#8da2bd);font-size:18px}.gx-out{direction:ltr;font-size:16px;padding:9px 14px;border-radius:12px;border:1px solid #3b4d68;background:#1b2a42}.gx-out.on{background:#fde68a;color:#422006;border-color:#fbbf24}
.gx-now{font-size:13.5px;line-height:1.9;padding:8px 12px;border-radius:12px;background:var(--panel,#0e1b2e);border:1px solid var(--line,rgba(76,201,255,.2))}
.gx-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:10px}@media (min-width:640px){.gx-cols{grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr)}}
.gx-h{font-weight:800;margin-bottom:6px}.gx-h small{font-weight:400;color:var(--muted,#8da2bd);font-size:11.5px}
.gx-tw{overflow-x:auto}.gx-tt table{border-collapse:collapse;margin:0 auto;font-family:'JetBrains Mono',monospace}.gx-tt th,.gx-tt td{border:1px solid var(--line,rgba(76,201,255,.2));padding:6px 14px;text-align:center}.gx-tt th{color:var(--accent,#22d3ee)}.gx-tt tr{cursor:pointer}.gx-tt tr.cur td{background:rgba(34,211,238,.16)}.gx-tt td.y{font-weight:800}.gx-tt td.y.one{color:#fde68a}
.gx-info,.gx-tt,.gx-disc{padding:10px 12px;border-radius:14px;background:var(--panel,#0e1b2e);border:1px solid var(--line,rgba(76,201,255,.2));font-size:13.5px;line-height:1.85;min-width:0}.gx-info p{margin:4px 0}
.gx-expr{font-family:'JetBrains Mono',monospace;font-size:17px;color:var(--accent,#22d3ee);margin:2px 0 6px}
.gx-book{margin:8px 0;padding:6px 10px;border-inline-start:3px solid var(--accent,#22d3ee);background:rgba(34,211,238,.06);border-radius:6px}.gx-book small{color:var(--muted,#8da2bd)}.gx-m{color:var(--muted,#8da2bd);font-size:11.5px}
.gx-ai{display:block;margin-top:8px;font:inherit;font-size:13px;font-weight:700;color:#fff;background:linear-gradient(135deg,#7c3aed,#2563eb);border:0;border-radius:11px;padding:9px 12px;cursor:pointer;width:100%}
.gx-disc{margin-top:10px}.gx-guess{display:flex;flex-wrap:wrap;gap:6px}.gx-guess button{font:inherit;font-weight:800;color:inherit;background:#132238;border:1px solid var(--line2,rgba(76,201,255,.38));border-radius:11px;padding:8px 12px;min-height:40px;cursor:pointer}.gx-guess .right{background:rgba(52,211,153,.2);border-color:#34d399}.gx-guess .wrong{background:rgba(251,113,133,.15);border-color:#fb7185}
.gx-msg{margin:8px 0}.gx-msg.ok{color:#86efac}.gx-msg.no{color:#fca5a5}.gx-row{display:flex;gap:6px;flex-wrap:wrap}.gx-new{font:inherit;font-size:12.5px;color:var(--accent,#22d3ee);background:transparent;border:1px solid var(--accent,#22d3ee);border-radius:11px;padding:7px 12px;cursor:pointer}
@media (prefers-reduced-motion:reduce){.gx-w.on{animation:none;stroke-dasharray:none}}
`;
})(typeof window !== 'undefined' ? window : globalThis);
