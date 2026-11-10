/* Learn3D.GLViewer — real WebGL (three.js) viewer for GLB hardware models.
   - Same surface as the old canvas Viewer: setSpec / setSelected / setOffset / setHidden / setActive / setFlows / resetCamera / dispose
   - Selection is a real THREE.Raycaster hit-test against the meshes; the hit mesh's userData.partId is the component id.
   - Touch: the canvas owns every gesture inside the stage (touch-action:none): drag = rotate, pinch = zoom, two fingers = move. Touches outside the stage scroll the page. Nothing here is position:fixed/sticky. */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {}); const T = g.THREE;
  const cache = {}; /* src -> Promise<gltf> */
  L.GLBDATA = L.GLBDATA || {}; /* name -> base64 (inlined or injected by the host) */
  /* Bytes for a model: inlined base64 (Flutter host injects it) or L.glbLoader(name) -> Promise<ArrayBuffer> (the web build fetches the .glb file next to the page) */
  L.glbBytes = function (name) {
    const b64 = L.GLBDATA[name]; if (b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return Promise.resolve(u.buffer); }
    if (L.glbLoader) return Promise.resolve(L.glbLoader(name)).then((buf) => { if (!buf) throw new Error('GLB missing: ' + name); return buf; });
    return Promise.reject(new Error('GLB not available: ' + name));
  };
  L.loadGLB = function (name) {
    if (!cache[name]) cache[name] = L.glbBytes(name).then((buf) => new Promise((res, rej) => new T.GLTFLoader().parse(buf, '', res, rej)));
    return cache[name];
  };
  const hex = (c) => new T.Color(c);
  class GLViewer {
    constructor(el, spec, opts = {}) {
      this.el = el; this.opts = opts; this.onFrame = opts.onFrame; this.onSelect = opts.onSelect; this.theme = opts.theme || {};
      this.accent = hex(this.theme.accent || '#22d3ee'); this.flowSpeed = 1; this.cam = { fit: 1 };
      const cv = (this.canvas = document.createElement('canvas')); cv.className = 'l3d-canvas'; cv.setAttribute('role', 'img'); cv.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;outline:none';
      cv.tabIndex = 0; el.appendChild(cv);
      this.badge = document.createElement('div'); this.badge.className = 'l3d-glmsg'; el.appendChild(this.badge);
      let r; try { r = this.renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, stencil: true, powerPreference: 'default' }); } catch (e) { this.failed = true; this.badge.textContent = 'تعذّر تشغيل WebGL على هذا الجهاز.'; this.badge.style.display = 'block'; return; }
      r.setClearColor(0x000000, 0); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NoToneMapping; r.toneMappingExposure = 1; /* neutral: no filmic curve, no exposure boost — colours stay as authored */
      this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(36, 1, 0.05, 2000);
      const pm = new T.PMREMGenerator(r); { /* neutral surround for reflections: grey sky → grey horizon → darker floor. It changes only with height, never around the vertical axis,
       so turning the model never makes one side shinier (the old studio room had bright panels on one side); metals get a real horizon line to reflect */
      const es = new T.Scene(), sg = new T.SphereGeometry(50, 32, 16), col = [], pos = sg.attributes.position;
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 50, v = y > 0 ? 0.62 + 0.16 * y : 0.55 + 0.30 * y; col.push(v, v, v); }
      sg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); es.add(new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      this.scene.environment = pm.fromScene(es, 0).texture; sg.dispose(); } pm.dispose();
      /* Lighting rig = FIXED in the world and balanced on every side: ambient + hemisphere + six directional lights around the model. Nothing follows the camera,
         so rotating the model never makes the part you are looking at dark or blows another one out. Specular glare is also tamed (see _balance). */
      this.lightMode = 0; this.rig = [];
      /* neutral, constant light: pure white (no blue/amber tint), soft and even from every side, no exposure tricks, no glow */
      /* v15: a little more modelling (a stronger key from above, softer fill) so shapes and edges read clearly — still white, fixed and equal on all four sides */
      const amb = new T.AmbientLight(0xffffff, 0.62); this.hemi = new T.HemisphereLight(0xffffff, 0x9a9a9a, 0.55); this.scene.add(amb, this.hemi); this.rig.push({ l: amb, b: 0.62 }, { l: this.hemi, b: 0.55 });
      [[0, 1, 0, 1.0], [1, 0.3, 0, 0.58], [-1, 0.3, 0, 0.58], [0, 0.3, 1, 0.58], [0, 0.3, -1, 0.58], [0, -1, 0, 0.38]].forEach((a) => { const l = new T.DirectionalLight(0xffffff, a[3]); l.userData.dir = new T.Vector3(a[0], a[1], a[2]).normalize(); this.scene.add(l, l.target); this.rig.push({ l, b: a[3] }); });
      this.world = new T.Group(); this.scene.add(this.world); this.flowGroup = new T.Group(); this.scene.add(this.flowGroup); this.simGroup = new T.Group(); this.scene.add(this.simGroup); this.simP = 0; this.spinOn = false; this.spinSpeed = 9;
      this.sph = { az: 0.6, el: 0.45, r: 10 }; this.tgt = new T.Vector3(); this.home = null; this.vel = { az: 0, el: 0 };
      this.roots = {}; this.meshes = {}; this.selected = null; this.active = new Set(); this.flows = []; this.hidden = {}; this.dirty = true; this.t = 0; this.token = 0;
      this._bind(); this._resize(); this.ro = new ResizeObserver(() => this._resize()); this.ro.observe(el);
      this._raf = (ts) => { this._tick(ts); this.rid = requestAnimationFrame(this._raf); }; this.rid = requestAnimationFrame(this._raf);
      if (spec) this.setSpec(spec);
    }
    /* ------------ scene building ------------ */
    setSpec(spec) {
      if (this.failed) return; const tk = ++this.token; this.spec = spec;
      this._clear(); this.badge.textContent = 'جارٍ تحميل المجسّم…'; this.badge.style.display = 'block';
      const done = () => { if (tk !== this.token) return; this.badge.style.display = 'none'; this._balance(); this._index(); this._frame(spec); this._lightRig(); if (this.lightMode) this.setLighting(this.lightMode); this.setSelected(null); this.dirty = true; this.ready = true; if (this.opts.onReady) this.opts.onReady(); };
      this.ready = false;
      if (spec.kind === 'boxes') { this._buildBoxes(spec); done(); return; }
      const need = spec.kind === 'composite' ? [spec.shell].concat([...new Set(spec.layout.map((l) => l.src))]) : [spec.src];
      Promise.all(need.map((n) => L.loadGLB(n))).then((gl) => {
        if (tk !== this.token) return; gl.forEach((g) => this._mergeGltf(g)); const by = {}; need.forEach((n, i) => (by[n] = gl[i]));
        if (spec.kind === 'composite') this._buildComposite(spec, by); else this._buildSingle(spec, by[spec.src]);
        done();
      }).catch((e) => { if (tk !== this.token) return; this.badge.textContent = 'تعذّر تحميل المجسّم: ' + (e && e.message || e); });
    }
    /* Performance: inside every part, meshes that share an identical material are fused into one mesh (same look, far fewer draw calls). Parts stay separate
       (highlight / teardown / picking are per part) and anything under a spinning node is left alone. Done once per loaded GLB (the result is cached with it). */
    _mergeGltf(gltf) {
      const sc = gltf && gltf.scene; if (!sc || sc.userData._merged) return; sc.userData._merged = true; sc.updateMatrixWorld(true);
      const owner = (o) => { let a = o.parent; while (a && !(a.userData && a.userData.partId)) a = a.parent; return a; };
      const spinning = (o) => { for (let a = o.parent; a; a = a.parent) if (a.userData && a.userData.spin) return true; return false; };
      const mkey = (m) => [m.type, m.color && m.color.getHex(), m.roughness, m.metalness, m.emissive && m.emissive.getHex(), m.emissiveIntensity, m.opacity, m.transparent, m.side, m.map && m.map.uuid, m.normalMap && m.normalMap.uuid, m.vertexColors, m.depthWrite, m.alphaTest, m.flatShading].join('|');
      const groups = new Map(); const meshes = []; sc.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material)) meshes.push(o); });
      meshes.forEach((o) => {
        const g = owner(o); if (!g || spinning(o) || o.userData.noMerge) return; const geo = o.geometry; if (!geo.attributes.position || !geo.attributes.normal) return;
        const sig = Object.keys(geo.attributes).sort().join(',') + '#' + Object.keys(geo.morphAttributes || {}).length;
        const k = g.uuid + '§' + mkey(o.material) + '§' + sig; let e = groups.get(k); if (!e) groups.set(k, (e = { g, list: [] })); e.list.push(o);
      });
      groups.forEach(({ g, list }) => {
        if (list.length < 2) return; const inv = new T.Matrix4().copy(g.matrixWorld).invert(), names = Object.keys(list[0].geometry.attributes);
        let nv = 0, ni = 0; list.forEach((o) => { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; });
        const arr = {}; names.forEach((n) => { const a = list[0].geometry.attributes[n]; arr[n] = { a: new Float32Array(nv * a.itemSize), size: a.itemSize }; });
        const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let vo = 0, io = 0; const v = new T.Vector3(), nm = new T.Matrix3();
        list.forEach((o) => {
          const geo = o.geometry, M = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld), flip = M.determinant() < 0; nm.getNormalMatrix(M); const cnt = geo.attributes.position.count;
          names.forEach((n) => { const a = geo.attributes[n], out = arr[n].a, sz = a.itemSize;
            for (let i = 0; i < cnt; i++) {
              if (n === 'position') { v.fromBufferAttribute(a, i).applyMatrix4(M); out[(vo + i) * 3] = v.x; out[(vo + i) * 3 + 1] = v.y; out[(vo + i) * 3 + 2] = v.z; }
              else if (n === 'normal') { v.fromBufferAttribute(a, i).applyMatrix3(nm).normalize(); out[(vo + i) * 3] = v.x; out[(vo + i) * 3 + 1] = v.y; out[(vo + i) * 3 + 2] = v.z; }
              else for (let c = 0; c < sz; c++) out[(vo + i) * sz + c] = a.getComponent(i, c);
            } });
          const ix = geo.index, n = ix ? ix.count : cnt;
          for (let i = 0; i < n; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; if (flip) { idx[io++] = vo + a; idx[io++] = vo + c; idx[io++] = vo + b; } else { idx[io++] = vo + a; idx[io++] = vo + b; idx[io++] = vo + c; } }
          vo += cnt;
        });
        const bg = new T.BufferGeometry(); names.forEach((n) => bg.setAttribute(n, new T.BufferAttribute(arr[n].a, arr[n].size))); bg.setIndex(new T.BufferAttribute(idx, 1)); bg.computeBoundingSphere(); bg.computeBoundingBox();
        const m0 = list[0], mm = new T.Mesh(bg, m0.material); mm.name = (m0.name || 'merged') + '_m'; mm.userData = Object.assign({}, m0.userData); g.add(mm);
        list.forEach((o) => { o.parent.remove(o); o.geometry.dispose(); });
      });
    }
    _clear() {
      this._hulls = []; this._selMats = [];
      this.world.traverse((o) => { if (o.isMesh && o.userData._own) { o.geometry.dispose(); [].concat(o.material).forEach((m) => m.dispose()); } });
      this.world.clear(); this.flowGroup.clear(); this.clearSim(); this._spinNodes = null; this.spinOn = false; this.roots = {}; this.meshes = {}; this.selected = null; this.active = new Set(); this.flows = []; this.hidden = {};
    }
    _own(root, partIdOverride) { /* give each mesh its own material copy (so highlight never leaks) and make partId resolvable */
      root.traverse((o) => { if (!o.isMesh) return; if (!o.userData.partId) { let a = o.parent; while (a && !(a.userData && a.userData.partId)) a = a.parent; if (a) { o.userData.partId = a.userData.partId; if (a.userData.ghost) o.userData.ghost = true; } } o.userData._own = false; const ms = [].concat(o.material).map((m) => m.clone()); o.material = Array.isArray(o.material) ? ms : ms[0]; o.userData._o = ms.map((m) => ({ ec: m.emissive ? m.emissive.clone() : null, ei: m.emissiveIntensity, c: m.color ? m.color.clone() : null, op: m.opacity, tr: m.transparent, dw: m.depthWrite }));
        if (partIdOverride) { o.userData.subId = o.userData.partId; o.userData.partId = partIdOverride; } o.castShadow = false; o.receiveShadow = false; });
    }
    _nodes(root) { /* outermost non-mesh nodes that carry a partId (glTF loaders add wrapper nodes, so don't assume direct children) */
      const out = []; const walk = (o) => { o.children.slice().forEach((c) => { if (!c.isMesh && c.userData && c.userData.partId) out.push(c); else walk(c); }); }; walk(root); return out; }
    _buildSingle(spec, gltf) {
      const sc = gltf.scene.clone(true); this.world.add(sc); this._own(sc);
      this._nodes(sc).forEach((c) => { const id = c.userData.partId; (this.roots[id] = this.roots[id] || []).push({ obj: c, base: c.position.clone() }); });
    }
    _buildComposite(spec, by) {
      const sh = by[spec.shell].scene.clone(true); this.world.add(sh); this._own(sh);
      this._nodes(sh).forEach((c) => { const id = c.userData.partId; if (!id) return; const isGhost = c.userData.ghost; if (isGhost) c.traverse((o) => { if (o.isMesh) o.userData.ghost = true; });
        /* the shell contains empty holder groups for the nested parts; ignore those */
        let hasMesh = false; c.traverse((o) => { if (o.isMesh) hasMesh = true; }); if (!hasMesh) { c.removeFromParent(); return; } (this.roots[id] = this.roots[id] || []).push({ obj: c, base: c.position.clone() }); });
      spec.layout.forEach((l) => { const inst = by[l.src].scene.clone(true); const h = new T.Group(); h.add(inst); const m = new T.Matrix4().fromArray(l.matrix); m.decompose(h.position, h.quaternion, h.scale); this._own(inst, l.id); this.world.add(h); (this.roots[l.id] = this.roots[l.id] || []).push({ obj: h, base: h.position.clone() }); });
    }
    _label(txt, accent) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.font = '700 54px "Noto Naskh Arabic","Segoe UI",Tahoma,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = 'rgba(6,14,28,.78)'; const w = Math.min(500, x.measureText(txt).width + 50); x.beginPath(); x.roundRect ? x.roundRect(256 - w / 2, 22, w, 84, 22) : x.rect(256 - w / 2, 22, w, 84); x.fill(); x.strokeStyle = accent; x.lineWidth = 3; x.stroke(); x.fillStyle = '#e8f6ff'; x.fillText(txt, 256, 66);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(w / 512 * 3.4, 0.85, 1); s.renderOrder = 10; return s;
    }
    _buildBoxes(spec) { /* schematic (educational) levels: holographic blocks, clearly NOT physical hardware */
      const acc = '#' + this.accent.getHexString(); const labels = spec.labels || {};
      spec.parts.forEach((p) => {
        const grp = new T.Group(); grp.userData.partId = p.id; let top = -1e9, cx = 0, cz = 0;
        /* detailed model (partmodels.js): real component geometry instead of plain boxes. The first box of the part gives its footprint (position + size). */
        const gen = p.model && L.PartModels && L.PartModels[p.model];
        if (gen) {
          const f = p.boxes[0], det = gen(T, { w: f.s[0], h: f.s[1], d: f.s[2], color: f.c, part: p });
          if (!det.userData.absolute) det.position.set(f.p[0], f.p[1], f.p[2]);
          det.traverse((o) => { if (o.isMesh) o.userData.partId = p.id; }); grp.add(det);
          this.world.add(grp); this.roots[p.id] = [{ obj: grp, base: grp.position.clone() }]; return;
        }
        p.boxes.forEach((b) => { const geo = new T.BoxGeometry(b.s[0], b.s[1], b.s[2]); const col = hex(b.c);
          const mat = new T.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.1, emissive: 0x000000, emissiveIntensity: 0, transparent: true, opacity: b.shell ? 0.16 : 0.9 });
          const m = new T.Mesh(geo, mat); m.position.set(b.p[0], b.p[1], b.p[2]); m.userData.partId = p.id; m.userData._own = true; grp.add(m);
          const e = new T.LineSegments(new T.EdgesGeometry(geo), new T.LineBasicMaterial({ color: hex(acc), transparent: true, opacity: 0.55 })); e.position.copy(m.position); e.userData.noPick = true; grp.add(e);
          if (b.p[1] + b.s[1] / 2 > top) { top = b.p[1] + b.s[1] / 2; cx = b.p[0]; cz = b.p[2]; } });
        /* no persistent text over the parts: the name of the SELECTED part is shown in the bar at the top of the lab box (lab3d.js), and simulations draw their own tags */
        this.world.add(grp); this.roots[p.id] = [{ obj: grp, base: grp.position.clone() }];
      });
      const grid = new T.GridHelper(60, 30, hex(acc), hex(acc)); grid.material.transparent = true; grid.material.opacity = 0.12; grid.position.y = -2.4; grid.userData.noPick = true; this.world.add(grid);
      this.world.traverse((o) => { if (o.isMesh) o.userData._o = [{ ec: o.material.emissive.clone(), ei: o.material.emissiveIntensity, c: o.material.color.clone(), op: o.material.opacity, tr: true, dw: true }]; });
    }
    _index() {
      this.meshes = {}; this.world.traverse((o) => { if (o.isMesh && o.userData.partId && !o.userData.noPick) (this.meshes[o.userData.partId] = this.meshes[o.userData.partId] || []).push(o); });
      this.pickables = []; this.world.traverse((o) => { if (o.isMesh && !o.userData.noPick && !o.userData.ghost) this.pickables.push(o); });
    }
    _frame(spec) {
      this.world.updateMatrixWorld(true); const b = new T.Box3(); this.world.traverse((o) => { if (o.isMesh && !o.userData.ghost && !o.userData.noPick) b.expandByObject(o); });
      if (b.isEmpty()) b.set(new T.Vector3(-5, -5, -5), new T.Vector3(5, 5, 5)); const s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()); const rad = s.length() / 2;
      this.radius = rad; const cm = spec.camera || {}; this.tgt.copy(c); if (cm.target && spec.kind === 'boxes') this.tgt.set(...cm.target);
      const vf = (this.camera.fov * Math.PI) / 180, hf = 2 * Math.atan(this.camera.aspect * Math.tan(vf / 2)); const fitR = (rad * 1.02) / Math.sin(Math.min(vf, hf) / 2) * 0.8;
      this.sph = { az: cm.az != null ? cm.az : 0.65, el: cm.el != null ? cm.el : 0.5, r: fitR }; this.home = { ...this.sph, tgt: this.tgt.clone() };
      this.camera.near = Math.max(0.02, rad / 300); this.camera.far = rad * 60; this.camera.updateProjectionMatrix(); this._place(); this._fitIter(b); this._shadow(b);
    }
    _fitIter(b) { /* refine the start distance so the model's bounding box really fits the viewport (thin parts like RAM sticks need more than the sphere estimate) */
      const pts = []; for (let i = 0; i < 8; i++) pts.push(new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
      for (let k = 0; k < 8; k++) { this.camera.updateMatrixWorld(true); let m = 0; pts.forEach((p) => { const q = p.clone().project(this.camera); m = Math.max(m, Math.abs(q.x), Math.abs(q.y)); }); const f = m / 0.86; if (Math.abs(f - 1) < 0.03) break; this.sph.r *= f; this.home.r = this.sph.r; this._place(); }
    }
    _shadow(b) { /* soft contact shadow blob under the model (cheap, no shadow maps on phones) */
      if (this.blob) { this.blob.removeFromParent(); this.blob = null; } if (this.spec.kind === 'boxes') return;
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      const s = b.getSize(new T.Vector3()), m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; const w = Math.max(s.x, s.z) * 1.35; m.scale.set(w, w, 1); const cc = b.getCenter(new T.Vector3()); m.position.set(cc.x, b.min.y - 0.02 - this.radius * 0.01, cc.z); m.userData.noPick = true; this.blob = m; this.scene.add(m);
    }
    /* ------------ state ------------ */
    setOffset(id, v) { (this.roots[id] || []).forEach((r) => r.obj.position.set(r.base.x + v[0], r.base.y + v[1], r.base.z + v[2])); this.dirty = true; }
    setHidden(id, h) { this.hidden[id] = h; (this.roots[id] || []).forEach((r) => (r.obj.visible = !h)); this._index(); this.dirty = true; }
    setSelected(id) { this.selected = id || null; this._applyLook(); this._outline(this.selected); }
    setActive(ids) { this.active = new Set(ids || []); this._applyLook(); }
    setFlows(flows) { this.flows = (flows || []).map((f) => ({ ...f, t: Math.random() })); this._rebuildFlows(); }
    _applyLook() {
      const sel = this.selected, act = this.active;
      Object.keys(this.meshes).forEach((id) => this.meshes[id].forEach((m) => { const ms = [].concat(m.material), os = m.userData._o || [];
        ms.forEach((mt, i) => { const o = os[i]; if (!o) return; const isSel = id === sel, isAct = act.has(id), dim = (sel && !isSel) || (act.size && !isAct && !sel);
          if (mt.emissive) { mt.emissive.copy(o.ec); mt.emissiveIntensity = o.ei; } /* no glow on the selected/active part: it keeps its real colour and the rest is dimmed */
          if (mt.color && o.c) { mt.color.copy(o.c); if (dim) mt.color.lerp(GREY, 0.35).multiplyScalar(0.55); } /* the rest is faded (less colour, less light); the selected part keeps its own material untouched */
          if (this.spec && this.spec.kind === 'boxes') { const op = dim ? Math.min(o.op, 0.25) : o.op, tr = op < 0.999; mt.opacity = op; if (mt.transparent !== tr) { mt.transparent = tr; mt.needsUpdate = true; } mt.depthWrite = !dim; }
        }); }));
      this.dirty = true;
    }
    /* ----- selection outline: a coloured contour + soft glow AROUND the selected part, never a layer over it -----
       The selected part's own materials are NOT changed at all: an invisible mask copy writes 1 into the stencil over its silhouette. A slightly enlarged
       copy of each of its meshes (same geometry, scaled about its own box centre by a fixed thickness) is then drawn in the accent colour ONLY where
       the stencil is not 1 — i.e. just outside the part's silhouette. It is drawn without depth test, so a part that is partly hidden behind others
       still shows its full contour (as a line, not a filled shape). Two shells: a crisp line and a wider faint glow. Static (no pulsing), follows teardown offsets and hiding. */
    _outline(id) {
      (this._hulls || []).forEach((h) => h.removeFromParent()); this._hulls = [];
      (this._selMats || []).forEach(([m, mt, o]) => { mt.stencilWrite = o.w; mt.stencilRef = o.ref; mt.stencilFunc = o.f; mt.stencilZPass = o.zp; m.renderOrder = o.ro; }); this._selMats = [];
      if (!id || !this.meshes[id]) { this.dirty = true; return; }
      const acc = this.accent, R = this.radius || 5, t = Math.max(0.012, R * 0.0065);
      const mk = (op) => new T.MeshBasicMaterial({ color: acc, transparent: true, opacity: op, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false,
        stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilFail: T.KeepStencilOp, stencilZFail: T.KeepStencilOp, stencilZPass: T.KeepStencilOp });
      this._hullMat = this._hullMat || [mk(1), mk(0.3)]; this._hullMat.forEach((m) => m.color.copy(acc));
      this._maskMat = this._maskMat || new T.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false, side: T.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp, stencilZFail: T.ReplaceStencilOp, stencilFail: T.ReplaceStencilOp });
      const ws = new T.Vector3();
      this.meshes[id].forEach((m) => {
        const mats = [].concat(m.material); if (mats.some((mt) => mt.transparent && !mt.depthWrite)) return; /* glass / printed decals: no contour of their own */
        /* an invisible mask of the part (no colour, no depth test) marks its WHOLE silhouette in the stencil — also where other parts hide it —
           so the contour is drawn only outside the silhouette: a clean outline even for a part seen through others, never a filled overlay */
        const mask = new T.Mesh(m.geometry, this._maskMat); mask.renderOrder = 4; mask.userData.noPick = true; mask.raycast = () => {}; mask.frustumCulled = m.frustumCulled; m.add(mask); this._hulls.push(mask);
        const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, sz = bb.getSize(new T.Vector3()), c = bb.getCenter(new T.Vector3());
        m.updateWorldMatrix(true, false); m.matrixWorld.decompose(new T.Vector3(), new T.Quaternion(), ws); const k = Math.max(1e-6, (Math.abs(ws.x) + Math.abs(ws.y) + Math.abs(ws.z)) / 3);
        [[t, 0], [t * 2.6, 1]].forEach(([th, li]) => {
          const lt = th / k, sc = new T.Vector3(sz.x > 1e-5 ? (sz.x + 2 * lt) / sz.x : 1, sz.y > 1e-5 ? (sz.y + 2 * lt) / sz.y : 1, sz.z > 1e-5 ? (sz.z + 2 * lt) / sz.z : 1);
          const h = new T.Mesh(g, this._hullMat[li]); h.scale.copy(sc); h.position.copy(c).multiply(new T.Vector3(1 - sc.x, 1 - sc.y, 1 - sc.z));
          h.renderOrder = 6 + li; h.userData.noPick = true; h.raycast = () => {}; h.frustumCulled = m.frustumCulled; m.add(h); this._hulls.push(h);
        });
      });
      this.dirty = true;
    }
    partCenter(id) { const b = new T.Box3(); (this.meshes[id] || []).forEach((m) => b.expandByObject(m)); return b.isEmpty() ? null : b.getCenter(new T.Vector3()); }
    _rebuildFlows() {
      this.flowGroup.clear(); this.flowObjs = []; const acc = this.accent;
      this.flows.forEach((f) => { const a = this.partCenter(f.from), b = this.partCenter(f.to); if (!a || !b) return; const mid = a.clone().lerp(b, 0.5); mid.y += a.distanceTo(b) * 0.18 + 0.4; const curve = new T.QuadraticBezierCurve3(a, mid, b);
        const rad = Math.max(0.03, this.radius * 0.006); const tube = new T.Mesh(new T.TubeGeometry(curve, 28, rad, 6), new T.MeshBasicMaterial({ color: acc, transparent: true, opacity: 0.8, depthTest: false })); tube.renderOrder = 9; tube.userData.noPick = true; this.flowGroup.add(tube);
        const dot = new T.Mesh(new T.SphereGeometry(rad * 3.2, 14, 10), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false })); dot.renderOrder = 11; dot.userData.noPick = true; this.flowGroup.add(dot); this.flowObjs.push({ f, curve, dot }); });
      this.dirty = true;
    }
    /* lighting presets: 0 studio, 1 bright, 2 wireframe (shows the real mesh structure of every part) */
    setLighting(mode) {
      if (this.failed) return; this.lightMode = mode | 0; const m = this.lightMode, k = 1, ex = 1; /* one constant neutral light level; mode 2 only switches wireframe on */
      this.rig.forEach((r) => (r.l.intensity = r.b * k)); this.renderer.toneMappingExposure = ex;
      this.world.traverse((o) => { if (o.isMesh && o.userData._o) [].concat(o.material).forEach((mt) => { if ('wireframe' in mt) { mt.wireframe = m === 2; mt.needsUpdate = true; } }); });
      this.dirty = true;
    }
    resetCamera() { if (!this.home) return; this.sph = { az: this.home.az, el: this.home.el, r: this.home.r }; this.tgt.copy(this.home.tgt); this.vel = { az: 0, el: 0 }; this._place(); this.dirty = true; }
    /* The stage always owns touch gestures (touch-action:none): one finger rotates (or pans in pan mode), two fingers pinch-zoom + pan. Outside the stage the page scrolls normally. */
    setFreeRotate(on) { this.panMode = !!on; }
    _clampTarget() { const c = this.home ? this.home.tgt : this.tgt, lim = (this.radius || 5) * 0.9; this.tgt.x = Math.max(c.x - lim, Math.min(c.x + lim, this.tgt.x)); this.tgt.y = Math.max(c.y - lim, Math.min(c.y + lim, this.tgt.y)); this.tgt.z = Math.max(c.z - lim, Math.min(c.z + lim, this.tgt.z)); }
    _panBy(dx, dy) { const h = Math.max(1, this.canvas.clientHeight), rr = this.sph.r * (this.cam.fit || 1), k = 2 * rr * Math.tan((this.camera.fov * Math.PI / 180) / 2) / h; const right = new T.Vector3().setFromMatrixColumn(this.camera.matrix, 0), up = new T.Vector3().setFromMatrixColumn(this.camera.matrix, 1); this.tgt.addScaledVector(right, -dx * k).addScaledVector(up, dy * k); this._clampTarget(); this.userMoved = true; }
    /* ------------ camera + input ------------ */
    _place() { const s = this.sph; s.el = Math.max(-1.45, Math.min(1.45, s.el)); const rr = s.r * (this.cam.fit || 1); this.camera.position.set(this.tgt.x + Math.sin(s.az) * Math.cos(s.el) * rr, this.tgt.y + Math.sin(s.el) * rr, this.tgt.z + Math.cos(s.az) * Math.cos(s.el) * rr); this.camera.lookAt(this.tgt);
    }
    /* the six directional lights sit on a sphere around the model centre; set once per model (never per camera move) */
    _lightRig() { const c = this.tgt, R = (this.radius || 5) * 3; this.rig.forEach((r) => { if (r.l.userData.dir) { r.l.position.copy(c).addScaledVector(r.l.userData.dir, R); r.l.target.position.copy(c); r.l.target.updateMatrixWorld(); } }); }
    /* tame specular glare: every standard material gets a floor on roughness, a ceiling on metalness and a softer reflection, so no face flashes white or goes black while rotating */
    _balance() { this.world.traverse((o) => { if (!o.isMesh) return; [].concat(o.material).forEach((m) => { if (m && m.isMeshStandardMaterial) { m.roughness = Math.max(m.roughness, 0.4); m.metalness = Math.min(m.metalness, 0.6); m.envMapIntensity = 0.8; if (m.emissive && !(o.userData && o.userData.keepEmissive)) { m.emissive.setHex(0); m.emissiveIntensity = 0; } /* no self-lit glow */ } }); if (o.userData._o) o.userData._o.forEach((x) => { if (x.ec) x.ec.setHex(0); x.ei = 0; }); }); }
    _resize() { const w = Math.max(1, this.el.clientWidth), h = Math.max(1, this.el.clientHeight); this.renderer.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true; if (this.spec && this.home && !this.userMoved) this._frame(this.spec); }
    _bind() {
      const cv = this.canvas, P = new Map(); let down = null, pinch0 = 0, r0 = 0, mid0 = null;
      const mid = () => { const [a, b] = [...P.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; if (P.size === 2) { const [a, b] = [...P.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); r0 = this.sph.r; mid0 = mid(); down = null; } this.vel = { az: 0, el: 0 }; e.preventDefault(); });
      cv.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; e.preventDefault();
        if (P.size === 2) { const [a, b] = [...P.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0 > 0 && d > 0) { this.sph.r = Math.max(this.radius * 0.35, Math.min(this.radius * 14, r0 * pinch0 / d)); } const m = mid(); if (mid0) { this._panBy(m.x - mid0.x, m.y - mid0.y); } mid0 = m; this.userMoved = true; this._place(); this.dirty = true; return; }
        if (down) { down.moved += Math.abs(dx) + Math.abs(dy); if (down.moved > 6) { if (this.panMode) { this._panBy(dx, dy); this._place(); } else { this.sph.az -= dx * 0.0085; this.sph.el += dy * 0.0085; this.vel = { az: -dx * 0.0085 * 0.5, el: dy * 0.0085 * 0.5 }; this.userMoved = true; this._place(); } this.dirty = true; } } });
      const up = (e) => { const had = P.has(e.pointerId); P.delete(e.pointerId); if (!had) return; if (down && e.type === 'pointerup' && down.moved <= 6 && performance.now() - down.t < 600) this._tap(e.clientX, e.clientY); down = null; if (P.size < 2) { pinch0 = 0; mid0 = null; } };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => { P.delete(e.pointerId); down = null; pinch0 = 0; mid0 = null; });
      cv.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      cv.addEventListener('wheel', (e) => { if (!e.ctrlKey && !this.wheelZoom) return; e.preventDefault(); this.sph.r = Math.max(this.radius * 0.35, Math.min(this.radius * 14, this.sph.r * (1 + Math.sign(e.deltaY) * 0.08))); this.userMoved = true; this._place(); this.dirty = true; }, { passive: false });
      cv.addEventListener('dblclick', () => { this.userMoved = false; this.resetCamera(); });
      cv.addEventListener('keydown', (e) => { const k = e.key; if (k === 'ArrowLeft') this.sph.az -= 0.1; else if (k === 'ArrowRight') this.sph.az += 0.1; else if (k === 'ArrowUp') this.sph.el += 0.1; else if (k === 'ArrowDown') this.sph.el -= 0.1; else if (k === '+') this.sph.r *= 0.9; else if (k === '-') this.sph.r *= 1.1; else return; e.preventDefault(); this._place(); this.dirty = true; });
    }
    ndc(cx, cy) { const r = this.canvas.getBoundingClientRect(); return new T.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); }
    /** real ray cast: returns { id, point, mesh } or null */
    pick(cx, cy) {
      if (!this.pickables) return null; const rc = new T.Raycaster(); rc.setFromCamera(this.ndc(cx, cy), this.camera); this.world.updateMatrixWorld(true);
      const hits = rc.intersectObjects(this.pickables.filter((m) => m.visible && this._visible(m)), false);
      for (const h of hits) { const m = h.object; if (m.material && [].concat(m.material).every((x) => x.opacity < 0.2 && x.transparent)) continue; const id = m.userData.partId; if (id) return { id, point: h.point, mesh: m }; } return null;
    }
    _visible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
    _tap(cx, cy) { const h = this.pick(cx, cy); this.lastPick = h; if (this.onSelect) this.onSelect(h ? h.id : null); }
    /** test/diagnostic helper: screen coordinates (client px) of a part's centre, or null if occluded/off-screen */
    project(id) { const c = this.partCenter(id); if (!c) return null; const p = c.clone().project(this.camera); const r = this.canvas.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height, z: p.z }; }
    /** screen point where a ray actually lands on the given part (searches the part's projected mesh centres) */
    pointOn(id) { const ms = this.meshes[id] || []; const r = this.canvas.getBoundingClientRect(); let best = null;
      for (const m of ms) { const b = new T.Box3().setFromObject(m); const pts = []; for (let i = 0; i < 8; i++) pts.push(new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(this.camera));
        const x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x)), y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y)); const sz = (x1 - x0) * (y1 - y0);
        for (let a = 1; a < 12; a++) for (let c = 1; c < 12; c++) { const nx = x0 + (x1 - x0) * a / 12, ny = y0 + (y1 - y0) * c / 12; const x = r.left + (nx + 1) / 2 * r.width, y = r.top + (1 - ny) / 2 * r.height; if (x < r.left + 2 || x > r.right - 2 || y < r.top + 2 || y > r.bottom - 2) continue; const h = this.pick(x, y); if (h && h.id === id && (!best || sz > best.sz)) { best = { x, y, sz }; } } } return best; }
    /** current view as a JPEG data URL (for the "where is it in the device" locator and the explanation figure) */
    snapshot(maxW = 480) {
      if (this.failed || !this.renderer) return null; try {
        this._place(); this.renderer.render(this.scene, this.camera); const cv = this.canvas, w = Math.min(maxW, cv.width), h = Math.round(w * cv.height / cv.width);
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#13243a'); gr.addColorStop(1, '#070d18'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.drawImage(cv, 0, 0, w, h); this.snapAspect = (cv.width / cv.height).toFixed(3); return c.toDataURL('image/jpeg', 0.8);
      } catch (e) { return null; } }

    /* ------------ in-scene simulation layer ------------
       A stage = { routes:[{pts:[ref..], color, bits:'1011', label, hold:'end'|'fade', rev}], marks:[{at, text, color, ring}], cells:{at, off:[dx,dy,dz], rows, cols, sel:[r,c], data:{'r,c':'1011'}, title}, spin }.
       ref = part id | {id, inst, f:[fx,fy,fz] (fraction of that part's box), d:[dx,dy,dz] (offset in model radii)}. Sub-parts of nested models are found through userData.subId.
       Packets are real sprites (one per bit) that move along real 3-D paths between real parts of the loaded scene; viewer.simP (0..1) is the progress inside the stage. */
    anchorPos(ref) {
      if (typeof ref === 'string') ref = { id: ref }; const bx = new T.Box3(); let any = false; this.world.updateMatrixWorld(true);
      if (ref.inst != null) { const r = (this.roots[ref.id] || [])[ref.inst]; if (r) { bx.setFromObject(r.obj); any = !bx.isEmpty(); } }
      else this.world.traverse((o) => { if (o.isMesh && !o.userData.noPick && !o.userData.ghost && (o.userData.partId === ref.id || o.userData.subId === ref.id)) { bx.expandByObject(o); any = true; } });
      if (!any) return null; const f = ref.f || [0.5, 0.5, 0.5], p = new T.Vector3(bx.min.x + (bx.max.x - bx.min.x) * f[0], bx.min.y + (bx.max.y - bx.min.y) * f[1], bx.min.z + (bx.max.z - bx.min.z) * f[2]);
      if (ref.d) p.add(new T.Vector3(ref.d[0], ref.d[1], ref.d[2]).multiplyScalar(this.radius || 5)); return p;
    }
    _bitTex(ch, col) { this._tx = this._tx || {}; const k = ch + col; if (this._tx[k]) return this._tx[k]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = col; x.beginPath(); x.arc(32, 32, 29, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.9)'; x.stroke(); x.fillStyle = '#04101c'; x.font = '800 40px ui-monospace,Menlo,monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 32, 36); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return (this._tx[k] = t); }
    _tagTex(txt, col) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d'); x.font = '700 46px "Noto Naskh Arabic","Segoe UI",Tahoma,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = Math.min(500, x.measureText(txt).width + 44); x.fillStyle = 'rgba(5,12,26,.82)'; x.beginPath(); x.roundRect ? x.roundRect(256 - w / 2, 12, w, 88, 24) : x.rect(256 - w / 2, 12, w, 88); x.fill(); x.lineWidth = 4; x.strokeStyle = col; x.stroke(); x.fillStyle = '#eaf7ff'; x.fillText(txt, 256, 58); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return { t, w }; }
    _ringTex() { if (this._rt) return this._rt; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.lineWidth = 9; x.strokeStyle = '#fff'; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.stroke(); const t = new T.CanvasTexture(c); return (this._rt = t); }
    _cellsTex(cl, acc) {
      const R = cl.rows || 4, C = cl.cols || 4, W = 640, H = 470, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = 'rgba(5,12,26,.88)'; x.beginPath(); x.roundRect ? x.roundRect(4, 4, W - 8, H - 8, 26) : x.rect(4, 4, W - 8, H - 8); x.fill(); x.lineWidth = 5; x.strokeStyle = acc; x.stroke();
      x.fillStyle = '#eaf7ff'; x.font = '700 30px "Noto Naskh Arabic","Segoe UI",Tahoma,sans-serif'; x.textAlign = 'center'; x.fillText(cl.title || 'مصفوفة خلايا الذاكرة (تمثيل مبسّط)', W / 2, 44);
      const x0 = 120, y0 = 110, cw = (W - x0 - 28) / C, ch = (H - y0 - 28) / R; x.font = '600 24px ui-monospace,Menlo,monospace';
      for (let j = 0; j < C; j++) { x.fillStyle = cl.selCol === j ? '#ffd166' : '#8fb0d6'; x.fillText((cl.colLabel || 'C') + j + (cl.colBits ? ' ' + cl.colBits[j] : ''), x0 + cw * (j + 0.5), y0 - 14); }
      for (let i = 0; i < R; i++) { x.fillStyle = cl.selRow === i ? '#ffd166' : '#8fb0d6'; x.textAlign = 'right'; x.fillText((cl.rowLabel || 'R') + i + (cl.rowBits ? ' ' + cl.rowBits[i] : ''), x0 - 10, y0 + ch * (i + 0.5) + 8); x.textAlign = 'center'; }
      for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const sel = cl.sel && cl.sel[0] === i && cl.sel[1] === j, d = cl.data && cl.data[i + ',' + j], px = x0 + cw * j + 5, py = y0 + ch * i + 5, w = cw - 10, h = ch - 10;
        x.fillStyle = sel ? 'rgba(255,209,102,.30)' : (cl.selRow === i || cl.selCol === j ? 'rgba(255,209,102,.10)' : 'rgba(40,70,110,.45)'); x.fillRect(px, py, w, h); x.lineWidth = sel ? 6 : 2; x.strokeStyle = sel ? '#ffd166' : 'rgba(120,170,230,.55)'; x.strokeRect(px, py, w, h);
        if (d) { const n = d.length, bw = (w - 12) / n; for (let b = 0; b < n; b++) { x.fillStyle = d[b] === '1' ? acc : 'rgba(150,170,200,.35)'; x.fillRect(px + 6 + b * bw + 1, py + h / 2 - 11, bw - 3, 22); } } else { x.fillStyle = 'rgba(160,180,210,.5)'; x.font = '600 22px ui-monospace,Menlo,monospace'; x.fillText('—', px + w / 2, py + h / 2 + 8); x.font = '600 24px ui-monospace,Menlo,monospace'; } }
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    }
    clearSim() { if (this.simGroup) { this.simGroup.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { if (m.userData && m.userData.own) { m.map && m.map.dispose(); m.dispose(); } }); if (o.geometry) o.geometry.dispose(); }); this.simGroup.clear(); } this.simObj = null; this.dirty = true; }
    setSim(stage) {
      this.clearSim(); if (!stage || this.failed) return; const rad = this.radius || 5, G = this.simGroup, acc = '#' + this.accent.getHexString(); const obj = { routes: [], marks: [], cells: null }; this.simObj = obj;
      const sz = rad * 0.048;
      (stage.routes || []).forEach((r) => {
        const pts = r.pts.map((q) => this.anchorPos(q)).filter(Boolean); if (pts.length < 2) return; if (r.rev) pts.reverse(); const col = r.color || acc, curve = new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.12), bits = r.bits || '1', n = bits.length;
        const dir = pts[pts.length - 1].clone().sub(pts[0]).normalize(), up = Math.abs(dir.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), ov = new T.Vector3().crossVectors(dir, up).normalize(), sp = sz * 1.15;
        const tube = new T.Mesh(new T.TubeGeometry(curve, 48, rad * 0.0035, 6), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, depthTest: false })); tube.renderOrder = 8; tube.userData.noPick = true; G.add(tube);
        /* direction: small arrowheads along the path (pointing the way the bits travel) */
        { const up0 = new T.Vector3(0, 1, 0); [0.3, 0.7, 0.97].forEach((u) => { const tg = curve.getTangent(Math.min(0.999, u)).normalize(), pos = curve.getPoint(u); const cone = new T.Mesh(new T.ConeGeometry(rad * 0.011, rad * 0.032, 10), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, depthTest: false })); cone.position.copy(pos); cone.quaternion.setFromUnitVectors(up0, tg); cone.renderOrder = 9; cone.userData.noPick = true; cone.userData.arrow = true; G.add(cone); }); }
        const lanes = []; for (let k = 0; k < n; k++) { const off = ov.clone().multiplyScalar((k - (n - 1) / 2) * sp + (r.shift || 0) * sz); const sp2 = new T.Sprite(new T.SpriteMaterial({ map: this._bitTex(bits[k], col), transparent: true, depthTest: false })); sp2.scale.set(sz, sz, 1); sp2.renderOrder = 12; sp2.userData.noPick = true; G.add(sp2); lanes.push({ off, sp: sp2, base: sz }); }
        let tag = null; if (r.label) { const tt = this._tagTex(r.label, col), s2 = new T.Sprite(new T.SpriteMaterial({ map: tt.t, transparent: true, depthTest: false })); s2.scale.set(tt.w / 512 * rad * 0.42, rad * 0.42 * 112 / 512, 1); s2.renderOrder = 13; s2.userData.noPick = true; const mid = curve.getPoint(0.5); s2.position.copy(mid).add(new T.Vector3(0, rad * 0.07, 0)).add(ov.clone().multiplyScalar(sz * (n / 2 + 1.4))); G.add(s2); tag = s2; }
        obj.routes.push({ curve, lanes, hold: r.hold || 'end', delay: r.delay || 0, span: r.span || 1, tag, n });
      });
      (stage.marks || []).forEach((m) => { const pos = this.anchorPos(m.at); if (!pos) return; const col = m.color || '#ffd166'; const o = { pos, ring: null, tag: null };
        if (m.ring !== false) { const rg = new T.Sprite(new T.SpriteMaterial({ map: this._ringTex(), color: col, transparent: true, depthTest: false })); rg.scale.set(rad * 0.12, rad * 0.12, 1); rg.userData.base = rad * 0.12; rg.position.copy(pos); rg.renderOrder = 10; rg.userData.noPick = true; G.add(rg); o.ring = rg; }
        if (m.text) { const tt = this._tagTex(m.text, col), s2 = new T.Sprite(new T.SpriteMaterial({ map: tt.t, transparent: true, depthTest: false })); s2.scale.set(tt.w / 512 * rad * 0.36, rad * 0.36 * 112 / 512, 1); s2.position.copy(pos).add(new T.Vector3(0, rad * (m.up != null ? m.up : 0.11), 0)); s2.renderOrder = 14; s2.userData.noPick = true; G.add(s2); o.tag = s2; }
        obj.marks.push(o); });
      if (stage.cells) { const cl = stage.cells, pos = this.anchorPos(cl.at); if (pos) { const sp = new T.Sprite(new T.SpriteMaterial({ map: this._cellsTex(cl, acc), transparent: true, depthTest: false })); const w = rad * (cl.size || 0.7); sp.scale.set(w, w * 470 / 640, 1); const o = cl.off || [0.35, 0.3, 0]; sp.position.copy(pos).add(new T.Vector3(o[0], o[1], o[2]).multiplyScalar(rad)); sp.renderOrder = 15; sp.userData.noPick = true; G.add(sp);
        const ln = new T.Line(new T.BufferGeometry().setFromPoints([pos, sp.position.clone()]), new T.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8, depthTest: false })); ln.renderOrder = 9; ln.userData.noPick = true; G.add(ln); obj.cells = sp; } }
      if (stage.spin != null) this.spinOn = !!stage.spin; this._applySim(); this.dirty = true;
    }
    _applySim() { /* positions the packets for the current progress this.simP */
      const o = this.simObj; if (!o) return; const p = this.simP, ease = (t) => t * t * (3 - 2 * t);
      o.routes.forEach((r) => { const raw = Math.max(0, Math.min(1, (p - r.delay) / Math.max(0.05, r.span))), t = ease(raw), done = raw >= 1, vis = p >= r.delay - 1e-6;
        const fade = r.hold === 'fade' && done ? Math.max(0, 1 - (p - r.delay - r.span) * 8) : 1, pulse = done && r.hold !== 'fade' ? 1 + 0.16 * Math.sin(this.t * 9) : 1;
        r.lanes.forEach((l) => { l.sp.position.copy(r.curve.getPoint(t)).add(l.off); l.sp.visible = vis && fade > 0.02; l.sp.material.opacity = fade; l.sp.scale.set(l.base * pulse, l.base * pulse, 1); }); });
      o.marks.forEach((m) => { if (m.ring) { const k = 1 + 0.18 * Math.sin(this.t * 6); m.ring.scale.set(m.ring.userData.base * k, m.ring.userData.base * k, 1); } });
    }
    flyTo(c) { if (!c) return; this.fly = { t: 0, from: { az: this.sph.az, el: this.sph.el, r: this.sph.r, tgt: this.tgt.clone() }, to: { az: c.az != null ? c.az : this.sph.az, el: c.el != null ? c.el : this.sph.el, r: c.r != null ? c.r : (c.fit != null ? this.home.r * c.fit : this.sph.r), tgt: c.tgt ? new T.Vector3(...c.tgt) : this.tgt.clone() } }; }
    setSpin(on, speed) { this.spinOn = !!on; if (speed) this.spinSpeed = speed; this.dirty = true; }
    _spinTick(dt) { if (!this.spinOn) return false; this._spinNodes = this._spinNodes || (() => { const a = []; this.world.traverse((o) => { if (o.userData && o.userData.spin) a.push(o); }); return a; })(); this._spinNodes.forEach((n) => { n.rotation.y += dt * this.spinSpeed * (this.flowSpeed || 1); }); return this._spinNodes.length > 0; }
    /* ------------ loop ------------ */
    _tick(ts) {
      const dt = this._last ? Math.min(0.1, (ts - this._last) / 1000) : 0.016; this._last = ts; this.t += dt; let dirty = this.dirty;
      if (Math.abs(this.vel.az) > 1e-4 || Math.abs(this.vel.el) > 1e-4) { this.sph.az += this.vel.az; this.sph.el += this.vel.el; this.vel.az *= 0.88; this.vel.el *= 0.88; this._place(); dirty = true; }
      if (this.autoRotate && !this.userMoved) { this.sph.az += this.autoRotate * dt; this._place(); dirty = true; }
      if (this.onFrame && this.onFrame(dt)) { this._place(); dirty = true; }
      if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + dt / 0.7); const e = f.t * f.t * (3 - 2 * f.t), A = f.from, B = f.to; this.sph.az = A.az + (B.az - A.az) * e; this.sph.el = A.el + (B.el - A.el) * e; this.sph.r = A.r + (B.r - A.r) * e; this.tgt.copy(A.tgt).lerp(B.tgt, e); this._place(); dirty = true; if (f.t >= 1) this.fly = null; }
      if (this._spinTick(dt)) dirty = true;
      if (this.simObj) { this._applySim(); dirty = true; }
      if (this.flowObjs && this.flowObjs.length) { this.flowObjs.forEach((o) => { o.f.t = (o.f.t + dt * 0.45 * this.flowSpeed) % 1; o.dot.position.copy(o.curve.getPoint(o.f.t)); }); dirty = true; }
      if (dirty && this.ready !== undefined) { this.renderer.render(this.scene, this.camera); this.dirty = false; this.frames = (this.frames || 0) + 1; }
    }
    dispose() { cancelAnimationFrame(this.rid); this.ro && this.ro.disconnect(); this._clear && this.world && this._clear(); this.renderer && this.renderer.dispose(); this.canvas.remove(); this.badge.remove(); }
  }
  const GREY = new T.Color(0x7a7f87);
  L.GLViewer = GLViewer;
})(typeof window !== 'undefined' ? window : globalThis);
