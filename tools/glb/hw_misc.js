/* CPU cooler (heat-sink + fan), optical drive, floppy drive. cm */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  HW.builders.cooler = function () {
    const root = new T.Group(); root.name = 'cooler';
    const al = HW.mat.alu(0xc6cbd2, 0.35);
    const baseP = HW.part('cooler_base', [(() => { const b = new T.Mesh(HW.rbox(6.0, 0.35, 6.0, 0.1), HW.mat.copper()); b.position.y = 0.18; return b; })(), (() => { const t = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 0.02, 32), HW.mat.std({ color: 0xaaaeb4, metalness: 0.7, roughness: 0.4 })); t.position.y = -0.01; return t; })()], { explode: [0, 0, 0], order: 3 });
    const fins = []; const fg = new T.BoxGeometry(5.6, 3.6, 0.07); for (let i = 0; i < 38; i++) fins.push([fg, HW.mx(0, 0.35 + 1.8, -2.75 + i * 0.145)]);
    const pipes = []; for (let k = 0; k < 4; k++) { const p = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 5.5, 14), HW.mat.copper()); p.rotation.x = Math.PI / 2; p.position.set(-1.8 + k * 1.2, 1.0, 0); pipes.push(p); }
    const fin = HW.part('cooler_fins', [HW.merge(fins, al), ...pipes], { explode: [0, 2.5, 0], order: 2 });
    const fanK = []; const fr = new T.Mesh(HW.rbox(6.0, 2.4, 6.0, 0.25), HW.mat.std({ color: 0x1b1d21, roughness: 0.5 })); fr.position.y = 0.35 + 3.6 + 1.2; fanK.push(fr);
    fr.geometry = HW.fanFrameGeo(6.0, 2.75, 2.4, 0.4); fr.geometry.translate(0, -1.2, 0);
    const hub = new T.Mesh(new T.CylinderGeometry(1.05, 1.05, 1.5, 30), HW.mat.std({ color: 0x24272c, roughness: 0.4 })); hub.position.y = fr.position.y; fanK.push(hub);
    for (let i = 0; i < 7; i++) { const sh = new T.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(0.8, -0.2, 1.8, 0.1, 2.4, 0.9); sh.bezierCurveTo(1.7, 0.95, 0.8, 0.7, 0, 0.35); sh.closePath(); const bg = new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }); bg.rotateX(-Math.PI / 2); const bl = new T.Mesh(bg, HW.mat.std({ color: 0x3a3f47, roughness: 0.45, side: T.DoubleSide })); bl.position.y = fr.position.y; bl.rotation.y = i / 7 * Math.PI * 2; fanK.push(bl); }
    const cable = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(3.0, fr.position.y, 0), new T.Vector3(4.0, fr.position.y - 1.5, 0.3), new T.Vector3(5.5, 0.9, 1.5)]), 12, 0.07, 6), HW.mat.black()); fanK.push(cable);
    { const rotG = new T.Group(); rotG.name = 'rotor'; rotG.userData.spin = 1; const stat = [fr, cable]; fanK.filter((x) => !stat.includes(x)).forEach((x) => rotG.add(x)); fanK.length = 0; fanK.push(...stat, rotG); }
    const fan = HW.part('cooler_fan', fanK, { explode: [0, 5.5, 0], order: 1 });
    const clips = []; [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => { const p = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 1.0, 12), HW.mat.black()); p.position.set(a * 3.3, 0.35 + 0.1, b * 3.3); clips.push(p); const h = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.2, 14), HW.mat.std({ color: 0xcfd3d9, metalness: 1, roughness: 0.3 })); h.position.set(a * 3.3, 0.7, b * 3.3); clips.push(h); });
    const clipP = HW.part('cooler_clips', clips, { explode: [0, 1.4, 0], order: 4 });
    root.add(baseP, fin, fan, clipP); return root;
  };
  const faceTex = (w, h, f) => HW.tex(w, h, f);
  /* v15: drive enclosures as real sheet-steel boxes: brushed/stamped top with a spec label and screws, rounded edges, side screw holes, rear connectors */
  const sheet = (base, seed) => HW.tex(1024, 1024, (c, w, h) => { const R = HW.rng(seed); c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) { c.strokeStyle = `rgba(${R() > .5 ? 255 : 0},${R() > .5 ? 255 : 0},${R() > .5 ? 255 : 0},${0.03 + R() * 0.05})`; c.lineWidth = 1; const y = R() * h; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (R() - .5) * 3); c.stroke(); }
    /* stamped stiffening ribs */
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 6; [[0.12, 0.2, 0.88, 0.2], [0.12, 0.8, 0.88, 0.8]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a * w, b * h); c.lineTo(d * w, e * h); c.stroke(); });
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 3; [[0.12, 0.205, 0.88, 0.205], [0.12, 0.805, 0.88, 0.805]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a * w, b * h); c.lineTo(d * w, e * h); c.stroke(); }); });
  const specLabel = (title, lines) => HW.tex(512, 320, (c, w, h) => { c.fillStyle = '#eceae4'; c.fillRect(0, 0, w, h); c.fillStyle = '#1e2a44'; c.fillRect(0, 0, w, 58); c.fillStyle = '#fff'; c.font = 'bold 34px sans-serif'; c.fillText(title, 18, 41); c.fillStyle = '#222'; c.font = '22px monospace'; lines.forEach((t, i) => c.fillText(t, 18, 96 + i * 34)); for (let i = 0; i < 70; i++) c.fillRect(300 + i * 2.8, 230, 1 + (i % 3 === 0 ? 1 : 0), 62); });
  function driveShell(W, H, D, o) {
    const ks = []; const m = HW.mat.std({ color: 0xffffff, map: sheet(o.base || '#9aa0a8', o.seed || 3), metalness: 0.55, roughness: 0.42 });
    const body = new T.Mesh(HW.rbox(W, H, D, 0.12), m); body.position.z = -D / 2; ks.push(body);
    const lab = new T.Mesh(new T.PlaneGeometry(W * 0.5, W * 0.31), HW.mat.std({ map: specLabel(o.title, o.lines), roughness: 0.6, metalness: 0 })); lab.rotation.x = -Math.PI / 2; lab.position.set(W * 0.12, H / 2 + 0.005, -D * 0.52); ks.push(lab);
    const sc = HW.mat.std({ color: 0x5d636b, metalness: 0.7, roughness: 0.4 });
    [[-1, -0.25], [-1, -0.75], [1, -0.25], [1, -0.75]].forEach(([sx, f]) => { const sh = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.06, 10), sc); sh.rotation.z = Math.PI / 2; sh.position.set(sx * (W / 2 + 0.01), -H * 0.18, D * f); ks.push(sh); });
    [[-0.42, -0.06], [0.42, -0.06], [-0.42, -0.94], [0.42, -0.94]].forEach(([fx, fz]) => { const sh = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.05, 10), sc); sh.position.set(W * fx, H / 2 + 0.01, D * fz); ks.push(sh); });
    /* rear: SATA data + power connectors on a small board edge */
    const rb = new T.Mesh(new T.BoxGeometry(W * 0.62, Math.min(1.0, H * 0.4), 0.25), HW.mat.std({ color: 0x15161a, roughness: 0.55 })); rb.position.set(W * 0.05, -H * 0.18, -D - 0.1); ks.push(rb);
    const gm = HW.mat.std({ color: 0xd8b04a, metalness: 0.9, roughness: 0.3 }); for (let i = 0; i < 10; i++) { const pn = new T.Mesh(new T.BoxGeometry(0.12, 0.05, 0.1), gm); pn.position.set(W * 0.05 - W * 0.26 + i * W * 0.055, -H * 0.18, -D - 0.24); ks.push(pn); }
    return ks;
  }
  HW.builders.optical = function () {
    const root = new T.Group(); root.name = 'optical'; const W = 14.8, H = 4.2, D = 17;
    const steel = HW.mat.steel(0xb4b9c0, 0.42);
    const body = HW.part('optical_body', driveShell(W, H, D, { base: '#a3a9b1', seed: 41, title: 'EDU-OPTICAL DVD±RW', lines: ['MODEL  ED-DVD-24X', 'DC +5V 1.2A  +12V 1.0A', 'Class 1 Laser Product'] }), { explode: [0, 0, 0], order: 3 });
    const face = faceTex(1024, 300, (c, w, h) => { c.fillStyle = '#d7d4cc'; c.fillRect(0, 0, w, h); c.fillStyle = '#24262a'; c.fillRect(40, 118, w - 330, 8); c.fillStyle = '#4d5058'; c.fillRect(w - 260, 90, 190, 70); c.fillStyle = '#7bd35a'; c.beginPath(); c.arc(w - 130, 200, 8, 0, 7); c.fill(); c.fillStyle = '#24262a'; c.font = 'bold 34px sans-serif'; c.fillText('DVD-ROM', 40, 80); c.font = '22px sans-serif'; c.fillText('EDU-OPTICAL', 40, 250); });
    const bez = HW.part('optical_bezel', [(() => { const b = new T.Mesh(HW.rbox(W + 0.3, H + 0.2, 0.5, 0.05), new T.MeshStandardMaterial({ map: face, roughness: 0.55 })); b.position.z = 0.25; return b; })()], { explode: [0, 0, 5], order: 0 });
    const tray = HW.part('optical_tray', [(() => { const b = new T.Mesh(new T.BoxGeometry(12.5, 0.25, 13.0), HW.mat.std({ color: 0x15161a, roughness: 0.5 })); b.position.set(0, 0.0, -6.5); return b; })(), (() => { const d = new T.Mesh(new T.CylinderGeometry(5.9, 5.9, 0.06, 64), HW.mat.std({ color: 0xe0e6ee, metalness: 0.55, roughness: 0.25, map: HW.tex(512, 512, (c, w, h) => { const gr = c.createConicGradient(0, w / 2, h / 2); ['#ffb6ff', '#8fe9ff', '#fff6a8', '#a8ffb6', '#ffb6ff'].forEach((s, i, a) => gr.addColorStop(i / (a.length - 1), s)); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let r = 40; r < 250; r += 2) { c.strokeStyle = 'rgba(0,0,0,.05)'; c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.stroke(); } }) })); d.position.set(0, 0.16, -6.5); return d; })(), (() => { const h = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 0.07, 30), HW.mat.std({ color: 0xe9ecf0, roughness: 0.4 })); h.position.set(0, 0.2, -6.5); return h; })()], { explode: [0, 4.0, 3], order: 1 });
    const pcb = HW.part('optical_pcb', [(() => { const p = new T.Mesh(HW.rbox(W - 1.6, 0.14, 7.5, 0.04), HW.mat.std({ roughness: 0.45, map: HW.pcbTex(1024, 512, { seed: 9, n: 160, base: '#18603a', trace: '#2b9a62' }) })); p.position.set(0, -H / 2 - 0.1, -D + 5.0); return p; })(), (() => { const c = new T.Mesh(new T.BoxGeometry(5.4, 0.7, 0.9), HW.mat.black()); c.position.set(-2.5, -H / 2 - 0.5, -D + 1.1); return c; })()], { explode: [0, -4, 0], order: 2 });
    /* real eject button + emergency-eject hole + activity LED on the bezel */
    const ej = new T.Mesh(HW.rbox(1.7, 0.55, 0.25, 0.08), HW.mat.std({ color: 0xc9c6be, roughness: 0.5 })); ej.position.set(W / 2 - 2.3, -H / 2 + 0.85, 0.6); bez.add(ej);
    const eh = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.05, 10), HW.mat.std({ color: 0x050506 })); eh.rotation.x = Math.PI / 2; eh.position.set(W / 2 - 4.0, -H / 2 + 0.85, 0.52); bez.add(eh);
    root.add(body, bez, tray, pcb); return root;
  };
  HW.builders.floppy = function () {
    const root = new T.Group(); root.name = 'floppy'; const W = 10.2, H = 2.6, D = 15.5;
    const body = HW.part('floppy_body', [...driveShell(W, H, D, { base: '#a5abb3', seed: 42, title: 'EDU-FDD 3.5"', lines: ['1.44 MB  MFM', 'DC +5V 0.5A'] }), (() => { const m = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 0.5, 30), HW.mat.std({ color: 0x24272c, metalness: 0.5, roughness: 0.4 })); m.position.set(0, H / 2 + 0.2, -8); return m; })()], { explode: [0, 0, 0], order: 3 });
    const face = faceTex(768, 200, (c, w, h) => { c.fillStyle = '#d7d4cc'; c.fillRect(0, 0, w, h); c.fillStyle = '#16171a'; c.fillRect(70, 80, 440, 10); c.fillStyle = '#c33'; c.fillRect(w - 150, 52, 90, 44); c.fillStyle = '#7bd35a'; c.beginPath(); c.arc(w - 80, 150, 7, 0, 7); c.fill(); });
    const bez = HW.part('floppy_bezel', [(() => { const b = new T.Mesh(HW.rbox(W + 0.2, H + 0.2, 0.5, 0.05), new T.MeshStandardMaterial({ map: face, roughness: 0.55 })); b.position.z = 0.25; return b; })()], { explode: [0, 0, 5], order: 0 });
    const head = HW.part('floppy_head', [(() => { const r = new T.Mesh(new T.BoxGeometry(0.5, 0.15, 6.2), HW.mat.steel(0x888e96, 0.3)); r.position.set(-3.2, H / 2 - 0.2, -8); return r; })(), (() => { const c = new T.Mesh(new T.BoxGeometry(1.0, 0.25, 0.9), HW.mat.std({ color: 0x1b1c1f })); c.position.set(-3.2, H / 2 - 0.3, -6); return c; })()], { explode: [0, 3, 0], order: 1 });
    root.add(body, bez, head); return root;
  };
})(typeof window !== 'undefined' ? window : globalThis);
