/* Complete system unit: ATX tower with smoked side window, motherboard (own sub-parts), CPU + cooler, 2 DIMMs, PSU, HDD, optical + floppy drives.
   Case axes: x width (board on +x wall, open side at -x), y height, z depth (front +z). cm. */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  const W = 20, H = 45, D = 45;
  /* wrap a built group in one selectable part (all meshes inside resolve to `id`) and place it with a basis/position */
  let LAYOUT = null, SHELL = false;
  const place = (id, grp, pos, basis, explode, order, src) => { const holder = new T.Group(); holder.add(grp); if (basis) holder.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(...basis)); holder.position.set(...pos); const p = HW.part(id, [holder], { explode, order }); if (SHELL) LAYOUT.push({ id, src: src || id, holder, explode, order }); return p; };
  const G = (n) => (SHELL ? new T.Group() : HW.builders[n]());
  HW.builders.system_unit = function (shell) {
    SHELL = !!shell; LAYOUT = []; const root = new T.Group(); root.name = 'system_unit';
    const E = (x, y, z) => new T.Vector3(x, y, z); const ex = E(1, 0, 0), ey = E(0, 1, 0), ez = E(0, 0, 1);
    /* powder-coated steel: a fine baked grain so large panels read as painted metal, not flat plastic */
    const grain = (base, seed) => HW.tex(512, 512, (c, w, h) => { const R = HW.rng(seed); c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 14000; i++) { c.fillStyle = R() > 0.5 ? `rgba(255,255,255,${0.025 + R() * 0.04})` : `rgba(0,0,0,${0.03 + R() * 0.05})`; c.fillRect(R() * w, R() * h, 1, 1); } }, { repeat: [3, 3] });
    const paint = HW.mat.std({ color: 0xffffff, map: grain('#3a3f47', 31), metalness: 0.45, roughness: 0.55 }), inner = HW.mat.std({ color: 0xffffff, map: grain('#25282d', 32), metalness: 0.4, roughness: 0.62 });
    /* perforated steel (real holes: alpha-tested texture) for the top exhaust and the front intake */
    const perf = (w, h, cell, col, seed) => { const t = HW.tex(w, h, (c, W, Hh) => { c.fillStyle = col; c.fillRect(0, 0, W, Hh); c.globalCompositeOperation = 'destination-out'; const r = cell * 0.36; for (let y = cell / 2, row = 0; y < Hh; y += cell * 0.866, row++) for (let x = (row % 2 ? cell : cell / 2); x < W; x += cell) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); } c.globalCompositeOperation = 'source-over'; }); return HW.mat.std({ map: t, alphaTest: 0.5, side: T.DoubleSide, metalness: 0.45, roughness: 0.5, color: 0xffffff }); };
    /* ---- case shell ---- */
    const sh = []; const wall = 0.2;
    const mk = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m || paint); b.position.set(x, y, z); sh.push(b); return b; };
    /* board tray: a plate with real cable-routing slots and a CPU back-plate cut-out (shape x = case z, shape y = case y) */
    const rr = (sh, z0, z1, y0, y1, r) => { const p = new T.Path(); p.moveTo(z0 + r, y0); p.lineTo(z1 - r, y0); p.quadraticCurveTo(z1, y0, z1, y0 + r); p.lineTo(z1, y1 - r); p.quadraticCurveTo(z1, y1, z1 - r, y1); p.lineTo(z0 + r, y1); p.quadraticCurveTo(z0, y1, z0, y1 - r); p.lineTo(z0, y0 + r); p.quadraticCurveTo(z0, y0, z0 + r, y0); sh.holes.push(p); };
    const trayS = new T.Shape(); trayS.moveTo(-D / 2, 0); trayS.lineTo(D / 2, 0); trayS.lineTo(D / 2, H); trayS.lineTo(-D / 2, H); trayS.closePath();
    rr(trayS, -14.9, -5.9, 22.0, 30.4, 0.8); rr(trayS, 11.2, 14.4, 27.5, 36.0, 0.8); rr(trayS, 11.2, 14.4, 13.0, 24.0, 0.8); rr(trayS, -7.0, 7.0, 3.6, 7.6, 0.8);
    const trayG = new T.ExtrudeGeometry(trayS, { depth: wall, bevelEnabled: false, curveSegments: 8 }); trayG.rotateY(-Math.PI / 2);
    const tray = new T.Mesh(trayG, inner); tray.position.x = W / 2; sh.push(tray);
    for (const [z, y] of [[-17, 11], [-17, 33], [8, 11], [8, 40], [-4, 40], [10, 20]]) { const so = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.5, 6), HW.mat.std({ color: 0xc9a24a, metalness: 0.9, roughness: 0.35 })); so.rotation.z = Math.PI / 2; so.position.set(W / 2 - wall - 0.25, y, z); sh.push(so); }
    mk(W, wall, D, 0, wall / 2, 0);                                /* bottom */
    /* top: solid steel with a perforated exhaust window above the PSU (real holes) */
    { const ts = new T.Shape(); ts.moveTo(-W / 2, -D / 2); ts.lineTo(W / 2, -D / 2); ts.lineTo(W / 2, D / 2); ts.lineTo(-W / 2, D / 2); ts.closePath(); const hp = new T.Path(); hp.moveTo(-7.5, -21.5); hp.lineTo(7.5, -21.5); hp.lineTo(7.5, -6); hp.lineTo(-7.5, -6); hp.closePath(); ts.holes.push(hp);
      const tg = new T.ExtrudeGeometry(ts, { depth: wall, bevelEnabled: false }); tg.rotateX(Math.PI / 2); const top = new T.Mesh(tg, paint); top.position.y = H; sh.push(top);
      const vent = new T.Mesh(new T.PlaneGeometry(15, 15.5), perf(512, 512, 26, '#2c3036')); vent.rotation.x = -Math.PI / 2; vent.position.set(0, H - wall / 2, -13.75); sh.push(vent); }
    /* right side panel (closed, behind the board tray: the cable-management space) — only the LEFT panel was removed */
    { const rp = new T.Mesh(HW.rbox(0.16, H - 0.1, D - 0.1, 0.05), paint); rp.position.set(W / 2 + 0.55, H / 2, 0); sh.push(rp);
      for (const z of [-D / 2 + 0.6, D / 2 - 0.6]) { const sp = new T.Mesh(new T.BoxGeometry(0.55, H - 0.4, 0.2), inner); sp.position.set(W / 2 + 0.27, H / 2, z); sh.push(sp); } }
    /* the open side keeps the chassis lip (folded steel edge) — it frames the view without hiding anything */
    mk(0.16, 1.1, D, -W / 2 + 0.08, H - 0.55, 0); mk(0.16, 1.1, D, -W / 2 + 0.08, 0.55, 0);
    mk(0.16, H - 2.2, 1.0, -W / 2 + 0.08, H / 2, D / 2 - 0.5); mk(0.16, H - 2.2, 1.0, -W / 2 + 0.08, H / 2, -D / 2 + 0.5);
    /* rubber grommets in the cable-routing slots of the tray */
    for (const [z, y, w2, h2] of [[-10.4, 26.2, 9.0, 8.4], [12.8, 31.75, 3.2, 8.5], [12.8, 18.5, 3.2, 11.0]]) { const gs = new T.Shape(); gs.moveTo(-w2 / 2, -h2 / 2); gs.lineTo(w2 / 2, -h2 / 2); gs.lineTo(w2 / 2, h2 / 2); gs.lineTo(-w2 / 2, h2 / 2); gs.closePath(); const gh = new T.Path(); gh.moveTo(-w2 / 2 + 0.35, 0.15 - h2 / 2 + 0.2); gh.lineTo(w2 / 2 - 0.35, -h2 / 2 + 0.35); gh.lineTo(w2 / 2 - 0.35, h2 / 2 - 0.35); gh.lineTo(-w2 / 2 + 0.35, h2 / 2 - 0.35); gh.closePath(); gs.holes.push(gh); const gg = new T.ExtrudeGeometry(gs, { depth: 0.3, bevelEnabled: false }); gg.rotateY(-Math.PI / 2); const gm = new T.Mesh(gg, HW.mat.rubber()); gm.position.set(W / 2 + 0.05, y, z); sh.push(gm); }
    /* rear wall with real openings: I/O shield, 120 mm exhaust fan, PSU, graphics-card bracket; two blanking plates under it */
    const rearS = new T.Shape(); rearS.moveTo(-W / 2, 0); rearS.lineTo(W / 2, 0); rearS.lineTo(W / 2, H); rearS.lineTo(-W / 2, H); rearS.closePath();
    const rr2 = (x0, x1, y0, y1, r) => rr(rearS, x0, x1, y0, y1, r);
    rr2(4.3, 9.8, 16.1, 35.2, 0.5); rr2(-7.2, 7.2, 36.3, 44.6, 0.5); rr2(-3.3, 9.5, 10.3, 15.7, 0.4);
    const fh = new T.Path(); fh.absarc(-2.8, 27, 5.45, 0, Math.PI * 2, true); rearS.holes.push(fh);
    const rg = new T.ExtrudeGeometry(rearS, { depth: wall, bevelEnabled: false, curveSegments: 40 });
    const rear = new T.Mesh(rg, paint); rear.position.z = -D / 2; sh.push(rear);
    /* rear fan guard: concentric wire rings + spokes over the exhaust opening */
    { const wm = HW.mat.std({ color: 0x2a2d32, metalness: 0.55, roughness: 0.45 }); [1.6, 3.0, 4.3, 5.35].forEach((r) => { const t = new T.Mesh(new T.TorusGeometry(r, 0.07, 6, 64), wm); t.position.set(-2.8, 27, -D / 2 - 0.05); sh.push(t); });
      for (let k = 0; k < 4; k++) { const sp = new T.Mesh(new T.BoxGeometry(10.7, 0.13, 0.12), wm); sp.rotation.z = Math.PI / 4 + k * Math.PI / 2 / 2; sp.position.set(-2.8, 27, -D / 2 - 0.05); sh.push(sp); } }
    /* expansion-slot thumbscrews + the PSU mounting screws on the rear */
    for (let i = 0; i < 5; i++) { const ts = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.35, 16), HW.mat.std({ color: 0xa9aeb5, metalness: 0.7, roughness: 0.35 })); ts.rotation.x = Math.PI / 2; ts.position.set(-4.4, 6.9 + i * 1.95, -D / 2 - 0.15); sh.push(ts); }
    for (const [x, y] of [[-7.4, 37.0], [7.4, 37.0], [-7.4, 43.8], [7.4, 43.8]]) { const sc = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.12, 6), HW.mat.std({ color: 0x8d939b, metalness: 0.7, roughness: 0.4 })); sc.rotation.x = Math.PI / 2; sc.position.set(x, y, -D / 2 - 0.05); sh.push(sc); }
    for (let i = 0; i < 2; i++) { const cv = new T.Mesh(new T.BoxGeometry(12.8, 1.9, 0.12), HW.mat.std({ map: HW.tex(256, 64, (c, w, h) => { c.fillStyle = '#4a4f57'; c.fillRect(0, 0, w, h); c.fillStyle = '#0d0e11'; for (let k = 0; k < 9; k++) c.fillRect(20 + k * 24, 14, 12, 36); }), metalness: 0.5, roughness: 0.5 })); cv.position.set(3.2, 6.9 + i * 1.95, -D / 2 + wall + 0.06); sh.push(cv); }
    for (const [x, z] of [[-8.2, -20], [8.2, -20], [-8.2, 20], [8.2, 20]]) { const ft = new T.Mesh(new T.CylinderGeometry(1.1, 1.3, 0.8, 20), HW.mat.rubber()); ft.position.set(x, -0.2, z); sh.push(ft); }
    /* drive shelf + rails for the SSD, above the 3.5" HDD */
    const shelf = new T.Mesh(new T.BoxGeometry(18.4, 0.18, 14.0), inner); shelf.position.set(0, 5.3, 15.0); sh.push(shelf);
    for (const z of [8.2, 21.8]) { const rl = new T.Mesh(new T.BoxGeometry(18.4, 3.4, 0.14), inner); rl.position.set(0, 3.7, z); sh.push(rl); }
    const caseP = HW.part('case', sh, { explode: [0, 0, 0], order: 10 });
    /* front bezel: moulded plastic with REAL openings for the 5.25" optical and 3.5" floppy bays (their own faces show through),
       a perforated intake in front of the two fans, and the front I/O (power + reset buttons, power/HDD LEDs, 2 USB, audio jacks) */
    const plast = HW.mat.std({ color: 0xffffff, map: grain('#1d2025', 33), metalness: 0.05, roughness: 0.5 });
    const fs = new T.Shape(); fs.moveTo(-W / 2, 0); fs.lineTo(W / 2, 0); fs.lineTo(W / 2, H); fs.lineTo(-W / 2, H); fs.closePath();
    const hole = (x0, x1, y0, y1) => { const p = new T.Path(); p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.closePath(); fs.holes.push(p); };
    hole(-7.75, 7.75, 35.25, 40.65); hole(-5.35, 5.35, 31.15, 34.65); hole(-7.6, 7.6, 7.0, 29.6);
    const fgeo = new T.ExtrudeGeometry(fs, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2, curveSegments: 6 });
    const bez = new T.Mesh(fgeo, plast); bez.position.z = D / 2;
    const frK = [bez];
    const fdecal = (w, h, tex, pos) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(pos[0], pos[1], pos[2]); return m; };
    const mesh = new T.Mesh(new T.PlaneGeometry(15.2, 22.6), perf(512, 768, 18, '#30343b')); mesh.position.set(0, 18.3, D / 2 + 0.6); frK.push(mesh);
    /* accent strip + brand plate */
    const acc = new T.Mesh(HW.rbox(0.25, 22.6, 0.12, 0.04), HW.mat.std({ color: 0x5a6270, metalness: 0.6, roughness: 0.35 })); acc.position.set(-8.6, 18.3, D / 2 + 1.12); frK.push(acc);
    frK.push(fdecal(6, 1.2, HW.tex(512, 102, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(225,230,238,.9)'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EDU-TOWER', w / 2, h / 2 + 4); }), [0, 4.2, D / 2 + 1.16]));
    /* front I/O on the top edge */
    const btn = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 0.35, 32), HW.mat.std({ color: 0x8e959e, metalness: 0.75, roughness: 0.3 })); btn.rotation.x = Math.PI / 2; btn.position.set(0, 43.0, D / 2 + 1.3); frK.push(btn);
    const btnR = new T.Mesh(new T.TorusGeometry(1.0, 0.08, 8, 40), HW.mat.std({ color: 0x0c0d10, roughness: 0.5 })); btnR.position.set(0, 43.0, D / 2 + 1.17); frK.push(btnR);
    frK.push(fdecal(1.1, 1.1, HW.tex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.strokeStyle = 'rgba(30,32,36,.9)'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(64, 68, 34, -Math.PI * 0.32, Math.PI * 1.32); c.stroke(); c.beginPath(); c.moveTo(64, 20); c.lineTo(64, 64); c.stroke(); }), [0, 43.0, D / 2 + 1.49]));
    const rst = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.25, 16), HW.mat.std({ color: 0x2d3138, roughness: 0.5 })); rst.rotation.x = Math.PI / 2; rst.position.set(2.6, 43.0, D / 2 + 1.25); frK.push(rst);
    [[-2.4, 0x3fbf5a], [-3.2, 0xd9473a]].forEach(([x, c]) => { const l = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.2, 12), HW.mat.std({ color: c, roughness: 0.3, metalness: 0 })); l.rotation.x = Math.PI / 2; l.position.set(x, 43.0, D / 2 + 1.22); frK.push(l); });
    [5.0, 6.6].forEach((x) => { const u = new T.Mesh(new T.BoxGeometry(1.3, 0.55, 0.3), HW.mat.std({ color: 0x0c0d0f, roughness: 0.5 })); u.position.set(x, 43.0, D / 2 + 1.1); frK.push(u); const tng = new T.Mesh(new T.BoxGeometry(1.05, 0.2, 0.05), HW.mat.std({ color: 0x2a62c8, roughness: 0.5 })); tng.position.set(x, 43.0, D / 2 + 1.27); frK.push(tng); });
    [-5.2, -6.6].forEach((x, k) => { const j = new T.Mesh(new T.TorusGeometry(0.26, 0.09, 8, 24), HW.mat.std({ color: k ? 0xd0587f : 0x6bb04a, roughness: 0.45 })); j.position.set(x, 43.0, D / 2 + 1.16); frK.push(j); const jh = new T.Mesh(new T.CircleGeometry(0.2, 20), HW.mat.std({ color: 0x050506, roughness: 0.8 })); jh.position.set(x, 43.0, D / 2 + 1.17); frK.push(jh); });
    const frontP = HW.part('case_front', frK, { explode: [0, 0, 14], order: 0 });
    /* v15: no side panel — the open side (-x) shows every component directly (the panel hid the inside). */
    /* ---- motherboard (basis maps board X->+z, board Y->-x, board Z->-y) ---- */
    const bBasis = [ez, ex.clone().negate(), ey.clone().negate()];
    const bx = W / 2 - wall - 0.5, bz = -D / 2 + wall + 15.5, by = 3.6 + 12.2 + 7.8;
    const mbG = G('mb'); const mbP = place('mb', mbG, [bx, by, bz], bBasis, [-8, 0, 0], 5);
    /* helper: local board coords (x,y,z) -> case coords */
    const toCase = (x, y, z) => new T.Vector3(bx - y, by - z, bz + x);
    /* CPU in socket + cooler */
    const sockTop = 0.085 + 0.56;
    const cpuG = G('cpu'); const cpuPos = toCase(-3.6, sockTop + 0.06, -2.6);
    const cpuP = place('cpu', cpuG, cpuPos.toArray(), bBasis, [-16, 0, 0], 3);
    const coolG = G('cooler'); const coolPos = toCase(-3.6, sockTop + 0.06 + 0.52, -2.6);
    const coolP = place('cooler', coolG, coolPos.toArray(), bBasis, [-26, 0, 0], 1);
    /* two RAM modules in slots 2 and 4 (basis: ram X->board z, ram Y->board x, ram Z->board y) */
    const rBasisBoard = [ez, ex, ey];
    const rb = (v) => v; const ramBasis = [ez, ex.clone().negate(), ey.clone().negate()].map((v) => v); /* board basis applied below */
    const ramHolder = (slot) => { const g1 = G('ram'); const inBoard = new T.Matrix4().makeBasis(E(0, 0, 1), E(1, 0, 0), E(0, 1, 0)); const boardToCase = new T.Matrix4().makeBasis(...bBasis); const q = new T.Quaternion().setFromRotationMatrix(boardToCase.clone().multiply(inBoard)); const h = new T.Group(); h.add(g1); h.quaternion.copy(q); const p = toCase(6.6 + slot * 1.4, 0.085 + 0.5 + 1.55 + 0.0, -3.2 + 0.0); h.position.copy(p); return h; };
    const rh = [ramHolder(1), ramHolder(3)]; if (SHELL) rh.forEach((h) => LAYOUT.push({ id: 'mem', src: 'ram', holder: h, explode: [-14, 0, 0], order: 2 }));
    const memP = HW.part('mem', rh, { explode: [-14, 0, 0], order: 2 });
    /* ---- PSU at top rear (fan side up, cables toward front) ---- */
    const psuG = G('psu'); const psuP = place('psu', psuG, [0, H - 0.2 - 8.7, -D / 2 + wall + 7.2], null, [0, 6, 0], 6);
    /* ---- storage + optical bays (front, facing +z) ---- */
    const hddG = G('hdd'); const hddP = place('hdd', hddG, [-1.5, 3.5, 8.0], [E(0, 0, 1), ey, E(-1, 0, 0)], [0, 0, 8], 4);
    const optG = G('optical'); const optP = place('optical', optG, [0, 38.3, D / 2 - 0.2], null, [-12, 3, 12], 2);
    const flopG = G('floppy'); const flopP = place('floppy', flopG, [0, 32.7, D / 2 - 0.2], null, [-12, -2, 12], 2);
    /* a part placed by an explicit matrix (needed for the mirrored graphics-card frame) */
    const placeM = (id, grp, mArr, explode, order, src) => { const holder = new T.Group(); holder.add(grp); holder.matrixAutoUpdate = false; holder.matrix.fromArray(mArr); const p = HW.part(id, [holder], { explode, order }); if (SHELL) LAYOUT.push({ id, src: src || id, holder, explode, order }); return p; };
    /* graphics card in the second x16 slot: card x -> case +z, card y -> case -y (cooler faces down), card z -> case -x (mirrored frame, det = -1) */
    const gpuP = placeM('gpu', G('gpu'), [0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, 0, 3.14, 14.8, -6.75, 1], [-10, 0, 0], 3, 'gpu');
    /* SSD on the shelf: ssd x -> case +z (connector to the rear), ssd y -> up, ssd z -> case -x */
    const ssdP = placeM('ssd', G('ssd'), [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, -3.0, 5.85, 15.3, 1], [-8, 4, 0], 4, 'ssd');
    /* three 120 mm fans: rear exhaust + two front intakes; fan axis (local y) -> case +z */
    const fanM = (x, y, z) => [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, x, y, z, 1];
    const fanHolders = [fanM(-2.8, 27, -22.3), fanM(0, 15, 17.8), fanM(0, 27.5, 17.8)].map((m) => { const h = new T.Group(); h.add(G('fan')); h.matrixAutoUpdate = false; h.matrix.fromArray(m); return h; });
    if (SHELL) fanHolders.forEach((h) => LAYOUT.push({ id: 'fans', src: 'fan', holder: h, explode: [-12, 0, 0], order: 1 }));
    const fansP = HW.part('fans', fanHolders, { explode: [-12, 0, 0], order: 1 });
    /* cables: 24-pin ATX bundle, CPU 8-pin, GPU PCIe power, SATA data (PSU front at z=-8.1) */
    const cabK = []; const sleeve = HW.mat.std({ color: 0x15171a, roughness: 0.8 }), conn = HW.mat.std({ color: 0xe9e9e1, roughness: 0.5 }), blk = HW.mat.std({ color: 0x0f0f11, roughness: 0.6 });
    const tube = (pts, r, mat) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 48, r, 10), mat || sleeve);
    cabK.push(tube([[3.2, 38.4, -8.0], [7.6, 37.0, -2.0], [9.7, 31.0, 3.6], [8.9, 26.5, 6.3], [8.6, 24.8, 6.8]], 0.85));       /* 24-pin ATX bundle */
    const c24 = new T.Mesh(HW.rbox(1.4, 1.9, 5.6, 0.06), conn); c24.position.set(8.0, 24.4, 6.8); cabK.push(c24);
    cabK.push(tube([[-1.0, 38.6, -8.0], [3.0, 40.2, -11.0], [8.2, 38.6, -11.8], [8.4, 35.8, -11.8]], 0.45));                     /* CPU 8-pin */
    const c8 = new T.Mesh(HW.rbox(1.2, 1.6, 3.0, 0.05), blk); c8.position.set(8.0, 35.5, -11.8); cabK.push(c8);
    cabK.push(tube([[-3.0, 38.2, -8.0], [-6.2, 33.0, -2.0], [-3.4, 22.0, 3.8], [-1.7, 17.4, 4.2]], 0.42));                      /* graphics-card PCIe power */
    const cg = new T.Mesh(HW.rbox(2.0, 1.2, 1.1, 0.05), blk); cg.position.set(-1.45, 16.7, 4.2); cabK.push(cg);
    cabK.push(tube([[-3.0, 6.3, 10.2], [0.5, 9.0, 8.0], [5.0, 12.0, 6.5], [8.5, 13.0, 5.4]], 0.16, HW.mat.std({ color: 0xd93a2f, roughness: 0.5 })));  /* SATA data */
    const cablesP = HW.part('case_cables', cabK, { explode: [-6, 0, 0], order: 7 });
    root.add(caseP, frontP, mbP, cpuP, coolP, memP, psuP, hddP, optP, flopP, gpuP, ssdP, fansP, cablesP);
    if (SHELL) { root.updateMatrixWorld(true); root.userData.layout = LAYOUT.map((l) => ({ id: l.id, src: l.src, matrix: l.holder.matrix.toArray(), explode: l.explode, order: l.order })); }
    return root;
  };
})(typeof window !== 'undefined' ? window : globalThis);
