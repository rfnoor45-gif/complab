/* Learn3D engine: renderer backends + camera + pointer interaction. No lesson content lives here.
   Backends: 'three' (WebGL via three.js, used when the library is present) and 'canvas' (own perspective
   renderer on a 2D canvas, used as fallback when three.js or WebGL is unavailable).
   Scene description (spec): parts[] each with boxes[{p:[x,y,z], s:[w,h,d], c:'#rrggbb', a?:alpha, shell?:bool}]. */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {});
  const v3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const FACES = [ // normal, 4 corner signs
    { n: [0, 0, 1], v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
    { n: [0, 0, -1], v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
    { n: [1, 0, 0], v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
    { n: [-1, 0, 0], v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
    { n: [0, 1, 0], v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
    { n: [0, -1, 0], v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
  ];
  const LIGHT = v3.norm([0.4, 0.9, 0.5]);

  /* ---------- Canvas backend ---------- */
  class CanvasBackend {
    constructor(container, spec, theme) {
      this.name = 'canvas'; this.spec = spec; this.theme = theme;
      this.cv = document.createElement('canvas'); this.cv.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
      container.appendChild(this.cv); this.ctx = this.cv.getContext('2d');
      this.off = {}; this.hidden = {}; this.sel = null; this.polys = []; this.cam = null; this.active = {}; this.flows = []; this.flowT = 0;
      this.resize();
    }
    get el() { return this.cv; }
    resize() {
      const r = this.cv.getBoundingClientRect(), d = Math.min(g.devicePixelRatio || 1, 2);
      this.W = Math.max(1, Math.round(r.width)); this.H = Math.max(1, Math.round(r.height));
      this.cv.width = this.W * d; this.cv.height = this.H * d; this.ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    setOffset(id, o) { this.off[id] = o; }
    setHidden(id, h) { this.hidden[id] = h; }
    setSelected(id) { this.sel = id; }
    setActive(ids) { this.active = {}; (ids || []).forEach((i) => (this.active[i] = true)); }
    setFlows(f) { this.flows = f || []; }
    center(id) {
      const part = this.spec.parts.find((p) => p.id === id); if (!part) return null; const o = this.off[id] || [0, 0, 0];
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const b of part.boxes) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b.p[k] - b.s[k] / 2); hi[k] = Math.max(hi[k], b.p[k] + b.s[k] / 2); }
      return [(lo[0] + hi[0]) / 2 + o[0], (lo[1] + hi[1]) / 2 + o[1], (lo[2] + hi[2]) / 2 + o[2]];
    }
    setTheme(t) { this.theme = t; }
    render(cam) {
      this.cam = cam; const { ctx, W, H } = this;
      ctx.clearRect(0, 0, W, H);
      const eye = [cam.target[0] + cam.r * (cam.fit || 1) * Math.sin(cam.phi) * Math.sin(cam.theta), cam.target[1] + cam.r * (cam.fit || 1) * Math.cos(cam.phi), cam.target[2] + cam.r * (cam.fit || 1) * Math.sin(cam.phi) * Math.cos(cam.theta)];
      const f = v3.norm(v3.sub(cam.target, eye)), rgt = v3.norm(v3.cross(f, [0, 1, 0])), up = v3.cross(rgt, f);
      const sc = (Math.min(H, W * 0.85) / 2) / Math.tan((40 * Math.PI) / 360);
      const proj = (p) => { const d = v3.sub(p, eye), z = v3.dot(d, f); return { x: W / 2 + (v3.dot(d, rgt) / z) * sc, y: H / 2 - (v3.dot(d, up) / z) * sc, z }; };
      const faces = [], shells = [];
      for (const part of this.spec.parts) {
        if (this.hidden[part.id]) continue;
        const o = this.off[part.id] || [0, 0, 0];
        for (const b of part.boxes) {
          const c = [b.p[0] + o[0], b.p[1] + o[1], b.p[2] + o[2]], h = [b.s[0] / 2, b.s[1] / 2, b.s[2] / 2];
          for (const fc of FACES) {
            const ctr = [c[0] + fc.n[0] * h[0], c[1] + fc.n[1] * h[1], c[2] + fc.n[2] * h[2]];
            if (v3.dot(fc.n, v3.sub(eye, ctr)) <= 0 && !b.shell) continue;
            const pts = fc.v.map((s) => proj([c[0] + s[0] * h[0], c[1] + s[1] * h[1], c[2] + s[2] * h[2]]));
            if (pts.some((q) => q.z <= 0.1)) continue;
            const item = { part: part.id, pts, z: proj(ctr).z, shade: 0.42 + 0.58 * Math.max(0, v3.dot(fc.n, LIGHT)), color: b.c, shell: !!b.shell, a: b.a };
            (b.shell ? shells : faces).push(item);
          }
        }
      }
      faces.sort((a, b) => b.z - a.z);
      const accent = hex(this.theme.accent || '#ffcf33');
      for (const fc of faces) {
        let [r, gg, bl] = hex(fc.color).map((v) => v * fc.shade);
        if (fc.part === this.sel) { r = r * 0.6 + accent[0] * 0.4; gg = gg * 0.6 + accent[1] * 0.4; bl = bl * 0.6 + accent[2] * 0.4; }
        ctx.beginPath(); fc.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
        ctx.fillStyle = this.theme.holo ? `rgba(${r | 0},${gg | 0},${bl | 0},.34)` : `rgb(${r | 0},${gg | 0},${bl | 0})`; ctx.fill();
        if (this.theme.neon && fc.part !== this.sel && !this.active[fc.part]) { const c = hex(fc.color); ctx.lineWidth = 1.2; ctx.strokeStyle = `rgba(${Math.min(255, c[0] + 90)},${Math.min(255, c[1] + 90)},${Math.min(255, c[2] + 90)},.85)`; ctx.stroke(); continue; }
        const act = this.active[fc.part];
        ctx.lineWidth = fc.part === this.sel || act ? 2.5 : 1; ctx.strokeStyle = act ? '#ff7a1a' : fc.part === this.sel ? this.theme.accent : 'rgba(0,0,0,.35)'; ctx.stroke();
      }
      for (const fc of shells) { // translucent shell, drawn last
        ctx.beginPath(); fc.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
        ctx.fillStyle = `rgba(${hex(fc.color).join(',')},${fc.a || 0.08})`; ctx.fill();
        ctx.lineWidth = fc.part === this.sel ? 2.5 : 1; ctx.strokeStyle = fc.part === this.sel ? this.theme.accent : this.theme.line; ctx.stroke();
      }
      this.polys = faces.slice().reverse().concat(shells.slice().reverse()); // front-most first; shell last
      for (const fl of this.flows) { // data-flow arrows between parts, with a moving packet
        const a = this.center(fl.from), b = this.center(fl.to); if (!a || !b || this.hidden[fl.from] || this.hidden[fl.to]) continue;
        const A = proj(a), B = proj(b); if (A.z <= 0.1 || B.z <= 0.1) continue;
        ctx.save(); ctx.strokeStyle = fl.color || '#ff7a1a'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.setLineDash([]);
        const t = this.flowT % 1, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t;
        const ang = Math.atan2(B.y - A.y, B.x - A.x); ctx.fillStyle = fl.color || '#ff7a1a';
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x - 12 * Math.cos(ang - 0.4), B.y - 12 * Math.sin(ang - 0.4)); ctx.lineTo(B.x - 12 * Math.cos(ang + 0.4), B.y - 12 * Math.sin(ang + 0.4)); ctx.closePath(); ctx.fill();
        if (fl.label) { ctx.font = '600 12px system-ui,sans-serif'; ctx.textAlign = 'center'; const lx = (A.x + B.x) / 2, ly = (A.y + B.y) / 2 - 8; const w = ctx.measureText(fl.label).width + 10; ctx.fillStyle = 'rgba(20,20,20,.78)'; ctx.fillRect(lx - w / 2, ly - 13, w, 18); ctx.fillStyle = '#fff'; ctx.fillText(fl.label, lx, ly); }
        ctx.restore();
      }
    }
    pick(x, y) {
      for (const fc of this.polys) if (inPoly(fc.pts, x, y)) return fc.part;
      return null;
    }
    dispose() { this.cv.remove(); }
  }
  function inPoly(pts, x, y) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  }

  /* ---------- three.js backend (WebGL). Same interface. ---------- */
  class ThreeBackend {
    constructor(container, spec, theme) {
      const T = g.THREE; this.T = T; this.name = 'three'; this.spec = spec; this.theme = theme;
      this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2));
      this.renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
      container.appendChild(this.renderer.domElement);
      this.scene = new T.Scene();
      this.scene.add(new T.HemisphereLight(0xffffff, 0x445566, 0.9));
      const dl = new T.DirectionalLight(0xffffff, 0.8); dl.position.set(4, 9, 5); this.scene.add(dl);
      this.camera = new T.PerspectiveCamera(40, 1, 0.1, 200);
      this.groups = {}; this.mats = {}; this.ray = new T.Raycaster(); this.sel = null;
      for (const part of spec.parts) {
        const grp = new T.Group(); grp.userData.part = part.id; this.groups[part.id] = grp; this.mats[part.id] = [];
        for (const b of part.boxes) {
          const m = new T.MeshStandardMaterial({ color: b.c, roughness: 0.6, metalness: 0.15, transparent: !!b.shell, opacity: b.shell ? b.a || 0.1 : 1, depthWrite: !b.shell });
          const mesh = new T.Mesh(new T.BoxGeometry(b.s[0], b.s[1], b.s[2]), m);
          mesh.position.set(b.p[0], b.p[1], b.p[2]); mesh.userData.part = part.id; mesh.renderOrder = b.shell ? 2 : 0;
          grp.add(mesh); this.mats[part.id].push(m);
          if (b.shell) { const e = new T.LineSegments(new T.EdgesGeometry(mesh.geometry), new T.LineBasicMaterial({ color: 0x889aa6 })); e.position.copy(mesh.position); grp.add(e); }
        }
        this.scene.add(grp);
      }
      this.resize();
    }
    get el() { return this.renderer.domElement; }
    resize() {
      const r = this.renderer.domElement.getBoundingClientRect(); const W = Math.max(1, r.width), H = Math.max(1, r.height);
      this.renderer.setSize(W, H, false); this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); this.W = W; this.H = H;
    }
    setOffset(id, o) { this.groups[id].position.set(o[0], o[1], o[2]); }
    setHidden(id, h) { this.groups[id].visible = !h; }
    setSelected(id) {
      this.sel = id;
      for (const k in this.mats) for (const m of this.mats[k]) { m.emissive = m.emissive || new this.T.Color(0); m.emissive.set(0x000000); if (m.color && m.userData) { m.userData.c0 = m.userData.c0 || m.color.clone(); m.color.copy(m.userData.c0); if (id && k !== id) m.color.multiplyScalar(0.5); } }
    }
    setActive() {}
    setFlows() {}
    setTheme(t) { this.theme = t; }
    render(cam) {
      const eye = [cam.target[0] + cam.r * (cam.fit || 1) * Math.sin(cam.phi) * Math.sin(cam.theta), cam.target[1] + cam.r * (cam.fit || 1) * Math.cos(cam.phi), cam.target[2] + cam.r * (cam.fit || 1) * Math.sin(cam.phi) * Math.cos(cam.theta)];
      this.camera.position.set(eye[0], eye[1], eye[2]); this.camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
      this.renderer.render(this.scene, this.camera);
    }
    pick(x, y) {
      const T = this.T; this.ray.setFromCamera(new T.Vector2((x / this.W) * 2 - 1, -(y / this.H) * 2 + 1), this.camera);
      const hits = this.ray.intersectObjects(this.scene.children, true).filter((h) => h.object.isMesh && h.object.parent.visible);
      const solid = hits.find((h) => !h.object.material.transparent) || hits[0];
      return solid ? solid.object.userData.part : null;
    }
    dispose() { this.renderer.dispose(); this.renderer.domElement.remove(); }
  }

  /* ---------- Viewer: camera + interaction + frame loop ---------- */
  class Viewer {
    constructor(container, spec, opts = {}) {
      this.opts = opts; this.spec = spec; this.container = container;
      const theme = opts.theme || { accent: '#ffcf33', line: 'rgba(120,140,150,.8)' };
      let be = null;
      if (opts.backend !== 'canvas' && g.THREE) { try { be = new ThreeBackend(container, spec, theme); } catch (e) { be = null; } }
      this.backend = be || new CanvasBackend(container, spec, theme);
      this.cam = Object.assign({ theta: 0.75, phi: 1.05, r: 27, target: [0, 0.5, 0] }, spec.camera || {});
      this.home = Object.assign({}, this.cam);
      this.drag = new Map(); this.pinch = 0; this.flowSpeed = 1; this.hasFlows = false; this._bind(); this._last = performance.now(); this._raf = 0; this.dirty = true;
      this._ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { this.backend.resize(); this.dirty = true; }) : null;
      if (this._ro) this._ro.observe(container);
      this.autoRotate = opts.autoRotate || 0; this.running = true; this._tick = this._tick.bind(this); this._raf = requestAnimationFrame(this._tick);
    }
    get backendName() { return this.backend.name; }
    _tick(now) {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this._last) / 1000); this._last = now;
      if (this.opts.onFrame && this.opts.onFrame(dt)) this.dirty = true;
      if (this.autoRotate) { this.cam.theta += dt * this.autoRotate; this.dirty = true; }
      if (this.hasFlows) { this.backend.flowT = (this.backend.flowT || 0) + dt * 0.8 * this.flowSpeed; this.dirty = true; }
      if (this.dirty) { this.backend.render(this.cam); this.dirty = false; }
      this._raf = requestAnimationFrame(this._tick);
    }
    _bind() {
      const el = this.backend.el;
      const pos = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      el.addEventListener('pointerdown', (e) => { el.setPointerCapture && el.setPointerCapture(e.pointerId); this.drag.set(e.pointerId, { s: pos(e), p: pos(e), t: performance.now(), moved: 0 }); if (this.drag.size === 2) this.pinch = this._pd(); });
      el.addEventListener('pointermove', (e) => {
        const d = this.drag.get(e.pointerId); if (!d) return; const p = pos(e), dx = p[0] - d.p[0], dy = p[1] - d.p[1]; d.p = p; d.moved += Math.abs(dx) + Math.abs(dy);
        if (this.drag.size === 1) { this.cam.theta -= dx * 0.008; this.cam.phi = Math.min(Math.PI - 0.1, Math.max(0.1, this.cam.phi - dy * 0.008)); this.dirty = true; }
        else if (this.drag.size === 2) { const nd = this._pd(); if (this.pinch > 0 && nd > 0) this.zoomBy(this.pinch / nd); this.pinch = nd; }
      });
      const up = (e) => {
        const d = this.drag.get(e.pointerId); this.drag.delete(e.pointerId); this.pinch = 0;
        if (d && e.type === 'pointerup' && d.moved < 8 && performance.now() - d.t < 500 && this.opts.onSelect) this.opts.onSelect(this.backend.pick(d.s[0], d.s[1]));
      };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
    }
    _pd() { const a = [...this.drag.values()]; return a.length < 2 ? 0 : Math.hypot(a[0].p[0] - a[1].p[0], a[0].p[1] - a[1].p[1]); }
    zoomBy(k) { this.cam.r = Math.min(70, Math.max(8, this.cam.r * k)); this.dirty = true; }
    resetCamera() { Object.assign(this.cam, this.home); this.dirty = true; }
    setOffset(id, o) { this.backend.setOffset(id, o); this.dirty = true; }
    setHidden(id, h) { this.backend.setHidden(id, h); this.dirty = true; }
    setSelected(id) { this.backend.setSelected(id); this.dirty = true; }
    setTheme(t) { this.backend.setTheme(t); this.dirty = true; }
    setActive(ids) { this.backend.setActive(ids); this.dirty = true; }
    setFlows(f) { this.hasFlows = !!(f && f.length); this.backend.setFlows(f); this.dirty = true; }
    /** Replaces the scene (used when the student drills into another level). */
    setSpec(spec) {
      this.backend.dispose(); this.spec = spec; this.drag.clear(); this.pinch = 0; this.hasFlows = false;
      const th = this.backend.theme; this.backend = new CanvasBackend(this.container, spec, th); this._bind();
      this.cam = Object.assign({ theta: 0.75, phi: 1.05, r: 27, target: [0, 0.5, 0], fit: 1 }, spec.camera || {}); this.home = Object.assign({}, this.cam); this.backend.render(this.cam); this.dirty = false;
    }
    dispose() { this.running = false; cancelAnimationFrame(this._raf); if (this._ro) this._ro.disconnect(); this.backend.dispose(); }
  }
  L.Viewer = Viewer; L.CanvasBackend = CanvasBackend; L.ThreeBackend = ThreeBackend;
})(typeof window !== 'undefined' ? window : globalThis);
