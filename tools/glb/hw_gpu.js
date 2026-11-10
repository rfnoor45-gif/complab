/* Graphics card (dual-slot, two fans). Card frame (cm): x = length (I/O bracket at -15), y = thickness (PCB at 0, cooler on +y), z = card height (PCIe fingers at -z edge). */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  HW.builders.gpu = function () {
    const root = new T.Group(); root.name = 'gpu'; const PX0 = -14.6, PX1 = 14.4, PZ = 5.1, TH = 0.17, R = HW.rng(77);
    /* PCB */
    const pcbTex = HW.pcbTex(2048, 700, { seed: 21, n: 700, lw: 2, base: '#101418', trace: '#2a3440' });
    const pcb = new T.Mesh(HW.rbox(PX1 - PX0, TH, PZ * 2, 0.08), [0, 1, 2, 3, 4, 5].map((i) => i === 2 ? HW.mat.std({ map: pcbTex, roughness: 0.45, metalness: 0.1 }) : HW.mat.std({ color: 0x0c0f13, roughness: 0.5 })));
    pcb.position.set((PX0 + PX1) / 2, 0, 0); const pcbP = HW.part('gpu_pcb', [pcb], { explode: [0, 0, 0], order: 9 });
    /* GPU package + die */
    const gx = -1.2, gz = 0.0;
    const dieTex = HW.tex(256, 256, (c, w, h) => { c.fillStyle = '#39424e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#59677a'; c.lineWidth = 2; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(0, i * 16); c.lineTo(w, i * 16); c.stroke(); c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16, h); c.stroke(); } c.fillStyle = 'rgba(220,230,240,.5)'; c.font = 'bold 22px monospace'; c.fillText('GPU', 24, 40); });
    const sub = new T.Mesh(HW.rbox(4.8, 0.14, 4.8, 0.05), HW.mat.std({ color: 0x1d6a46, roughness: 0.5 })); sub.position.set(gx, TH / 2 + 0.07, gz);
    const die = new T.Mesh(new T.BoxGeometry(2.5, 0.1, 2.5), HW.mat.std({ map: dieTex, metalness: 0.5, roughness: 0.3 })); die.position.set(gx, TH / 2 + 0.19, gz);
    const dieP = HW.part('gpu_die', [sub, die], { explode: [0, 1.2, 0], order: 4 });
    /* GDDR memory chips around the die */
    const chipTx = HW.chipTex(['GDDR6', '8Gb 14G'], { size: 28 }), vm = [];
    [[-4.9, -3.1], [-4.9, -1.05], [-4.9, 1.05], [-4.9, 3.1], [2.5, -3.1], [2.5, -1.05], [2.5, 1.05], [2.5, 3.1]].forEach(([x, z]) => {
      const c = new T.Mesh(HW.rbox(1.45, 0.12, 1.45, 0.03), HW.mat.std({ color: 0x151517, roughness: 0.5 })); c.position.set(x, TH / 2 + 0.06, z); vm.push(c);
      const d = new T.Mesh(new T.PlaneGeometry(1.35, 1.35), new T.MeshStandardMaterial({ map: chipTx, transparent: true, roughness: 0.6, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.position.set(x, TH / 2 + 0.125, z); vm.push(d); });
    const vramP = HW.part('gpu_vram', vm, { explode: [0, 1.0, 0], order: 4 });
    /* power stages: chokes, MOSFETs, capacitors */
    const vk = []; const chokeM = HW.mat.std({ color: 0x23262b, roughness: 0.35, metalness: 0.6 }), capM = HW.mat.std({ color: 0xb9bec6, metalness: 0.85, roughness: 0.3 });
    for (let i = 0; i < 6; i++) { const ch = new T.Mesh(HW.rbox(1.35, 0.75, 1.35, 0.06), chokeM); ch.position.set(7.4 + i * 1.15, TH / 2 + 0.38, -3.4); vk.push(ch); const ch2 = ch.clone(); ch2.position.z = 3.4; vk.push(ch2); }
    for (let i = 0; i < 7; i++) { const mf = new T.Mesh(new T.BoxGeometry(0.7, 0.1, 0.8), HW.mat.black()); mf.position.set(7.1 + i * 1.05, TH / 2 + 0.05, -1.7); vk.push(mf); const mf2 = mf.clone(); mf2.position.z = 1.7; vk.push(mf2); }
    for (let i = 0; i < 6; i++) { const cp = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.9, 16), capM); cp.position.set(7.6 + i * 1.1, TH / 2 + 0.45, 0); vk.push(cp); }
    const vrmP = HW.part('gpu_vrm', vk, { explode: [0, 1.4, 0], order: 4 });
    /* PCIe 8-pin power socket on the top edge */
    const pw = []; const pwB = new T.Mesh(HW.rbox(4.3, 1.5, 1.15, 0.06), HW.mat.std({ color: 0x1b1c1f, roughness: 0.55 })); pwB.position.set(10.9, 0.95, 4.55); pw.push(pwB);
    for (let i = 0; i < 8; i++) { const hole = new T.Mesh(new T.BoxGeometry(0.28, 0.2, 0.55), HW.mat.std({ color: 0x050506 })); hole.position.set(9.3 + (i % 4) * 0.7 + (i > 3 ? 0.0 : 0), 1.62, 4.55 + (i > 3 ? 0.28 : -0.28)); pw.push(hole); }
    const pwP = HW.part('gpu_power', pw, { explode: [0, 0.8, 3.0], order: 5 });
    /* PCIe x16 edge fingers (gold), with the key notch */
    const fi = [], fg = new T.BoxGeometry(0.09, 0.21, 0.95); for (let k = 0; k < 52; k++) { const x = -13.9 + k * 0.173; if (x > -8.55 && x < -8.2) continue; if (x > -5.0) break; fi.push([fg, HW.mx(x, 0, -PZ - 0.35)]); }
    const pcieP = HW.part('gpu_pcie', [HW.merge(fi, HW.mat.gold())], { explode: [0, 0, -3.0], order: 5 });
    /* I/O bracket with real port openings */
    const brTex = HW.tex(512, 128, (c, w, h) => { c.fillStyle = '#b9bec6'; c.fillRect(0, 0, w, h); c.fillStyle = '#05060a'; const slot = (x, y, ww, hh) => { c.fillRect(x, y, ww, hh); }; slot(30, 26, 90, 76); slot(150, 26, 100, 76); slot(270, 26, 100, 76); slot(390, 26, 100, 76);
      c.fillStyle = '#2a2f36'; for (let i = 0; i < 8; i++) c.fillRect(8 + i * 3, 4, 1, 12); });
    const brk = new T.Mesh(new T.BoxGeometry(0.14, 4.3, 11.4), [HW.mat.steel(0xaab0b8, 0.4), HW.mat.steel(0xaab0b8, 0.4), HW.mat.steel(0xaab0b8, 0.4), HW.mat.steel(0xaab0b8, 0.4), HW.mat.std({ map: brTex, metalness: 0.7, roughness: 0.4 }), HW.mat.steel(0xaab0b8, 0.4)]);
    brk.position.set(-15.05, 1.7, 0.3); brk.rotation.y = 0; const brkM = brk;
    const portK = []; [[0.0, 'hdmi'], [1, 'dp'], [2, 'dp'], [3, 'dp']].forEach(([i, t]) => { const p = new T.Mesh(HW.rbox(0.7, 0.7, t === 'hdmi' ? 1.5 : 1.7, 0.04), HW.mat.std({ color: 0x08090b, roughness: 0.6 })); p.position.set(-14.5, 1.7, 0.3 + 4.2 - i * 2.9); portK.push(p); });
    const bracketP = HW.part('gpu_bracket', [brkM, ...portK], { explode: [-3.5, 0, 0], order: 6 });
    /* back plate (steel) with ventilation cut-outs drawn on it */
    const bpTex = HW.tex(1024, 360, (c, w, h) => { c.fillStyle = '#1b1e23'; c.fillRect(0, 0, w, h); c.fillStyle = '#0a0b0e'; for (let i = 0; i < 16; i++) c.fillRect(560 + i * 28, 40, 14, 280); c.strokeStyle = '#22d3ee'; c.lineWidth = 5; c.strokeRect(24, 24, w - 48, h - 48); c.strokeStyle = '#9aa1ab'; c.lineWidth = 8; c.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const px = 270 + Math.cos(a) * 110, py = 180 + Math.sin(a) * 110; k ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.stroke(); c.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const px = 270 + Math.cos(a) * 55, py = 180 + Math.sin(a) * 55; k ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.stroke(); });
    const bp = new T.Mesh(HW.rbox(28.6, 0.12, 10.0, 0.05), [0, 1, 2, 3, 4, 5].map((i) => i === 3 ? HW.mat.std({ map: bpTex, metalness: 0.6, roughness: 0.45 }) : HW.mat.std({ color: 0x1b1e23, metalness: 0.6, roughness: 0.5 }))); bp.position.set(-0.1, -0.42, 0);
    const bpP = HW.part('gpu_backplate', [bp], { explode: [0, -3.0, 0], order: 5 });
    /* heat sink: copper base on the die, aluminium fin stack, 5 heat pipes */
    const hk = []; const base = new T.Mesh(HW.rbox(5.6, 0.4, 5.6, 0.1), HW.mat.copper()); base.position.set(gx, 0.62, gz); hk.push(base);
    const fins = [], fgeo = new T.BoxGeometry(0.05, 2.7, 8.6); for (let i = 0; i < 70; i++) fins.push([fgeo, HW.mx(-13.3 + i * 0.382, 0.82 + 1.35, 0)]);
    hk.push(HW.merge(fins, HW.mat.alu(0xcfd4db, 0.32)));
    for (let k = 0; k < 5; k++) { const p = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 24.6, 14), HW.mat.copper()); p.rotation.z = Math.PI / 2; p.position.set(-0.5, 1.0, -3.3 + k * 1.65); hk.push(p); }
    const hsP = HW.part('gpu_heatsink', hk, { explode: [0, 2.6, 0], order: 3 });
    /* shroud: plastic top with two round fan openings, end caps, cyan accent line */
    const sh = new T.Shape(), sx0 = -14.4, sx1 = 14.2, sz = 5.3, c = 0.7;
    sh.moveTo(sx0 + c, -sz); sh.lineTo(sx1 - c, -sz); sh.quadraticCurveTo(sx1, -sz, sx1, -sz + c); sh.lineTo(sx1, sz - c); sh.quadraticCurveTo(sx1, sz, sx1 - c, sz); sh.lineTo(sx0 + c, sz); sh.quadraticCurveTo(sx0, sz, sx0, sz - c); sh.lineTo(sx0, -sz + c); sh.quadraticCurveTo(sx0, -sz, sx0 + c, -sz);
    [-7.4, 4.9].forEach((x) => { const h = new T.Path(); h.absarc(x, 0, 4.45, 0, Math.PI * 2, true); sh.holes.push(h); });
    const sg = new T.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false, curveSegments: 40 }); sg.rotateX(-Math.PI / 2);
    const top = new T.Mesh(sg, HW.mat.std({ color: 0x262b33, roughness: 0.4, metalness: 0.25 })); top.position.y = 3.5;
    const endA = new T.Mesh(HW.rbox(0.4, 3.5, 10.4, 0.08), HW.mat.std({ color: 0x262b33, roughness: 0.4, metalness: 0.25 })); endA.position.set(14.0, 1.9, 0);
    const endB = new T.Mesh(HW.rbox(0.4, 3.2, 10.4, 0.08), HW.mat.std({ color: 0x262b33, roughness: 0.4, metalness: 0.25 })); endB.position.set(-14.2, 1.9, 0);
    const accent = new T.Mesh(new T.BoxGeometry(6.5, 0.05, 0.16), new T.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.2 })); accent.position.set(-1.2, 3.93, 4.3);
    const shroudP = HW.part('gpu_shroud', [top, endA, endB, accent], { explode: [0, 6.5, 0], order: 1 });
    /* two fans (rotors spin) */
    const fk = []; [-7.4, 4.9].forEach((x) => {
      const ring = new T.Mesh(new T.TorusGeometry(4.2, 0.16, 8, 48), HW.mat.std({ color: 0x15181c, roughness: 0.5 })); ring.rotation.x = Math.PI / 2; ring.position.set(x, 3.5, 0); fk.push(ring);
      const rot = new T.Group(); rot.name = 'rotor'; rot.userData.spin = 1; rot.position.set(x, 3.4, 0);
      const hub = new T.Mesh(new T.CylinderGeometry(1.25, 1.35, 0.55, 32), HW.mat.std({ color: 0x15181c, roughness: 0.4 })); hub.position.y = 0.0; rot.add(hub);
      const imp = HW.impeller(9, 1.2, 4.1, 1.5, 1.2, 0.06, 0.5, HW.mat.std({ color: 0x353b44, roughness: 0.4, side: T.DoubleSide })); imp.position.y = -0.1; rot.add(imp); fk.push(rot); });
    const fansP = HW.part('gpu_fans', fk, { explode: [0, 4.2, 0], order: 2 });
    root.add(pcbP, dieP, vramP, vrmP, pwP, pcieP, bracketP, bpP, hsP, shroudP, fansP); return root;
  };
})(typeof window !== 'undefined' ? window : globalThis);
