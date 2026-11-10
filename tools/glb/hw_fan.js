/* Shared fan helpers + 120 mm case fan. Blades are a real swept, pitched impeller; the rotating node is named "rotor" (extras.spin) so the viewer can spin it. cm */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  /* one swept blade lying in the XZ plane pointing +x, tilted by `pitch` about its own axis */
  HW.bladeGeo = function (r0, r1, chord, sweep, depth, pitch) {
    const sh = new T.Shape(), L = r1 - r0;
    sh.moveTo(r0, -chord * 0.2); sh.bezierCurveTo(r0 + L * 0.35, -chord * 0.55, r0 + L * 0.75, -chord * 0.3 + sweep * 0.5, r1, sweep);
    sh.bezierCurveTo(r0 + L * 0.8, sweep + chord * 0.6, r0 + L * 0.4, chord * 0.9, r0, chord * 0.5); sh.closePath();
    const gg = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 10 }); gg.rotateX(-Math.PI / 2); gg.rotateX(pitch || 0); return gg;
  };
  /* impeller: n blades merged into one mesh around the y axis */
  HW.impeller = function (n, r0, r1, chord, sweep, depth, pitch, mat) {
    const bg = HW.bladeGeo(r0, r1, chord, sweep, depth, pitch), items = [];
    for (let i = 0; i < n; i++) items.push([bg, HW.mx(0, 0, 0, 0, (i / n) * Math.PI * 2, 0)]);
    return HW.merge(items, mat);
  };
  /* square frame with a round opening and four mounting holes (extruded along +y) */
  HW.fanFrameGeo = function (S, R, thick, corner) {
    const h = S / 2, sh = new T.Shape(), c = corner;
    sh.moveTo(-h + c, -h); sh.lineTo(h - c, -h); sh.quadraticCurveTo(h, -h, h, -h + c); sh.lineTo(h, h - c); sh.quadraticCurveTo(h, h, h - c, h); sh.lineTo(-h + c, h); sh.quadraticCurveTo(-h, h, -h, h - c); sh.lineTo(-h, -h + c); sh.quadraticCurveTo(-h, -h, -h + c, -h);
    const op = new T.Path(); op.absarc(0, 0, R, 0, Math.PI * 2, true); sh.holes.push(op);
    const m = h - 0.62; [[-m, -m], [-m, m], [m, -m], [m, m]].forEach(([x, y]) => { const q = new T.Path(); q.absarc(x, y, 0.23, 0, Math.PI * 2, true); sh.holes.push(q); });
    const gg = new T.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 28 }); gg.rotateX(-Math.PI / 2); return gg;
  };
  HW.builders.fan = function () {
    const root = new T.Group(); root.name = 'fan'; const S = 12, TH = 2.5, R = 5.55;
    const plastic = HW.mat.std({ color: 0x20242a, roughness: 0.5, metalness: 0.05 });
    const frame = new T.Mesh(HW.fanFrameGeo(S, R, TH, 0.7), plastic);                                  /* y 0..TH */
    /* three struts holding the motor mount, near the intake (bottom) face */
    const sk = []; for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.4; const st = new T.Mesh(new T.BoxGeometry(R, 0.5, 0.45), plastic); st.position.set(Math.cos(a) * R / 2, 0.4, Math.sin(a) * R / 2); st.rotation.y = -a; sk.push(st); }
    const mount = new T.Mesh(new T.CylinderGeometry(1.85, 1.85, 0.8, 36), plastic); mount.position.y = 0.4; sk.push(mount);
    const framePart = HW.part('fan_frame', [frame, ...sk], { explode: [0, 0, 0], order: 9 });
    /* rotor: cap + 9 pitched blades (spins) */
    const rot = new T.Group(); rot.name = 'rotor'; rot.userData.spin = 1; rot.position.y = 1.3;
    const capTex = HW.tex(256, 256, (c, w, h) => { c.fillStyle = '#16181c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a3f47'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, h / 2, 100, 0, 7); c.stroke(); c.fillStyle = '#9aa1ab'; c.font = 'bold 34px monospace'; c.textAlign = 'center'; c.fillText('120', w / 2, h / 2 - 6); c.font = '22px monospace'; c.fillText('12V DC', w / 2, h / 2 + 30); });
    const cap = new T.Mesh(new T.CylinderGeometry(2.05, 2.2, 1.4, 40), [HW.mat.std({ color: 0x1b1d21, roughness: 0.45 }), HW.mat.std({ map: capTex, roughness: 0.45 }), HW.mat.std({ color: 0x1b1d21, roughness: 0.45 })]); cap.position.y = 0.0;
    const imp = HW.impeller(9, 2.0, 5.42, 1.7, 1.3, 0.07, 0.55, HW.mat.std({ color: 0x2c3138, roughness: 0.4, side: T.DoubleSide })); imp.position.y = -0.1;
    rot.add(cap, imp);
    const rotorP = HW.part('fan_rotor', [rot], { explode: [0, 5.5, 0], order: 1 });
    /* ring magnet in the cap (permanent magnet, alternating poles) */
    const mag = new T.Mesh(new T.CylinderGeometry(1.75, 1.75, 0.55, 40, 1, true), HW.mat.std({ color: 0x8e949c, metalness: 0.9, roughness: 0.35, side: T.DoubleSide })); mag.position.y = 1.0;
    const magTop = new T.Mesh(new T.RingGeometry(1.15, 1.75, 40), HW.mat.std({ color: 0x777d86, metalness: 0.9, roughness: 0.4, side: T.DoubleSide })); magTop.rotation.x = -Math.PI / 2; magTop.position.y = 1.28;
    const magP = HW.part('fan_magnet', [mag, magTop], { explode: [0, 3.0, 0], order: 2 });
    /* stator: laminated 6-pole core with copper windings, PCB with Hall sensor, bearing + shaft */
    const stk = []; const core = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 0.55, 24), HW.mat.steel(0x5e646c, 0.5)); core.position.y = 0.95; stk.push(core);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const pole = new T.Mesh(new T.BoxGeometry(1.0, 0.5, 0.45), HW.mat.steel(0x5e646c, 0.5)); pole.position.set(Math.cos(a) * 1.0, 0.95, Math.sin(a) * 1.0); pole.rotation.y = -a; stk.push(pole);
      const wd = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.5, 14), HW.mat.copper()); wd.rotation.z = Math.PI / 2; wd.rotation.y = -a; wd.position.set(Math.cos(a) * 0.95, 0.95, Math.sin(a) * 0.95); stk.push(wd); }
    const pcb = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 0.1, 36), HW.mat.std({ color: 0x1a6a3a, roughness: 0.5 })); pcb.position.y = 0.72; stk.push(pcb);
    const hall = new T.Mesh(new T.BoxGeometry(0.35, 0.12, 0.35), HW.mat.black()); hall.position.set(1.35, 0.8, 0.3); stk.push(hall);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 1.7, 14), HW.mat.steel(0xc6cbd2, 0.25)); shaft.position.y = 1.15; stk.push(shaft);
    const statorP = HW.part('fan_stator', stk, { explode: [0, 1.6, 0], order: 3 }); /* v15: the stator lifts out too (only the frame stays) */
    /* cable + 3-pin connector */
    const cab = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, 0.45, 1.8), new T.Vector3(0, 0.3, 4.6), new T.Vector3(1.0, 0.25, 7.5), new T.Vector3(1.2, 0.25, 10.5)]), 20, 0.12, 8), HW.mat.black());
    const conn = new T.Mesh(HW.rbox(0.9, 0.8, 1.8, 0.06), HW.mat.std({ color: 0xe8e8e0, roughness: 0.5 })); conn.position.set(1.2, 0.3, 11.4);
    const cabP = HW.part('fan_cable', [cab, conn], { explode: [0, 0, 3], order: 4 });
    root.add(framePart, rotorP, magP, statorP, cabP); return root;
  };
})(typeof window !== 'undefined' ? window : globalThis);
