/* Learn3D.PartModels — detailed, procedurally built 3D models for the processor levels (ALU, control unit, registers, adders, decoder ...).
   They replace the plain boxes that used to stand for these parts. Every model is a real 3D shape made of real component geometry:
   logic-gate symbols extruded as solid bodies (AND / OR / XOR / NOT), flip-flop cells in registers, copper traces with vias, gold pads, memory/ROM cell arrays,
   the classic V-shaped ALU body, a ring sequencer, a decoder tree, RAM chips on a PCB, a CPU package ...
   These are EDUCATIONAL models of what the book describes (functional blocks drawn with believable proportions and parts) — they are not photographs of one specific chip,
   and the lab still says so. Performance: each part is built once; all geometry that shares a material is merged into ONE mesh (a part = about 6–9 draw calls).
   Materials are created per part (selection / dimming changes the part's own materials only). */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {}); const PM = (L.PartModels = L.PartModels || {});
  const PI = Math.PI;

  /* ---------- shapes ---------- */
  function rrect(T, w, d, r) {
    const s = new T.Shape(), x = -w / 2, y = -d / 2; r = Math.min(r, w / 2 - 1e-3, d / 2 - 1e-3);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  const gcache = {};
  /* unit gate bodies: flow along +x, x in [-.5,.5], z in [-.5,.5], y in [0,1] */
  function gateGeo(T, k) {
    if (gcache[k]) return gcache[k]; const sh = [], S = () => new T.Shape();
    const orBody = (x0) => { const s = S(); s.moveTo(x0, -0.5); s.quadraticCurveTo(0.05, -0.5, 0.5, 0); s.quadraticCurveTo(0.05, 0.5, x0, 0.5); s.quadraticCurveTo(x0 + 0.3, 0, x0, -0.5); return s; };
    if (k === 'and') { const s = S(); s.moveTo(-0.5, -0.5); s.lineTo(0, -0.5); s.absarc(0, 0, 0.5, -PI / 2, PI / 2, false); s.lineTo(-0.5, 0.5); s.lineTo(-0.5, -0.5); sh.push(s); }
    else if (k === 'or') sh.push(orBody(-0.5));
    else if (k === 'xor') { sh.push(orBody(-0.36)); const c = S(); c.moveTo(-0.5, -0.5); c.quadraticCurveTo(-0.2, 0, -0.5, 0.5); c.lineTo(-0.45, 0.5); c.quadraticCurveTo(-0.15, 0, -0.45, -0.5); c.lineTo(-0.5, -0.5); sh.push(c); }
    else { const s = S(); s.moveTo(-0.5, -0.4); s.lineTo(0.3, 0); s.lineTo(-0.5, 0.4); s.lineTo(-0.5, -0.4); sh.push(s); const c = S(); c.absarc(0.4, 0, 0.09, 0, PI * 2, false); sh.push(c); }
    const geo = new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 8 }); geo.rotateX(-PI / 2); return (gcache[k] = geo);
  }
  let unitBox = null, unitCyl = null;

  /* ---------- builder: collects geometry per material key, merges at the end ---------- */
  function Builder(T, tint) {
    const col = new T.Color(tint), lite = col.clone().lerp(new T.Color(0xffffff), 0.35), dark = col.clone().multiplyScalar(0.45);
    const defs = {
      base: [col, 0.62, 0.12], baseL: [lite, 0.55, 0.15], baseD: [dark, 0.7, 0.1], die: [0x18222f, 0.55, 0.25], si: [0x2f4560, 0.5, 0.3], cu: [0xc9803d, 0.5, 0.45], au: [0xd9b24a, 0.42, 0.55],
      and: [0x4aa3df, 0.55, 0.1], or: [0x58c28a, 0.55, 0.1], xor: [0xc15bd6, 0.55, 0.1], not: [0xf0a232, 0.55, 0.1], black: [0x15171b, 0.65, 0.1], steel: [0xaab2bc, 0.45, 0.45],
      pcb: [0x1e7a4c, 0.65, 0.05], blue: [0x3a7bd5, 0.55, 0.1], white: [0xe9edf2, 0.6, 0.05], red: [0xd04a3a, 0.55, 0.1], led: [0x0d2a38, 0.5, 0.1],
    };
    const lists = {}, mats = {}; unitBox = unitBox || new T.BoxGeometry(1, 1, 1); unitCyl = unitCyl || new T.CylinderGeometry(0.5, 0.5, 1, 14);
    const q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3(), m4 = new T.Matrix4();
    const B = {
      T,
      add(key, geo, x, y, z, sx, sy, sz, ry) { e.set(0, ry || 0, 0); q.setFromEuler(e); v.set(x, y, z); s.set(sx, sy, sz); m4.compose(v, q, s); (lists[key] = lists[key] || []).push(geo.clone().applyMatrix4(m4)); },
      box(key, x, y, z, w, h, d) { B.add(key, unitBox, x, y, z, w, h, d, 0); },
      cyl(key, x, y, z, dia, h) { B.add(key, unitCyl, x, y, z, dia, h, dia, 0); },
      gate(kind, x, y0, z, w, d, h, ry) { B.add(kind, gateGeo(T, kind), x, y0, z, w, h, d, ry || 0); },
      geo(key, geo, x, y, z) { B.add(key, geo, x, y, z, 1, 1, 1, 0); },
      seg(key, x1, z1, x2, z2, w, y, h) { B.box(key, (x1 + x2) / 2, y, (z1 + z2) / 2, Math.abs(x2 - x1) + w, h, Math.abs(z2 - z1) + w); },
      wire(key, pts, w, y, h) { for (let i = 1; i < pts.length; i++) B.seg(key, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], w, y, h); },
      slab(key, w, d, h, r, x, y0, z) { const bt = Math.min(h, r) * 0.22; const geo = new T.ExtrudeGeometry(rrect(T, w - 2 * bt, d - 2 * bt, Math.max(0.01, r - bt)), { depth: Math.max(0.001, h - 2 * bt), bevelEnabled: true, bevelThickness: bt, bevelSize: bt, bevelSegments: 2, curveSegments: 6 }); geo.rotateX(-PI / 2); geo.translate(0, bt, 0); B.add(key, geo, x, y0, z, 1, 1, 1, 0); },
      pads(key, n, x0, x1, z, w, d, y, h) { for (let i = 0; i < n; i++) B.box(key, n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1), y, z, w, h, d); },
      build() {
        const grp = new T.Group();
        Object.keys(lists).forEach((k) => {
          const gs = lists[k].map((a) => (a.index ? a.toNonIndexed() : a)); let n = 0; gs.forEach((a) => (n += a.attributes.position.count));
          const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
          gs.forEach((a) => { pos.set(a.attributes.position.array, o * 3); nor.set(a.attributes.normal.array, o * 3); o += a.attributes.position.count; });
          const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
          const d = defs[k] || defs.base; const mat = new T.MeshStandardMaterial({ color: d[0], roughness: d[1], metalness: d[2], side: T.DoubleSide }); mats[k] = mat;
          const mesh = new T.Mesh(geo, mat); mesh.userData._own = true; grp.add(mesh); lists[k].forEach((a) => a.dispose && a.dispose());
        });
        return grp;
      },
    };
    return B;
  }
  /* deterministic pseudo-random bits (ROM / memory contents look the same on every load) */
  const rnd = (i) => { const x = Math.sin(i * 12.9898 + 4.1414) * 43758.5453; return x - Math.floor(x); };

  /* ---------- shared pieces ---------- */
  function board(B, w, h, d, t, r) { B.slab('base', w, d, t, r, 0, -h / 2, 0); B.slab('die', w * 0.94, d * 0.92, t * 0.35, r * 0.8, 0, -h / 2 + t, 0); return -h / 2 + t * 1.35; }
  function edgePads(B, w, d, y, n, side) { /* gold contact pads along the back (-z) and/or front (+z) edge */
    const m = w * 0.8 / n; if (side !== 'front') B.pads('au', n, -w * 0.4 + m / 2, w * 0.4 - m / 2, -d / 2 + 0.05, Math.max(0.05, m * 0.5), 0.12, y, 0.04); if (side !== 'back') B.pads('au', n, -w * 0.4 + m / 2, w * 0.4 - m / 2, d / 2 - 0.05, Math.max(0.05, m * 0.5), 0.12, y, 0.04); }
  function via(B, x, y, z, r) { B.cyl('au', x, y, z, r, 0.05); }

  /* ---------- registers (ACC, AUX, SR, IR, PC, MAR, MBR): an array of D flip-flop cells with clock rail, data in / out traces and bit windows ---------- */
  function register(B, w, h, d, o) {
    o = o || {}; const bits = o.bits || 8, y0 = board(B, w, h, d, h * 0.3, 0.12), pit = (w * 0.88) / bits, x0 = -w * 0.44 + pit / 2, hh = h * 0.42;
    B.box('cu', 0, y0 + 0.02, d * 0.06, w * 0.9, 0.04, 0.07); /* clock rail */
    B.box('cu', 0, y0 + 0.02, d * 0.4, w * 0.9, 0.04, 0.08); /* output bus rail */
    for (let i = 0; i < bits; i++) {
      const x = x0 + pit * i, flag = o.flags && i < o.flags;
      B.box(flag ? ['xor', 'and', 'or', 'not', 'blue', 'red'][i % 6] : 'baseL', x, y0 + hh / 2, -d * 0.12, pit * 0.74, hh, d * 0.36); /* flip-flop body */
      B.box('black', x, y0 + hh + 0.01, -d * 0.12, pit * 0.5, 0.03, d * 0.2); /* chip top marking */
      B.add('white', gateGeo(B.T, 'not'), x - pit * 0.2, y0 + hh * 0.5, d * 0.06, pit * 0.2, 0.05, d * 0.13, PI / 2 * 0); /* clock-input triangle notch */
      B.box('led', x, y0 + hh * 0.5, d * 0.215, pit * 0.36, 0.05, d * 0.075); /* bit window */
      B.wire('cu', [[x, -d / 2 + 0.07], [x, -d * 0.3]], 0.05, y0 + 0.02, 0.04); /* data in */
      B.wire('cu', [[x + pit * 0.2, d * 0.06], [x + pit * 0.2, d * 0.4]], 0.045, y0 + 0.02, 0.04); /* data out */
      via(B, x, y0 + 0.03, -d * 0.3, 0.09); via(B, x + pit * 0.2, y0 + 0.03, d * 0.4, 0.08);
    }
    edgePads(B, w, d, y0 + 0.01, bits, 'back');
    if (o.counter) { B.gate('and', w * 0.4, y0, d * 0.4, w * 0.12, d * 0.18, 0.12); B.gate('xor', w * 0.3, y0, d * 0.4, w * 0.1, d * 0.18, 0.12); }
  }

  /* ---------- ALU body: the classic V-shaped symbol, built as a solid with its internal gate arrays, input ports A / B, opcode port and result port ---------- */
  PM.alu = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), t = h * 0.55;
    const sh = new T.Shape(), pts = [[-0.5, 0.5], [-0.13, 0.5], [0, 0.26], [0.13, 0.5], [0.5, 0.5], [0.31, -0.5], [-0.31, -0.5]];
    pts.forEach((p, i) => (i ? sh.lineTo(p[0] * w, p[1] * d) : sh.moveTo(p[0] * w, p[1] * d))); sh.closePath();
    const geo = new T.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 }); geo.rotateX(-PI / 2); B.geo('base', geo, 0, -h / 2, 0);
    const sh2 = new T.Shape(); pts.forEach((p, i) => (i ? sh2.lineTo(p[0] * w * 0.86, p[1] * d * 0.84 - d * 0.03) : sh2.moveTo(p[0] * w * 0.86, p[1] * d * 0.84 - d * 0.03))); sh2.closePath();
    const g2 = new T.ExtrudeGeometry(sh2, { depth: 0.07, bevelEnabled: false }); g2.rotateX(-PI / 2); B.geo('die', g2, 0, -h / 2 + t + 0.1, 0);
    const y0 = -h / 2 + t + 0.17, kinds = ['and', 'or', 'xor', 'not'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const wr = 1 - r * 0.2, x = (c - 1.5) * w * 0.15 * wr; B.gate(kinds[(r + c) % 4], x, y0, d * (-0.08 + r * 0.2), w * 0.11 * wr, d * 0.1, 0.1, 0); B.wire('cu', [[x - w * 0.07 * wr, d * (-0.08 + r * 0.2)], [x - w * 0.09 * wr, d * (-0.08 + r * 0.2)]], 0.04, y0 + 0.03, 0.03); }
    B.wire('cu', [[-w * 0.3, -d / 2 - 0.9], [-w * 0.3, -d * 0.18]], 0.12, y0 + 0.02, 0.06); B.wire('cu', [[w * 0.3, -d / 2 - 0.9], [w * 0.3, -d * 0.18]], 0.12, y0 + 0.02, 0.06); /* operand buses A and B */
    B.box('au', -w * 0.3, y0 + 0.02, -d / 2 - 0.95, 0.26, 0.05, 0.16); B.box('au', w * 0.3, y0 + 0.02, -d / 2 - 0.95, 0.26, 0.05, 0.16);
    B.wire('cu', [[0, -d * 0.2], [0, -d * 0.08]], 0.07, y0 + 0.02, 0.05); B.box('red', 0, y0 + 0.03, -d * 0.24, 0.2, 0.08, 0.14); /* opcode (control) input at the notch */
    B.wire('cu', [[0, d * 0.4], [0, d / 2 + 0.9]], 0.14, y0 + 0.02, 0.06); B.box('au', 0, y0 + 0.02, d / 2 + 0.95, 0.3, 0.05, 0.16); /* result bus */
    B.wire('cu', [[w * 0.3, d * 0.2], [w * 0.5 + 0.7, d * 0.2]], 0.06, y0 + 0.02, 0.05); B.box('led', w * 0.5 + 0.75, y0 + 0.03, d * 0.2, 0.2, 0.08, 0.2); /* flag output */
    for (let i = 0; i < 6; i++) via(B, (i - 2.5) * w * 0.11, y0 + 0.04, d * 0.34, 0.09);
    return B.build();
  };

  /* ---------- adder: ripple chain of four full-adder cells (2 × XOR, 2 × AND, 1 × OR each) with a carry wire and arrows ---------- */
  PM.adder = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), y0 = board(B, w, h, d, h * 0.3, 0.14), n = 4, pit = (w * 0.9) / n, x0 = -w * 0.45 + pit / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + pit * i; B.box('baseL', x, y0 + 0.02, 0, pit * 0.9, 0.04, d * 0.78);
      const G = (k, gx, gz, along, across) => B.gate(k, gx, y0 + 0.04, gz, along, across, 0.14, -PI / 2); /* signal flows toward +z (sum output) */
      G('xor', x - pit * 0.2, -d * 0.2, d * 0.22, pit * 0.3); G('xor', x + pit * 0.22, -d * 0.2, d * 0.22, pit * 0.3);
      G('and', x - pit * 0.2, d * 0.12, d * 0.22, pit * 0.3); G('and', x + pit * 0.22, d * 0.12, d * 0.22, pit * 0.3); G('or', x, d * 0.32, d * 0.18, pit * 0.3);
      B.wire('cu', [[x - pit * 0.36, -d / 2 + 0.06], [x - pit * 0.36, -d * 0.2], [x - pit * 0.34, -d * 0.2]], 0.045, y0 + 0.05, 0.03); B.wire('cu', [[x + pit * 0.06, -d / 2 + 0.06], [x + pit * 0.06, -d * 0.28], [x + pit * 0.06, -d * 0.2]], 0.045, y0 + 0.05, 0.03);
      B.wire('cu', [[x + pit * 0.38, -d * 0.2], [x + pit * 0.38, d / 2 - 0.06]], 0.05, y0 + 0.05, 0.03); /* sum out */
      B.box('au', x - pit * 0.36, y0 + 0.03, -d / 2 + 0.06, 0.1, 0.04, 0.1); B.box('au', x + pit * 0.06, y0 + 0.03, -d / 2 + 0.06, 0.1, 0.04, 0.1); B.box('au', x + pit * 0.38, y0 + 0.03, d / 2 - 0.06, 0.1, 0.04, 0.1);
      via(B, x - pit * 0.2, y0 + 0.06, -d * 0.06, 0.07); via(B, x + pit * 0.22, y0 + 0.06, -d * 0.06, 0.07);
    }
    B.wire('xor', [[x0 + pit * (n - 1) + pit * 0.45, d * 0.32], [x0 - pit * 0.45, d * 0.32]], 0.07, y0 + 0.09, 0.05); /* carry chain */
    for (let i = 0; i < n - 1; i++) { const x = x0 + pit * i + pit * 0.5; B.add('not', gateGeo(T, 'not'), x, y0 + 0.07, d * 0.32, pit * 0.18, 0.08, d * 0.1, PI); }
    return B.build();
  };

  /* ---------- inverters: a bank of NOT gates (triangle + bubble), one per bit ---------- */
  PM.inv = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), y0 = board(B, w, h, d, h * 0.3, 0.14), cols = 4, rows = 2, px = (w * 0.86) / cols, pz = (d * 0.7) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = -w * 0.43 + px * (c + 0.5), z = -d * 0.18 + pz * r + (rows === 2 ? 0 : 0);
      B.gate('not', x, y0 + 0.02, z, px * 0.62, pz * 0.55, 0.16);
      B.wire('cu', [[x - px * 0.46, z], [x - px * 0.3, z]], 0.05, y0 + 0.04, 0.03); B.wire('cu', [[x + px * 0.32, z], [x + px * 0.46, z]], 0.05, y0 + 0.04, 0.03);
      via(B, x - px * 0.46, y0 + 0.05, z, 0.08); via(B, x + px * 0.46, y0 + 0.05, z, 0.08);
    }
    B.box('cu', -w * 0.46, y0 + 0.03, d * 0.05, 0.07, 0.04, d * 0.72); B.box('cu', w * 0.46, y0 + 0.03, d * 0.05, 0.07, 0.04, d * 0.72);
    B.box('au', -w * 0.48, y0 + 0.03, -d * 0.36, 0.12, 0.05, 0.3); B.box('au', w * 0.48, y0 + 0.03, -d * 0.36, 0.12, 0.05, 0.3);
    return B.build();
  };

  /* ---------- logic unit: a matrix of AND / OR / XOR gates, one row per operation, with a result multiplexer bar ---------- */
  PM.logic = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), y0 = board(B, w, h, d, h * 0.3, 0.14), kinds = ['and', 'or', 'xor'], cols = 4, px = (w * 0.74) / cols, pz = (d * 0.8) / 3;
    for (let r = 0; r < 3; r++) {
      const z = -d * 0.34 + pz * (r + 0.5) - pz * 0.15;
      for (let c = 0; c < cols; c++) { const x = -w * 0.46 + px * (c + 0.5); B.gate(kinds[r], x, y0 + 0.02, z, px * 0.62, pz * 0.55, 0.15); B.wire('cu', [[x - px * 0.45, z], [x - px * 0.3, z]], 0.04, y0 + 0.04, 0.03); B.wire('cu', [[x + px * 0.3, z], [x + px * 0.42, z], [x + px * 0.42, d * 0.36]], 0.04, y0 + 0.04, 0.03); }
      B.box(kinds[r], w * 0.43, y0 + 0.07, z, w * 0.08, 0.12, pz * 0.5); B.wire('cu', [[w * 0.3, z], [w * 0.39, z]], 0.05, y0 + 0.04, 0.03);
    }
    B.box('black', -w * 0.06, y0 + 0.07, d * 0.38, w * 0.78, 0.12, d * 0.12); B.pads('au', 5, -w * 0.4, w * 0.28, d * 0.38, 0.06, 0.1, y0 + 0.14, 0.03);
    return B.build();
  };

  /* ---------- integer unit: bit-slice datapath — 8 columns × rows of cells (add / logic / shift), a power grid of metal lines, edge pads ---------- */
  PM.int = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), y0 = board(B, w, h, d, h * 0.3, 0.16), cols = 8, rows = 4, px = (w * 0.84) / cols, pz = (d * 0.7) / rows;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { const x = -w * 0.42 + px * (c + 0.5), z = -d * 0.35 + pz * (r + 0.5) + d * 0.02; B.box(['and', 'or', 'xor', 'not'][r], x, y0 + 0.07, z, px * 0.8, 0.14, pz * 0.78); B.box('black', x, y0 + 0.15, z, px * 0.45, 0.02, pz * 0.4); }
    for (let c = 0; c <= cols; c++) B.box('cu', -w * 0.42 + px * c, y0 + 0.17, 0, 0.035, 0.03, d * 0.82);
    for (let r = 0; r <= rows; r++) B.box('cu', 0, y0 + 0.19, -d * 0.35 + pz * r + d * 0.02, w * 0.86, 0.03, 0.035);
    edgePads(B, w, d, y0 + 0.01, cols, 'both');
    return B.build();
  };

  /* ---------- floating-point unit: exponent slices + a diagonal multiplier array + normaliser ---------- */
  PM.fpu = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), y0 = board(B, w, h, d, h * 0.3, 0.16), n = 6, px = (w * 0.5) / n, pz = (d * 0.7) / n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const x = -w * 0.04 + px * (c + 0.5) - w * 0.0, z = -d * 0.35 + pz * (r + 0.5) + d * 0.02; B.box((c + r) % 3 === 0 ? 'xor' : (c + r) % 3 === 1 ? 'and' : 'or', x + w * 0.0, y0 + 0.07, z, px * 0.74, 0.12, pz * 0.74); if (c + r === n - 1) B.box('cu', x, y0 + 0.14, z, px * 0.5, 0.02, pz * 0.18); }
    for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) B.box('baseL', -w * 0.4 + c * px * 0.9, y0 + 0.06, -d * 0.28 + r * pz * 1.0, px * 0.75, 0.1, pz * 0.8); /* exponent block */
    B.box('black', w * 0.38, y0 + 0.1, 0, w * 0.18, 0.2, d * 0.6); for (let r = 0; r < 5; r++) B.box('au', w * 0.38, y0 + 0.21, -d * 0.24 + r * d * 0.12, w * 0.13, 0.02, 0.04); /* normaliser */
    B.wire('cu', [[-w * 0.4, d * 0.4], [w * 0.38, d * 0.4]], 0.05, y0 + 0.02, 0.03); edgePads(B, w, d, y0 + 0.01, 8, 'both');
    return B.build();
  };

  /* ---------- registers ---------- */
  const reg = (bits, opts) => (T, o) => { const B = Builder(T, o.color); register(B, o.w, o.h, o.d, Object.assign({ bits }, opts || {})); return B.build(); };
  PM.acc = reg(8); PM.aux = reg(8); PM.sr = reg(8, { flags: 4 }); PM.ir = reg(8); PM.pc = reg(8, { counter: true }); PM.mar = reg(8); PM.mbr = reg(8); PM.b = reg(8);

  /* ---------- control unit: microcode ROM array + decoder fan + ring sequencer + clock pad ---------- */
  PM.cu = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), y0 = board(B, w, h, d, h * 0.3, 0.16), cols = 10, rows = 5, px = (w * 0.5) / cols, pz = (d * 0.62) / rows;
    B.box('black', -w * 0.2, y0 + 0.04, -d * 0.02, w * 0.54, 0.08, d * 0.68);
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { const on = rnd(c * 7 + r * 3 + 1) > 0.5; B.box(on ? 'si' : 'die', -w * 0.43 + px * (c + 0.5), y0 + 0.095, -d * 0.31 + pz * (r + 0.5) + d * 0.01, px * 0.7, 0.03, pz * 0.7); if (on) B.cyl('au', -w * 0.43 + px * (c + 0.5), y0 + 0.12, -d * 0.31 + pz * (r + 0.5) + d * 0.01, px * 0.28, 0.02); }
    const fx = w * 0.18; B.gate('and', fx, y0 + 0.03, 0, w * 0.14, d * 0.12, 0.12);
    for (let i = 0; i < 6; i++) { const z = -d * 0.32 + i * d * 0.128; B.wire('cu', [[fx + w * 0.07, 0], [w * 0.28, 0], [w * 0.28, z], [w * 0.44, z]], 0.04, y0 + 0.03, 0.03); B.box('au', w * 0.46, y0 + 0.03, z, 0.1, 0.04, 0.1); B.box('red', w * 0.4, y0 + 0.06, z, 0.12, 0.05, 0.1); }
    B.wire('cu', [[w * 0.06, -d * 0.02], [fx - w * 0.07, 0]], 0.05, y0 + 0.03, 0.03);
    const rx = -w * 0.34, rz = d * 0.38; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; B.box('baseL', rx + Math.cos(a) * d * 0.12, y0 + 0.07, rz + Math.sin(a) * d * 0.12, 0.2, 0.1, 0.16); }
    B.cyl('au', rx, y0 + 0.07, rz, 0.16, 0.12); B.box('red', w * 0.1, y0 + 0.07, d * 0.4, 0.3, 0.1, 0.2); /* clock input */
    edgePads(B, w, d, y0 + 0.01, 8, 'back');
    return B.build();
  };

  /* ---------- instruction decoder: inputs + inverted inputs fan out through AND gates (a 3→8 decoder) ---------- */
  PM.dec = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), y0 = board(B, w, h, d, h * 0.3, 0.16), n = 8, pz = (d * 0.84) / n;
    for (let i = 0; i < 3; i++) { const x = -w * 0.44 + i * w * 0.08; B.box('cu', x, y0 + 0.03, 0, 0.05, 0.04, d * 0.84); B.box('au', x, y0 + 0.03, -d / 2 + 0.05, 0.12, 0.04, 0.1); }
    for (let i = 0; i < 3; i++) { const x = -w * 0.2 + i * w * 0.06; B.box('not', x, y0 + 0.03, 0, 0.045, 0.04, d * 0.84); B.gate('not', x, y0 + 0.04, -d * 0.43, w * 0.05, d * 0.06, 0.1, PI / 2); }
    for (let i = 0; i < n; i++) { const z = -d * 0.42 + pz * (i + 0.5); B.gate('and', w * 0.12, y0 + 0.02, z, w * 0.24, pz * 0.62, 0.14); B.wire('cu', [[-w * 0.44, z], [w * 0.0, z]], 0.03, y0 + 0.045, 0.02); B.wire('cu', [[w * 0.24, z], [w * 0.46, z]], 0.04, y0 + 0.04, 0.03); B.box('au', w * 0.47, y0 + 0.03, z, 0.1, 0.04, 0.1); B.box('red', w * 0.36, y0 + 0.06, z, 0.1, 0.05, 0.08); }
    return B.build();
  };

  /* ---------- execution circuit: a ring sequencer of flip-flop stages around a clock hub with control spokes ---------- */
  PM.exe = (T, o) => {
    const { w, h, d } = o, B = Builder(T, o.color), y0 = board(B, w, h, d, h * 0.3, 0.16), R = Math.min(w, d) * 0.26, n = 8;
    B.cyl('steel', 0, y0 + 0.07, 0, R * 0.5, 0.14); B.cyl('au', 0, y0 + 0.16, 0, R * 0.22, 0.04);
    for (let i = 0; i < n; i++) {
      const a = i / n * PI * 2, x = Math.cos(a) * R * 1.35, z = Math.sin(a) * R * 1.35; B.add('baseL', gateGeo(T, 'and'), x, y0 + 0.02, z, w * 0.14, 0.13, d * 0.13, -a + PI / 2);
      B.seg('cu', Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3, Math.cos(a) * R * 1.0, Math.sin(a) * R * 1.0, 0.035, y0 + 0.04, 0.025);
      const a2 = a + PI / n; B.cyl('cu', Math.cos(a2) * R * 1.35, y0 + 0.03, Math.sin(a2) * R * 1.35, 0.1, 0.05);
      const ox = Math.cos(a) * w * 0.47, oz = Math.sin(a) * d * 0.47; B.seg('cu', x, z, Math.abs(ox) > 0.001 ? ox : x, Math.abs(oz) > 0.001 ? oz : z, 0.035, y0 + 0.03, 0.025); B.box('au', ox, y0 + 0.03, oz, 0.1, 0.04, 0.1); B.box('red', x * 1.0, y0 + 0.13, z * 1.0, 0.07, 0.04, 0.07);
    }
    return B.build();
  };

  /* ---------- main memory (RAM module): PCB, 8 DRAM chips, gold contact fingers, SPD chip, capacitors ---------- */
  PM.mem = PM.ram = (T, o) => {
    const { w, h, d } = o, B = Builder(T, '#1e7a4c'), alongZ = d >= w, L = Math.max(w, d), W = Math.min(w, d), t = Math.min(h * 0.28, W * 0.3);
    const grp = new T.Group(), inner = Builder(T, '#1e7a4c');
    inner.slab('pcb', L, W, t, 0.1, 0, -h / 2, 0); const y0 = -h / 2 + t;
    for (let i = 0; i < 8; i++) { const x = -L * 0.38 + i * L * 0.105 + (i > 3 ? L * 0.06 : 0); inner.box('black', x, y0 + h * 0.18, W * 0.02, L * 0.082, h * 0.36, W * 0.52); inner.box('steel', x - L * 0.03, y0 + h * 0.36, -W * 0.18, L * 0.012, 0.01, W * 0.04); inner.box('white', x + L * 0.02, y0 + h * 0.37, W * 0.2, L * 0.03, 0.01, W * 0.06); }
    inner.box('black', L * 0.38, y0 + h * 0.1, 0, L * 0.05, h * 0.2, W * 0.2); for (let i = 0; i < 6; i++) inner.box('baseL', -L * 0.4 + i * L * 0.06, y0 + h * 0.06, W * 0.38, L * 0.016, h * 0.12, W * 0.07);
    for (let i = 0; i < 24; i++) inner.box('au', -L * 0.46 + i * L * 0.04, y0 + 0.005, -W / 2 + W * 0.08, L * 0.022, 0.015, W * 0.14);
    inner.box('die', L * 0.04, y0 + 0.004, -W * 0.16, L * 0.012, 0.015, W * 0.07);
    const m = inner.build(); if (alongZ) m.rotation.y = PI / 2; grp.add(m); return grp;
  };

  /* ---------- CPU package (cpu_computer level): green substrate, metal heat spreader with engraved bevel, corner SMD capacitors, orientation triangle ---------- */
  PM.cpu = (T, o) => {
    const { w, h, d } = o, B = Builder(T, '#1e7a4c'); const s = Math.min(w, d);
    B.slab('pcb', w, d, h * 0.3, 0.2, 0, -h / 2, 0); B.slab('steel', s * 0.66, s * 0.66, h * 0.55, 0.22, 0, -h / 2 + h * 0.3, 0); B.slab('baseL', s * 0.5, s * 0.5, 0.04, 0.2, 0, h / 2 - 0.0, 0);
    for (let i = 0; i < 10; i++) { const a = -s * 0.28 + i * s * 0.062; B.box('black', a, -h / 2 + h * 0.34, -d * 0.43, 0.14, 0.1, 0.08); B.box('black', a, -h / 2 + h * 0.34, d * 0.43, 0.14, 0.1, 0.08); B.box('black', -w * 0.43, -h / 2 + h * 0.34, a, 0.08, 0.1, 0.14); B.box('black', w * 0.43, -h / 2 + h * 0.34, a, 0.08, 0.1, 0.14); }
    B.gate('and', -w * 0.4, -h / 2 + h * 0.3, -d * 0.4, 0.2, 0.2, 0.04, PI / 2);
    return B.build();
  };
  /* ---------- secondary memory (storage drive): metal case, label, mounting holes, SATA connector fingers ---------- */
  PM.sec = (T, o) => {
    const { w, h, d } = o, B = Builder(T, '#a9b0b7'); B.slab('steel', w, d, h, 0.18, 0, -h / 2, 0); B.slab('white', w * 0.7, d * 0.5, 0.03, 0.1, 0, h / 2 + 0.01, -d * 0.1);
    B.box('blue', -w * 0.15, h / 2 + 0.05, -d * 0.1, w * 0.2, 0.02, d * 0.36); for (let i = 0; i < 4; i++) B.cyl('black', (i % 2 ? 1 : -1) * w * 0.42, h / 2 + 0.03, (i < 2 ? -1 : 1) * d * 0.4, 0.2, 0.05);
    B.box('black', 0, -h * 0.1, d / 2 + 0.05, w * 0.7, h * 0.4, 0.14); for (let i = 0; i < 15; i++) B.box('au', -w * 0.31 + i * w * 0.044, -h * 0.1, d / 2 + 0.13, w * 0.022, h * 0.3, 0.03);
    return B.build();
  };
  /* ---------- I/O unit: port panel with USB (black + blue tongue), RJ45, audio jacks and a power connector ---------- */
  PM.io = (T, o) => {
    const { w, h, d } = o, B = Builder(T, '#c9a227'); B.slab('steel', w, d, h * 0.4, 0.14, 0, -h / 2, 0);
    for (let i = 0; i < 2; i++) { const z = -d * 0.3 + i * d * 0.26; B.box('black', 0, -h * 0.1, z, w * 0.5, h * 0.4, d * 0.2); B.box('blue', w * 0.02, -h * 0.1, z, w * 0.36, h * 0.12, d * 0.12); }
    B.box('steel', 0, -h * 0.06, d * 0.3, w * 0.55, h * 0.5, d * 0.3); B.box('black', w * 0.02, -h * 0.06, d * 0.3, w * 0.42, h * 0.28, d * 0.22); for (let i = 0; i < 8; i++) B.box('au', w * 0.05, -h * 0.14, d * 0.2 + i * d * 0.026, w * 0.2, 0.015, d * 0.012);
    for (let i = 0; i < 3; i++) B.cyl(['not', 'or', 'and'][i], -w * 0.3, -h * 0.05, -d * 0.36 + i * d * 0.2, d * 0.14, h * 0.3);
    return B.build();
  };
  /* ---------- buses: each straight run is a bundle of parallel copper traces over a dark channel ---------- */
  PM.buses = (T, o) => {
    const B = Builder(T, '#e67e22'); const segs = (o.part && o.part.boxes) || [];
    segs.forEach((b) => { const along = b.s[0] >= b.s[2]; const L0 = along ? b.s[0] : b.s[2], W0 = along ? b.s[2] : b.s[0], n = 6;
      B.box('black', b.p[0], b.p[1], b.p[2], b.s[0], 0.08, b.s[2]);
      for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * (Math.max(W0, 0.5) * 0.85 / n); if (along) B.box(i % 2 ? 'cu' : 'not', b.p[0], b.p[1] + 0.08, b.p[2] + off, L0, 0.07, 0.045); else B.box(i % 2 ? 'cu' : 'not', b.p[0] + off, b.p[1] + 0.08, b.p[2], 0.045, 0.07, L0); } });
    const grp = B.build(); grp.userData.absolute = true; return grp;
  };
})(typeof window !== 'undefined' ? window : globalThis);
