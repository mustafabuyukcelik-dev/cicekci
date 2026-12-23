// The show: timeline (grow -> bloom -> idle), camera drift, dust and glints,
// preparing the next flower in the background, and keeping the frame rate up.
import { Renderer } from './renderer.js';
import { Builder } from './scene.js';
import { library } from './parts.js';
import { clamp, mix, smooth, linear, hash } from './math.js';

export const TIME = { grow: 4.2, bloom: 5.4, idle: 13, change: 1.5 };
const TOTAL = TIME.grow + TIME.bloom + TIME.idle;
const DRIFT = 0.31; // camera swings about 18 degrees each way

// what to give up first when a device is slow; the cells never get bigger
const LEVELS = [
  { scale: 1, msaa: 4, shadow: 2048 }, { scale: 0.85, msaa: 4, shadow: 1536 }, { scale: 0.75, msaa: 4, shadow: 1024 },
  { scale: 0.66, msaa: 2, shadow: 1024 }, { scale: 0.55, msaa: 2, shadow: 768 }, { scale: 0.45, msaa: 0, shadow: 512 }];

export class Show {
  constructor(canvas, flowers, { onChange, legacy, lite = false, still = false, raw = false } = {}) {
    Object.assign(this, { canvas, flowers, onChange, legacy, lite, still, raw });
    this.level = lite ? 2 : 0;
    this.index = -1; this.time = 0; this.elapsed = 0; this.auto = !still; this.mix = 1; this.slow = 0; this.age = 0;
    this.built = new Map(); this.jobs = new Map();
    this.start();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { // phones drop the context in the background
      this.built.clear(); this.jobs.clear(); this.start(); this.lost = false;
      if (this.size) this.resize(...this.size);
      this.U = null;
      if (this.index >= 0) { const e = this.elapsed; this.waiting = this.index; this.resume = e; this.prepare(this.index); }
    });
  }
  start() {
    const r = (this.r = new Renderer(this.canvas)); this.warming = this.last = undefined;
    r.library = library;
    Object.assign(r.q, LEVELS[this.level], this.lite ? { taps: 8, soft: false } : {});
  }
  isNew(i) { return !!this.flowers[i].skins; }

  // rect: where the flower may be, as fractions of the canvas; panel: where the code starts
  resize(w, h, rect, panel, dpr = window.devicePixelRatio || 1) {
    this.size = [w, h, rect, panel, dpr];
    this.css = [w, h]; this.rect = rect; this.panel = panel;
    const phone = Math.min(w, h) < 560;
    this.r.resize(w, h, Math.min(3, dpr), phone ? 2.34 : 3, Math.min(2, dpr));
    for (const U of this.built.values()) U.view = null;
  }

  // ---------------- preparing flowers, a few milliseconds at a time ----------------
  prepare(i) {
    i = (i + this.flowers.length) % this.flowers.length;
    if (!this.isNew(i) || this.built.has(i) || this.jobs.has(i)) return;
    const { r, lite } = this, mod = this.flowers[i];
    this.jobs.set(i, (function* () {
      // scenes with writing need their font first (but never wait long)
      const until = performance.now() + 1500;
      for (const f of mod.meta.fonts || []) { document.fonts.load(f); while (!document.fonts.check(f) && performance.now() < until) yield 'wait'; }
      const b = new Builder(mod.meta.seed || 11, lite);
      mod.build(b);
      yield;
      yield* b.finish();
      return yield* r.upload(b, mod);
    })());
  }
  work(ms) {
    const end = performance.now() + ms;
    for (const [i, job] of this.jobs) {
      while (performance.now() < end) {
        const s = job.next();
        if (s.value === 'wait') return; // shaders still compiling: come back next frame
        if (s.done) { this.jobs.delete(i); this.built.set(i, s.value); break; }
      }
      if (performance.now() >= end) return;
    }
  }
  // compile the shaders of all other flowers in quiet moments, so a tap finds them ready
  warm() {
    const { r } = this;
    if (this.jobs.size || (this.last && !r.ready(this.last))) return;
    this.warming ??= (function* (near) { for (const f of near) if (f.skins) yield* r.warm(f); })([...this.flowers.slice(this.index), ...this.flowers.slice(0, this.index)]);
    this.last = this.warming.next().value;
  }
  has(i) { return !this.isNew(i) || (this.built.has(i) && this.built.get(i).ready()); }

  select(i, now = true) {
    i = (i + this.flowers.length) % this.flowers.length;
    this.waiting = i;
    this.prepare(i);
    if (now) this.onChange?.(i, this.flowers[i], true);
  }
  go(i) {
    const was = this.index;
    this.index = i; this.waiting = undefined; this.elapsed = this.still ? TIME.grow + TIME.bloom + 1 : this.resume ?? 0; this.resume = undefined; this.age = 0;
    if (was >= 0 && this.isNew(was) && this.U && !this.lost) { this.r.keep(); this.mix = 0; } else this.mix = 0;
    this.U = this.built.get(i) || null;
    if (!this.isNew(i)) this.legacy?.load(i);
    this.legacy?.show(!this.isNew(i));
    this.canvas.style.visibility = this.isNew(i) ? '' : 'hidden';
    this.onChange?.(i, this.flowers[i]);
    // forget flowers that are far away
    for (const [k, U] of this.built) if (this.built.size > (this.lite ? 4 : 7) && k !== i && k !== was) { this.r.dispose(U); this.built.delete(k); }
    if (!this.still) this.prepare(i + 1);
  }

  get T() {
    const e = Math.min(this.elapsed, TOTAL);
    return e < TIME.grow ? e / TIME.grow : e < TIME.grow + TIME.bloom ? 1 + (e - TIME.grow) / TIME.bloom : 2 + (e - TIME.grow - TIME.bloom) / TIME.idle;
  }
  get progress() { return clamp(this.elapsed / TOTAL); }
  get phase() { const T = this.T; return T < 1 ? 'grow' : T < 2 ? 'bloom' : 'idle'; }

  frame(dt) {
    if (this.lost) return;
    const real = dt; dt = Math.min(dt, 0.05);
    if (!this.still) this.time += dt;
    this.elapsed += dt; this.age += dt;
    this.r.bakeStep = this.index < 0 ? 16 : this.waiting !== undefined ? 4 : 1;
    this.work(this.index < 0 || this.waiting !== undefined ? 14 : this.elapsed > 1 ? 3 : 0);
    if (this.auto && this.waiting === undefined && this.elapsed > TOTAL) this.select(this.index + 1, false);
    if (this.waiting !== undefined && this.has(this.waiting)) this.go(this.waiting);
    if (this.index < 0) return;
    if (!this.isNew(this.index)) { this.legacy?.frame(dt, this.elapsed, TOTAL); return; }
    if (this.U) this.draw();
    if (this.mix < 1) this.mix = Math.min(1, this.mix + dt / TIME.change);
    // nothing else to do: have the flower on the other side ready as well
    if (!this.jobs.size && !this.still && this.elapsed > 4) this.prepare(this.index - 1);
    if (!this.still && this.waiting === undefined && this.elapsed > 1) this.warm();
    this.adapt(real);
  }

  draw({ yaw, T = this.T } = {}) {
    const { r, U } = this, mod = U.mod, meta = mod.meta, look = meta.look, time = this.time;
    const drift = yaw ?? (this.still ? 0.12 : DRIFT * Math.sin(time * 0.24 + 0.5)), pitch = meta.pitch ?? 0.1;
    const [l, t0, rr, b0] = this.rect, room = meta.room ?? 0.012;
    if (!U.view) U.view = r.frame(U, [l + (look.print ? 0.075 : 0.004), t0 + room, rr - (look.print ? 0.06 : 0.004), b0 - 0.008], DRIFT, pitch);
    const v = U.view;
    // start a touch closer and settle back
    const cam = r.camera(v, drift, pitch + (this.still ? 0 : 0.02 * Math.sin(time * 0.17)), mix(0.93, 1, smooth(0, 2, T)));
    // where petals may fall, in world units: the flower's own rectangle
    const [x0, y0, x1, y1] = this.rect, world = { h: v.half * 2, w: (v.half * 2 * (x1 - x0) * this.css[0]) / ((y1 - y0) * this.css[1]), y: v.cy, wide: this.panel < 1 };
    U.scene.pose(T, time, { frame: world, still: this.still, wind: meta.wind ?? 1 });
    // a printed scene keeps a margin of paper around its panel
    const right = Math.min(this.panel ?? 1, 1), mx = this.panel < 1 ? 0.009 : 0.04, top = this.panel < 1 ? 0.092 : this.rect[1] - 0.012, foot = this.panel < 1 ? 1 - this.rect[3] : 0.03;
    const paper = [right / 2, (1 - top + foot) / 2, right / 2 - mx, (1 - top - foot) / 2];
    r.draw({ U, paper, T, time, cam, frame: v, look, panel: this.panel ?? 2, drift, raw: this.raw, mix: this.mix, ...this.motes(meta, drift, T), glints: this.glints(meta.glints ?? 2, cam, T, U) });
  }

  // dust and stars behind the flower: a few big soft discs in the scene, and fine points drawn between the cells
  motes({ motes: m, stars = 0 }, drift, T) {
    if (!m) return { motes: [], points: [] };
    const out = [], points = [], S = this.r.targets.scene, k = S.w / this.css[0], px = this.canvas.width / this.css[0], c = linear(m.color), t = this.time;
    const free = (x) => 1 - 0.9 * smooth((this.panel ?? 2) - 0.12, (this.panel ?? 2) + 0.05, x);
    for (let i = 0; i < stars * (this.lite ? 0.55 : 1); i++) { // stars stand still and twinkle; one in nine has rays
      const h = (j) => hash(i + 301, j + 5), x = (((h(1) - drift * 0.05) % 1) + 1) % 1, y = h(2), ray = i % 9 === 0;
      const tw = 0.6 + 0.4 * Math.sin(t * (0.7 + 2.2 * h(3)) + i * 5), a = (ray ? 0.55 + 0.45 * tw : 0.12 + 0.7 * h(4) ** 3) * tw * free(x) * smooth(0, 0.25, T), w = 0.8 + 0.4 * h(5);
      points.push(x * 2 - 1, y * 2 - 1, (ray ? 3.5 + 4 * h(6) : 0.8 + 0.7 * h(6)) * px, 1, a, a * 0.96, a * (1.8 - w), ray ? 1 : 0.3);
    }
    for (let i = 0; i < m.count * (this.lite ? 0.6 : 1); i++) {
      const h = (j) => hash(i + 1, j + 3), depth = h(1) ** 3, big = h(2) ** 5;
      const x = (((h(3) - drift * 0.12 * (0.3 + depth) + (m.rise || 0) * 0.5 * Math.sin(t * 0.3 + i)) % 1) + 1) % 1;
      const y = (((h(4) + t * (m.rise || 0) * (0.3 + depth)) % 1) + 1) % 1;
      const fine = big < 0.2, size = fine ? (0.8 + 0.6 * h(8)) * px : mix(m.size[0], m.size[1], big) * k, tw = 0.65 + 0.35 * Math.sin(t * (0.6 + 2 * h(5)) + i * 7);
      const a = mix(1, 0.16, big) * mix(0.15, 1, h(6) ** 2) * tw * (m.power ?? 0.6) * free(x) * smooth(0, 0.3, T);
      const w = 0.85 + 0.3 * h(7);
      (fine ? points : out).push(x * 2 - 1, y * 2 - 1, size, -1, c[0] * a * w, c[1] * a, c[2] * a * (2 - w), fine ? 0.3 : 0);
    }
    return { motes: out, points };
  }
  // four-pointed glints that flare up on petal tips
  glints(rate, cam, T, U) {
    const L = (this.spark = this.spark || []), out = [], S = this.r.targets.scene, k = S.w / this.css[0];
    if (this.still) return out;
    if (T > 1.4 && Math.random() < rate / 60) L.push({ p: U.points[(Math.random() * U.points.length) | 0], t: 0, life: 0.9 + Math.random(), s: 5 + 9 * Math.random() ** 2, U });
    for (const s of L) {
      s.t += 1 / 60;
      const [x, y] = this.r.project(cam.vp, s.p), a = Math.sin(clamp(s.t / s.life) * Math.PI) ** 1.5;
      if (s.U === U) out.push(x, y, s.s * k * (0.5 + 0.5 * a), 1, a * 1.5, a * 1.45, a * 1.5, 1);
    }
    this.spark = L.filter((s) => s.t < s.life && s.U === U);
    return out;
  }

  // slow device: fewer internal pixels, less MSAA, smaller shadow map
  adapt(dt) {
    if (this.fixed || this.age < 1.5 || dt > 0.25) return;
    this.avg = mix(this.avg ?? 0.016, dt, 0.04);
    this.slow = this.avg > 0.0188 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 1.2 && this.level < LEVELS.length - 1) {
      this.level++; this.slow = 0; this.avg = 0.016;
      Object.assign(this.r.q, LEVELS[this.level]);
      this.r.alloc();
    }
  }
}
