/* Desktop CPU package (LGA style), teardown order: IHS -> thermal interface -> die -> substrate(+caps) -> LGA pads. cm. */
(function (g) {
  const T = g.THREE, HW = g.HW; HW.builders = HW.builders || {};
  const S = 3.75; /* substrate edge */
  const dieTex = () => HW.tex(1024, 768, (c, w, h) => {
    const R = HW.rng(21); const g1 = c.createLinearGradient(0, 0, w, h); g1.addColorStop(0, '#3b4a78'); g1.addColorStop(1, '#273056'); c.fillStyle = g1; c.fillRect(0, 0, w, h);
    const block = (x, y, bw, bh, col, hatch) => { c.fillStyle = col; c.fillRect(x, y, bw, bh); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; for (let i = 0; i < (hatch || 60); i++) { const yy = y + R() * bh; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + bw, yy); c.stroke(); } for (let i = 0; i < (hatch || 60); i++) { const xx = x + R() * bw; c.strokeStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(xx, y); c.lineTo(xx, y + bh); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,.35)'; c.strokeRect(x + .5, y + .5, bw - 1, bh - 1); };
    /* 4 cores with L2, shared L3 strip, system agent, integrated graphics, I/O ring — generic floorplan, not a specific product */
    for (let i = 0; i < 4; i++) { const x = 40 + i * 195; block(x, 50, 175, 170, '#6a5aa8', 90); block(x + 8, 150, 159, 62, '#54a0b8', 70); }
    block(40, 232, 770, 70, '#4b8f78', 130);
    for (let i = 0; i < 4; i++) block(40 + i * 195, 314, 175, 40, '#9a6c4a', 40);
    block(40, 370, 520, 330, '#b5688a', 220);
    block(576, 370, 214, 150, '#8aa04a', 90); block(576, 534, 214, 166, '#5a78c2', 90);
    c.strokeStyle = 'rgba(255,224,150,.55)'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20);
    for (let i = 0; i < 90; i++) { c.fillStyle = '#d8b24a'; c.fillRect(24 + (i * (w - 60)) / 90, 18, 6, 10); c.fillRect(24 + (i * (w - 60)) / 90, h - 28, 6, 10); }
    c.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 4000; i++) c.fillRect(R() * w, R() * h, 1, 1);
  });
  const padTex = () => HW.tex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#1b7a3c'; c.fillRect(0, 0, w, h); const n = 36, st = (w - 120) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const cx = 60 + (i + .5) * st, cy = 60 + (j + .5) * st; if (Math.abs(i - n / 2) < 9 && Math.abs(j - n / 2) < 9) continue; const gr = c.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, st * 0.38); gr.addColorStop(0, '#fff0b0'); gr.addColorStop(1, '#c79a2a'); c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, st * 0.36, 0, 7); c.fill(); }
    c.fillStyle = '#e8c860'; c.beginPath(); c.moveTo(20, 20); c.lineTo(90, 20); c.lineTo(20, 90); c.fill(); /* pin-1 triangle */
  });
  HW.builders.cpu = function () {
    const root = new T.Group(); root.name = 'cpu'; const R = HW.rng(31);
    const subMat = HW.mat.std({ color: 0x0f5a2b, roughness: 0.5, metalness: 0.05, map: HW.pcbTex(1024, 1024, { seed: 9, n: 160, lw: 1.5, base: '#0f5a2b', trace: '#1f8a4a' }) });
    const subG = new T.BoxGeometry(S, 0.1, S);
    const subMats = [subMat, subMat, subMat, HW.mat.std({ map: padTex(), roughness: 0.35, metalness: 0.5 }), subMat, subMat]; /* +x -x +y -y +z -z */
    /* BoxGeometry face order: px,nx,py,ny,pz,nz ; -y face is underside */
    subMats[2] = HW.mat.std({ roughness: 0.5, metalness: 0.05, map: HW.pcbTex(1024, 1024, { seed: 14, n: 220, lw: 1.5, base: '#0f5a2b', trace: '#26a05a' }) });
    const sub = new T.Mesh(subG, subMats); const subP = HW.part('cpu_substrate', [sub], { explode: [0, -0.6, 0], order: 3 });
    /* SMD capacitors: ring around the die on top and centre cluster underneath (merged) */
    const bg = new T.BoxGeometry(0.1, 0.07, 0.05), eg = new T.BoxGeometry(0.025, 0.075, 0.052), bd = [], ed = [];
    const addC = (x, y, z, rot) => { bd.push([bg, HW.mx(x, y, z, 0, rot, 0)]); const o = 0.04; ed.push([eg, HW.mx(x + Math.cos(rot) * o, y, z - Math.sin(rot) * o, 0, rot, 0)], [eg, HW.mx(x - Math.cos(rot) * o, y, z + Math.sin(rot) * o, 0, rot, 0)]); };
    for (let k = 0; k < 56; k++) { const sd = k % 4, t = (R() - 0.5) * 3.0, e = 1.62; const p = sd === 0 ? [t, e] : sd === 1 ? [t, -e] : sd === 2 ? [e, t] : [-e, t]; addC(p[0], 0.085, p[1], sd < 2 ? 0 : Math.PI / 2); }
    const nTop = bd.length;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) addC(-0.7 + i * 0.13, -0.085, -0.7 + j * 0.13, (i + j) % 2 ? 0 : Math.PI / 2);
    const bm = HW.mat.std({ color: 0x5a4030, roughness: 0.6 }), em = HW.mat.solder();
    const smd = HW.part('cpu_caps', [HW.merge(bd.slice(0, nTop), bm), HW.merge(ed.slice(0, nTop * 2), em)], { explode: [0, 0.9, 2.2], order: 3 });
    sub.add(HW.merge(bd.slice(nTop), bm), HW.merge(ed.slice(nTop * 2), em));
    /* die (silicon) */
    const dieM = HW.mat.std({ map: dieTex(), roughness: 0.25, metalness: 0.55 });
    const dieBox = new T.Mesh(new T.BoxGeometry(1.45, 0.075, 1.1), [HW.mat.std({ color: 0x20243a, roughness: .4, metalness: .6 }), HW.mat.std({ color: 0x20243a, roughness: .4, metalness: .6 }), dieM, HW.mat.std({ color: 0x20243a }), HW.mat.std({ color: 0x20243a, roughness: .4, metalness: .6 }), HW.mat.std({ color: 0x20243a, roughness: .4, metalness: .6 })]);
    dieBox.position.set(0, 0.1 + 0.0375 + 0.0, 0);
    const die = HW.part('cpu_die', [dieBox], { explode: [0, 1.6, 0], order: 2 });
    /* thermal interface layer (solder/paste) */
    const tim = new T.Mesh(new T.BoxGeometry(1.5, 0.018, 1.15), HW.mat.std({ color: 0xd5d8dc, roughness: 0.45, metalness: 0.8 })); tim.position.set(0, 0.1 + 0.075 + 0.009, 0);
    const timP = HW.part('cpu_tim', [tim], { explode: [0, 2.6, 0], order: 1 });
    /* IHS: flange + raised plate with brushed top and generic laser marking */
    const ihsTop = HW.tex(1024, 1024, (c, w, h) => {
      c.fillStyle = '#b9bcc2'; c.fillRect(0, 0, w, h); const Rr = HW.rng(4); for (let i = 0; i < 2200; i++) { { const v = Rr() > .5 ? 255 : 60; c.strokeStyle = `rgba(${v},${v},${v},${0.03 + Rr() * 0.06})`; } c.lineWidth = 1; const y = Rr() * h; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (Rr() - .5) * 4); c.stroke(); }
      c.fillStyle = 'rgba(30,30,35,.78)'; c.font = 'bold 74px "Courier New", monospace'; c.textAlign = 'center'; c.fillText('EDU-CORE', w / 2, 360); c.font = '54px "Courier New", monospace'; c.fillText('i4-LAB  3.6GHz', w / 2, 450); c.font = '40px "Courier New", monospace'; c.fillText('SR-EDU01  LOT 2601', w / 2, 560); c.fillText('MALAYSIA-LAB', w / 2, 620);
      c.strokeStyle = 'rgba(30,30,35,.5)'; c.lineWidth = 3; c.strokeRect(60, 60, w - 120, h - 120);
    });
    const metal = HW.mat.std({ color: 0xc4c7cc, metalness: 1, roughness: 0.3 });
    const plate = new T.Mesh(new T.BoxGeometry(3.0, 0.2, 3.0), [metal, metal, HW.mat.std({ map: ihsTop, metalness: 0.9, roughness: 0.32 }), metal, metal, metal]);
    plate.position.y = 0.1 + 0.075 + 0.02 + 0.1 + 0.0;
    const flange = new T.Mesh(HW.rbox(3.45, 0.06, 3.45, 0.14), metal); flange.position.y = 0.1 + 0.075 + 0.02 + 0.03;
    const ihs = HW.part('cpu_ihs', [plate, flange], { explode: [0, 3.8, 0], order: 0 });
    root.add(subP, smd, die, timP, ihs);
    return root;
  };
})(typeof window !== 'undefined' ? window : globalThis);
