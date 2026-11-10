/* LogicLab — interactive logic-circuit editor + simulator UI (SVG). Every number on screen comes from LogicSim (the engine):
   wire colours = real signal values, truth table / Boolean expression / signal trace are recomputed from the circuit after EVERY edit or switch change.
   Shared by the web preview and the Flutter WebView. Editing: drag from a pin to a pin (or tap a pin, then tap another), drag gates to move, tap a switch to flip it. */
(function (g) {
  'use strict';
  const NS = (g.LogicLab = g.LogicLab || {});
  const LS = g.LogicSim, EX = g.LogicEx;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $on = '#34d399', $off = '#5b8bd0', $unk = '#94a3b8', $bad = '#fb7185', $acc = '#22d3ee';
  const AR = { AND: 'AND', OR: 'OR', NOT: 'NOT', NAND: 'NAND', NOR: 'NOR', XOR: 'XOR', XNOR: 'XNOR' };
  const BODY = {
    AND: 'M0 0H24C40 0 50 11 50 24S40 48 24 48H0Z',
    OR: 'M0 0C16 0 38 4 50 24C38 44 16 48 0 48C9 38 9 10 0 0Z',
    NOT: 'M0 2L42 24L0 46Z',
  };
  const baseOf = (t) => (t === 'NAND' ? 'AND' : t === 'NOR' || t === 'XOR' || t === 'XNOR' ? 'OR' : t);
  const bubbled = (t) => t === 'NAND' || t === 'NOR' || t === 'XNOR';
  const dims = (n) => (n.type === 'IN' ? { w: 50, h: 34 } : n.type === 'OUT' ? { w: 44, h: 44 } : { w: 78, h: Math.max(48, 16 * (LS.nPins(n) + 1)) });
  const inPos = (n, i) => { const d = dims(n), k = LS.nPins(n); return n.type === 'OUT' ? [n.x, n.y + d.h / 2] : [n.x, n.y + d.h * (i + 1) / (k + 1)]; };
  const outPos = (n) => { const d = dims(n); return [n.x + d.w, n.y + d.h / 2]; };
  const vcol = (v) => (v === 1 ? $on : v === 0 ? $off : $unk);
  const vtxt = (v) => (v === null || v === undefined ? 'X' : v);

  /* mini gate icon for the palette */
  function icon(type) {
    const b = baseOf(type), x0 = type === 'XOR' || type === 'XNOR' ? 16 : 10, w = b === 'NOT' ? 26 : 30, x1 = x0 + w, bub = bubbled(type) || type === 'NOT';
    let s = `<svg viewBox="0 0 74 34" width="46" height="22" aria-hidden="true" style="direction:ltr"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">`;
    s += type === 'NOT' ? `<path d="M2 17H${x0}"/>` : `<path d="M2 10H${x0 + 2}M2 24H${x0 + 2}"/>`;
    s += `<g transform="translate(${x0} 2) scale(${w / 50} .64)"><path d="${BODY[b]}" vector-effect="non-scaling-stroke"/></g>`;
    if (type === 'XOR' || type === 'XNOR') s += '<path d="M9 3C15 12 15 22 9 31"/>';
    s += bub ? `<circle cx="${x1 + 3}" cy="17" r="3"/><path d="M${x1 + 6} 17H72"/>` : `<path d="M${x1} 17H72"/>`;
    return s + '</g></svg>';
  }
  NS.icon = icon;

  /* ---------------- built-in examples (real circuits; the engine computes everything about them) ---------------- */
  const EXAMPLES = [
    { id: 'and', t: 'AND', spec: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['AND', 'A', 'B'] }, drive: { Y: 'g1' } } },
    { id: 'or', t: 'OR', spec: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['OR', 'A', 'B'] }, drive: { Y: 'g1' } } },
    { id: 'not', t: 'NOT', spec: { in: ['A'], out: ['Y'], gates: { g1: ['NOT', 'A'] }, drive: { Y: 'g1' } } },
    { id: 'nand', t: 'NAND', spec: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['NAND', 'A', 'B'] }, drive: { Y: 'g1' } } },
    { id: 'nor', t: 'NOR', spec: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['NOR', 'A', 'B'] }, drive: { Y: 'g1' } } },
    { id: 'xor', t: 'XOR', spec: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['XOR', 'A', 'B'] }, drive: { Y: 'g1' } } },
    { id: 'xnor', t: 'XNOR', spec: { in: ['A', 'B'], out: ['Y'], gates: { g1: ['XNOR', 'A', 'B'] }, drive: { Y: 'g1' } } },
    { id: 'xor_gates', t: 'XOR من AND/OR/NOT', spec: EX.get('xor_basic').sol },
    { id: 'half', t: 'جامع نصفي', spec: EX.get('half').sol },
    { id: 'full', t: 'جامع كامل', spec: EX.get('full').sol },
  ];

  /* gate book citations from the module record (modules.json → kind logic_gates): {AND:{text,book,page,ic}} */
  NS.gateInfoFrom = function (mod) {
    const out = {}; if (!mod || !mod.gates) return out; const cl = mod.claims || {};
    mod.gates.forEach((q) => { const c = cl[q.claim]; if (!c) return; const ic = q.ic && cl[q.ic_claim] ? ` — الدائرة المتكاملة ${q.ic}: ${cl[q.ic_claim].text}` : q.ic ? ` (الدائرة المتكاملة ${q.ic})` : ''; out[q.id] = { text: c.text + (q.ic ? ` الدائرة المتكاملة ${q.ic}.` : ''), book: c.book, page: c.page }; });
    return out;
  };

  NS.mount = function (root, o) {
    o = o || {};
    const KEY = 'cyberlab_logiclab_v1';
    const S = { mode: 'free', c: LS.create(), sel: null, tab: 'tt', cur: null, ex: {}, free: null, undo: [], redo: [], armed: null, drag: null, vb: { x: 0, y: 0, w: 480, h: 320 }, check: null, msg: '', tall: false, gi: o.gateInfo || {}, ai: false, hintOpen: {} };
    let chat = null, raf = 0, svg = null;
    const emit = (e) => { try { o.onEvent && o.onEvent(e); } catch (_) {} };

    root.classList.add('lg');
    root.innerHTML = css() + `
      <div class="lg-top"><b>محرر ومحاكي الدوائر المنطقية</b><small>ابنِ الدائرة بنفسك: أضف بوابات ووصّلها، وغيّر المفاتيح، وراقب الإشارة والجدول والمعادلة وهي تُحسب فعلاً.</small></div>
      <div class="lg-modes" role="tablist"><button type="button" role="tab" id="lg-m-free" aria-selected="true">محرر حر</button><button type="button" role="tab" id="lg-m-ex" aria-selected="false">تمارين تعليمية</button></div>
      <section class="lg-card" id="lg-exp" hidden></section>
      <div class="lg-bar" role="toolbar" aria-label="أدوات المحرر">
        <div class="lg-pal" id="lg-pal"></div>
        <div class="lg-tools">
          <button type="button" class="lg-b" id="lg-undo" aria-label="تراجع">↶ تراجع</button><button type="button" class="lg-b" id="lg-redo" aria-label="إعادة">↷ إعادة</button>
          <button type="button" class="lg-b" id="lg-del">🗑 حذف المحدد</button><button type="button" class="lg-b" id="lg-fit">⤢ ملاءمة</button><button type="button" class="lg-b" id="lg-tall" aria-pressed="false">⛶ تكبير</button>
          <select id="lg-exs" class="lg-in" aria-label="أمثلة جاهزة"><option value="">أمثلة جاهزة…</option>${EXAMPLES.map((e) => `<option value="${e.id}">${esc(e.t)}</option>`).join('')}</select>
          <button type="button" class="lg-b" id="lg-clr">مسح الدائرة</button>
        </div>
      </div>
      <div class="lg-cv" id="lg-cv"><svg id="lg-svg" viewBox="0 0 480 320" role="img" aria-label="مساحة عمل الدائرة المنطقية"></svg><div class="lg-hint" id="lg-hint"></div></div>
      <div class="lg-iss" id="lg-iss" aria-live="polite"></div>
      <section class="lg-card" id="lg-sel" aria-live="polite"></section>
      <section class="lg-card" id="lg-an">
        <div class="lg-tabs" role="tablist" id="lg-tabs"><button type="button" role="tab" data-tab="tt">جدول الحقيقة</button><button type="button" role="tab" data-tab="ex">المعادلة</button><button type="button" role="tab" data-tab="fl">سريان الإشارة</button><button type="button" role="tab" data-tab="sh">شرح الدائرة</button></div>
        <div id="lg-anb"></div>
      </section>
      <div class="lg-aiw"><button type="button" class="lg-b ai" id="lg-ai">✦ اسأل المساعد عن هذه الدائرة</button></div>
      <section class="lg-ai" id="lg-aibox" hidden></section>`;
    const $ = (s) => root.querySelector(s);
    svg = $('#lg-svg');

    /* ---------------- persistence ---------------- */
    function persist() {
      try { if (S.mode === 'free') S.free = LS.clone(S.c); else if (S.cur) { const x = S.ex[S.cur] = S.ex[S.cur] || {}; x.c = LS.clone(S.c); }
        const ex = {}; Object.keys(S.ex).forEach((k) => (ex[k] = { c: S.ex[k].c, done: !!S.ex[k].done, tries: S.ex[k].tries | 0, hints: S.ex[k].hints | 0 }));
        localStorage.setItem(KEY, JSON.stringify({ mode: S.mode, cur: S.cur, free: S.free, ex, tab: S.tab })); } catch (_) {}
    }
    function restore() {
      try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!j) return false;
        if (j.free && Array.isArray(j.free.nodes)) S.free = j.free; if (j.ex) S.ex = j.ex; if (j.tab) S.tab = j.tab;
        S.mode = j.mode === 'ex' && j.cur && EX.get(j.cur) ? 'ex' : 'free'; S.cur = S.mode === 'ex' ? j.cur : (j.cur && EX.get(j.cur) ? j.cur : null);
        S.c = S.mode === 'ex' ? (S.ex[S.cur] && S.ex[S.cur].c) || EX.scaffold(EX.get(S.cur)) : S.free || LS.create(); return true; } catch (_) { return false; }
    }

    /* ---------------- editing (every change goes through mut so undo/redo/persist/redraw stay consistent) ---------------- */
    const snap = () => JSON.stringify(S.c);
    function mut(fn, keepCheck) { const before = snap(); const r = fn(); if (snap() !== before) { S.undo.push(before); if (S.undo.length > 80) S.undo.shift(); S.redo = []; if (!keepCheck) S.check = null; persist(); } refresh(); return r; }
    function undo() { if (!S.undo.length) return; S.redo.push(snap()); S.c = JSON.parse(S.undo.pop()); S.sel = null; S.check = null; persist(); refresh(); }
    function redo() { if (!S.redo.length) return; S.undo.push(snap()); S.c = JSON.parse(S.redo.pop()); S.sel = null; S.check = null; persist(); refresh(); }
    const curEx = () => (S.mode === 'ex' && S.cur ? EX.get(S.cur) : null);
    const allowed = (t) => { const e = curEx(); return !e || !e.allowed || e.allowed.indexOf(t) >= 0; };
    function center() { const v = S.vb; return [v.x + v.w / 2, v.y + v.h / 2]; }
    function freeSpot(w, h) { let [cx, cy] = center(); cx -= w / 2; cy -= h / 2; for (let k = 0; k < 40; k++) { const hit = S.c.nodes.some((n) => { const d = dims(n); return Math.abs(n.x - cx) < d.w + 6 && Math.abs(n.y - cy) < Math.max(d.h, h) + 6; }); if (!hit) break; cx += 24; cy += 18; } return [Math.round(cx / 10) * 10, Math.round(cy / 10) * 10]; }
    function addGate(type) {
      if (!allowed(type)) { say(`هذا التمرين يسمح بالبوابات ${curEx().allowed.join('، ')} فقط.`); return; }
      const probe = { type, n: 2 }; const d = dims(probe); const [x, y] = freeSpot(d.w, d.h);
      mut(() => { const n = LS.addNode(S.c, type, x, y); S.sel = { kind: 'node', id: n.id }; });
      say(`أُضيفت بوابة ${type}. اسحب من مخرجها (الدائرة اليمنى) أو من مداخلها لتوصيلها.`); emit({ type: 'add', gate: type });
    }
    function addIO(type) {
      if (curEx()) { say('في التمارين المداخل والمخارج ثابتة. أضف البوابات فقط.'); return; }
      const d = dims({ type }); const [x, y] = freeSpot(d.w, d.h); mut(() => { const n = LS.addNode(S.c, type, x, y); S.sel = { kind: 'node', id: n.id }; });
      say(type === 'IN' ? 'أُضيف مدخل (مفتاح). المسه لتبدّل قيمته بين 0 و1.' : 'أُضيف مخرج (مصباح). صِله بمخرج بوابة لترى النتيجة.');
    }
    function delSel() {
      const s = S.sel; if (!s) { say('حدّد بوابة أو سلكاً أولاً.'); return; }
      if (s.kind === 'node') { const n = LS.nodeById(S.c, s.id); if (n && n.locked) { say('مداخل ومخارج التمرين ثابتة ولا تُحذف؛ يمكنك فقط توصيلها.'); return; } mut(() => LS.removeNode(S.c, s.id)); }
      else mut(() => LS.removeWire(S.c, s.id)); S.sel = null; refresh(); say('حُذف العنصر المحدد.');
    }
    function tryConnect(fromId, toId, pin) {
      const r = LS.canConnect(S.c, fromId, toId, pin); if (!r.ok) { say(r.reason, true); return false; }
      mut(() => LS.connect(S.c, fromId, toId, pin)); say(r.replaces ? 'وُصل السلك واستُبدل السلك القديم على هذا الطرف.' : 'تم التوصيل.'); emit({ type: 'wire' }); return true;
    }
    function say(t, bad) { S.msg = t; const h = $('#lg-hint'); if (h) { h.textContent = t; h.classList.toggle('bad', !!bad); h.hidden = !t; } clearTimeout(say._t); say._t = setTimeout(() => { S.msg = ''; const h2 = $('#lg-hint'); if (h2) h2.hidden = true; }, 4200); }

    /* ---------------- geometry / drawing ---------------- */
    function bounds() { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; S.c.nodes.forEach((n) => { const k = dims(n); a = Math.min(a, n.x); b = Math.min(b, n.y - 14); c = Math.max(c, n.x + k.w); d = Math.max(d, n.y + k.h + 14); }); return S.c.nodes.length ? { x: a, y: b, w: c - a, h: d - b } : { x: 0, y: 0, w: 480, h: 320 }; }
    function fit() {
      const bb = bounds(), cv = $('#lg-cv'), W = cv.clientWidth || 400, H = cv.clientHeight || 300, ar = W / H; const pad = 36;
      let w = Math.max(300, bb.w + pad * 2), h = Math.max(200, bb.h + pad * 2); if (w / h < ar) w = h * ar; else h = w / ar;
      S.vb = { x: bb.x + bb.w / 2 - w / 2, y: bb.y + bb.h / 2 - h / 2, w, h }; applyVB();
    }
    function applyVB() { svg.setAttribute('viewBox', `${S.vb.x} ${S.vb.y} ${S.vb.w} ${S.vb.h}`); }
    function toSvg(e) { const r = svg.getBoundingClientRect(); const s = Math.min(r.width / S.vb.w, r.height / S.vb.h); const ox = (r.width - S.vb.w * s) / 2, oy = (r.height - S.vb.h * s) / 2; return [S.vb.x + (e.clientX - r.left - ox) / s, S.vb.y + (e.clientY - r.top - oy) / s, s]; }

    function drawNode(n, ev) {
      const d = dims(n), sel = S.sel && S.sel.kind === 'node' && S.sel.id === n.id, v = ev.val[n.id];
      const hl = sel ? `<rect x="-6" y="-6" width="${d.w + 12}" height="${d.h + 12}" rx="10" fill="none" stroke="${$acc}" stroke-width="1.5" stroke-dasharray="4 3" opacity=".9"/>` : '';
      let h = `<g class="lg-n${n.type === 'IN' ? ' sw' : ''}" data-node="${n.id}" transform="translate(${n.x} ${n.y})">${hl}<rect class="hit" x="0" y="0" width="${d.w}" height="${d.h}" fill="transparent"/>`;
      if (n.type === 'IN') {
        const on = v === 1;
        h += `<path d="M44 ${d.h / 2}H${d.w}" stroke="${vcol(v)}" stroke-width="2.5"/><rect x="0" y="2" width="44" height="${d.h - 4}" rx="9" fill="#0b1626" stroke="${vcol(v)}" stroke-width="2"/><circle cx="${on ? 31 : 13}" cy="${d.h / 2}" r="9.5" fill="${on ? $on : '#294466'}" stroke="${vcol(v)}" stroke-width="1.5"${on ? ' filter="url(#lgGlow)"' : ''}/><text x="${on ? 12 : 32}" y="${d.h / 2 + 4}" text-anchor="middle" class="lg-t" fill="#9fb4d0" font-size="11">${on ? 1 : 0}</text><text x="22" y="-4" text-anchor="middle" class="lg-t lab">${esc(n.label)}</text>`;
        h += `<circle class="pin out" data-pin="out" data-node="${n.id}" cx="${d.w}" cy="${d.h / 2}" r="5" fill="${vcol(v)}"/><circle class="phit" data-pin="out" data-node="${n.id}" cx="${d.w}" cy="${d.h / 2}" r="15" fill="transparent"/>`;
      } else if (n.type === 'OUT') {
        const ws = ev.pins[n.id] || [null]; const on = v === 1;
        h += `<path d="M0 ${d.h / 2}H8" stroke="${vcol(v)}" stroke-width="2.5"/><circle cx="26" cy="${d.h / 2}" r="15" fill="${on ? '#0f5a45' : '#0b1626'}" stroke="${vcol(v)}" stroke-width="2.2"${on ? ' filter="url(#lgGlow)"' : ''}/>${on ? `<circle cx="26" cy="${d.h / 2}" r="9" fill="${$on}" opacity=".9"/>` : ''}<text x="26" y="${d.h / 2 + 4}" text-anchor="middle" class="lg-t" fill="${on ? '#04281e' : '#cfe3ff'}" font-size="12" font-weight="800">${vtxt(v)}</text><text x="26" y="-4" text-anchor="middle" class="lg-t lab">${esc(n.label)}</text>`;
        const conn = ws[0] !== null || S.c.wires.some((w) => w.to === n.id);
        h += `<circle class="pin in${conn ? '' : ' open'}" data-pin="in" data-node="${n.id}" data-i="0" cx="0" cy="${d.h / 2}" r="5" fill="${conn ? vcol(ws[0]) : '#0b1626'}"/><circle class="phit" data-pin="in" data-node="${n.id}" data-i="0" cx="0" cy="${d.h / 2}" r="15" fill="transparent"/>`;
      } else {
        const k = LS.nPins(n), b = baseOf(n.type), sc = d.h / 48, stroke = vcol(v);
        for (let i = 0; i < k; i++) { const py = d.h * (i + 1) / (k + 1); h += `<path d="M0 ${py}H22" stroke="${vcol((ev.pins[n.id] || [])[i])}" stroke-width="2.2" fill="none"/>`; }
        const xs = n.type === 'XOR' || n.type === 'XNOR' ? 7 : 0;
        h += `<g transform="translate(${10 + xs} 0) scale(${n.type === 'XOR' || n.type === 'XNOR' ? 0.86 : 1} ${sc})"><path d="${BODY[b]}" fill="url(#lgBody)" stroke="${stroke}" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><path d="${b === 'NOT' ? 'M3 8L34 24' : 'M4 3C14 3 24 4 34 8'}" stroke="rgba(255,255,255,.25)" stroke-width="1.4" fill="none" vector-effect="non-scaling-stroke"/></g>`;
        if (n.type === 'XOR' || n.type === 'XNOR') h += `<path d="M10 0C19 10 19 ${d.h - 10} 10 ${d.h}" transform="translate(0 0)" stroke="${stroke}" stroke-width="2.2" fill="none"/>`;
        const endx = n.type === 'NOT' ? 52 : 60;
        if (n.type === 'NOT') h += `<circle cx="56" cy="${d.h / 2}" r="4" fill="#0b1626" stroke="${stroke}" stroke-width="2"/>`;
        else if (bubbled(n.type)) h += `<circle cx="64" cy="${d.h / 2}" r="4" fill="#0b1626" stroke="${stroke}" stroke-width="2"/>`;
        const lead = n.type === 'NOT' ? 60 : bubbled(n.type) ? 68 : endx;
        h += `<path d="M${lead} ${d.h / 2}H${d.w}" stroke="${stroke}" stroke-width="2.4" fill="none"/>`;
        h += `<text x="${n.type === 'NOT' ? 26 : 34}" y="${d.h / 2 + 3.5}" text-anchor="middle" class="lg-t ty">${n.type}</text><text x="${d.w / 2}" y="${d.h + 12}" text-anchor="middle" class="lg-t lab sm">${esc(n.label)}</text>`;
        const iw = {}; S.c.wires.forEach((w) => { if (w.to === n.id) iw[w.pin] = 1; });
        for (let i = 0; i < k; i++) { const py = d.h * (i + 1) / (k + 1), conn = !!iw[i], pv = (ev.pins[n.id] || [])[i]; h += `<circle class="pin in${conn ? '' : ' open'}" data-pin="in" data-node="${n.id}" data-i="${i}" cx="0" cy="${py}" r="5" fill="${conn ? vcol(pv) : '#0b1626'}"/><circle class="phit" data-pin="in" data-node="${n.id}" data-i="${i}" cx="0" cy="${py}" r="14" fill="transparent"/>`; }
        h += `<circle class="pin out" data-pin="out" data-node="${n.id}" cx="${d.w}" cy="${d.h / 2}" r="5" fill="${vcol(v)}"/><circle class="phit" data-pin="out" data-node="${n.id}" cx="${d.w}" cy="${d.h / 2}" r="15" fill="transparent"/>`;
      }
      return h + '</g>';
    }
    const wpath = (x1, y1, x2, y2) => { const dx = Math.max(34, Math.abs(x2 - x1) / 2); return `M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`; };
    function draw() {
      const ev = LS.evaluate(S.c), nodes = {}; S.c.nodes.forEach((n) => (nodes[n.id] = n));
      let h = `<defs><linearGradient id="lgBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c4d78"/><stop offset=".55" stop-color="#193353"/><stop offset="1" stop-color="#0f2038"/></linearGradient><filter id="lgGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter><pattern id="lgGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(120,160,210,.08)" stroke-width="1"/></pattern></defs><rect x="${S.vb.x - 2000}" y="${S.vb.y - 2000}" width="${S.vb.w + 4000}" height="${S.vb.h + 4000}" fill="url(#lgGrid)" data-bg="1"/>`;
      let wires = '', flow = '';
      S.c.wires.forEach((w) => {
        const a = nodes[w.from], b = nodes[w.to]; if (!a || !b) return; const [x1, y1] = outPos(a), [x2, y2] = inPos(b, w.pin), v = ev.wires[w.id], sel = S.sel && S.sel.kind === 'wire' && S.sel.id === w.id; const dd = wpath(x1, y1, x2, y2);
        wires += `<g data-wire="${w.id}"><path d="${dd}" stroke="transparent" stroke-width="18" fill="none"/>${v === 1 ? `<path d="${dd}" stroke="${$on}" stroke-width="7" opacity=".16" fill="none"/>` : ''}<path d="${dd}" stroke="${vcol(v)}" stroke-width="${sel ? 4.4 : 3}" fill="none" stroke-linecap="round"${v === null ? ' stroke-dasharray="5 5"' : ''}/>${sel ? `<path d="${dd}" stroke="${$acc}" stroke-width="1.2" fill="none" stroke-dasharray="2 4"/>` : ''}</g>`;
        if (v === 1 && !S.noflow) flow += `<path class="lg-flow" d="${dd}" stroke="#d1fae5" stroke-width="2" fill="none" stroke-linecap="round" stroke-dasharray="3 14"/>`;
      });
      h += wires + flow;
      /* wire being dragged */
      const dr = S.drag;
      if (dr && dr.kind === 'wire') { const a = dr.from ? nodes[dr.from] : null, b = dr.to ? nodes[dr.to] : null; const p1 = a ? outPos(a) : dr.pt, p2 = b ? inPos(b, dr.pin) : dr.pt; if (p1 && p2) h += `<path d="${wpath(p1[0], p1[1], p2[0], p2[1])}" stroke="${$acc}" stroke-width="2.6" fill="none" stroke-dasharray="6 4"/>`; if (dr.snap) h += `<circle cx="${dr.snap[0]}" cy="${dr.snap[1]}" r="11" fill="none" stroke="${$on}" stroke-width="2"/>`; }
      if (S.armed) { const a = nodes[S.armed.node]; if (a) { const p = S.armed.dir === 'out' ? outPos(a) : inPos(a, S.armed.pin || 0); h += `<circle cx="${p[0]}" cy="${p[1]}" r="11" fill="none" stroke="${$acc}" stroke-width="2.2" class="lg-arm"/>`; } }
      S.c.nodes.forEach((n) => (h += drawNode(n, ev)));
      if (!S.c.nodes.length) h += `<text x="${S.vb.x + S.vb.w / 2}" y="${S.vb.y + S.vb.h / 2}" text-anchor="middle" class="lg-t" fill="#6f86a6" font-size="13">أضف مدخلاً وبوابة ومخرجاً من الأعلى، أو اختر مثالاً جاهزاً</text>`;
      svg.innerHTML = h; return ev;
    }

    /* ---------------- pointer interaction ---------------- */
    const ptrs = new Map(); let pinch = null;
    function pinAt(pt, want) { /* nearest pin within reach: want 'in' | 'out' */
      let best = null, bd = 22; S.c.nodes.forEach((n) => { if (want === 'out' && n.type !== 'OUT') { const p = outPos(n), dd = Math.hypot(p[0] - pt[0], p[1] - pt[1]); if (dd < bd) { bd = dd; best = { node: n.id, dir: 'out', p }; } }
        if (want === 'in' && n.type !== 'IN') for (let i = 0; i < LS.nPins(n); i++) { const p = inPos(n, i), dd = Math.hypot(p[0] - pt[0], p[1] - pt[1]); if (dd < bd) { bd = dd; best = { node: n.id, dir: 'in', pin: i, p }; } } }); return best;
    }
    const bodyAt = (pt) => S.c.nodes.slice().reverse().find((n) => { const d = dims(n); return pt[0] >= n.x - 4 && pt[0] <= n.x + d.w + 4 && pt[1] >= n.y - 4 && pt[1] <= n.y + d.h + 4; });
    svg.addEventListener('pointerdown', (e) => {
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), vb: { ...S.vb } }; S.drag = null; return; }
      const pt = toSvg(e), pin = e.target.closest && e.target.closest('[data-pin]'), nd = e.target.closest && e.target.closest('[data-node]'), wr = e.target.closest && e.target.closest('[data-wire]');
      if (pin) {
        const id = pin.dataset.node, dir = pin.dataset.pin, i = +pin.dataset.i || 0;
        if (S.armed) { /* second tap of tap-tap wiring */
          const a = S.armed; S.armed = null;
          if (a.dir === 'out' && dir === 'in') { tryConnect(a.node, id, i); refresh(); return; }
          if (a.dir === 'in' && dir === 'out') { tryConnect(id, a.node, a.pin); refresh(); return; }
          if (a.node === id && a.dir === dir) { refresh(); return; }
          say(a.dir === 'out' ? 'اختر طرف مدخل لتصل به السلك.' : 'اختر طرف مخرج لتصل منه السلك.', true); refresh(); return;
        }
        if (dir === 'out') S.drag = { kind: 'wire', from: id, pt, moved: false, start: pt, startNode: id, dir };
        else { const ex = S.c.wires.find((w) => w.to === id && w.pin === i); if (ex) { /* pick the wire up from its input end: re-route it */ S.drag = { kind: 'wire', from: ex.from, pt, moved: false, start: pt, startNode: id, dir, regrab: ex }; } else S.drag = { kind: 'wire', to: id, pin: i, pt, moved: false, start: pt, startNode: id, dir }; }
        S.drag.pinIdx = i; return;
      }
      if (nd) { const id = nd.dataset.node, n = LS.nodeById(S.c, id); S.sel = { kind: 'node', id }; S.armed = null; S.drag = { kind: 'move', id, ox: pt[0] - n.x, oy: pt[1] - n.y, moved: false, start: pt, before: snap() }; refresh(); return; }
      if (wr) { S.sel = { kind: 'wire', id: wr.dataset.wire }; S.armed = null; refresh(); return; }
      S.sel = null; S.armed = null; S.drag = { kind: 'pan', start: [e.clientX, e.clientY], vb: { ...S.vb }, moved: false }; refresh();
    });
    svg.addEventListener('pointermove', (e) => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); const k = pinch.d / Math.max(10, d); const w = Math.min(2400, Math.max(160, pinch.vb.w * k)), h = pinch.vb.h * (w / pinch.vb.w); S.vb = { x: pinch.vb.x + (pinch.vb.w - w) / 2, y: pinch.vb.y + (pinch.vb.h - h) / 2, w, h }; applyVB(); return; }
      const dr = S.drag; if (!dr) return; const pt = toSvg(e);
      if (dr.kind === 'move') { if (!dr.moved && Math.hypot(pt[0] - dr.start[0], pt[1] - dr.start[1]) < 4) return; dr.moved = true; const n = LS.nodeById(S.c, dr.id); n.x = Math.round((pt[0] - dr.ox) / 10) * 10; n.y = Math.round((pt[1] - dr.oy) / 10) * 10; sched(); }
      else if (dr.kind === 'wire') { if (!dr.moved && Math.hypot(pt[0] - dr.start[0], pt[1] - dr.start[1]) < 5) return; dr.moved = true; dr.pt = [pt[0], pt[1]]; const want = dr.from ? 'in' : 'out'; const hit = pinAt(pt, want); dr.snap = hit ? hit.p : null; dr.hit = hit; if (dr.regrab && !dr.lifted) dr.lifted = true; sched(); }
      else if (dr.kind === 'pan') { const r = svg.getBoundingClientRect(), s = Math.min(r.width / dr.vb.w, r.height / dr.vb.h); if (!dr.moved && Math.hypot(e.clientX - dr.start[0], e.clientY - dr.start[1]) < 4) return; dr.moved = true; S.vb = { x: dr.vb.x - (e.clientX - dr.start[0]) / s, y: dr.vb.y - (e.clientY - dr.start[1]) / s, w: dr.vb.w, h: dr.vb.h }; applyVB(); }
    });
    const up = (e) => {
      ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; try { svg.releasePointerCapture(e.pointerId); } catch (_) {}
      const dr = S.drag; S.drag = null; if (!dr) return;
      if (dr.kind === 'move') { if (dr.moved) { S.undo.push(dr.before); if (S.undo.length > 80) S.undo.shift(); S.redo = []; persist(); } else { const n = LS.nodeById(S.c, dr.id); if (n && n.type === 'IN') toggleSwitch(n.id); } refresh(); return; }
      if (dr.kind === 'wire') {
        const pt = dr.pt || dr.start;
        if (!dr.moved) { /* a tap on a pin: arm it for tap-tap wiring (an occupied input pin selects its wire instead) */
          const n = LS.nodeById(S.c, dr.startNode); if (dr.dir === 'in' && dr.regrab) { S.sel = { kind: 'wire', id: dr.regrab.id }; say('سلك محدد. اضغط «حذف المحدد» أو اسحب طرفه إلى مدخل آخر.'); refresh(); return; }
          S.armed = { node: dr.startNode, dir: dr.dir, pin: dr.pinIdx }; say(dr.dir === 'out' ? 'اختر الآن طرف مدخل في بوابة أو مخرج لتصل به.' : 'اختر الآن مخرج بوابة أو مدخلاً لتصل منه.'); refresh(); return; }
        const want = dr.from ? 'in' : 'out'; let hit = pinAt(pt, want);
        if (!hit) { const nb = bodyAt(pt); if (nb && dr.from && nb.type !== 'IN' && nb.id !== dr.from) { const ws = S.c.wires.filter((w) => w.to === nb.id).map((w) => w.pin); for (let i = 0; i < LS.nPins(nb); i++) if (ws.indexOf(i) < 0) { hit = { node: nb.id, dir: 'in', pin: i }; break; } if (!hit) say('كل مداخل هذه البوابة مشغولة. أفلت السلك فوق المدخل الذي تريد استبداله.', true); } }
        if (hit) {
          if (dr.regrab) mut(() => LS.removeWire(S.c, dr.regrab.id), true);
          if (dr.from) { const ok = tryConnect(dr.from, hit.node, hit.pin); if (!ok && dr.regrab) undo(); } else { tryConnect(hit.node, dr.to, dr.pin); }
        } else if (dr.regrab) { mut(() => LS.removeWire(S.c, dr.regrab.id)); say('فُصل السلك: أُفلت في مكان فارغ.'); }
        else say('لم يُوصَل: أفلت السلك فوق طرف مناسب.', true);
        refresh(); return;
      }
      if (dr.kind === 'pan') refresh();
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', (e) => { e.preventDefault(); const [px, py] = toSvg(e); const k = e.deltaY > 0 ? 1.12 : 0.89; const w = Math.min(2400, Math.max(160, S.vb.w * k)), h = S.vb.h * (w / S.vb.w); S.vb = { x: px - (px - S.vb.x) * (w / S.vb.w), y: py - (py - S.vb.y) * (h / S.vb.h), w, h }; applyVB(); }, { passive: false });
    root.addEventListener('keydown', (e) => { if (e.target.closest('input,select,textarea')) return; if (e.key === 'Delete' || e.key === 'Backspace') { delSel(); e.preventDefault(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { undo(); e.preventDefault(); } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) { redo(); e.preventDefault(); } });
    function sched() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
    function toggleSwitch(id) { mut(() => { const n = LS.nodeById(S.c, id); n.value = n.value ? 0 : 1; }, true); emit({ type: 'toggle' }); }

    /* ---------------- panels ---------------- */
    function renderPalette() {
      const el = $('#lg-pal'); const ex = curEx();
      el.innerHTML = (ex ? '' : `<button type="button" class="lg-p io" data-add="IN"><span class="ic">⏻</span><span>مدخل</span></button><button type="button" class="lg-p io" data-add="OUT"><span class="ic">◉</span><span>مخرج</span></button>`) + LS.GATE_TYPES.map((t) => `<button type="button" class="lg-p${allowed(t) ? '' : ' off'}" data-gate="${t}" ${allowed(t) ? '' : 'disabled aria-disabled="true"'} aria-label="إضافة بوابة ${t}">${icon(t)}<span>${t}</span></button>`).join('');
    }
    function renderIssues() {
      const ev = LS.evaluate(S.c), el = $('#lg-iss'); const iss = ev.issues.filter((i) => i.level !== 'info' || !S.c.nodes.length || S.c.nodes.length < 3);
      if (!S.c.nodes.length) { el.innerHTML = ''; return ev; }
      const errs = ev.issues.filter((i) => i.level === 'error'), warns = ev.issues.filter((i) => i.level === 'warn'), infos = ev.issues.filter((i) => i.level === 'info');
      if (!ev.issues.length) el.innerHTML = `<div class="lg-ok">✓ الدائرة سليمة: كل المداخل موصولة والإشارة تصل إلى كل المخارج.</div>`;
      else el.innerHTML = [...errs.map((i) => `<button type="button" class="lg-is err" data-focus="${i.node || (i.nodes || [])[0] || ''}" data-pin="${i.pin == null ? '' : i.pin}">⚠ ${esc(i.text)}</button>`), ...warns.map((i) => `<button type="button" class="lg-is warn" data-focus="${i.node || ''}">• ${esc(i.text)}</button>`), ...infos.map((i) => `<div class="lg-is info">${esc(i.text)}</div>`)].join('');
      return ev;
    }
    function gateTable(type, k, curIns) {
      const rows = []; for (let r = 0; r < (1 << k); r++) { const ins = []; for (let i = 0; i < k; i++) ins.push((r >> (k - 1 - i)) & 1); rows.push({ ins, out: LS.gateFn(type, ins) }); }
      const cur = curIns && curIns.every((v) => v !== null) ? curIns.join('') : null;
      return `<table class="lg-tt sm" dir="ltr"><tr>${Array.from({ length: k }, (_, i) => `<th>${String.fromCharCode(65 + i)}</th>`).join('')}<th>Y</th></tr>${rows.map((r) => `<tr class="${cur === r.ins.join('') ? 'cur' : ''}">${r.ins.map((v) => `<td>${v}</td>`).join('')}<td class="y${r.out ? ' one' : ''}">${r.out}</td></tr>`).join('')}</table>`;
    }
    function renderSel() {
      const el = $('#lg-sel'), s = S.sel; const ev = LS.evaluate(S.c);
      if (!s) { el.innerHTML = `<div class="lg-sh"><b>العنصر المحدد</b></div><p class="lg-m">المس بوابة أو سلكاً لترى تفاصيله. اسحب من دائرة المخرج (على يمين البوابة) إلى دائرة مدخل لتوصيل سلك، أو المس الدائرة ثم المس الدائرة الأخرى.</p>`; return; }
      if (s.kind === 'wire') { const w = S.c.wires.find((x) => x.id === s.id); if (!w) { S.sel = null; return renderSel(); } const a = LS.nodeById(S.c, w.from), b = LS.nodeById(S.c, w.to), v = ev.wires[w.id];
        el.innerHTML = `<div class="lg-sh"><b>سلك</b><span class="lg-v" style="color:${vcol(v)}">الإشارة: ${vtxt(v)}</span></div><p class="lg-m">من <b>${esc(a.label)}</b> إلى <b>${esc(b.label)}</b> (المدخل ${w.pin + 1}). يحمل القيمة ${v === null ? 'غير محدّدة' : v === 1 ? '1 (مرتفعة)' : '0 (منخفضة)'}.</p><button type="button" class="lg-b" id="lg-delw">🗑 حذف السلك</button>`;
        const d = $('#lg-delw'); if (d) d.onclick = delSel; return; }
      const n = LS.nodeById(S.c, s.id); if (!n) { S.sel = null; return renderSel(); }
      const v = ev.val[n.id];
      if (n.type === 'IN') { el.innerHTML = `<div class="lg-sh"><b>مدخل (مفتاح) ${esc(n.label)}</b><span class="lg-v" style="color:${vcol(v)}">القيمة: ${vtxt(v)}</span></div><p class="lg-m">مصدر إشارة تحدّد أنت قيمته. المس المفتاح في الدائرة أو الزر هنا لتبديله.</p><div class="lg-row"><button type="button" class="lg-b pri" id="lg-flip">بدّل إلى ${v ? 0 : 1}</button>${n.locked ? '' : `<label>الاسم <input class="lg-in" id="lg-nm" maxlength="4" value="${esc(n.label)}" style="width:5em"></label><button type="button" class="lg-b" id="lg-dels">🗑 حذف</button>`}</div>`;
        $('#lg-flip').onclick = () => toggleSwitch(n.id); }
      else if (n.type === 'OUT') { el.innerHTML = `<div class="lg-sh"><b>مخرج (مصباح) ${esc(n.label)}</b><span class="lg-v" style="color:${vcol(v)}">القيمة: ${vtxt(v)}</span></div><p class="lg-m">يعرض نتيجة الدائرة عند هذا الطرف: يضيء عندما تكون القيمة 1.${v === null ? ' القيمة غير محدّدة لأن مساراً إليه غير مكتمل.' : ''}</p>${n.locked ? '' : `<div class="lg-row"><label>الاسم <input class="lg-in" id="lg-nm" maxlength="4" value="${esc(n.label)}" style="width:5em"></label><button type="button" class="lg-b" id="lg-dels">🗑 حذف</button></div>`}`; }
      else {
        const I = LS.INFO[n.type], k = LS.nPins(n), ins = ev.pins[n.id] || [], gi = S.gi[n.type];
        el.innerHTML = `<div class="lg-sh"><b>${esc(n.label)} — بوابة ${esc(I.ar)}</b><span class="lg-v" style="color:${vcol(v)}">الخرج: ${vtxt(v)}</span></div>
          <p class="lg-m">${esc(I.def)}</p>${gi && gi.text ? `<p class="lg-bk">📖 ${esc(gi.text)} <small>(${esc(gi.book || '')}${gi.page ? ' — ص ' + gi.page : ''})</small></p>` : '<p class="lg-gn">التعريف أعلاه من تعريف البوابة المنطقي نفسه.</p>'}
          <div class="lg-gs"><div><div class="lg-lbl">الحالة الآن</div><div class="lg-st" dir="ltr">${ins.map((x, i) => `<span class="lg-chip" style="border-color:${vcol(x)}">${String.fromCharCode(65 + i)}=${vtxt(x)}</span>`).join('')}<span class="lg-arrow">→</span><span class="lg-chip y" style="border-color:${vcol(v)};color:${vcol(v)}">Y=${vtxt(v)}</span></div></div><div><div class="lg-lbl">جدول هذه البوابة</div>${gateTable(n.type, k, ins)}</div></div>
          <div class="lg-row">${I.max > I.min ? `<button type="button" class="lg-b" id="lg-m1" ${k <= I.min ? 'disabled' : ''}>− مدخل</button><span class="lg-m">${k} مداخل</span><button type="button" class="lg-b" id="lg-p1" ${k >= I.max ? 'disabled' : ''}>+ مدخل</button>` : ''}<button type="button" class="lg-b" id="lg-dels">🗑 حذف البوابة</button></div>`;
        const m1 = $('#lg-m1'), p1 = $('#lg-p1'); if (m1) m1.onclick = () => mut(() => LS.setInputs(S.c, n.id, k - 1)); if (p1) p1.onclick = () => mut(() => LS.setInputs(S.c, n.id, k + 1));
      }
      const ds = $('#lg-dels'); if (ds) ds.onclick = delSel;
      const nm = $('#lg-nm'); if (nm) nm.onchange = () => { const r = LS.rename(S.c, n.id, nm.value); if (!r.ok) { say(r.reason, true); nm.value = n.label; } else { persist(); S.check = null; refresh(); } };
    }
    function ttHTML() {
      const tt = LS.truthTable(S.c), cr = LS.currentRow(S.c);
      if (!tt.inputs.length || !tt.outputs.length) return `<p class="lg-m">أضف مدخلاً واحداً على الأقل ومخرجاً واحداً ليظهر جدول الحقيقة.</p>`;
      let h = `<div class="lg-sc"><table class="lg-tt" dir="ltr"><tr>${tt.inputs.map((L) => `<th>${esc(L)}</th>`).join('')}<th class="sep"></th>${tt.outputs.map((L) => `<th class="o">${esc(L)}</th>`).join('')}</tr>`;
      tt.rows.forEach((r, i) => { h += `<tr class="${i === cr ? 'cur' : ''}" data-row="${i}" tabindex="0" role="button" aria-label="اضبط المفاتيح على هذه الحالة">${r.in.map((v) => `<td>${v}</td>`).join('')}<td class="sep"></td>${r.out.map((v) => `<td class="y ${v === 1 ? 'one' : v === null ? 'unk' : ''}">${vtxt(v)}</td>`).join('')}</tr>`; });
      h += `</table></div><p class="lg-m">الصف الملوّن هو حالة المفاتيح الحالية${tt.truncated ? ' (الجدول للمداخل الستة الأولى فقط)' : ''}. المس أي صف لتضبط المفاتيح عليه فتتغير الأسلاك فوراً.${tt.complete ? '' : ' الرمز X يعني أن النتيجة غير محدّدة لأن جزءاً من الدائرة غير موصول.'}</p>`;
      return h;
    }
    function exHTML() {
      const ex = LS.expressions(S.c); if (!ex.length) return `<p class="lg-m">أضف مخرجاً (مصباحاً) ووصّله لتظهر معادلته المنطقية.</p>`;
      return ex.map((e) => `<div class="lg-eq"><div class="lg-eqm" dir="ltr"><b>${esc(e.label)}</b> = <span>${e.html}</span></div>${e.unknown ? '<p class="lg-m">المعادلة غير مكتملة لأن بعض المداخل غير موصولة (؟).</p>' : `${e.minHtml && e.minTxt !== e.txt ? `<div class="lg-eqs" dir="ltr">مبسّطة: <b>${esc(e.label)}</b> = <span>${e.minHtml}</span></div>` : ''}${e.minterms ? `<div class="lg-eqs" dir="ltr">مجموع الحدود الدنيا: Σm(${e.minterms.join(', ') || '—'})</div>` : ''}`}</div>`).join('')
        + `<p class="lg-m">الرموز: <b>·</b> AND (الضرب)، <b>+</b> OR (الجمع)، <b>⊕</b> XOR، والخط فوق التعبير (أو الفاصلة ') يعني النفي NOT. المعادلة مشتقة من توصيل البوابات الفعلي، والمبسّطة مشتقة من جدول الحقيقة.</p>`;
    }
    function flHTML() {
      if (!S.c.nodes.length) return `<p class="lg-m">لا توجد دائرة بعد.</p>`;
      const tr = LS.trace(S.c), outs = LS.outputsOf(S.c);
      const rows = tr.steps.map((s, i) => `<li class="${s.kind}"><span class="n">${i + 1}</span><span class="t">${esc(s.text)}</span><span class="v" style="color:${vcol(s.out)}">${vtxt(s.out)}</span></li>`).join('');
      const sup = outs.map((o) => `<span class="lg-chip">${esc(o.label)} ← ${esc(LS.support(S.c, o.id).join('، ') || '—')}</span>`).join(' ');
      return `<p class="lg-m">هذا ما يحدث الآن بالترتيب، من المفاتيح إلى المصابيح، بالقيم الحالية:</p><ol class="lg-fl">${rows}</ol>${outs.length ? `<div class="lg-lbl" style="margin-top:8px">المداخل المؤثرة في كل مخرج</div><div class="lg-st">${sup}</div>` : ''}`;
    }
    function shHTML() {
      const ev = LS.evaluate(S.c), gates = S.c.nodes.filter((n) => LS.isGate(n.type)), ins = LS.inputsOf(S.c), outs = LS.outputsOf(S.c);
      if (!S.c.nodes.length) return `<p class="lg-m">ابنِ دائرة أو اختر مثالاً جاهزاً ليظهر شرحها هنا.</p>`;
      const kinds = {}; gates.forEach((n) => (kinds[n.type] = (kinds[n.type] || 0) + 1));
      let h = `<p>تتكوّن الدائرة من <b>${ins.length}</b> مدخل و<b>${gates.length}</b> بوابة${gates.length ? ' (' + Object.keys(kinds).map((t) => kinds[t] + '× ' + t).join('، ') + ')' : ''} و<b>${outs.length}</b> مخرج.</p>`;
      const tt = LS.truthTable(S.c), exps = LS.expressions(S.c);
      if (!ev.ok) h += `<p class="lg-w">الدائرة غير مكتملة: ${ev.issues.filter((i) => i.level === 'error').map((i) => esc(i.text)).join(' ')}</p>`;
      outs.forEach((o, k) => {
        const e = exps[k]; const ones = tt.rows.filter((r) => r.out[k] === 1), cnt = ones.length, tot = tt.rows.length;
        if (!tt.inputs.length) return; const sup = LS.support(S.c, o.id);
        h += `<div class="lg-sx"><b>المخرج ${esc(o.label)}</b>: يتأثر بـ ${sup.length ? sup.map(esc).join('، ') : 'لا شيء (غير موصول)'}. `;
        if (e.minterms) h += cnt === 0 ? 'قيمته 0 دائماً.' : cnt === tot ? 'قيمته 1 دائماً.' : `يساوي 1 في ${cnt} من ${tot} حالات: ${ones.slice(0, 6).map((r) => '(' + tt.inputs.map((L, j) => L + '=' + r.in[j]).join('، ') + ')').join(' أو ')}${ones.length > 6 ? ' …' : ''}.`;
        if (e.minTxt && e.minTxt !== '0' && e.minTxt !== '1') h += ` أبسط صيغة: <span dir="ltr"><b>${esc(o.label)} = ${e.minHtml}</b></span>.`;
        h += '</div>';
      });
      const cr = tt.rows[LS.currentRow(S.c)]; if (cr && tt.inputs.length) h += `<p class="lg-sx now">الآن: ${tt.inputs.map((L, j) => L + '=' + cr.in[j]).join('، ')} ⇒ ${tt.outputs.map((L, j) => L + '=' + vtxt(cr.out[j])).join('، ')}.</p>`;
      return h;
    }
    function renderAnalysis() {
      root.querySelectorAll('#lg-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === S.tab)));
      $('#lg-anb').innerHTML = S.tab === 'tt' ? ttHTML() : S.tab === 'ex' ? exHTML() : S.tab === 'fl' ? flHTML() : shHTML();
    }

    /* ---------------- exercise mode ---------------- */
    function renderEx() {
      const el = $('#lg-exp'); if (S.mode !== 'ex') { el.hidden = true; return; } el.hidden = false; const e = curEx();
      if (!e) {
        el.innerHTML = `<div class="lg-sh"><b>اختر تمريناً</b><span class="lg-m">${Object.keys(S.ex).filter((k) => S.ex[k].done).length} من ${EX.LIST.length} مكتمل</span></div><p class="lg-m">تمارين عامة في المنطق الرقمي (ليست من نص الكتاب)، مرتبة من البسيط إلى المتقدم. تُصحَّح دائرتك بمقارنة جدول حقيقتها مع الجدول المطلوب.</p>` + [1, 2, 3].map((L) => `<div class="lg-lbl">${EX.LEVELS[L]}</div><div class="lg-exl">${EX.LIST.filter((x) => x.level === L).map((x) => `<button type="button" class="lg-exc${S.ex[x.id] && S.ex[x.id].done ? ' done' : ''}" data-ex="${x.id}"><span class="k">${S.ex[x.id] && S.ex[x.id].done ? '✓' : '○'}</span><span>${esc(x.title)}</span></button>`).join('')}</div>`).join('');
        return;
      }
      const st = S.ex[e.id] = S.ex[e.id] || {}; const t = EX.target(e), hints = st.hints | 0, tries = st.tries | 0;
      const tgt = `<div class="lg-sc"><table class="lg-tt sm" dir="ltr"><tr>${t.inputs.map((L) => `<th>${esc(L)}</th>`).join('')}<th class="sep"></th>${t.outputs.map((L) => `<th class="o">${esc(L)}</th>`).join('')}</tr>${t.rows.map((r) => `<tr>${r.in.map((v) => `<td>${v}</td>`).join('')}<td class="sep"></td>${r.out.map((v) => `<td class="y${v ? ' one' : ''}">${v}</td>`).join('')}</tr>`).join('')}</table></div>`;
      let h = `<div class="lg-sh"><b>${esc(e.title)}</b><button type="button" class="lg-b sm" id="lg-exback">‹ كل التمارين</button></div><div class="lg-lvl">${EX.LEVELS[e.level]}${st.done ? ' · ✓ مكتمل' : ''}</div><p class="lg-goal">${esc(e.goal)}</p>`;
      h += `<p class="lg-m">${e.allowed ? 'البوابات المسموحة: <b>' + e.allowed.join('، ') + '</b>. ' : 'يمكنك استعمال أي بوابة. '}${e.max ? 'الحد الأقصى: ' + e.max + (e.max === 1 ? ' بوابة.' : ' بوابات.') : ''}</p><details class="lg-det"><summary>الجدول المطلوب</summary>${tgt}</details>`;
      h += `<div class="lg-row"><button type="button" class="lg-b pri" id="lg-chk">✔ اختبر الحل</button><button type="button" class="lg-b" id="lg-hint">💡 تلميح (${Math.min(hints, e.hints.length)}/${e.hints.length})</button><button type="button" class="lg-b ai" id="lg-aih">✦ تلميح من المساعد</button><button type="button" class="lg-b" id="lg-rst">↺ ابدأ من جديد</button></div>`;
      if (hints > 0) h += `<ol class="lg-hl">${e.hints.slice(0, hints).map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
      const c = S.check;
      if (c && c.ex === e.id) {
        if (c.r.pass) h += `<div class="lg-res ok"><b>✓ حلّك صحيح!</b><p>${esc(e.why)}</p>${c.r.gates ? `<p class="lg-m">استعملت ${c.r.gates} بوابات.</p>` : ''}<div class="lg-row">${nextEx(e) ? '<button type="button" class="lg-b pri" id="lg-next">التمرين التالي ›</button>' : ''}</div></div>`;
        else {
          h += `<div class="lg-res bad"><b>✕ الحل غير صحيح بعد</b><ul>${c.r.problems.map((p) => `<li>${esc(p)}</li>`).join('')}${(c.r.diag || []).filter((x) => x.text && !c.r.problems.includes(x.text)).map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul>`;
          if (c.r.rows.length) h += `<div class="lg-sc"><table class="lg-tt sm" dir="ltr"><tr>${c.r.table.inputs.map((L) => `<th>${esc(L)}</th>`).join('')}<th class="sep"></th>${c.r.table.outputs.map((L) => `<th class="o">${esc(L)} مطلوب</th><th class="o">${esc(L)} لديك</th>`).join('')}</tr>${c.r.rows.map((r) => `<tr class="${r.ok ? '' : 'wrong'}">${r.in.map((v) => `<td>${v}</td>`).join('')}<td class="sep"></td>${r.exp.map((v, k) => `<td class="y${v ? ' one' : ''}">${v}</td><td class="y ${r.got[k] === v ? 'okc' : 'badc'}">${vtxt(r.got[k])}</td>`).join('')}</tr>`).join('')}</table></div>`;
          const sol = tries >= 2 || hints >= e.hints.length; h += `<div class="lg-row">${tries >= 1 ? '<button type="button" class="lg-b" id="lg-eqshow">اعرض المعادلة المطلوبة</button>' : ''}${sol ? '<button type="button" class="lg-b warn" id="lg-solshow">عرض الحل</button>' : '<span class="lg-m">يظهر زر عرض الحل بعد محاولتين أو بعد استعمال كل التلميحات.</span>'}</div>`;
          if (c.eq) h += `<div class="lg-eq"><div class="lg-lbl">الدالة المطلوبة (أبسط صيغة)</div>${c.eq}</div>`;
          h += '</div>';
        }
      }
      el.innerHTML = h;
    }
    const nextEx = (e) => { const i = EX.LIST.findIndex((x) => x.id === e.id); return EX.LIST[i + 1] || null; };
    function eqHTML(e) { const t = EX.target(e); return t.outputs.map((L, k) => { const mins = []; t.rows.forEach((r, i) => { if (r.out[k] === 1) mins.push(i); }); return `<div class="lg-eqm" dir="ltr"><b>${esc(L)}</b> = <span>${LS.sopString(LS.minimize(mins, t.inputs.length), t.inputs, 'html')}</span></div>`; }).join(''); }
    function openEx(id) {
      saveCurrent(); const e = EX.get(id); if (!e) return; S.mode = 'ex'; S.cur = id; const st = S.ex[id] = S.ex[id] || {};
      S.c = st.c && st.c.nodes ? LS.clone(st.c) : EX.scaffold(e); S.undo = []; S.redo = []; S.sel = null; S.check = null; S.armed = null; S.msg = '';
      $('#lg-m-free').setAttribute('aria-selected', 'false'); $('#lg-m-ex').setAttribute('aria-selected', 'true'); persist(); refresh(); fit(); emit({ type: 'open_ex', ex: id });
    }
    function saveCurrent() { if (S.mode === 'free') S.free = LS.clone(S.c); else if (S.cur) { (S.ex[S.cur] = S.ex[S.cur] || {}).c = LS.clone(S.c); } }
    function setMode(m) {
      if (m === S.mode && !(m === 'ex' && S.cur)) return; saveCurrent();
      if (m === 'free') { S.mode = 'free'; S.c = S.free ? LS.clone(S.free) : LS.create(); } else { S.mode = 'ex'; S.cur = null; S.c = LS.create(); }
      S.undo = []; S.redo = []; S.sel = null; S.check = null; S.armed = null; $('#lg-m-free').setAttribute('aria-selected', String(m === 'free')); $('#lg-m-ex').setAttribute('aria-selected', String(m === 'ex')); persist(); refresh(); fit();
    }
    function runCheck() {
      const e = curEx(); if (!e) return; const st = S.ex[e.id] = S.ex[e.id] || {}; const r = EX.check(S.c, e); S.check = { ex: e.id, r }; st.tries = (st.tries | 0) + (r.pass ? 0 : 1);
      if (r.pass && !st.done) { st.done = true; emit({ type: 'pass', ex: e.id, ok: true }); } else emit({ type: 'check', ex: e.id, ok: r.pass });
      persist(); renderEx(); const b = $('#lg-exp'); try { b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {}
    }

    /* ---------------- refresh ---------------- */
    function refresh() { draw(); renderPalette(); renderIssues(); renderSel(); renderAnalysis(); renderEx(); $('#lg-undo').disabled = !S.undo.length; $('#lg-redo').disabled = !S.redo.length; }

    /* ---------------- events ---------------- */
    root.addEventListener('click', (e) => {
      const t = e.target;
      const ga = t.closest('[data-gate]'); if (ga && !ga.disabled) { addGate(ga.dataset.gate); return; }
      const io = t.closest('[data-add]'); if (io) { addIO(io.dataset.add); return; }
      const tab = t.closest('#lg-tabs [data-tab]'); if (tab) { S.tab = tab.dataset.tab; persist(); renderAnalysis(); return; }
      const row = t.closest('[data-row]'); if (row) { setRow(+row.dataset.row); return; }
      const ex = t.closest('[data-ex]'); if (ex) { openEx(ex.dataset.ex); return; }
      const fo = t.closest('[data-focus]'); if (fo && fo.dataset.focus) { S.sel = { kind: 'node', id: fo.dataset.focus }; refresh(); return; }
      if (t.closest('#lg-m-free')) { setMode('free'); return; }
      if (t.closest('#lg-m-ex')) { setMode('ex'); return; }
      if (t.closest('#lg-undo')) { undo(); return; } if (t.closest('#lg-redo')) { redo(); return; }
      if (t.closest('#lg-del')) { delSel(); return; } if (t.closest('#lg-fit')) { fit(); return; }
      if (t.closest('#lg-tall')) { S.tall = !S.tall; const b = $('#lg-tall'); b.setAttribute('aria-pressed', String(S.tall)); $('#lg-cv').classList.toggle('tall', S.tall); setTimeout(fit, 30); return; }
      if (t.closest('#lg-clr')) { if (S.c.nodes.length && !curEx()) mut(() => { S.c = LS.create(); }); else if (curEx()) { mut(() => { S.c = EX.scaffold(curEx()); }); } S.sel = null; refresh(); fit(); return; }
      if (t.closest('#lg-exback')) { saveCurrent(); S.cur = null; S.c = LS.create(); S.check = null; S.sel = null; persist(); refresh(); return; }
      if (t.closest('#lg-chk')) { runCheck(); return; }
      if (t.closest('#lg-hint')) { const e = curEx(), st = S.ex[e.id] = S.ex[e.id] || {}; st.hints = Math.min(e.hints.length, (st.hints | 0) + 1); persist(); renderEx(); return; }
      if (t.closest('#lg-rst')) { const e = curEx(); mut(() => { S.c = EX.scaffold(e); }); S.check = null; S.sel = null; refresh(); fit(); return; }
      if (t.closest('#lg-eqshow')) { S.check.eq = eqHTML(curEx()); renderEx(); return; }
      if (t.closest('#lg-solshow')) { const e = curEx(); mut(() => { S.c = EX.solution(e); }); S.check = null; S.sel = null; refresh(); fit(); say('هذا هو الحل المرجعي. غيّر المفاتيح وراقب كيف تعمل كل بوابة.'); return; }
      if (t.closest('#lg-next')) { const n = nextEx(curEx()); if (n) openEx(n.id); return; }
      if (t.closest('#lg-aih')) { askAI('hint'); return; }
      if (t.closest('#lg-ai')) { askAI('circuit'); return; }
    });
    root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-row]')) { setRow(+e.target.closest('[data-row]').dataset.row); e.preventDefault(); } });
    $('#lg-exs').onchange = (e) => { const x = EXAMPLES.find((q) => q.id === e.target.value); e.target.value = ''; if (!x) return; if (S.mode !== 'free') setMode('free'); mut(() => { S.c = LS.build(x.spec); }); S.sel = null; refresh(); fit(); say('حُمّل المثال «' + x.t + '». غيّر المفاتيح وراقب الجدول والمعادلة، أو عدّل الدائرة كما تشاء.'); emit({ type: 'example', ex: x.id }); };
    function setRow(r) { const ins = LS.inputsOf(S.c).slice(0, LS.MAX_INPUTS); mut(() => { ins.forEach((n, i) => { n.value = (r >> (ins.length - 1 - i)) & 1; }); }, true); }

    /* ---------------- assistant ---------------- */
    function circuitLines() {
      const lines = []; const tt = LS.truthTable(S.c), ex = LS.expressions(S.c);
      lines.push(`المداخل: ${tt.inputs.join('، ') || '—'} | المخارج: ${tt.outputs.join('، ') || '—'} | البوابات: ${S.c.nodes.filter((n) => LS.isGate(n.type)).map((n) => n.label + '=' + n.type).join('، ') || '—'}`);
      ex.forEach((e) => lines.push(`${e.label} = ${e.txt}${e.minTxt && e.minTxt !== e.txt ? ' (مبسّطة: ' + e.minTxt + ')' : ''}`));
      const ev = LS.evaluate(S.c); ev.issues.filter((i) => i.level === 'error').forEach((i) => lines.push('مشكلة: ' + i.text));
      if (tt.inputs.length && tt.inputs.length <= 4) tt.rows.forEach((r) => lines.push(tt.inputs.map((L, i) => L + '=' + r.in[i]).join(',') + ' => ' + tt.outputs.map((L, i) => L + '=' + vtxt(r.out[i])).join(',')));
      return lines;
    }
    function context(kind) {
      const e = curEx(), tr = LS.trace(S.c), facts = circuitLines().map((t) => ({ text: t }));
      let selected;
      if (e) { const c = S.check && S.check.ex === e.id ? S.check.r : null; selected = { ar: 'تمرين: ' + e.title, en: 'logic exercise', workingFlow: { steps: tr.steps.map((s) => s.text) }, verifiedFacts: [{ text: 'الهدف: ' + e.goal }, ...(e.allowed ? [{ text: 'البوابات المسموحة: ' + e.allowed.join('، ') }] : []), ...(c ? c.problems.map((p) => ({ text: 'نتيجة الاختبار: ' + p })) : []), ...facts] }; }
      else if (S.sel && S.sel.kind === 'node') { const n = LS.nodeById(S.c, S.sel.id); selected = n ? { ar: n.label + ' (' + n.type + ')', en: n.type, workingFlow: { steps: tr.steps.map((s) => s.text) }, verifiedFacts: [{ text: LS.isGate(n.type) ? LS.INFO[n.type].def : 'عنصر ' + n.type }, ...facts] } : null; }
      if (!selected) selected = { ar: 'الدائرة التي بنيتها', en: 'logic circuit', workingFlow: { steps: tr.steps.map((s) => s.text) }, verifiedFacts: facts };
      return { domain: 'logic', selected, level: { title: 'مختبر البوابات المنطقية', path: ['مختبر البوابات المنطقية'] }, simulation: null, availableSimulations: [], net: circuitLines().slice(0, 12), studentLevel: 'mid' };
    }
    function askAI(kind) {
      if (!o.tutor) { say('المساعد الذكي غير متاح في هذه البيئة.', true); return; }
      openAI(); const e = curEx();
      const q = kind === 'hint' && e ? `أعطني تلميحاً واحداً صغيراً لحل تمرين «${e.title}» بالاعتماد على دائرتي الحالية ونتيجة الاختبار، من دون كشف الحل الكامل ولا رسم الدائرة بالتفصيل.` : e ? `راجع دائرتي في تمرين «${e.title}» وقل لي ما الخطأ المحتمل بإيجاز.` : 'اشرح لي كيف تعمل هذه الدائرة وما الذي تحسبه، خطوة بخطوة، اعتماداً على الجدول والمعادلة.';
      setTimeout(() => chat && chat.send(q), 350);
    }
    function openAI() {
      const box = $('#lg-aibox'); box.hidden = false;
      if (!chat) {
        const store = (o.chat && o.chat.store) || (g.Learn3D && g.Learn3D.Chat && g.Learn3D.Chat.localStore('guest')); const holder = document.createElement('div'); holder.className = 'lg-aih'; box.appendChild(holder);
        chat = g.Learn3D.Chat.create({ container: holder, kind: 'lab', store, compact: true, resumeLatest: false, autostart: false, scope: { id: 'logiclab', label: 'مختبر البوابات المنطقية' },
          title: 'مساعد مختبر البوابات', subtitle: 'يعرف دائرتك وجدولها ومعادلتها ونتيجة اختبار التمرين', placeholder: 'اسأل عن بوابة أو دائرة أو سبب خطأ…',
          studentName: (o.chat && o.chat.studentName) || (() => ''), greeting: (n) => (n ? 'أهلاً ' + n : 'أهلاً بك في مختبر البوابات'), intro: 'ابنِ دائرة ثم اسألني عنها أو اطلب تلميحاً.',
          onClose: () => { box.hidden = true; }, getContext: () => context(), contextChip: () => { const e = curEx(); return esc(e ? 'تمرين: ' + e.title : 'دائرتك الحالية'); },
          suggestions: () => (curEx() ? ['أعطني تلميحاً', 'لماذا حلّي خاطئ؟'] : ['اشرح هذه الدائرة', 'ما الفرق بين XOR وOR؟']),
          ask: async (req) => { const pairs = []; const t = req.history; for (let i = 0; i + 1 < t.length; i++) if (t[i].role === 'user' && t[i + 1].role === 'assistant') pairs.push({ q: t[i].content, a: t[i + 1].content }); return o.tutor(context(), req.text, api, pairs, req.onText, { studentName: ((o.chat && o.chat.studentName) || (() => ''))(), turns: req.history, convId: req.convId, assistantCount: req.assistantCount }); } });
        Promise.resolve(store.list('lab')).then((l) => { const hit = l.find((c) => c.scope && c.scope.id === 'logiclab'); chat.start(hit ? { id: hit.id } : { fresh: true }); }).catch(() => {});
      } else chat.refreshCtx && chat.refreshCtx();
      try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {}
      emit({ type: 'ai_open' });
    }

    /* ---------------- API (used by tests and hosts) ---------------- */
    const api = { state: S, LS, EX, get circuit() { return S.c; }, addGate, addIO, tryConnect, mut, undo, redo, delSel, fit, setMode, openEx, runCheck, setRow, toggleSwitch, askAI, context, refresh, persist,
      load: (c) => { mut(() => { S.c = LS.clone(c); }); S.sel = null; refresh(); fit(); }, select: (kind, id) => { S.sel = { kind, id }; refresh(); }, eval: () => LS.evaluate(S.c), dispose: () => { cancelAnimationFrame(raf); } };
    if (!restore()) { S.c = LS.build(EXAMPLES[0].spec); S.free = LS.clone(S.c); }
    if (S.mode === 'ex') { $('#lg-m-free').setAttribute('aria-selected', 'false'); $('#lg-m-ex').setAttribute('aria-selected', 'true'); }
    refresh(); setTimeout(fit, 0); if (typeof ResizeObserver !== 'undefined') { try { new ResizeObserver(() => { if (!S.drag) fit(); }).observe($('#lg-cv')); } catch (_) {} }
    return api;
  };

  function css() {
    return `<style>
.lg{display:flex;flex-direction:column;gap:10px;color:var(--fg,#e6f1ff);font:14px/1.7 system-ui,'Segoe UI',Tahoma,sans-serif}
.lg *{box-sizing:border-box}.lg button{font:inherit;color:inherit;cursor:pointer}
.lg-top{display:flex;flex-direction:column}.lg-top b{font-size:17px}.lg-top small{color:var(--muted,#8da2bd)}
.lg-modes{display:flex;gap:6px;background:var(--panel2,#0b1626);padding:4px;border-radius:14px;border:1px solid var(--line,#1f3350)}
.lg-modes button{flex:1;padding:9px 8px;border:0;border-radius:10px;background:transparent;font-weight:700;min-height:40px}.lg-modes button[aria-selected=true]{background:rgba(34,211,238,.18);color:#67e8f9;box-shadow:inset 0 0 0 1px var(--accent,#22d3ee)}
.lg-bar{display:flex;flex-direction:column;gap:8px}
.lg-pal{display:flex;gap:6px;flex-wrap:wrap}
.lg-p{flex:1 0 62px;max-width:96px;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:62px;padding:6px 6px 5px;border-radius:12px;background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350);font-size:11px;color:var(--accent,#22d3ee)}
.lg-p span:last-child{color:var(--fg,#e6f1ff);font-weight:700}.lg-p.io .ic{font-size:18px;line-height:22px}.lg-p:active{border-color:var(--accent,#22d3ee)}.lg-p.off{opacity:.35;cursor:not-allowed}
.lg-tools{display:flex;gap:6px;flex-wrap:wrap}
.lg-b{padding:8px 11px;border-radius:11px;background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350);font-size:13px;min-height:38px}.lg-b.sm{min-height:32px;padding:4px 9px;font-size:12px}
.lg-b.pri{background:var(--accent,#22d3ee);color:#04101c;border-color:transparent;font-weight:800}.lg-b.ai{border-color:#a78bfa;color:#c4b5fd}.lg-b.warn{border-color:#fbbf24;color:#fbbf24}.lg-b:disabled{opacity:.4;cursor:default}.lg-b[aria-pressed=true]{background:rgba(34,211,238,.18);border-color:var(--accent,#22d3ee)}
.lg-in{background:var(--panel2,#0b1626);color:inherit;border:1px solid var(--line,#1f3350);border-radius:10px;padding:7px 9px;font:inherit;font-size:13px;min-height:38px;max-width:100%}
.lg-cv{position:relative;height:clamp(260px,46vh,420px);border:1px solid var(--line,#1f3350);border-radius:16px;background:radial-gradient(circle at 50% 40%,rgba(34,211,238,.07),transparent 70%),#07111f;overflow:hidden;touch-action:none;direction:ltr}.lg-cv.tall{height:clamp(380px,76vh,760px)}
.lg-cv svg{width:100%;height:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none}
.lg-t{font-family:ui-monospace,Menlo,Consolas,monospace;pointer-events:none}.lg-t.lab{fill:#9fe7f5;font-size:12px;font-weight:800}.lg-t.sm{font-size:10px;fill:#8fb4d8}.lg-t.ty{fill:#cfe3ff;font-size:10px;font-weight:700}
.lg-n{cursor:grab}.lg-n.sw{cursor:pointer}.pin.open{stroke:${$bad};stroke-width:2;animation:lgp 1.2s ease-in-out infinite}.phit{cursor:crosshair}.pin{pointer-events:none}
@keyframes lgp{50%{r:7}}@keyframes lgf{to{stroke-dashoffset:-34}}.lg-flow{animation:lgf 1s linear infinite;pointer-events:none}.lg-arm{animation:lgp 1s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.lg-flow,.lg-arm,.pin.open{animation:none}}
.lg-hint{position:absolute;inset-inline:8px;bottom:8px;padding:7px 10px;border-radius:10px;background:rgba(8,20,36,.92);border:1px solid var(--line,#1f3350);font-size:12.5px;direction:rtl;pointer-events:none}.lg-hint.bad{border-color:${$bad};color:#fecdd3}
.lg-iss{display:flex;flex-direction:column;gap:5px}.lg-ok{padding:8px 11px;border-radius:12px;border:1px solid #34d399;background:rgba(52,211,153,.08);color:#a7f3d0;font-size:13px}
.lg-is{text-align:start;padding:7px 11px;border-radius:12px;font-size:13px;background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350)}.lg-is.err{border-color:${$bad};color:#fecdd3}.lg-is.warn{border-color:#fbbf24;color:#fde68a}.lg-is.info{color:var(--muted,#8da2bd)}
.lg-card{background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px}
.lg-sh{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.lg-sh b{font-size:15px}.lg-v{font-weight:800;font-family:ui-monospace,monospace}
.lg-m{margin:0;color:var(--muted,#9db0c9);font-size:13px}.lg-bk{margin:0;font-size:13px;padding:7px 10px;border-radius:10px;background:rgba(34,211,238,.07);border:1px solid rgba(34,211,238,.25)}.lg-bk small{color:var(--muted,#9db0c9)}.lg-gn{margin:0;font-size:11.5px;color:#7f93b0}
.lg-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.lg-lbl{font-size:12px;color:var(--muted,#9db0c9);font-weight:700;margin-bottom:3px}
.lg-gs{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.lg-st{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.lg-chip{padding:3px 9px;border-radius:999px;border:1.5px solid var(--line,#1f3350);font-family:ui-monospace,monospace;font-size:12.5px;background:var(--panel2,#0b1626)}.lg-arrow{color:var(--muted,#8da2bd)}
.lg-tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:thin}.lg-tabs button{flex:none;padding:7px 12px;border-radius:10px;border:1px solid var(--line,#1f3350);background:var(--panel2,#0b1626);font-size:13px;font-weight:700;min-height:36px}.lg-tabs button[aria-selected=true]{background:rgba(34,211,238,.18);border-color:var(--accent,#22d3ee);color:#67e8f9}
.lg-sc{overflow-x:auto}.lg-tt{border-collapse:separate;border-spacing:0;margin:2px auto;font-family:ui-monospace,Menlo,monospace;text-align:center;direction:ltr}
.lg-tt th,.lg-tt td{padding:5px 14px;border-bottom:1px solid rgba(120,160,210,.15);min-width:34px}.lg-tt th{color:#9fe7f5;font-weight:800}.lg-tt th.o,.lg-tt td.y{color:#cfe3ff}.lg-tt td.y.one{color:#34d399;font-weight:800}.lg-tt td.y.unk{color:#fbbf24}.lg-tt .sep{padding:0;min-width:2px;border-bottom:0;background:var(--line,#1f3350)}
.lg-tt tr[data-row]{cursor:pointer}.lg-tt tr[data-row]:hover td{background:rgba(34,211,238,.06)}.lg-tt tr.cur td{background:rgba(34,211,238,.2)}.lg-tt tr.cur td:first-child{border-radius:8px 0 0 8px}.lg-tt tr.wrong td{background:rgba(251,113,133,.14)}.lg-tt td.okc{color:#34d399}.lg-tt td.badc{color:${$bad};font-weight:800}
.lg-tt.sm th,.lg-tt.sm td{padding:3px 10px;font-size:12.5px}
.lg-eq{padding:8px 10px;border-radius:12px;background:var(--panel2,#0b1626);border:1px solid var(--line,#1f3350);display:flex;flex-direction:column;gap:3px}.lg-eqm{font-family:ui-monospace,Menlo,monospace;font-size:16px;overflow-x:auto;white-space:nowrap}.lg-eqs{font-family:ui-monospace,Menlo,monospace;font-size:13px;color:#a5c4e8;overflow-x:auto;white-space:nowrap}.ov{text-decoration:overline;text-decoration-thickness:1.5px}
.lg-fl{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px}.lg-fl li{display:grid;grid-template-columns:24px 1fr 28px;gap:8px;align-items:start;padding:6px 9px;border-radius:10px;background:var(--panel2,#0b1626);font-size:12.5px;line-height:1.55}.lg-fl .n{color:var(--muted,#8da2bd);font-family:monospace}.lg-fl .t{direction:rtl}.lg-fl .v{font-family:monospace;font-weight:800;text-align:end}.lg-fl li.in{border-inline-start:3px solid #60a5fa}.lg-fl li.out{border-inline-start:3px solid #34d399}.lg-fl li.gate{border-inline-start:3px solid #a78bfa}
.lg-sx{padding:7px 10px;border-radius:10px;background:var(--panel2,#0b1626);font-size:13px}.lg-sx.now{border:1px solid rgba(34,211,238,.35)}.lg-w{color:#fecdd3;font-size:13px}
.lg-lvl{font-size:12px;color:#c4b5fd;font-weight:700}.lg-goal{margin:0;font-weight:700}.lg-det{background:var(--panel2,#0b1626);border:1px solid var(--line,#1f3350);border-radius:12px;padding:6px 10px}.lg-det summary{cursor:pointer;font-weight:700;font-size:13px}.lg-hl{margin:0;padding-inline-start:20px;color:#fde68a;font-size:13px}
.lg-exl{display:flex;gap:6px;flex-wrap:wrap}.lg-exc{display:flex;gap:7px;align-items:center;padding:8px 12px;border-radius:12px;background:var(--panel2,#0b1626);border:1px solid var(--line,#1f3350);font-size:13px;min-height:40px}.lg-exc.done{border-color:#34d399;color:#a7f3d0}.lg-exc .k{font-weight:800}
.lg-res{padding:10px 12px;border-radius:14px;border:1px solid;display:flex;flex-direction:column;gap:6px}.lg-res p,.lg-res ul{margin:0}.lg-res ul{padding-inline-start:20px}.lg-res.ok{border-color:#34d399;background:rgba(52,211,153,.07)}.lg-res.ok b{color:#6ee7b7}.lg-res.bad{border-color:${$bad};background:rgba(251,113,133,.06)}.lg-res.bad>b{color:#fda4af}
.lg-aiw{display:flex}.lg-ai{background:var(--panel,#0e1b2e);border:1px solid #a78bfa55;border-radius:16px;overflow:hidden}.lg-aih{min-height:300px}
</style>`;
  }
})(typeof window !== 'undefined' ? window : globalThis);
