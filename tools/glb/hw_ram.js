/* RAM module (DIMM, 288-contact style as in current desktop memory). Dimensions in cm: 13.34 x 3.1 x 0.12 (PCB). */
(function (g) {
  const T = g.THREE, HW = g.HW;
  HW.builders = HW.builders || {};
  const L = 13.34, H = 3.1, TH = 0.13;
  const pcbShape = () => {
    const s = new T.Shape(), x0 = -L / 2, x1 = L / 2, y0 = -H / 2, y1 = H / 2, ch = 0.18;
    s.moveTo(x0 + ch, y0); s.lineTo(-1.2 - 0.1, y0); s.lineTo(-1.2 - 0.1, y0 + 0.36); s.lineTo(-1.2 + 0.1, y0 + 0.36); s.lineTo(-1.2 + 0.1, y0); /* key notch */
    s.lineTo(x1 - ch, y0); s.lineTo(x1, y0 + ch); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, y0 + ch); s.closePath();
    /* retaining-latch notches at both ends */
    [[x0, 0.0], [x1, 0.0]].forEach(([x]) => { const p = new T.Path(); const sg = x < 0 ? 1 : -1; p.moveTo(x, y0 + 0.55); p.lineTo(x + sg * 0.22, y0 + 0.55); p.lineTo(x + sg * 0.22, y0 + 0.95); p.lineTo(x, y0 + 0.95); p.closePath(); });
    return s;
  };
  HW.builders.ram = function () {
    const root = new T.Group(); root.name = 'ram';
    const R = HW.rng(11);
    /* ---- PCB ---- */
    const sh = pcbShape();
    const pg = new T.ExtrudeGeometry(sh, { depth: TH, bevelEnabled: false, curveSegments: 4 });
    pg.rotateX(Math.PI / 2); pg.translate(0, TH / 2, 0);
    const uv = pg.attributes.uv, pos = pg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / L + 0.5, pos.getZ(i) / H + 0.5);
    const pcbMat = HW.mat.std({ color: 0xffffff, roughness: 0.42, metalness: 0.05, map: HW.pcbTex(2048, 512, { seed: 5, n: 520, lw: 1.6, pads: [], base: '#0b5a2a', trace: '#168a42' }) });
    const pcb = HW.part('ram_pcb', [new T.Mesh(pg, pcbMat)], { explode: [0, 0, 0], order: 5 });
    /* ---- gold contacts: 144 per side, merged ---- */
    const fingers = [], nF = 144, pitch = (L - 0.5) / nF, fw = pitch * 0.62;
    const fg = new T.BoxGeometry(fw, 0.022, 0.92);
    for (const side of [1, -1]) {
      const items = [];
      for (let i = 0; i < nF; i++) {
        const x = -L / 2 + 0.25 + (i + 0.5) * pitch; if (Math.abs(x + 1.2) < 0.2) continue;
        items.push([fg, HW.mx(x, side * (TH / 2 + 0.008), -H / 2 + 0.52)]);
      }
      fingers.push(HW.merge(items, HW.mat.gold()));
    }
    const contacts = HW.part('ram_contacts', fingers, { explode: [0, -1.4, -0.9], order: 4 });
    /* ---- DRAM chips: FBGA-style black epoxy packages, 8 per side (16 total on a dual-sided module) ---- */
    const chipMat = HW.mat.std({ color: 0x121214, roughness: 0.52, metalness: 0.15 });
    const chipGeo = HW.rbox(1.12, 0.1, 1.42, 0.045);
    const cw = HW.chipTex(['EDU-MEM', 'D4A8G085', 'LOT  2601', 'DDR4-3200'], { size: 21 });
    const chips = [];
    const mk = (side, i) => {
      const x = -4.78 + i * 1.368, z = 0.28;
      const grp = new T.Group(); const m = new T.Mesh(chipGeo, chipMat); grp.add(m);
      const d = HW.decal(1.0, 1.25, cw, [0, 0.052, 0]); grp.add(d);
      grp.position.set(x, side * (TH / 2 + 0.05), z); if (side < 0) grp.rotation.x = Math.PI;
      return grp;
    };
    for (let i = 0; i < 8; i++) chips.push(mk(1, i));
    /* the back side carries 8 more chips (kept under a label on the front side in teardown) */
    for (let i = 0; i < 8; i++) chips.push(mk(-1, i));
    const dram = HW.part('ram_dram', chips, { explode: [0, 1.6, 0], order: 2 });
    /* ---- SPD EEPROM: small 8-pin SOIC next to the contacts ---- */
    const spd = new T.Group();
    spd.add(new T.Mesh(HW.rbox(0.5, 0.075, 0.42, 0.02), chipMat));
    const lg = new T.BoxGeometry(0.05, 0.02, 0.1), li = [];
    for (let k = 0; k < 4; k++) { li.push([lg, HW.mx(-0.18 + k * 0.12, -0.02, 0.24)]); li.push([lg, HW.mx(-0.18 + k * 0.12, -0.02, -0.24)]); }
    spd.add(HW.merge(li, HW.mat.solder()));
    spd.add(HW.decal(0.42, 0.34, HW.chipTex(['SPD', '5118'], { size: 38 }), [0, 0.04, 0]));
    spd.position.set(4.2, TH / 2 + 0.04, -0.8);
    const spdPart = HW.part('ram_spd', [spd], { explode: [0, 2.3, 0], order: 3 });
    /* ---- SMD capacitors / resistors (0402-0603 style) ---- */
    const bodyG = new T.BoxGeometry(0.1, 0.05, 0.05), capG = new T.BoxGeometry(0.02, 0.055, 0.052);
    const bodies = [], caps = [];
    for (const side of [1, -1]) {
      for (let k = 0; k < 46; k++) {
        const x = -6.2 + R() * 12.4, z = -0.35 + (R() - 0.5) * 0.28; if (Math.abs(x + 1.2) < 0.3) continue;
        const rot = R() > 0.85 ? Math.PI / 2 : 0, y = side * (TH / 2 + 0.028);
        bodies.push([bodyG, HW.mx(x, y, z, 0, rot, 0)]);
        const o = 0.045, dx = Math.cos(rot) * o, dz = -Math.sin(rot) * o;
        caps.push([capG, HW.mx(x + dx, y, z + dz, 0, rot, 0)], [capG, HW.mx(x - dx, y, z - dz, 0, rot, 0)]);
      }
    }
    const smd = HW.part('ram_smd', [HW.merge(bodies, HW.mat.std({ color: 0x4a3524, roughness: 0.6 })), HW.merge(caps, HW.mat.solder())], { explode: [0, 1.0, 0], order: 3 });
    /* ---- label sticker covering the 2nd bank on the front ---- */
    const lab = HW.tex(1024, 220, (c, w, h) => {
      c.fillStyle = '#e9e9ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b2a49'; c.fillRect(0, 0, w, 48);
      c.fillStyle = '#fff'; c.font = 'bold 32px sans-serif'; c.fillText('DDR4  8GB  1Rx8  PC4-3200AA-UA2-11', 18, 36);
      c.fillStyle = '#111'; c.font = '28px monospace'; c.fillText('P/N  EDU-D4-8G-3200', 18, 100); c.fillText('S/N  LAB-0001-RAM', 18, 140);
      c.fillStyle = '#111'; for (let i = 0; i < 70; i++) c.fillRect(640 + i * 5, 80 + 0, 1 + (i % 3), 90);
      c.fillStyle = '#555'; c.font = '22px monospace'; c.fillText('1.2V  CL22  UNBUFFERED  NON-ECC', 18, 190);
    });
    const label = HW.part('ram_label', [HW.decal(5.4, 1.12, lab, [1.4, TH / 2 + 0.115, 0.6], false)], { explode: [0, 3.2, 0], order: 1 });
    root.add(pcb, contacts, dram, spdPart, smd, label);
    return root;
  };
  /* part metadata for the viewer: id -> {ar,en,pos,...}. Texts that make factual claims live in models3d.json (verified), not here. */
  HW.meta = HW.meta || {};
  HW.meta.ram = { title: 'وحدة الذاكرة RAM', parts: { ram_pcb: 'اللوحة المطبوعة PCB', ram_contacts: 'الأطراف الذهبية', ram_dram: 'شرائح الذاكرة DRAM', ram_spd: 'شريحة SPD', ram_smd: 'مكوّنات SMD', ram_label: 'ملصق المواصفات' } };
})(typeof window !== 'undefined' ? window : globalThis);
