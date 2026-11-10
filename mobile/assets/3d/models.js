/* 3D Model Asset Manager. A model spec = geometry only (parts made of boxes, each part with an explode vector).
   Each drill-down LEVEL is its own geometry spec (id = level id in models3d.json). Teaching text is NOT stored here: it comes from verified claims (assets/content/models3d.json), joined by part id.
   To add a model: AssetManager.register({id, parts:[...]}) and add its info to models3d.json. No engine change needed.
   GLB/GLTF: a spec may carry glb:{url, nodes:{partId:'NodeName'}} (see Learn3D.loadGLB); no GLB files are bundled yet. */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {});
  const B = (p, s, c, extra) => Object.assign({ p, s, c }, extra || {});
  const SYSTEM_UNIT = {
    id: 'system_unit', title: 'مكوّنات صندوق النظام', camera: { theta: 0.8, phi: 1.0, r: 36, target: [0, 1.5, 0] },
    parts: [
      { id: 'case', order: 0, explode: [0, 11, 0], boxes: [B([0, 0, 0], [10.4, 6.8, 8.4], '#9ec5da', { shell: true, a: 0.1 })] },
      { id: 'psu', order: 1, explode: [5, 3.5, -3.5], boxes: [B([3.4, 2.0, -2.4], [3.2, 2.4, 3.4], '#7d8791'), B([3.4, 2.0, -0.62], [1.9, 1.9, 0.12], '#2d3338'), B([3.4, 3.25, -2.4], [2.6, 0.1, 2.8], '#5d666e')] },
      { id: 'optical', order: 2, explode: [-5.5, 4, 4.2], boxes: [B([-2.6, 2.4, 2.2], [3.8, 0.95, 3.8], '#cfd3d8'), B([-2.6, 2.55, 4.12], [3.2, 0.12, 0.08], '#222'), B([-2.6, 2.25, 4.12], [0.5, 0.15, 0.08], '#3a7bd5')] },
      { id: 'floppy', order: 3, explode: [-6, 1.8, 5], boxes: [B([-2.6, 1.15, 2.4], [3.4, 0.7, 3.2], '#b9bec4'), B([-2.6, 1.2, 4.02], [2.2, 0.08, 0.06], '#111')] },
      { id: 'hdd', order: 4, explode: [-6.5, -0.4, 4.2], boxes: [B([-2.6, 0.1, 1.9], [3.0, 0.8, 4.0], '#a9b0b7'), B([-2.6, 0.52, 1.9], [2.4, 0.04, 3.2], '#e8e8e8'), B([-2.6, 0.1, 3.95], [1.0, 0.5, 0.1], '#c9a227')] },
      { id: 'mem', order: 5, explode: [5.2, 4, 1.8], boxes: [B([2.4, -1.9, -0.2], [0.25, 1.5, 3.4], '#1f8a8a'), B([2.9, -1.9, -0.2], [0.25, 1.5, 3.4], '#1f8a8a'), B([2.4, -1.75, -0.8], [0.3, 0.5, 0.5], '#161616'), B([2.4, -1.75, 0.5], [0.3, 0.5, 0.5], '#161616'), B([2.9, -1.75, -0.8], [0.3, 0.5, 0.5], '#161616'), B([2.9, -1.75, 0.5], [0.3, 0.5, 0.5], '#161616')] },
      { id: 'cpu', order: 6, explode: [0.5, 6.2, -1.2], boxes: [B([0.2, -2.45, -1.0], [1.6, 0.28, 1.6], '#2d4a7c'), B([0.2, -2.22, -1.0], [1.1, 0.18, 1.1], '#c0c4c8')] },
      { id: 'mb', order: 7, explode: [0, -4.2, -1.5], boxes: [B([0.2, -2.9, -0.3], [6.8, 0.22, 6.0], '#1e7a4c'), B([-2.3, -2.7, 1.6], [0.9, 0.18, 0.9], '#222'), B([-1.2, -2.7, 2.2], [0.5, 0.18, 0.7], '#c9a227'), B([-2.6, -2.7, -1.8], [1.2, 0.18, 0.5], '#555')] },
    ],
  };

  /* Processor levels use the detailed procedural models of partmodels.js (model: name) — the first box of each part is its footprint (centre + size). */
  const CPU_COMPUTER = { id: 'cpu_computer', camera: { theta: 0.7, phi: 1.0, r: 34, target: [0, 0, 0] }, parts: [
    { id: 'cpu', model: 'cpu', order: 0, explode: [0, 5, 0], boxes: [B([-1, 0, 0], [5, 1.2, 5], '#2d4a7c'), B([-1, 0.75, 0], [3.2, 0.3, 3.2], '#c0c4c8')] },
    { id: 'ram', model: 'ram', order: 1, explode: [5, 3, -3], boxes: [B([5.2, 0, -2.4], [1.6, 1.2, 5], '#1f8a8a')] },
    { id: 'sec', model: 'sec', order: 2, explode: [5, 3, 4], boxes: [B([5.2, 0, 2.8], [4, 1, 3], '#a9b0b7')] },
    { id: 'io', model: 'io', order: 3, explode: [-6.5, 3, 0], boxes: [B([-6, 0, 0], [2.2, 1, 4.2], '#c9a227')] },
    { id: 'buses', model: 'buses', order: 4, explode: [0, -4, 0], boxes: [B([-0.5, -1.1, 0], [12, 0.2, 0.5], '#e67e22'), B([5.2, -1.1, 0], [0.5, 0.2, 7], '#e67e22'), B([-6, -1.1, 0], [0.5, 0.2, 2], '#e67e22')] },
  ] };
  const CPU_MICRO = { id: 'cpu_micro', camera: { theta: 0.55, phi: 0.95, r: 34, target: [2, 0, 0.5] }, parts: [
    { id: 'alu', model: 'alu', order: 0, explode: [3, 3, -3.5], boxes: [B([1.5, 0, -1.2], [5.2, 1.4, 4.4], '#c0392b')] },
    { id: 'cu', model: 'cu', order: 1, explode: [-3, 3, -3.5], boxes: [B([-4.9, 0, -1.2], [4.6, 1.2, 3.8], '#2e86c1')] },
    { id: 'ir', model: 'ir', order: 2, explode: [-3, 6, -2], boxes: [B([-4.9, 1.1, -1.2], [2.0, 0.8, 1.3], '#7fc4ee')] },
    { id: 'sr', model: 'sr', order: 3, explode: [6, 3, -2], boxes: [B([5.9, 0, -1.2], [1.8, 0.8, 1.5], '#8e44ad')] },
    { id: 'pc', model: 'pc', order: 4, explode: [-6, 2, 4.5], boxes: [B([-5.5, 0, 2.9], [2.0, 0.8, 1.5], '#27ae60')] },
    { id: 'mar', model: 'mar', order: 5, explode: [-3, 3, 4.5], boxes: [B([-3.2, 0, 2.9], [2.0, 0.8, 1.5], '#16a085')] },
    { id: 'mbr', model: 'mbr', order: 6, explode: [0, 2, 4.5], boxes: [B([-0.9, 0, 2.9], [2.0, 0.8, 1.5], '#2ecc71')] },
    { id: 'acc', model: 'acc', order: 7, explode: [2, 3, 4.5], boxes: [B([1.4, 0, 2.9], [2.0, 0.8, 1.5], '#e67e22')] },
    { id: 'b', model: 'b', order: 8, explode: [5, 2, 4.5], boxes: [B([3.7, 0, 2.9], [2.0, 0.8, 1.5], '#d35400')] },
    { id: 'mem', model: 'mem', order: 9, explode: [4, 2, 0], boxes: [B([11.2, 0, 0.5], [2.8, 1.2, 5.6], '#1f8a8a')] },
  ] };
  const CPU_ALU = { id: 'cpu_alu', camera: { theta: 0.5, phi: 0.95, r: 31, target: [0, 0, 0] }, parts: [
    { id: 'adder', model: 'adder', order: 0, explode: [-4, 3, -4], boxes: [B([-4.6, 0, -3.4], [4.0, 1.0, 3.0], '#c0392b')] },
    { id: 'inv', model: 'inv', order: 1, explode: [0, 4, -4], boxes: [B([0, 0, -3.4], [3.6, 1.0, 3.0], '#f39c12')] },
    { id: 'logic', model: 'logic', order: 2, explode: [4, 3, -4], boxes: [B([4.6, 0, -3.4], [4.0, 1.0, 3.0], '#2980b9')] },
    { id: 'int', model: 'int', order: 3, explode: [-4, 3, 4], boxes: [B([-3.4, 0, 3.6], [5.4, 1.0, 2.6], '#7f8c8d')] },
    { id: 'fpu', model: 'fpu', order: 4, explode: [4, 3, 4], boxes: [B([3.4, 0, 3.6], [5.4, 1.0, 2.6], '#95a5a6')] },
    { id: 'acc', model: 'acc', order: 5, explode: [-5, 2, 0], boxes: [B([-4.4, 0, 0], [2.6, 0.9, 1.6], '#e67e22')] },
    { id: 'aux', model: 'aux', order: 6, explode: [0, 4, 0], boxes: [B([0, 0, 0], [2.6, 0.9, 1.6], '#d35400')] },
    { id: 'sr', model: 'sr', order: 7, explode: [5, 2, 0], boxes: [B([4.4, 0, 0], [2.6, 0.9, 1.6], '#8e44ad')] },
  ] };
  const CPU_CU = { id: 'cpu_cu', camera: { theta: 0.5, phi: 0.95, r: 27, target: [0.5, 0, 0] }, parts: [
    { id: 'ir', model: 'ir', order: 0, explode: [-3, 3, 0], boxes: [B([-4.8, 0, 0], [3.0, 1.0, 2.2], '#7fc4ee')] },
    { id: 'dec', model: 'dec', order: 1, explode: [0, 4, 0], boxes: [B([0.3, 0, 0], [3.6, 1.2, 3.2], '#2e86c1')] },
    { id: 'exe', model: 'exe', order: 2, explode: [3, 3, 0], boxes: [B([5.2, 0, 0], [3.6, 1.2, 3.2], '#1b4f72')] },
  ] };
  class AssetManager {
    constructor() { this.models = {}; }
    register(spec) { this.models[spec.id] = spec; }
    registerLevel(spec) { this.models[spec.id] = spec; }
    get(id) { return this.models[id] || null; }
    level(id) { return this.models[id] || null; }
    ids() { return Object.keys(this.models); }
    /** Loads a .glb with three.js GLTFLoader (requires THREE.GLTFLoader to be present). Not exercised yet: no GLB files exist. */
    loadGLB(url) {
      return new Promise((res, rej) => {
        if (!g.THREE || !g.THREE.GLTFLoader) return rej(new Error('THREE.GLTFLoader غير محمّل'));
        new g.THREE.GLTFLoader().load(url, (gltf) => res(gltf), undefined, rej);
      });
    }
  }
  L.AssetManager = AssetManager; L.assets = new AssetManager(); L.assets.register(SYSTEM_UNIT); [CPU_COMPUTER, CPU_MICRO, CPU_ALU, CPU_CU].forEach((l) => L.assets.registerLevel(l));
})(typeof window !== 'undefined' ? window : globalThis);
