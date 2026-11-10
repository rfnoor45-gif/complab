/* 2.5-inch SATA SSD: aluminium case (top + base), PCB, NAND flash, controller, DRAM cache, SATA connector. Frame (cm): x length 10.0, y thickness 0.7, z width 7.0; connector at -x. */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  HW.builders.ssd = function () {
    const root = new T.Group(); root.name = 'ssd'; const L = 10.0, W = 7.0, H = 0.7;
    const lblTex = HW.tex(1024, 720, (c, w, h) => { c.fillStyle = '#c9ced6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${i % 2 ? 255 : 90},${i % 2 ? 255 : 95},${i % 2 ? 255 : 100},.05)`; c.fillRect(0, (i * 13) % h, w, 1); }
      c.fillStyle = '#0e1116'; c.fillRect(60, 70, 520, 110); c.fillStyle = '#22d3ee'; c.font = 'bold 84px monospace'; c.fillText('SSD', 84, 156); c.fillStyle = '#22262d'; c.font = 'bold 40px monospace'; c.fillText('SATA III 6Gb/s', 70, 270); c.font = '30px monospace'; c.fillText('512 GB  ·  2.5"  ·  7mm', 70, 330); c.fillRect(70, 560, 420, 70); c.fillStyle = '#c9ced6'; for (let i = 0; i < 44; i++) c.fillRect(78 + i * 9.2, 568, (i % 3) + 2, 54); });
    const top = new T.Mesh(HW.rbox(L, 0.14, W, 0.2), [0, 1, 2, 3, 4, 5].map((i) => i === 2 ? HW.mat.std({ map: lblTex, metalness: 0.6, roughness: 0.38 }) : HW.mat.alu(0xaeb4bc, 0.4))); top.position.y = H / 2 - 0.07;
    const screws = []; [[-4.4, -2.9], [-4.4, 2.9], [4.4, -2.9], [4.4, 2.9]].forEach(([x, z]) => { const s = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.05, 14), HW.mat.steel(0x2a2d32, 0.4)); s.position.set(x, H / 2 + 0.005, z); screws.push(s); });
    const coverP = HW.part('ssd_cover', [top, ...screws], { explode: [0, 4.2, 0], order: 1 });
    const baseM = HW.mat.alu(0x9aa1ab, 0.42); const baseK = [];
    const floor = new T.Mesh(HW.rbox(L, 0.12, W, 0.2), baseM); floor.position.y = -H / 2 + 0.06; baseK.push(floor);
    [-1, 1].forEach((s) => { const wl = new T.Mesh(new T.BoxGeometry(L - 0.4, H - 0.12, 0.12), baseM); wl.position.set(0.0, 0.0, s * (W / 2 - 0.06)); baseK.push(wl); const w2 = new T.Mesh(new T.BoxGeometry(0.12, H - 0.12, W - 0.4), baseM); w2.position.set(s * (L / 2 - 0.06), 0, 0); baseK.push(w2); });
    const baseP = HW.part('ssd_base', baseK, { explode: [0, -3.0, 0], order: 6 });
    /* PCB covering the connector end + chips */
    const pcbTex = HW.pcbTex(1024, 720, { seed: 31, n: 420, base: '#0c3c2c', trace: '#228a63', lw: 2 });
    const pcb = new T.Mesh(HW.rbox(9.0, 0.1, 6.1, 0.05), [0, 1, 2, 3, 4, 5].map((i) => i === 2 ? HW.mat.std({ map: pcbTex, roughness: 0.45 }) : HW.mat.std({ color: 0x0b3a2a, roughness: 0.5 }))); pcb.position.set(0.1, -0.2, 0);
    const pcbP = HW.part('ssd_pcb', [pcb], { explode: [0, 0, 0], order: 9 });
    const nTx = HW.chipTex(['NAND', '3D TLC'], { size: 30 }), nand = [];
    [[-0.3, -1.6], [-0.3, 1.6], [3.2, -1.6], [3.2, 1.6]].forEach(([x, z]) => { const c = new T.Mesh(HW.rbox(2.6, 0.12, 2.8, 0.03), HW.mat.std({ color: 0x141416, roughness: 0.5 })); c.position.set(x, -0.09, z); nand.push(c); const d = new T.Mesh(new T.PlaneGeometry(2.4, 2.4), new T.MeshStandardMaterial({ map: nTx, transparent: true, roughness: 0.6, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.position.set(x, -0.025, z); nand.push(d); });
    const nandP = HW.part('ssd_nand', nand, { explode: [0, 1.6, 0], order: 3 });
    const cTx = HW.chipTex(['CTRL', '8ch'], { size: 30 });
    const ctl = new T.Mesh(HW.rbox(1.7, 0.12, 1.7, 0.03), HW.mat.std({ color: 0x1b1c20, roughness: 0.45, metalness: 0.2 })); ctl.position.set(-3.3, -0.09, 0);
    const cd = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshStandardMaterial({ map: cTx, transparent: true, roughness: 0.6, depthWrite: false })); cd.rotation.x = -Math.PI / 2; cd.position.set(-3.3, -0.025, 0);
    const ctlP = HW.part('ssd_controller', [ctl, cd], { explode: [0, 2.4, 0], order: 2 });
    const dTx = HW.chipTex(['DRAM', 'cache'], { size: 26 });
    const dr = new T.Mesh(HW.rbox(1.5, 0.1, 1.2, 0.03), HW.mat.std({ color: 0x141416, roughness: 0.5 })); dr.position.set(-3.3, -0.1, -2.1);
    const dd = new T.Mesh(new T.PlaneGeometry(1.35, 1.1), new T.MeshStandardMaterial({ map: dTx, transparent: true, roughness: 0.6, depthWrite: false })); dd.rotation.x = -Math.PI / 2; dd.position.set(-3.3, -0.04, -2.1);
    const dramP = HW.part('ssd_dram', [dr, dd], { explode: [0, 3.2, -1.0], order: 2 });
    /* SATA connector: 7-pin data + 15-pin power as two L-shaped blocks at the -x end */
    const sk = []; const bodyM = HW.mat.std({ color: 0x121214, roughness: 0.5 });
    const data = new T.Mesh(HW.rbox(0.9, 0.48, 2.9, 0.04), bodyM); data.position.set(-L / 2 + 0.55, -0.1, -2.0); sk.push(data);
    const pwr = new T.Mesh(HW.rbox(0.9, 0.48, 5.0, 0.04), bodyM); pwr.position.set(-L / 2 + 0.55, -0.1, 1.5); sk.push(pwr);
    const pins = []; for (let i = 0; i < 7; i++) pins.push([new T.BoxGeometry(0.4, 0.05, 0.2), HW.mx(-L / 2 + 0.2, -0.12, -3.1 + i * 0.4)]); for (let i = 0; i < 15; i++) pins.push([new T.BoxGeometry(0.4, 0.05, 0.2), HW.mx(-L / 2 + 0.2, -0.12, -0.4 + i * 0.4 - 0.4 + 0.0)]);
    sk.push(HW.merge(pins, HW.mat.gold()));
    const sataP = HW.part('ssd_sata', sk, { explode: [-3.0, 0, 0], order: 5 });
    root.add(coverP, baseP, pcbP, nandP, ctlP, dramP, sataP); return root;
  };
})(typeof window !== 'undefined' ? window : globalThis);
