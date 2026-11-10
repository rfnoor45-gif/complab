/* Hardware model builders — shared helpers.
   Units: centimetres. All models are authored procedurally with THREE (MIT) and exported to .glb by tools/glb/build_glb.js,
   so every component is a separate named node (extras: partId, explode, order) and every texture is drawn by us (no third-party assets). */
(function (g) {
  const T = g.THREE; const HW = (g.HW = g.HW || {});
  /* deterministic RNG so rebuilt GLBs are byte-stable */
  HW.rng = function (seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  HW.tex = function (w, h, draw, o = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); if (o.offset) t.offset.set(o.offset[0], o.offset[1]); }
    return t;
  };
  const M = (o) => new T.MeshStandardMaterial(o);
  HW.mat = {
    std: M,
    gold: () => M({ color: 0xf0c85a, metalness: 0.9, roughness: 0.28, emissive: 0x2a1c00, emissiveIntensity: 0.35 }),
    solder: () => M({ color: 0xbfc3c8, metalness: 1, roughness: 0.4 }),
    alu: (c = 0xb8bec8, r = 0.38) => M({ color: c, metalness: 0.92, roughness: r }),
    steel: (c = 0x9aa1aa, r = 0.45) => M({ color: c, metalness: 0.85, roughness: r }),
    plastic: (c, r = 0.55) => M({ color: c, metalness: 0.02, roughness: r }),
    black: (r = 0.6) => M({ color: 0x141414, metalness: 0.05, roughness: r }),
    copper: () => M({ color: 0xc7763a, metalness: 1, roughness: 0.35 }),
    rubber: () => M({ color: 0x0c0c0c, metalness: 0, roughness: 0.85 }),
  };
  /* ---- geometry ---- */
  const rbox = (w, h, d, r = 0.03) => new T.RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  HW.rbox = rbox;
  HW.mesh = function (geo, mat, pos, rot, id) { const m = new T.Mesh(geo, mat); if (pos) m.position.set(pos[0], pos[1], pos[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); if (id) m.userData.partId = id; return m; };
  HW.box = (w, h, d, mat, pos, r = 0.03, rot) => HW.mesh(r ? rbox(w, h, d, r) : new T.BoxGeometry(w, h, d), mat, pos, rot);
  HW.cyl = (rt, rb, h, mat, pos, seg = 28, rot) => HW.mesh(new T.CylinderGeometry(rt, rb, h, seg), mat, pos, rot);
  /* merge many [geometry, matrix] into one mesh (one draw call) — all inputs must be indexed with position/normal/uv */
  HW.merge = function (items, mat) {
    const gs = items.map(([geo, m]) => { const c = geo.clone(); if (m) c.applyMatrix4(m); return c; });
    return new T.Mesh(T.BufferGeometryUtils.mergeGeometries(gs, false), mat);
  };
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(), _p = new T.Vector3();
  HW.mx = function (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz); return new T.Matrix4().compose(_p, _q, _s); };
  /* flat decal (printed marking) lying on a face; textured plane with alpha */
  HW.decal = function (w, d, tex, pos, flip) { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = flip ? Math.PI / 2 : -Math.PI / 2; m.position.set(pos[0], pos[1], pos[2]); return m; };
  /* a "part" = named group; every mesh below it carries partId so a ray hit resolves to a component id */
  HW.part = function (id, kids, o = {}) {
    const grp = new T.Group(); grp.name = id; grp.userData = { partId: id, explode: o.explode || [0, 0, 0], order: o.order == null ? 0 : o.order };
    kids.forEach((k) => grp.add(k));
    grp.traverse((n) => { if (n.isMesh) { n.userData.partId = id; n.name = id + '_' + n.id; } });
    return grp;
  };
  /* --- recurring textures --- */
  /* printed circuit board: solder-mask colour + routed traces + vias. pads: [[cx,cy,w,h,cols,rows],...] in 0..1 uv units draw gold BGA pads */
  HW.pcbTex = function (w, h, o = {}) {
    const R = HW.rng(o.seed || 7), base = o.base || '#0d5a2c', tr = o.trace || '#17803f', n = o.n || 260;
    return HW.tex(w, h, (c) => {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        c.strokeStyle = tr; c.globalAlpha = 0.35 + R() * 0.4; c.lineWidth = (o.lw || 2) * (0.6 + R());
        let x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y);
        const segs = 2 + Math.floor(R() * 4);
        for (let s = 0; s < segs; s++) { const L = (10 + R() * 70) * (w / 1024 + 0.5), dir = Math.floor(R() * 8) * Math.PI / 4; x += Math.cos(dir) * L; y += Math.sin(dir) * L; c.lineTo(x, y); }
        c.stroke();
        c.globalAlpha = 0.9; c.fillStyle = '#c9a74a'; c.beginPath(); c.arc(x, y, (o.lw || 2) * 1.1, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      (o.pads || []).forEach(([cx, cy, pw, ph, cols, rows]) => {
        const sw = pw * w / cols, sh = ph * h / rows;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { c.fillStyle = '#d4b24c'; c.beginPath(); c.arc(cx * w - pw * w / 2 + (i + .5) * sw, cy * h - ph * h / 2 + (j + .5) * sh, Math.min(sw, sh) * 0.3, 0, 7); c.fill(); }
      });
      (o.silk || []).forEach(([txt, x, y, sz]) => { c.fillStyle = 'rgba(245,245,235,.85)'; c.font = `${sz}px monospace`; c.fillText(txt, x * w, y * h); });
      /* mounting-hole / fiducial dots */
      c.globalAlpha = 1;
    }, o.tx);
  };
  /* black epoxy package marking */
  HW.chipTex = function (lines, o = {}) {
    const w = 256, h = 256; return HW.tex(w, h, (c) => {
      c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(235,235,235,.82)'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.font = `bold ${o.size || 26}px "Courier New", monospace`;
      lines.forEach((t, i) => c.fillText(t, 26, 62 + i * (o.size || 26) * 1.5));
      c.beginPath(); c.arc(w - 36, h - 36, 8, 0, 7); c.fillStyle = 'rgba(235,235,235,.8)'; c.fill();
    });
  };
  HW.brushedTex = function (base, o = {}) { const R = HW.rng(o.seed || 3); return HW.tex(512, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { c.strokeStyle = `rgba(${R() > .5 ? 255 : 0},${R() > .5 ? 255 : 0},${R() > .5 ? 255 : 0},${0.03 + R() * 0.05})`; c.lineWidth = 1; const y = R() * h; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (R() - .5) * 3); c.stroke(); } }); };
  /* camera framing helper used by viewer + exporter */
  HW.bounds = function (obj) { const b = new T.Box3().setFromObject(obj); const s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()); return { size: s.toArray(), center: c.toArray(), radius: s.length() / 2 }; };
})(typeof window !== 'undefined' ? window : globalThis);
