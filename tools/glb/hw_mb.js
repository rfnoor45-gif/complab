/* ATX motherboard (cm): 30.5 x 24.4. Front edge (rear I/O panel) at -x. Every functional block is its own named part. */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  const LX = 30.5, DZ = 24.4, TH = 0.17, TOP = TH / 2;
  const blk = HW.mat.std({ color: 0x151517, roughness: 0.55, metalness: 0.1 });
  const B = (w, h, d, mat, x, y, z, r) => { const m = new T.Mesh(r === 0 ? new T.BoxGeometry(w, h, d) : HW.rbox(w, h, d, r == null ? 0.05 : r), mat); m.position.set(x, y, z); return m; };
  HW.builders.mb = function () {
    const root = new T.Group(); root.name = 'mb'; const R = HW.rng(41);
    const pcbTex = HW.pcbTex(2048, 1664, { seed: 6, n: 900, lw: 2, base: '#0f4f3a', trace: '#2a8d6a' });
    /* mounting holes cut as dark rings drawn on the texture instead of geometry holes */
    const pcb = new T.Mesh(new T.BoxGeometry(LX, TH, DZ), [0, 1, 2, 3, 4, 5].map((i) => i === 2 ? HW.mat.std({ map: pcbTex, roughness: 0.42, metalness: 0.08 }) : HW.mat.std({ color: 0x0b3b2b, roughness: 0.5 })));
    const holes = []; [[-14, -11], [-14, 11], [14, -11], [14, 11], [0, -11], [0, 11], [-14, 0], [14, 0], [8, -11]].forEach(([x, z]) => { const r = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.02, 20), HW.mat.std({ color: 0xc8cdd3, metalness: 1, roughness: 0.3 })); r.position.set(x, TOP + 0.011, z); holes.push(r); const d = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.03, 20), HW.mat.black()); d.position.set(x, TOP + 0.02, z); holes.push(d); });
    const pcbP = HW.part('mb_pcb', [pcb, ...holes], { explode: [0, 0, 0], order: 9 });
    /* ---- CPU socket (LGA): frame, contact field, load plate, lever ---- */
    const sx = -3.6, sz = -2.6, sk = [];
    sk.push(B(7.6, 0.55, 7.6, HW.mat.std({ color: 0x1a1a1d, roughness: 0.5 }), sx, TOP + 0.275, sz, 0.1));
    const pads = HW.tex(512, 512, (c, w, h) => { c.fillStyle = '#1c1c20'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { if (Math.abs(i - 20) < 7 && Math.abs(j - 20) < 7) continue; c.fillStyle = '#d6b04a'; c.beginPath(); c.arc(12 + i * 12.2, 12 + j * 12.2, 3.2, 0, 7); c.fill(); c.fillStyle = '#6a5a2a'; c.beginPath(); c.arc(12 + i * 12.2, 12 + j * 12.2, 1.2, 0, 7); c.fill(); } });
    sk.push(HW.decal(5.7, 5.7, pads, [sx, TOP + 0.56, sz]));
    const lp = new T.Mesh(new T.BoxGeometry(7.0, 0.1, 0.6), HW.mat.steel(0xbfc4cb, 0.3)); lp.position.set(sx, TOP + 0.62, sz - 3.35); sk.push(lp); const lp2 = lp.clone(); lp2.position.z = sz + 3.35; sk.push(lp2);
    const lv = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 7.0, 10), HW.mat.steel(0xd6dae0, 0.25)); lv.rotation.x = Math.PI / 2; lv.position.set(sx + 3.85, TOP + 0.45, sz); sk.push(lv);
    const lvh = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 1.6, 10), HW.mat.steel(0xd6dae0, 0.25)); lvh.rotation.z = Math.PI / 2; lvh.position.set(sx + 4.6, TOP + 0.45, sz + 3.5); sk.push(lvh);
    const socket = HW.part('mb_socket', sk, { explode: [0, 4.5, -1.5], order: 3 });
    /* ---- DIMM slots x4 ---- */
    const dk = []; const sl = (i) => { const gp = new T.Group(); const z = -8.2 + 0.0, x = 6.6 + i * 1.4; gp.add(B(0.9, 0.9, 13.7, HW.mat.std({ color: i % 2 ? 0x1a1a1c : 0x56595f, roughness: 0.55 }), 0, 0.45, 0, 0.06)); gp.add(B(0.18, 0.5, 12.8, HW.mat.black(), 0, 0.82, 0, 0.02));
      const fi = []; const fg = new T.BoxGeometry(0.03, 0.4, 0.05); for (let k = 0; k < 72; k++) { fi.push([fg, HW.mx(-0.12, 0.7, -6.0 + k * 0.167)], [fg, HW.mx(0.12, 0.7, -6.0 + k * 0.167)]); } gp.add(HW.merge(fi, HW.mat.gold()));
      [-1, 1].forEach((s) => { const la = B(0.7, 1.1, 0.5, HW.mat.std({ color: 0xd8d8d0, roughness: 0.5 }), 0, 0.55, s * 6.95, 0.04); gp.add(la); }); gp.position.set(x, TOP, -2.4 + z + 8.2 - 2.4 + 0.0); gp.position.z = -3.2; return gp; };
    for (let i = 0; i < 4; i++) dk.push(sl(i));
    const dimm = HW.part('mb_dimm', dk, { explode: [3.5, 3.0, 0], order: 4 });
    /* ---- PCIe slots ---- */
    const pk = []; const pcie = (len, z, x0) => { const gp = new T.Group(); gp.add(B(len, 1.1, 0.95, HW.mat.std({ color: 0x17181b, roughness: 0.5 }), 0, 0.55, 0, 0.06)); gp.add(B(len - 0.8, 0.4, 0.18, HW.mat.black(), 0.0, 1.0, 0, 0.02)); const fi = []; const fg = new T.BoxGeometry(0.05, 0.4, 0.4); for (let k = 0; k < len / 0.17 - 4; k++) fi.push([fg, HW.mx(-len / 2 + 0.5 + k * 0.17, 0.85, 0)]); gp.add(HW.merge(fi, HW.mat.gold())); gp.position.set(x0, TOP, z); return gp; };
    pk.push(pcie(8.9, 6.4, -9.4)); pk.push(pcie(2.6, 4.1, -5.8)); pk.push(pcie(8.9, 8.8, -9.4)); pk.push(pcie(2.6, 10.8, -5.8));
    const pcieP = HW.part('mb_pcie', pk, { explode: [0, 3.0, 4.5], order: 5 });
    /* ---- chipset heatsink ---- */
    const ck = [B(4.6, 0.3, 4.6, HW.mat.alu(0x3a3e45, 0.4), 4.2, TOP + 0.15, 4.6, 0.04)]; const cf = []; const fg2 = new T.BoxGeometry(0.15, 1.2, 4.3); for (let i = 0; i < 9; i++) cf.push([fg2, HW.mx(2.3 + i * 0.5, TOP + 0.9, 4.6)]); ck.push(HW.merge(cf, HW.mat.std({ color: 0x4a4e56, metalness: 0.85, roughness: 0.4 })));
    const chip = HW.part('mb_chipset', ck, { explode: [0, 3.0, 0], order: 3 });
    /* ---- VRM: heat-sink blocks, chokes, MOSFET row ---- */
    const vk = []; const hsMat = HW.mat.std({ color: 0x40454d, metalness: 0.85, roughness: 0.38 });
    const vh = (x, z, w, d) => { vk.push(B(w, 0.25, d, hsMat, x, TOP + 0.9, z, 0.03)); const f = []; const g3 = new T.BoxGeometry(w - 0.2, 0.08, 0.1); for (let i = 0; i < Math.floor(d / 0.4) - 1; i++) f.push([g3, HW.mx(x, TOP + 1.07, z - d / 2 + 0.4 + i * 0.4)]); vk.push(HW.merge(f, hsMat)); [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => vk.push(B(0.2, 0.8, 0.2, hsMat, x + a * (w / 2 - 0.2), TOP + 0.45, z + b * (d / 2 - 0.2), 0))); };
    vh(-10.8, -3.8, 2.6, 7.5); vh(-4.0, -9.6, 7.5, 2.4);
    const chokes = []; for (let i = 0; i < 8; i++) { chokes.push(B(0.95, 0.75, 0.95, blk, -8.2 + i * 1.0, TOP + 0.38, -7.2, 0.1)); } for (let i = 0; i < 4; i++) chokes.push(B(0.95, 0.75, 0.95, blk, -8.2, TOP + 0.38, -5.9 + i * 1.0 - 0.0, 0.1));
    const vrm = HW.part('mb_vrm', [...vk, ...chokes], { explode: [-2, 3.5, -3], order: 2 });
    /* ---- capacitors: electrolytic / polymer ---- */
    const cap = []; const mkCap = (x, z, r, h, col, top) => { const c = new T.Mesh(new T.CylinderGeometry(r, r, h, 24), HW.mat.std({ color: col, roughness: 0.4, metalness: 0.5 })); c.position.set(x, TOP + h / 2, z); cap.push(c); const t = new T.Mesh(new T.CylinderGeometry(r * .95, r * .95, 0.02, 24), HW.mat.alu(top || 0xc4c8ce, 0.35)); t.position.set(x, TOP + h + 0.01, z); cap.push(t); };
    for (let i = 0; i < 5; i++) mkCap(-12.8, -9 + i * 1.2, 0.5, 1.2, 0x15151a); for (let i = 0; i < 5; i++) mkCap(-9.0 + i * 1.1, -10.7, 0.45, 1.1, 0x15151a); for (let i = 0; i < 6; i++) mkCap(8.0 + i * 0.9, 8.2, 0.4, 0.9, 0x2a2a30);
    for (let i = 0; i < 10; i++) mkCap(-2 + i * 1.0, 11.4, 0.4, 0.8, 0x1c1c22, 0xd4a017);
    const caps = HW.part('mb_caps', cap, { explode: [0, 4.0, 0], order: 3 });
    /* ---- ATX 24-pin + CPU 8-pin power ---- */
    const wh = HW.mat.std({ color: 0xe9e6dc, roughness: 0.55 });
    const atx = HW.part('mb_atx24', [B(1.05, 1.5, 5.4, wh, 13.6, TOP + 0.75, -0.4, 0.05), (() => { const f = []; const g4 = new T.BoxGeometry(0.2, 0.06, 0.2); for (let i = 0; i < 12; i++) f.push([g4, HW.mx(13.6 - 0.2, TOP + 1.52, -2.8 + i * 0.4), ], [g4, HW.mx(13.6 + 0.2, TOP + 1.52, -2.8 + i * 0.4)]); return HW.merge(f, HW.mat.gold()); })()], { explode: [3.5, 1.5, 0], order: 4 });
    const p8 = HW.part('mb_cpu8', [B(2.9, 1.4, 1.1, blk, -5.0, TOP + 0.7, -11.3, 0.05)], { explode: [0, 2.5, -2.5], order: 5 });
    /* ---- SATA ports ---- */
    const sa = []; for (let i = 0; i < 6; i++) { const gp = new T.Group(); gp.add(B(1.4, 0.65, 0.8, blk, 0, 0.33, 0, 0.04)); gp.add(B(0.45, 0.65, 0.35, blk, -0.5, 0.33, 0.45, 0.02)); gp.position.set(9.6 + (i % 3) * 1.4 + 1.0, TOP, 6.0 + Math.floor(i / 3) * 1.1 + 4.2); sa.push(gp); }
    const sata = HW.part('mb_sata', sa, { explode: [3.0, 2.5, 3.0], order: 5 });
    /* ---- rear I/O: shield with USB, LAN, audio, HDMI ---- */
    const ik = []; const ioShield = HW.mat.steel(0xaeb4bb, 0.4);
    ik.push(B(4.4, 4.5, 15.0, ioShield, -LX / 2 + 2.3, TOP + 2.3, -0.5 - 3.2, 0.06)); ik.push(B(4.4, 4.5, 3.6, ioShield, -LX / 2 + 2.3, TOP + 2.3, 5.4, 0.06));
    const port = (w, h, z, y, col) => { const m = B(0.4, h, w, HW.mat.std({ color: col, roughness: 0.5 }), -LX / 2 + 4.52, TOP + y, z, 0.03); ik.push(m); ik.push(B(0.42, h * 0.55, w * 0.7, HW.mat.black(), -LX / 2 + 4.53, TOP + y, z, 0.02)); };
    port(1.35, 0.62, -9.0, 1.0, 0x1e5bd6); port(1.35, 0.62, -9.0, 2.0, 0x1e5bd6); port(1.35, 0.62, -7.4, 1.0, 0x16161a); port(1.35, 0.62, -7.4, 2.0, 0x16161a); port(1.35, 0.62, -5.8, 1.0, 0x16161a); port(1.35, 0.62, -5.8, 2.0, 0x16161a);
    port(1.7, 1.4, -3.4, 1.9, 0x2a2e36); port(1.9, 0.75, -0.8, 1.5, 0x15151a);
    [0, 1, 2].forEach((k) => { const j = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.4, 18), HW.mat.std({ color: [0x3aa655, 0xd94a8c, 0x2d7de0][k], roughness: 0.4 })); j.rotation.z = Math.PI / 2; j.position.set(-LX / 2 + 4.52, TOP + 1.0 + (k % 2) * 1.2, 1.5 + k * 1.1); ik.push(j); });
    const io = HW.part('mb_io', ik, { explode: [-6.5, 1.0, 0], order: 6 });
    /* ---- CMOS battery + BIOS flash chip + front-panel header ---- */
    const bat = new T.Group(); bat.add((() => { const h = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 0.35, 32), HW.mat.std({ color: 0x1b1b1d, roughness: 0.5 })); h.position.y = 0.18; return h; })()); bat.add((() => { const c = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 0.32, 32), HW.mat.std({ color: 0xcfd3d9, metalness: 1, roughness: 0.25, map: HW.tex(256, 256, (c, w, h) => { c.fillStyle = '#d4d8de'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('CR2032', 128, 122); c.font = '32px sans-serif'; c.fillText('3V  +', 128, 170); }) })); c.position.y = 0.52; return c; })());
    bat.position.set(1.0, TOP, 10.0);
    const battery = HW.part('mb_battery', [bat], { explode: [0, 4.5, 2.0], order: 4 });
    const bios = new T.Group(); bios.add(B(0.9, 0.12, 0.9, blk, 0, 0.06, 0, 0.03)); bios.add(HW.decal(0.78, 0.7, HW.chipTex(['BIOS', '25Q64'], { size: 40 }), [0, 0.125, 0], false)); bios.position.set(6.8, TOP, 9.8);
    const biosP = HW.part('mb_bios', [bios], { explode: [0, 3.0, 0], order: 4 });
    const fp = []; const pg = new T.BoxGeometry(0.1, 0.9, 0.1); const fa = []; for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) fa.push([pg, HW.mx(9.5 + i * 0.254, TOP + 0.45 + 0.1, 11.3 + j * 0.254)]); fp.push(HW.merge(fa, HW.mat.gold())); fp.push(B(2.7, 0.3, 0.7, blk, 10.8, TOP + 0.15, 11.43, 0.02));
    const hdr = HW.part('mb_header', fp, { explode: [2.0, 2.0, 2.5], order: 5 });
    root.add(pcbP, socket, dimm, pcieP, chip, vrm, caps, atx, p8, sata, io, battery, biosP, hdr);
    return root;
  };
})(typeof window !== 'undefined' ? window : globalThis);
