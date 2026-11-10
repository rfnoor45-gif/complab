/* Teardown animation controller: pure logic, no rendering, no lesson content.
   Each part has progress p in 0..1 (0 = assembled, 1 = fully pulled apart). Parts are released in `order`. */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {});
  const ease = (p) => p * p * (3 - 2 * p);
  class Teardown {
    constructor(parts, { gap = 0.55, dur = 1.1 } = {}) {
      this.parts = parts; this.order = parts.slice().sort((a, b) => a.order - b.order).map((p) => p.id);
      this.p = {}; this.tgt = {}; for (const id of this.order) { this.p[id] = 0; this.tgt[id] = 0; }
      this.speed = 1; this.paused = false; this.gap = gap; this.dur = dur;
      this.mode = null; this.cursor = 0; this.timer = 0; // mode: 'out' | 'in' | null
    }
    disassemble() { this.mode = 'out'; this.cursor = 0; this.timer = this.gap; this.paused = false; }
    reassemble() { this.mode = 'in'; this.cursor = 0; this.timer = this.gap; this.paused = false; }
    stepOut() { const id = this.order.find((i) => this.tgt[i] < 1); if (id) this.tgt[id] = 1; this.mode = null; }
    stepIn() { const id = this.order.slice().reverse().find((i) => this.tgt[i] > 0); if (id) this.tgt[id] = 0; this.mode = null; }
    pause() { this.paused = true; }
    resume() { this.paused = false; }
    setSpeed(s) { this.speed = Math.min(3, Math.max(0.2, s)); }
    setManual(id, v) { this.p[id] = this.tgt[id] = Math.min(1, Math.max(0, v)); this.mode = null; }
    offsetOf(id) { const part = this.parts.find((x) => x.id === id), e = ease(this.p[id]); return [part.explode[0] * e, part.explode[1] * e, part.explode[2] * e]; }
    get busy() { return this.mode !== null || this.order.some((i) => this.p[i] !== this.tgt[i]); }
    get assembled() { return this.order.every((i) => this.p[i] === 0 && this.tgt[i] === 0); }
    get apart() { return this.order.every((i) => this.p[i] === 1); }
    /** Advances time; returns the ids whose position changed. */
    update(dt) {
      const changed = [];
      if (this.paused) return changed;
      const s = dt * this.speed;
      if (this.mode) {
        this.timer += s;
        while (this.timer >= this.gap && this.cursor < this.order.length) {
          const id = this.mode === 'out' ? this.order[this.cursor] : this.order[this.order.length - 1 - this.cursor];
          this.tgt[id] = this.mode === 'out' ? 1 : 0; this.cursor++; this.timer -= this.gap;
        }
        if (this.cursor >= this.order.length) this.mode = null;
      }
      for (const id of this.order) {
        const d = this.tgt[id] - this.p[id]; if (d === 0) continue;
        const step = s / this.dur; this.p[id] = Math.abs(d) <= step ? this.tgt[id] : this.p[id] + Math.sign(d) * step; changed.push(id);
      }
      return changed;
    }
  }
  L.Teardown = Teardown;
})(typeof window !== 'undefined' ? window : globalThis);
