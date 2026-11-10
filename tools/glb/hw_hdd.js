/* 3.5" hard disk drive. cm.  Two variants share one builder:
     hdd       – assembled drive (cover on) – used inside the system-unit case
     hdd_open  – the same drive with the cover taken off and laid beside it – used by the HDD lab so the inside is visible
   Separate selectable parts: hdd_cover, hdd_magnet (voice-coil magnet), hdd_arm (actuator E-block + coil + flex cable),
   hdd_head (head gimbal assemblies: suspension + slider), hdd_platters, hdd_spindle (motor), hdd_pcb (controller board), hdd_base.
   Materials are authored with baked texture detail (brushed steel, cast aluminium, mirror platters) because the viewer clamps metalness. */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  const LX = 14.7, WZ = 10.2, WALL_H = 2.3;
  const rr = (w, h, r) => { const s = new T.Shape(); const x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false); return s; };
  
  /* v15: ExtrudeGeometry's UVs are the raw shape coordinates (cm), so a 0..1 texture only covered one corner square and clamped elsewhere
     (the light "cross" on the platters). Re-map them to the shape's own extent so every baked texture covers its face once. */
  const fitUV = (geo, sx, sy) => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / sx + 0.5, p.getY(i) / sy + 0.5); uv.needsUpdate = true; return geo; };
  /* flat rounded-rectangle slab in the XZ plane (y up), thickness th starting at y0 ; optional rounded hole */
  const slab = (w, h, r, th, y0, hole, mat) => { const s = rr(w, h, r); if (hole) { s.holes.push(new T.Path(rr(hole[0], hole[1], hole[2]).getPoints(10).reverse())); } const geo = fitUV(new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 10 }), w, h); geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0); return new T.Mesh(geo, mat); };
  const ring = (ro, ri, th, mat, seg = 72) => { const s = new T.Shape(); s.absarc(0, 0, ro, 0, Math.PI * 2, false); const h = new T.Path(); h.absarc(0, 0, ri, 0, Math.PI * 2, true); s.holes.push(h); const g2 = fitUV(new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: seg }), 2 * ro, 2 * ro); g2.rotateX(-Math.PI / 2); return new T.Mesh(g2, mat); };
  /* ---------- baked textures ---------- */
  const castTex = (base, seed, w = 512) => HW.tex(w, w, (c, W, H) => {
    const R = HW.rng(seed); c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) { const v = R(); c.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.03 + R() * 0.06})` : `rgba(0,0,0,${0.04 + R() * 0.07})`; c.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2); }
  });
  /* v15: ONE neutral brushed texture shared by every brushed part (tinted by the material colour) — a smaller GLB for phones */
  let _br = null; const brushedMat = (base, o) => { if (!_br) _br = brushedRaw('#d8d8d8', 12); return HW.mat.std(Object.assign({ color: new T.Color(base).multiplyScalar(1.18), map: _br }, o)); };
  const brushedRaw = (base, seed) => HW.tex(1024, 1024, (c, W, H) => {
    const R = HW.rng(seed); c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { c.strokeStyle = `rgba(${R() > .5 ? 255 : 0},${R() > .5 ? 255 : 0},${R() > .5 ? 255 : 0},${0.025 + R() * 0.05})`; c.lineWidth = 1; const y = R() * H; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y + (R() - .5) * 2); c.stroke(); }
    const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(.5, 'rgba(0,0,0,.06)'); gr.addColorStop(1, 'rgba(255,255,255,.08)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  });
  /* mirror-polished platter: conic highlights (a baked reflection), servo wedge hints, inner landing zone, data-zone rings */
  const platterTex = (top) => HW.tex(1024, 1024, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    const R = HW.rng(top ? 21 : 22);
    c.fillStyle = '#6f7680'; c.fillRect(0, 0, w, h);
    if (c.createConicGradient) {
      const gr = c.createConicGradient(top ? 0.6 : 2.2, cx, cy);
      /* v15: a smooth two-lobe anisotropic reflection (how a polished platter really looks), not hard spokes */
      const stops = 48; for (let i = 0; i <= stops; i++) { const th = (i / stops) * Math.PI * 2; const L = 118 + 62 * Math.pow(Math.max(0, Math.cos(2 * th)), 3) + 14 * Math.cos(th); gr.addColorStop(i / stops, `rgb(${L | 0},${(L + 4) | 0},${(L + 10) | 0})`); }
      c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, w * 0.5, 0, 7); c.fill();
    }
    for (let r = 120; r < 500; r += 2) { c.strokeStyle = `rgba(${R() > .5 ? 255 : 20},${R() > .5 ? 255 : 20},${R() > .5 ? 255 : 30},${0.02 + R() * 0.035})`; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); }
    /* slightly darker magnetic data band + very faint servo wedges */
    c.fillStyle = 'rgba(40,52,70,.14)'; c.beginPath(); c.arc(cx, cy, 470, 0, 7); c.arc(cx, cy, 175, 0, 7, true); c.fill('evenodd');
    c.strokeStyle = 'rgba(0,0,0,.035)'; c.lineWidth = 1; for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * 185, cy + Math.sin(a) * 185); c.lineTo(cx + Math.cos(a) * 465, cy + Math.sin(a) * 465); c.stroke(); }
    /* landing zone (lighter), hub edge */
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 170, 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy, 478, 0, 7); c.stroke();
  });
  let _pl = null; const platterShared = () => (_pl = _pl || platterTex(true));
  /* voice-coil copper winding */
  const coilTex = () => HW.tex(256, 256, (c, w, h) => { c.fillStyle = '#a2551f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = i % 2 ? 'rgba(255,190,110,.55)' : 'rgba(60,20,0,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, i * 3.7); c.lineTo(w, i * 3.7); c.stroke(); } });
  const labelTex = () => HW.tex(1024, 640, (c, w, h) => {
    c.fillStyle = '#929aa2'; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#10243f'; c.fillRect(0, 0, w, 96); c.fillStyle = '#e9b949'; c.fillRect(0, 96, w, 10);
    c.fillStyle = '#fff'; c.font = 'bold 58px sans-serif'; c.fillText('EDU-DISK', 34, 68); c.font = '34px sans-serif'; c.fillText('3.5" SATA  •  7200 RPM', 440, 64);
    c.fillStyle = '#16181c'; c.font = '40px monospace'; c.fillText('MODEL   ED-1000-LAB', 34, 180); c.fillText('CAP     1 TB', 34, 238); c.fillText('S/N     LAB-HDD-0001', 34, 296); c.fillText('DC  +5V 0.55A   +12V 0.60A', 34, 354);
    for (let i = 0; i < 100; i++) { c.fillRect(540 + i * 4, 420, 1 + (i % 3), 110); }
    c.font = '28px sans-serif'; c.fillText('Educational model - do not open a real drive', 34, 604);
  });
  /* ---------- builder ---------- */
  function build(open) {
    const root = new T.Group(); root.name = open ? 'hdd_open' : 'hdd'; const R = HW.rng(8);
    const castM = HW.mat.std({ color: 0xffffff, map: castTex('#4f555d', 5), metalness: 0.5, roughness: 0.62 });
    const machinedM = HW.mat.std({ color: 0xffffff, map: castTex('#666c75', 6), metalness: 0.6, roughness: 0.5 });
    const rubberM = HW.mat.std({ color: 0x1b1c1e, roughness: 0.85, metalness: 0 });
    const boltM = HW.mat.steel(0x4a4f56, 0.45);
    const cx = -2.1;                                    /* spindle axis (x), z = 0 */
    const PY0 = 0.95, PY1 = 1.70;                       /* platter heights */
    const px = 3.9, pz = 2.9;                           /* actuator pivot */
    const th = Math.atan2(pz, cx - px);                 /* rotation.y aligning local +x with pivot→spindle */
    const reach = 3.8;                                 /* pivot → head along the arm */
    const frame = (y0) => { const f = new T.Group(); f.position.set(px, y0 || 0, pz); f.rotation.y = th; return f; };

    /* ===== base casting ===== */
    const baseK = [];
    baseK.push(slab(LX, WZ, 0.7, 0.35, 0, null, machinedM));                                   /* floor */
    baseK.push(slab(LX, WZ, 0.7, WALL_H - 0.35, 0.35, [LX - 0.6, WZ - 0.6, 0.45], castM));       /* walls with rounded cavity */
    baseK.push((() => { const m = slab(LX - 0.3, WZ - 0.3, 0.6, 0.08, WALL_H, [LX - 0.45, WZ - 0.45, 0.4], rubberM); return m; })()); /* gasket seat */
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => { const b = new T.Mesh(new T.CylinderGeometry(0.42, 0.5, WALL_H - 0.3, 20), castM); b.position.set(sx * (LX / 2 - 0.55), 0.35 + (WALL_H - 0.35) / 2, sz * (WZ / 2 - 0.55)); baseK.push(b); const h = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.05, 14), boltM); h.position.set(sx * (LX / 2 - 0.55), WALL_H + 0.02, sz * (WZ / 2 - 0.55)); baseK.push(h); });
    /* side mounting screw bosses (3.5" standard threaded holes, shown as dark bolts) */
    [[-4.2], [2.6]].forEach(([x]) => [-1, 1].forEach((s) => { const b = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.12, 14), boltM); b.rotation.x = Math.PI / 2; b.position.set(x, 0.8, s * (WZ / 2 + 0.01)); baseK.push(b); }));
    /* breather filter + load/unload ramp (black plastic) */
    const filt = new T.Mesh(HW.rbox(0.9, 0.5, 0.9, 0.08), HW.mat.std({ color: 0x23252a, roughness: 0.7 })); filt.position.set(LX / 2 - 1.2, 0.6, -WZ / 2 + 1.2); baseK.push(filt);
    const ramp = new T.Mesh(HW.rbox(0.7, 0.34, 0.5, 0.05), HW.mat.std({ color: 0x15161a, roughness: 0.7 })); ramp.position.set(cx + Math.cos(0.5) * 4.9 - 0.3, 1.32, Math.sin(0.5) * 4.9 + 0.1); ramp.rotation.y = -0.5; ramp.position.x = cx + 4.55; ramp.position.z = 2.65; baseK.push(ramp);
    /* stator ring of the spindle motor stands on the floor (belongs to the base) */
    const base = HW.part('hdd_base', baseK, { explode: [0, 0, 0], order: 6 });

    /* ===== spindle motor ===== */
    const spK = [];
    const stator = ring(1.9, 1.35, 0.32, HW.mat.std({ color: 0x23262b, roughness: 0.55 })); stator.position.set(cx, 0.35, 0); spK.push(stator);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const c = new T.Mesh(new T.BoxGeometry(0.55, 0.26, 0.3), HW.mat.copper()); c.position.set(cx + Math.cos(a) * 1.6, 0.52, Math.sin(a) * 1.6); c.rotation.y = -a; spK.push(c); }
    const hubDrum = new T.Mesh(new T.CylinderGeometry(1.25, 1.25, 0.55, 48), HW.mat.std({ color: 0x2b2f35, metalness: 0.5, roughness: 0.4 })); hubDrum.position.set(cx, 0.75, 0); spK.push(hubDrum);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.38, 0.38, 2.05, 28), HW.mat.alu(0x6b7078, 0.3)); shaft.position.set(cx, 1.37, 0); spK.push(shaft);
    const hubTop = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.05, 20), boltM); hubTop.position.set(cx, WALL_H - 0.05, 0); spK.push(hubTop);
    const spindle = HW.part('hdd_spindle', spK, { explode: [0, 1.4, 0], order: 4 });

    /* ===== platters (rotate about the spindle) ===== */
    const spinG = new T.Group(); spinG.name = 'rotor'; spinG.userData.spin = 1; spinG.position.set(cx, 0, 0);
    [PY0, PY1].forEach((y, k) => {
      const m = HW.mat.std({ color: 0xffffff, map: platterShared(), metalness: 0.35, roughness: 0.4 });
      const p = ring(4.75, 0.62, 0.06, m, 96); p.position.y = y - 0.03; spinG.add(p);
      const under = ring(4.74, 0.62, 0.005, HW.mat.std({ color: 0xffffff, map: platterShared(), metalness: 0.35, roughness: 0.4 }), 96); under.position.y = y - 0.035; spinG.add(under);
    });
    const spacer = ring(1.2, 0.5, (PY1 - PY0) - 0.1, HW.mat.alu(0x8f969f, 0.35)); spacer.position.y = PY0 + 0.03; spinG.add(spacer);
    const clamp = ring(1.55, 0.3, 0.12, HW.mat.steel(0x7a8088, 0.35)); clamp.position.y = PY1 + 0.03; spinG.add(clamp);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const s = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.14, 6), boltM); s.position.set(Math.cos(a) * 1.0, PY1 + 0.12, Math.sin(a) * 1.0); spinG.add(s); }
    const platters = HW.part('hdd_platters', [spinG], { explode: [0, 4.4, 0], order: 3 });

    /* ===== actuator E-block + pivot + voice coil + flex cable ===== */
    const steel = brushedMat('#8c929a', { metalness: 0.55, roughness: 0.4  });
    const fa = frame(0);
    const armY = [PY0 - 0.38, (PY0 + PY1) / 2, PY1 + 0.38];
    const pivot = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 2.0, 32), HW.mat.alu(0x7d848c, 0.35)); pivot.position.y = 1.25; fa.add(pivot);
    const pivCap = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.06, 16), boltM); pivCap.position.y = 2.27; fa.add(pivCap);
    armY.forEach((y, i) => {
      const len = 2.1;
      const a = new T.Shape(); a.moveTo(0, -0.42); a.lineTo(len * 0.72, -0.24); a.lineTo(len, -0.14); a.lineTo(len, 0.14); a.lineTo(len * 0.72, 0.24); a.lineTo(0, 0.42); a.closePath();
      [[0.1, 0, 0]].forEach(() => { const h = new T.Path(); h.absellipse(len * 0.38, 0, 0.55, 0.12, 0, Math.PI * 2, true); a.holes.push(h); });
      const geo = new T.ExtrudeGeometry(a, { depth: 0.1, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); const m = new T.Mesh(geo, steel); m.position.set(0.2, y - 0.0, 0); fa.add(m);
    });
    /* coil carrier (black over-mould) + copper winding at the tail */
    const tail = new T.Shape(); tail.moveTo(-0.3, -0.5); tail.lineTo(-2.2, -0.85); tail.lineTo(-2.2, 0.85); tail.lineTo(-0.3, 0.5); tail.closePath();
    const tg = new T.ExtrudeGeometry(tail, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }); tg.rotateX(-Math.PI / 2);
    const carrier = new T.Mesh(tg, HW.mat.std({ color: 0x1d1e22, roughness: 0.6 })); carrier.position.y = armY[1] - 0.06; fa.add(carrier);
    const wind = new T.Shape(); wind.moveTo(-0.7, -0.38); wind.lineTo(-2.0, -0.78); wind.lineTo(-2.0, 0.78); wind.lineTo(-0.7, 0.38); wind.closePath();
    const wh = new T.Path(); wh.moveTo(-1.05, -0.18); wh.lineTo(-1.7, -0.4); wh.lineTo(-1.7, 0.4); wh.lineTo(-1.05, 0.18); wh.closePath(); wind.holes.push(wh);
    const wg = new T.ExtrudeGeometry(wind, { depth: 0.9, bevelEnabled: false }); wg.rotateX(-Math.PI / 2);
    const winding = new T.Mesh(wg, HW.mat.std({ color: 0xffffff, map: coilTex(), metalness: 0.5, roughness: 0.45 })); winding.position.y = armY[1] - 0.42; fa.add(winding);
    /* flex cable: bronze/orange ribbon from the pivot to the connector pad on the base */
    const flexM = HW.mat.std({ color: 0xb87332, roughness: 0.55, metalness: 0.2 });
    const f1 = new T.Mesh(new T.BoxGeometry(0.08, 1.35, 0.9), flexM); f1.position.set(-0.4, 0.95, 0.85); fa.add(f1);
    const f2 = new T.Mesh(new T.BoxGeometry(1.2, 0.04, 0.9), flexM); f2.position.set(-0.45, 0.38, 0.85); fa.add(f2);
    const flexPad = new T.Mesh(new T.BoxGeometry(0.9, 0.08, 1.2), HW.mat.std({ color: 0x24262b, roughness: 0.6 })); flexPad.position.set(-1.1, 0.4, 0.85); fa.add(flexPad);
    const arm = HW.part('hdd_arm', [fa], { explode: [0, 3.0, 0], order: 2 });

    /* ===== head gimbal assemblies: load-beam suspension + slider with read/write element ===== */
    const fh = frame(0);
    const sus = brushedMat('#b4b9c0', { metalness: 0.4, roughness: 0.4  });
    const sliderM = HW.mat.std({ color: 0x3b3d42, roughness: 0.35, metalness: 0.3 });
    const heads = [[armY[0], PY0 - 0.2, +1], [armY[1], PY0 + 0.2, -1], [armY[1], PY1 - 0.2, +1], [armY[2], PY1 + 0.2, -1]];
    heads.forEach(([ay, hy, up]) => {
      const lb = new T.Shape(); lb.moveTo(0, -0.26); lb.lineTo(1.55, -0.08); lb.lineTo(1.55, 0.08); lb.lineTo(0, 0.26); lb.closePath();
      const lg = new T.ExtrudeGeometry(lb, { depth: 0.025, bevelEnabled: false }); lg.rotateX(-Math.PI / 2);
      const beam = new T.Mesh(lg, sus); beam.position.set(2.1, hy - up * 0.07, 0); fh.add(beam);
      /* swage link from the arm tip down/up to the beam */
      const link = new T.Mesh(new T.BoxGeometry(0.28, Math.abs(ay - hy) + 0.05, 0.3), sus); link.position.set(2.25, (ay + hy) / 2, 0); fh.add(link);
      /* rails (stiffening ribs) */
      [-1, 1].forEach((s) => { const rail = new T.Mesh(new T.BoxGeometry(1.1, 0.035, 0.03), sus); rail.position.set(2.1 + 0.55 + 0.2, hy - up * 0.1, s * 0.13); fh.add(rail); });
      const sl = new T.Mesh(HW.rbox(0.5, 0.1, 0.4, 0.02), sliderM); sl.position.set(reach - 0.1, hy - up * 0.1, 0); fh.add(sl);
      const el = new T.Mesh(new T.BoxGeometry(0.06, 0.1, 0.34), HW.mat.gold()); el.position.set(reach + 0.13, hy - up * 0.1, 0); fh.add(el);
    });
    const head = HW.part('hdd_head', [fh], { explode: [0, 3.9, 0], order: 1 });

    /* ===== voice-coil magnet assembly (plates + magnets) ===== */
    const fm = frame(0);
    const plate = new T.Shape(); plate.moveTo(-0.4, -0.6); plate.lineTo(-2.4, -0.9); plate.lineTo(-2.4, 0.9); plate.lineTo(-0.4, 0.6); plate.closePath();
    const pg = new T.ExtrudeGeometry(plate, { depth: 0.12, bevelEnabled: false }); pg.rotateX(-Math.PI / 2);
    const plateM = brushedMat('#6c727a', { metalness: 0.5, roughness: 0.42  });
    const topPl = new T.Mesh(pg, plateM); topPl.position.y = 2.04; fm.add(topPl);
    const botPl = new T.Mesh(pg, plateM); botPl.position.y = 0.35; fm.add(botPl);
    const mshape = new T.Shape(); mshape.moveTo(-0.55, -0.5); mshape.lineTo(-2.2, -0.76); mshape.lineTo(-2.2, 0.76); mshape.lineTo(-0.55, 0.5); mshape.closePath();
    const mgeo = new T.ExtrudeGeometry(mshape, { depth: 0.12, bevelEnabled: false }); mgeo.rotateX(-Math.PI / 2);
    const magM = HW.mat.std({ color: 0x35383e, roughness: 0.4, metalness: 0.4 });
    const m1 = new T.Mesh(mgeo, magM); m1.position.y = 1.92; fm.add(m1); const m2 = new T.Mesh(mgeo, magM); m2.position.y = 0.47; fm.add(m2);
    const post = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 1.78, 18), plateM); post.position.set(-2.3, 1.2, -0.78); fm.add(post);
    const post2 = post.clone(); post2.position.z = 0.78; fm.add(post2);
    const magnet = HW.part('hdd_magnet', [fm], { explode: [0, 2.2, 0], order: 0.5 });

    /* ===== cover (lifted aside in the open variant) ===== */
    const coverMat = brushedMat('#858b93', { metalness: 0.5, roughness: 0.45  });
    const cg = new T.Group();
    const cv = slab(LX - 0.2, WZ - 0.2, 0.7, 0.1, 0, null, coverMat); cg.add(cv);
    /* embossed stiffening rim + screws */
    const em = slab(LX - 1.4, WZ - 1.4, 0.5, 0.025, 0.1, [LX - 1.55, WZ - 1.55, 0.45], HW.mat.std({ color: 0x8a9098, roughness: 0.5, metalness: 0.4 })); cg.add(em);
    { const lb = new T.Mesh(new T.PlaneGeometry(8.4, 5.3), HW.mat.std({ map: labelTex(), roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 })); lb.rotation.x = -Math.PI / 2; lb.position.set(1.4, 0.13, 0.9); cg.add(lb); } /* opaque label → stored as JPEG (smaller GLB) */
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => { const s = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.07, 6), boltM); s.position.set(sx * (LX / 2 - 0.55), 0.13, sz * (WZ / 2 - 0.55)); cg.add(s); });
        /* gasket line on the underside of the cover */
    cg.add(slab(LX - 0.8, WZ - 0.8, 0.5, 0.04, -0.035, [LX - 1.0, WZ - 1.0, 0.45], rubberM));
    let coverNode = cg;
    if (open) { /* v15: the lid stands behind the drive, leaning back ~25 deg with its LABELLED outer face toward the viewer (the plain inner face
                   used to fill half the view); it no longer covers the inside */
      const hg = new T.Group(); const tilt = 65 * Math.PI / 180; hg.rotation.x = tilt; hg.position.set(0, Math.sin(tilt) * (WZ / 2) + 0.1, -WZ / 2 - 0.6 - Math.cos(tilt) * (WZ / 2)); hg.add(cg); coverNode = hg;
    } else { cg.position.set(0, WALL_H + 0.08, 0); }
    const cover = HW.part('hdd_cover', [coverNode], { explode: [0, 7.0, 0], order: 0 });

    /* ===== controller PCB (underside) ===== */
    const pcbMat = HW.mat.std({ roughness: 0.5, metalness: 0.05, map: HW.pcbTex(1024, 512, { seed: 3, n: 240, lw: 1.5, base: '#12602f', trace: '#26a05a' }) });
    const pc = new T.Mesh(HW.rbox(13.2, 0.16, 4.4, 0.04), pcbMat); pc.position.set(0.2, -0.12, -3.0);
    const chipM = HW.mat.std({ color: 0x131315, roughness: 0.5 });
    const mkc = (x, z, w, d, txt) => { const gp = new T.Group(); gp.add(new T.Mesh(HW.rbox(w, 0.12, d, 0.04), chipM)); gp.add(HW.decal(w * .86, d * .8, HW.chipTex(txt, { size: 28 }), [0, 0.065, 0], true)); gp.rotation.x = Math.PI; gp.position.set(x, -0.26, z); return gp; };
    const kids = [pc, mkc(-2.5, -3.0, 2.0, 2.0, ['EDU-CTRL', 'ARM-DSP', 'LOT2601']), mkc(1.0, -3.3, 1.5, 1.0, ['DDR-CACHE', '256MB']), mkc(3.8, -3.0, 1.1, 1.1, ['MOTOR', 'DRV'])];
    for (let i = 0; i < 40; i++) { const bx = new T.Mesh(new T.BoxGeometry(0.1, 0.05, 0.05), HW.mat.std({ color: 0x5a4030 })); bx.position.set(-5.5 + R() * 11.5, -0.23, -4.7 + R() * 3.4); kids.push(bx); }
    /* spring contacts that touch the motor / flex pads through the base */
    [-3.2, -1.4, 0.4, 2.2].forEach((x) => { const c = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.05, 12), HW.mat.gold()); c.position.set(x, -0.23, -1.0); kids.push(c); });
    const sata = new T.Group(); const sb = new T.Mesh(new T.BoxGeometry(2.4, 0.5, 0.85), HW.mat.black()); sata.add(sb); const sb2 = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.2), HW.mat.black()); sb2.position.set(-0.95, 0, 0.5); sata.add(sb2);
    const pw = new T.Mesh(new T.BoxGeometry(4.8, 0.5, 0.85), HW.mat.black()); pw.position.set(-3.7, 0, 0); sata.add(pw);
    const pins = []; const pgm = new T.BoxGeometry(0.14, 0.01, 0.62); for (let i = 0; i < 7; i++) pins.push([pgm, HW.mx(-1.0 + i * 0.28 - 0.15, 0.26, 0)]); for (let i = 0; i < 15; i++) pins.push([pgm, HW.mx(-5.7 + i * 0.28, 0.26, 0)]);
    sata.add(HW.merge(pins, HW.mat.gold())); sata.position.set(5.6, -0.32, -3.6); sata.rotation.set(Math.PI, 0, 0);
    kids.push(sata);
    const pcbP = HW.part('hdd_pcb', kids, { explode: [0, -3.0, 0], order: 5 });

    root.add(base, spindle, platters, arm, head, magnet, cover, pcbP);
    return root;
  }
  HW.builders.hdd = () => build(false);
  HW.builders.hdd_open = () => build(true);
})(typeof window !== 'undefined' ? window : globalThis);
