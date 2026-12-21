// Stage: owns the canvases, the timeline (grow -> bloom -> idle -> fade),
// camera framing, falling petals / snow and the sparkle overlay.
import { Builder, hex, rng, clamp } from './kit.js';
import { Raster } from './raster.js';
import { GPU } from './gpu.js';

export const GROW = 5.2, BLOOM = 6.2, IDLE = 8, FADE = 1.1;

export function timelineT(e) {
  if (e < GROW) return e / GROW;
  if (e < GROW + BLOOM) return 1 + (e - GROW) / BLOOM;
  return 2 + (e - GROW - BLOOM) / IDLE;
}

const toRGB = (c) => (typeof c === 'string' ? hex(c) : c);

export function buildFlower(mod, S, detail = 1) {
  const spacing = Math.max(0.004, (0.95 / S) / detail / (mod.meta.detail || 1));
  const b = new Builder({ spacing, seed: 11 });
  mod.build(b);
  return b.done();
}

export function frameCamera(meta, cols, rows, x0 = 0, x1 = 1) {
  const f = meta.frame || { w: 2.4, h: 2.8, y: -0.1 };
  const rc = cols * (x1 - x0);
  const S = Math.min(rc / f.w, rows / f.h) * 0.94;
  return {
    cx: cols * (x0 + x1) * 0.5,
    cy: rows * 0.5,
    S,
    D: 4.6,
    camY: f.y,
    yaw: 0,
    pitch: meta.pitch ?? 0.06,
  };
}

function project(cam, p) {
  const yy = p[1] - cam.camY;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const py = yy * cp - p[2] * sp, pz = yy * sp + p[2] * cp;
  const zc = cam.D - pz;
  const k = (cam.S * cam.D) / zc;
  return [cam.cx + p[0] * k, cam.cy - py * k, zc, k];
}

// ---------------- falling petals / snow ----------------
class Fall {
  constructor(cfg, frame, seed = 3) {
    this.cfg = cfg;
    this.r = rng(seed);
    this.frame = frame;
    this.list = [];
    const n = cfg?.count || 0;
    for (let i = 0; i < n; i++) this.list.push(this.spawn(true));
  }
  spawn(anywhere) {
    const r = this.r, f = this.frame;
    const snow = this.cfg.kind === 'snow';
    return {
      x: r.range(-f.w * 0.75, f.w * 0.75),
      y: anywhere ? r.range(f.y - f.h * 0.5, f.y + f.h * 0.6) : f.y + f.h * 0.6,
      z: r.range(-0.6, 0.9),
      vy: snow ? r.range(0.06, 0.16) : r.range(0.1, 0.22),
      ph: r() * 6.28,
      spin: r.range(0.6, 2.2) * (r() < 0.5 ? -1 : 1),
      size: (this.cfg.size || 0.03) * r.range(0.6, 1.3),
      tone: r.range(0.75, 1.15),
    };
  }
  step(dt, time) {
    const f = this.frame;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      p.y -= p.vy * dt;
      p.x += Math.sin(time * 0.7 + p.ph) * 0.05 * dt + 0.02 * dt;
      if (p.y < f.y - f.h * 0.6) this.list[i] = this.spawn(false);
    }
  }
  draw(ras, cam, time, alpha) {
    const c = toRGB(this.cfg.color || '#ffffff');
    const snow = this.cfg.kind === 'snow';
    for (const p of this.list) {
      const [sx, sy, zc, k] = project(cam, [p.x, p.y, p.z]);
      if (snow) {
        const b = p.tone * alpha * (0.7 + 0.3 * Math.sin(time * 3 + p.ph));
        ras.plot(sx, sy, zc, c[0] * b, c[1] * b, c[2] * b);
        if (p.size * k > 1.6) ras.plot(sx + 1, sy, zc, c[0] * b * 0.6, c[1] * b * 0.6, c[2] * b * 0.6);
        continue;
      }
      // tumbling petal: ellipse squashed by its spin
      const a = time * p.spin + p.ph;
      const rx = Math.max(0.8, p.size * k * 1.2), ry = Math.max(0.6, p.size * k * 0.7 * Math.abs(Math.cos(a * 0.7)) + 0.4);
      const ca = Math.cos(a * 0.5), sa = Math.sin(a * 0.5);
      const shade = (0.65 + 0.45 * Math.abs(Math.sin(a))) * p.tone * alpha;
      const R = Math.ceil(Math.max(rx, ry));
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          const u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
          const d = u * u + v * v;
          if (d <= 1) {
            const e = shade * (1.1 - d * 0.35);
            ras.plot(sx + dx, sy + dy, zc, c[0] * e, c[1] * e, c[2] * e);
          }
        }
    }
  }
}

// ---------------- sparkles (crisp 4-point stars on a 2D overlay) ----------------
class Sparkles {
  constructor() {
    this.list = [];
    this.r = rng(99);
  }
  step(dt, rate, ras, cell) {
    this.acc = (this.acc || 0) + dt * rate;
    while (this.acc > 1) {
      this.acc -= 1;
      let x, y;
      if (ras.occ > 0 && this.r() < 0.75) {
        const idx = ras.occupied[Math.floor(this.r() * ras.occ)];
        x = (idx % ras.cols) * cell;
        y = Math.floor(idx / ras.cols) * cell;
      } else {
        x = this.r() * ras.cols * cell;
        y = this.r() * ras.rows * cell;
      }
      this.list.push({ x, y, t: 0, life: this.r.range(0.8, 1.8), s: this.r.range(0.6, 1.4) });
    }
    for (const s of this.list) s.t += dt;
    this.list = this.list.filter((s) => s.t < s.life);
  }
  draw(g, w, h, dpr, alpha) {
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    for (const s of this.list) {
      const k = Math.sin((s.t / s.life) * Math.PI);
      const L = (6 + 10 * s.s) * k * dpr;
      const a = 0.85 * k * alpha;
      const grd = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, L * 0.8);
      grd.addColorStop(0, `rgba(255,255,255,${a})`);
      grd.addColorStop(1, 'rgba(255,240,250,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(s.x, s.y, L * 0.8, 0, 6.283);
      g.fill();
      g.strokeStyle = `rgba(255,255,255,${a})`;
      g.lineWidth = Math.max(1, dpr * 0.9);
      g.beginPath();
      g.moveTo(s.x - L, s.y); g.lineTo(s.x + L, s.y);
      g.moveTo(s.x, s.y - L); g.lineTo(s.x, s.y + L);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  }
}

// Theme uniforms for the compositor, from a flower's meta.bg (shared by the
// live stage and the still snapshots).
const c4 = (col, a) => [...toRGB(col), a];
export function themeFor(meta, cam, T, cols, rows) {
  const bg = meta.bg || {};
  const f = meta.frame || { w: 2.4, h: 2.8, y: -0.1 };
  const out = {
    top: toRGB(bg.top || '#050407'),
    bottom: toRGB(bg.bottom || '#000000'),
    stars: bg.stars || 0,
  };
  if (bg.rays) out.Rays = c4(bg.rayColor || '#ffb873', bg.rays);
  if (bg.smoke) out.Smoke = c4(bg.smokeColor || '#802050', bg.smoke);
  if (bg.dusk) out.Dusk = c4(bg.dusk.color, bg.dusk.amount);
  if (bg.bokeh) out.Bokeh = c4(bg.bokeh.color, bg.bokeh.amount);
  if (bg.hud) out.Hud = c4(bg.hud.color, bg.hud.amount);
  if (bg.mono) out.Mono = c4(bg.mono.color, bg.mono.amount);
  if (bg.moon) {
    const [mx, my, , k] = project(cam, bg.moon.pos);
    out.Moon = [mx, my, bg.moon.r * k, clamp(T * 1.5) * 0.95];
  }
  if (bg.ground !== undefined) out.Ground = [project(cam, [0, bg.ground, -0.4])[1], 1, 0, 0];
  if (bg.water) {
    out.Water = [project(cam, [0, bg.water.y, -0.6])[1], bg.water.amount ?? 1, 0, 0];
    out.WaterCol = c4(bg.water.color, 1);
  }
  if (bg.poster) {
    out.Poster = c4(bg.poster.color, 1);
    const [x0, y0, x1, y1] = bg.poster.panel;
    const a = project(cam, [x0, y1, 0]), b = project(cam, [x1, y0, 0]);
    out.Panel = [a[0], a[1], b[0], b[1]];
  }
  if (bg.frame) {
    const pad = bg.frame.pad ?? 1;
    const hw = (f.w / 2) * cam.S * pad, hh = (f.h / 2) * cam.S * pad;
    out.Frame = c4(bg.frame.color, bg.frame.amount ?? 1);
    out.FrameBox = [Math.max(2, cam.cx - hw), Math.max(2, cam.cy - hh), Math.min(cols - 3, cam.cx + hw), Math.min(rows - 3, cam.cy + hh)];
  }
  return out;
}
const STYLES = { glyph: 0, dot: 1, halftone: 2 };
export const styleFor = (meta, cell) => (meta.style ? STYLES[meta.style] : cell < 5 ? 1 : 0);

function heartbeat(t) {
  const p = t % 1.4;
  return Math.exp(-((p - 0.1) ** 2) / 0.004) + 0.6 * Math.exp(-((p - 0.38) ** 2) / 0.005);
}

export class Stage {
  constructor(glCanvas, fxCanvas, flowers, { onChange } = {}) {
    this.gl = new GPU(glCanvas);
    this.glCanvas = glCanvas;
    this.fx = fxCanvas;
    this.fxg = fxCanvas.getContext('2d');
    this.flowers = flowers;
    this.ras = new Raster();
    this.spark = new Sparkles();
    this.onChange = onChange;
    this.region = [0, 1];
    this.index = -1;
    this.elapsed = 0;
    this.state = 'grow';
    this.time = 0;
    this.auto = true;
  }

  resize(cssW, cssH, region = [0, 1], cellCss = 5, maxDpr = 2) {
    const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
    this.dpr = dpr;
    for (const c of [this.glCanvas, this.fx]) {
      c.width = Math.round(cssW * dpr);
      c.height = Math.round(cssH * dpr);
    }
    this.cellCss = cellCss;
    this.region = region;
    this.layout();
  }

  layout() {
    if (!this.mod) return;
    const scale = this.mod.meta.cell || 1;
    this.cell = Math.max(2, Math.round(this.cellCss * scale * this.dpr));
    const cols = Math.ceil(this.glCanvas.width / this.cell);
    const rows = Math.ceil(this.glCanvas.height / this.cell);
    this.ras.resize(cols, rows);
    this.cam = frameCamera(this.mod.meta, cols, rows, this.region[0], this.region[1]);
  }

  load(i) {
    this.index = (i + this.flowers.length) % this.flowers.length;
    this.mod = this.flowers[this.index];
    this.layout();
    this.cloud = buildFlower(this.mod, this.cam.S);
    this.builtS = this.cam.S;
    const meta = this.mod.meta;
    this.fall = new Fall(meta.fall || { count: 0 }, meta.frame || { w: 2.4, h: 2.8, y: -0.1 }, this.index + 5);
    this.elapsed = 0;
    this.spark.list = [];
    this.onChange?.(this.index, this.mod);
  }

  // rebuild if cells got much finer than the cloud was built for (resize)
  checkDensity() {
    if (this.cloud && this.cam.S > this.builtS * 1.35) {
      this.cloud = buildFlower(this.mod, this.cam.S);
      this.builtS = this.cam.S;
    }
  }

  select(i) {
    this.pending = i;
    if (this.elapsed < GROW + BLOOM + IDLE) this.elapsed = Math.max(this.elapsed, GROW + BLOOM + IDLE);
  }

  get T() {
    return timelineT(Math.min(this.elapsed, GROW + BLOOM + IDLE));
  }

  frame(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.elapsed += dt;
    const total = GROW + BLOOM + IDLE;
    if (this.elapsed > total + FADE) {
      const next = this.pending ?? (this.auto ? this.index + 1 : this.index);
      this.pending = null;
      this.load(next);
    }
    const meta = this.mod.meta;
    const T = this.T;
    const fade = this.elapsed > total ? 1 - clamp((this.elapsed - total) / FADE) : clamp(this.elapsed / 0.6);
    const cam = this.cam;
    cam.yaw = meta.spin
      ? (meta.yaw || 0) + this.time * meta.spin
      : (meta.yaw || 0) + Math.sin(this.time * 0.21) * (meta.turn ?? 0.32);
    let pulse = 0;
    const idle = clamp((T - 1.9) / 0.5);
    if (meta.pulse === 'heart') pulse = heartbeat(this.time) * 0.025 * idle;
    else pulse = Math.sin(this.time * 1.2) * 0.008 * idle;

    const fallOn = meta.fall && (meta.fall.kind === 'snow' || T > 1.3);
    if (fallOn) this.fall.step(dt, this.time);
    const fallAlpha = meta.fall?.kind === 'snow' ? fade : fade * clamp((T - 1.3) * 2);

    this.ras.draw(
      this.cloud,
      cam,
      { T, time: this.time, fade, light: meta.light || [-0.5, 0.75, 0.6], pulse },
      fallOn ? (ras, c) => this.fall.draw(ras, { ...c, yaw: 0 }, this.time, fallAlpha) : null,
    );

    this.gl.draw({
      cols: this.ras.cols, rows: this.ras.rows, cell: this.cell, data: this.ras.data,
      time: this.time, fade: 1, bg: themeFor(meta, cam, T, this.ras.cols, this.ras.rows), style: styleFor(meta, this.cell),
    });
    const sr = (meta.sparkle ?? 0.6) * 7 * (T > 0.8 ? 1 : 0.3);
    this.spark.step(dt, sr, this.ras, this.cell);
    this.spark.draw(this.fxg, this.fx.width, this.fx.height, this.dpr, fade);
  }
}

// one-off still render used for product cards and selector thumbnails
export function snapshot(mod, gpu, ras, cols, rows, cell, T = 2.4, yaw = 0.1) {
  const meta = mod.meta;
  const cam = frameCamera(meta, cols, rows);
  cam.S *= 1.0;
  cam.yaw = (meta.yaw || 0) + yaw;
  ras.resize(cols, rows);
  const cloud = buildFlower(mod, cam.S, 0.85);
  ras.draw(cloud, cam, { T, time: 3, fade: 1, light: meta.light || [-0.5, 0.75, 0.6], pulse: 0 });
  gpu.draw({
    cols, rows, cell, data: ras.data, time: 3, fade: 1,
    bg: themeFor(meta, cam, T, cols, rows), style: styleFor(meta, cell),
  });
}
