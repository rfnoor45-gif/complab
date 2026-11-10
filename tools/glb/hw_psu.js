/* ATX power supply unit (opened). cm: 15 x 8.6 x 14 (L x H x D). */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  const LX = 15, HY = 8.6, DZ = 14;
  HW.builders.psu = function () {
    const root = new T.Group(); root.name = 'psu'; const R = HW.rng(12);
    /* v15: powder-coated steel with a baked grain (large flat walls no longer read as plastic) */
    const grainT = HW.tex(512, 512, (c, w, h) => { const Rg = HW.rng(77); c.fillStyle = '#3d424b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 15000; i++) { c.fillStyle = Rg() > 0.5 ? `rgba(255,255,255,${0.025 + Rg() * 0.045})` : `rgba(0,0,0,${0.03 + Rg() * 0.05})`; c.fillRect(Rg() * w, Rg() * h, 1, 1); } }, { repeat: [2, 2] });
    const paint = HW.mat.std({ color: 0xffffff, map: grainT, metalness: 0.5, roughness: 0.5 });
    /* body: floor + 4 walls (open top), with rear vent holes drawn as texture on the rear wall */
    const wallT = 0.12, body = [];
    const fl = new T.Mesh(new T.BoxGeometry(LX, wallT, DZ), paint); fl.position.y = wallT / 2; body.push(fl);
    [[LX, HY, wallT, 0, DZ / 2], [LX, HY, wallT, 0, -DZ / 2]].forEach(([w, h, t, x, z]) => { const m = new T.Mesh(new T.BoxGeometry(w, h, t), paint); m.position.set(x, h / 2, z); body.push(m); });
    [[-LX / 2], [LX / 2]].forEach(([x]) => { const m = new T.Mesh(new T.BoxGeometry(wallT, HY, DZ), paint); m.position.set(x, HY / 2, 0); body.push(m); });
    const rearVent = HW.tex(512, 256, (c, w, h) => { c.fillStyle = '#1a1c20'; c.fillRect(0, 0, w, h); c.fillStyle = '#05060a'; for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(40 + i * 36, 40 + j * 42, 11, 0, 7); c.fill(); } });
    const rear = new T.Mesh(new T.PlaneGeometry(LX - 4.2, HY - 0.6), new T.MeshStandardMaterial({ map: rearVent, roughness: 0.6, metalness: 0.4 })); rear.position.set(2.0, HY / 2, -DZ / 2 - 0.071); rear.rotation.y = Math.PI; body.push(rear);
    { const side = HW.tex(768, 384, (c, w, h) => { c.fillStyle = '#e6e4de'; c.fillRect(0, 0, w, h); c.fillStyle = '#10273f'; c.fillRect(0, 0, w, 70); c.fillStyle = '#fff'; c.font = 'bold 44px sans-serif'; c.fillText('EDU-POWER  500 W', 22, 50); c.fillStyle = '#1a1a1a'; c.font = '24px monospace'; ['AC INPUT 220-240V ~ 4A 50Hz', 'DC OUTPUT  +3.3V 20A  +5V 20A', '           +12V 38A  -12V 0.3A', '           +5VSB 2.5A'].forEach((t, i) => c.fillText(t, 22, 116 + i * 38)); c.strokeStyle = '#1a1a1a'; c.lineWidth = 3; c.strokeRect(560, 260, 180, 100); c.font = 'bold 30px sans-serif'; c.fillText('80 PLUS', 590, 320); });
      const sl = new T.Mesh(new T.PlaneGeometry(LX * 0.55, HY * 0.6), HW.mat.std({ map: side, roughness: 0.6, metalness: 0 })); sl.position.set(-LX * 0.12, HY / 2, DZ / 2 + 0.065); body.push(sl); }
    const bodyP = HW.part('psu_case', body, { explode: [0, 0, 0], order: 7 });
    /* lid with circular fan opening and wire grille */
    const lidShape = new T.Shape(); lidShape.moveTo(-LX / 2, -DZ / 2); lidShape.lineTo(LX / 2, -DZ / 2); lidShape.lineTo(LX / 2, DZ / 2); lidShape.lineTo(-LX / 2, DZ / 2); lidShape.closePath();
    const hole = new T.Path(); hole.absarc(0, 0, 5.6, 0, Math.PI * 2, true); lidShape.holes.push(hole);
    const lg = new T.ExtrudeGeometry(lidShape, { depth: 0.12, bevelEnabled: false, curveSegments: 48 }); lg.rotateX(-Math.PI / 2);
    const lid = new T.Mesh(lg, paint); lid.position.y = HY; const lidK = [lid];
    const wire = HW.mat.steel(0xb9bec6, 0.3);
    for (let r = 1.2; r <= 5.6; r += 0.9) { const t = new T.Mesh(new T.TorusGeometry(r, 0.05, 6, 56), wire); t.rotation.x = Math.PI / 2; t.position.y = HY + 0.07; lidK.push(t); }
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI; const b = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 11.2, 6), wire); b.rotation.set(Math.PI / 2, 0, 0); b.rotation.z = a; const gp = new T.Group(); gp.add(b); gp.rotation.y = a; gp.position.y = HY + 0.07; b.rotation.z = 0; lidK.push(gp); }
    const sticker = HW.tex(768, 1024, (c, w, h) => { c.fillStyle = '#dcdcdc'; c.fillRect(0, 0, w, h); c.fillStyle = '#10273f'; c.fillRect(0, 0, w, 110); c.fillStyle = '#fff'; c.font = 'bold 60px sans-serif'; c.fillText('EDU-POWER ATX 500W', 30, 78); c.fillStyle = '#111'; c.font = '44px monospace'; ['INPUT  100-240V~ 8A 50/60Hz', 'OUTPUT +3.3V 20A  +5V 18A', '       +12V 38A  -12V 0.5A', '       +5VSB 2.5A', 'MAX 500W   MODEL EP-500-LAB'].forEach((t, i) => c.fillText(t, 30, 200 + i * 70)); });
    lidK.push(HW.decal(4.2, 5.6, sticker, [-5.2, HY + 0.125, -3.6]));
    const lidP = HW.part('psu_lid', lidK, { explode: [0, 8.5, 0], order: 0 });
    /* fan: frame ring, hub, 9 blades */
    const fanK = []; const frame = new T.Mesh(new T.TorusGeometry(5.7, 0.28, 8, 56), HW.mat.black()); frame.rotation.x = Math.PI / 2; frame.position.y = HY - 1.3; fanK.push(frame);
    const hubM = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 0.9, 36), HW.mat.std({ color: 0x15171a, roughness: 0.4 })); hubM.position.y = HY - 1.35; fanK.push(hubM);
    for (let i = 0; i < 9; i++) { const sh = new T.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(1.4, -0.2, 3.4, 0.2, 4.5, 1.7); sh.bezierCurveTo(3.2, 1.6, 1.4, 1.2, 0, 0.6); sh.closePath(); const bg = new T.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }); bg.rotateX(-Math.PI / 2); bg.rotateZ(0.0); const bl = new T.Mesh(bg, HW.mat.std({ color: 0x1c1f23, roughness: 0.5 })); bl.position.set(0, HY - 1.2, 0); bl.rotation.y = i / 9 * Math.PI * 2; bl.rotation.z = 0.0; const gp = new T.Group(); gp.add(bl); fanK.push(gp); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; const s = new T.Mesh(new T.BoxGeometry(0.9, 1.0, 0.9), HW.mat.black()); s.position.set(Math.cos(a) * 5.4, HY - 1.4, Math.sin(a) * 5.4); fanK.push(s); }
    { const rotG = new T.Group(); rotG.name = 'rotor'; rotG.userData.spin = 1; const stat = fanK.filter((m) => m === frame || (m.geometry && m.geometry.type === 'BoxGeometry')); fanK.filter((m) => !stat.includes(m)).forEach((m) => rotG.add(m)); fanK.length = 0; fanK.push(...stat, rotG); } /* hub + blades spin about the vertical axis */
    const fanP = HW.part('psu_fan', fanK, { explode: [0, 6.0, 0], order: 1 });
    /* main PCB with traces */
    const pcb = new T.Mesh(HW.rbox(LX - 1.2, 0.16, DZ - 1.4, 0.05), HW.mat.std({ roughness: 0.5, metalness: 0.05, map: HW.pcbTex(1024, 1024, { seed: 17, n: 300, lw: 2, base: '#2a6b3a', trace: '#58b377' }) })); pcb.position.set(0, 0.5, 0);
    const pcbP = HW.part('psu_pcb', [pcb], { explode: [0, 0.3, 0], order: 6 });
    /* aluminium heat-sinks */
    const hsK = (x, z, w, d) => { const gp = []; const base = new T.Mesh(new T.BoxGeometry(w, 0.25, d), HW.mat.alu(0xc4c9d0, 0.35)); base.position.set(x, 0.75, z); gp.push(base); const fins = []; const fg = new T.BoxGeometry(0.12, 3.3, d - 0.2); for (let i = 0; i < Math.floor(w / 0.4); i++) fins.push([fg, HW.mx(x - w / 2 + 0.25 + i * 0.4, 0.75 + 1.7, z)]); gp.push(HW.merge(fins, HW.mat.alu(0xc4c9d0, 0.35))); return gp; };
    const heat = HW.part('psu_heatsink', [...hsK(5.0, -2.5, 3.6, 6.4), ...hsK(-5.4, 1.5, 3.0, 5.0)], { explode: [0, 4.2, 0], order: 3 });
    /* transformer: ferrite core + copper windings */
    const tr = []; const core = new T.Mesh(new T.BoxGeometry(3.2, 2.6, 2.6), HW.mat.std({ color: 0x1a1a1c, roughness: 0.6, metalness: 0.2 })); core.position.set(-1.6, 2.0, -2.8); tr.push(core);
    const cu = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 2.0, 32), HW.mat.copper()); cu.position.set(-1.6, 2.0, -2.8); tr.push(cu);
    const tape = new T.Mesh(new T.CylinderGeometry(1.45, 1.45, 1.0, 32), HW.mat.std({ color: 0xd9b24a, roughness: 0.7 })); tape.position.set(-1.6, 2.0, -2.8); tr.push(tape);
    const xf = HW.part('psu_transformer', tr, { explode: [0, 5.0, 0], order: 2 });
    /* electrolytic capacitors */
    const cp = []; const mkCap = (x, z, r, h, col) => { const c = new T.Mesh(new T.CylinderGeometry(r, r, h, 28), HW.mat.std({ color: col, roughness: 0.4, metalness: 0.4 })); c.position.set(x, 0.58 + h / 2, z); cp.push(c); const top = new T.Mesh(new T.CylinderGeometry(r * 0.96, r * 0.96, 0.02, 28), HW.mat.alu(0xc2c6cc, 0.4)); top.position.set(x, 0.58 + h + 0.01, z); cp.push(top); const st = new T.Mesh(new T.CylinderGeometry(r * 1.002, r * 1.002, h * 0.9, 28, 1, true, 0, 0.8), HW.mat.std({ color: 0xe8e8e8, roughness: 0.5 })); st.position.set(x, 0.58 + h / 2, z); cp.push(st); };
    mkCap(2.2, 4.5, 1.25, 4.2, 0x1b3a8a); mkCap(4.6, 4.5, 1.25, 4.2, 0x1b3a8a);
    for (let i = 0; i < 6; i++) mkCap(-6.0 + i * 1.3, -5.2, 0.5, 1.8, 0x111111); for (let i = 0; i < 4; i++) mkCap(-6.2 + i * 1.0, 5.6, 0.45, 1.5, 0x0e5a2a);
    const caps = HW.part('psu_caps', cp, { explode: [0, 3.2, 0], order: 4 });
    /* cable harness: 24-pin ATX connector + 4 colored bundles leaving through the rear wall */
    const cab = []; const cols = [0xd9a406, 0xc22222, 0x111111, 0xe5e5e5, 0x2a5fc8, 0x3a9a3a];
    cols.forEach((col, i) => { const path = new T.CatmullRomCurve3([new T.Vector3(-3 + i * 0.35, 1.2, DZ / 2 - 0.4), new T.Vector3(-3 + i * 0.35, 2.4, DZ / 2 + 2), new T.Vector3(-2.2 + i * 0.1, 1.6, DZ / 2 + 8), new T.Vector3(-2 + i * 0.12, 0.9, DZ / 2 + 14.5)]); cab.push(new T.Mesh(new T.TubeGeometry(path, 24, 0.13, 8), HW.mat.std({ color: col, roughness: 0.6 }))); });
    const conn = new T.Mesh(HW.rbox(5.2, 1.2, 1.0, 0.06), HW.mat.std({ color: 0xe9e6dc, roughness: 0.6 })); conn.position.set(-1.6, 0.9, DZ / 2 + 14.7); cab.push(conn);
    const pg = new T.BoxGeometry(0.15, 0.2, 0.3), pins = []; for (let i = 0; i < 12; i++) { pins.push([pg, HW.mx(-3.7 + i * 0.42, 1.0, DZ / 2 + 15.25)], [pg, HW.mx(-3.7 + i * 0.42, 0.62, DZ / 2 + 15.25)]); }
    cab.push(HW.merge(pins, HW.mat.gold()));
    const cabP = HW.part('psu_cables', cab, { explode: [0, 0, 6], order: 5 });
    /* AC inlet + switch on rear */
    const ac = new T.Mesh(HW.rbox(4.6, 3.0, 1.8, 0.1), HW.mat.std({ color: 0x1b1c1e, roughness: 0.55 })); ac.position.set(-4.4, 2.3, -DZ / 2 - 0.5);
    const sw = new T.Mesh(HW.rbox(1.6, 1.2, 0.7, 0.08), HW.mat.std({ color: 0x0f0f10, roughness: 0.5 })); sw.position.set(-1.0, 2.0, -DZ / 2 - 0.3);
    const rock = new T.Mesh(HW.rbox(1.2, 0.2, 0.5, 0.05), HW.mat.std({ color: 0xb02020, roughness: 0.4 })); rock.position.set(-1.0, 2.0, -DZ / 2 - 0.7);
    const sock = new T.Mesh(new T.BoxGeometry(3.4, 1.9, 0.2), HW.mat.std({ color: 0x050506 })); sock.position.set(-4.4, 2.3, -DZ / 2 - 1.42);
    const acP = HW.part('psu_inlet', [ac, sw, rock, sock], { explode: [0, 0, -5.0], order: 6 });
    root.add(bodyP, lidP, fanP, pcbP, heat, xf, caps, cabP, acP);
    return root;
  };
})(typeof window !== 'undefined' ? window : globalThis);
