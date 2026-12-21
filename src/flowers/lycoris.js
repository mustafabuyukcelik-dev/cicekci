// Violet spider lilies (lycoris) glowing in the dark.
// One head = a ring of small florets; every floret has six thin tepals
// that curl right back, and six long stamens that sweep out and up.
import {
  TAU, PI, mix, smooth, hex, mixc, shade, orient, norm, bezier, rotate, cross,
  material, rng,
} from '../engine/kit.js';

const DEEP = hex('#2a0e8a');
const VIOLET = hex('#6a3ef0');
const LILAC = hex('#c2b0ff');
const STEM = hex('#5a2c8c');

const HEADS = [
  { at: [-0.18, 0.5, 0.1], size: 1.15, tilt: [-0.15, 1, 0.35], t: 0 },
  { at: [0.62, -0.05, 0.0], size: 0.95, tilt: [0.25, 1, 0.3], t: 0.08 },
  { at: [-0.85, -0.45, -0.1], size: 0.55, tilt: [-0.2, 1, 0.2], t: 0.18 },
  { at: [-0.28, -0.72, 0.05], size: 0.5, tilt: [0.1, 1, 0.25], t: 0.24 },
  { at: [0.2, -0.62, -0.25], size: 0.48, tilt: [0.15, 1, 0.1], t: 0.3 },
];

// ── grow: bare stalks shoot up first (lycoris flowers before its leaves) ──
export function build(b) {
  HEADS.forEach((h, i) => {
    const base = [h.at[0] * 0.8, -1.35, h.at[2]];
    const top = h.at;
    b.tube((t) => bezier(base, [base[0], -0.7, base[2]], [top[0], top[1] - 0.45, top[2]], top, t), {
      r: (t) => 0.012 * h.size + 0.004 * (1 - t), from: h.t, to: 0.7 + h.t,
      color: (t) => shade(STEM, 0.5 + 0.7 * t),
    });
  });

  // ── bloom: florets open, tepals curl back, stamens fan out ──
  const glow = material({ spec: 0.4, shin: 18, rim: 0.7, emit: 0.05, wrap: 0.45 });
  HEADS.forEach((h, i) => {
    spiderHead(b, {
      at: h.at, dir: norm(h.tilt), size: h.size, t0: 1.0 + h.t, seed: i + 1, mat: glow,
      colors: { base: DEEP, mid: VIOLET, tip: LILAC, stamen: hex('#b69bff'), anther: hex('#efe6ff') },
    });
  });
}

// A whole head: shared by the red spider lily module too.
export function spiderHead(b, o) {
  const { at, dir, size = 1, t0 = 1, seed = 1, mat = 0, colors, florets = 6, lite = false } = o;
  const r = rng(seed * 31);
  const up = norm(dir);
  const ref = Math.abs(up[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const side = norm(cross(ref, up));
  for (let f = 0; f < florets; f++) {
    const a = (f / florets) * TAU + r() * 0.4;
    const out = rotate(side, up, a);
    // each floret looks outwards and a little up
    const lift = 0.25 + 0.35 * Math.sin(a * 2 + seed); // some florets nod, some look up
    const fd = norm([up[0] * lift + out[0], up[1] * lift + out[1], up[2] * lift + out[2]]);
    const F = orient(at, fd, r() * TAU);
    const ft = t0 + f * 0.03;
    for (let k = 0; k < 6; k++) {
      const theta = (k / 6) * TAU + (k % 2) * 0.25;
      const L = 0.28 * size * (0.9 + r() * 0.2);
      const wave = r() * TAU;
      b.surface((u, v, op) => F(tepal(u, v, op, theta, L, 0.03 * size, wave)), {
        from: ft, to: ft + 0.1, open: [ft + 0.05, ft + 0.6], mat, phase: seed,
        density: lite ? 0.7 : 1,
        color: (u, v) => tepalColor(u, v, colors),
      });
    }
    // stamens: long, thin, sweeping out of the floret and bending up
    const n = lite ? 3 : 6;
    for (let k = 0; k < n; k++) {
      const s = (k / n) * TAU + r() * 0.5;
      const len = (0.42 + r() * 0.14) * size;
      const spread = 0.25 + r() * 0.3;
      const path = (t, op) => {
        const o2 = mix(0.15, 1, op);
        const x = Math.cos(s) * spread * t * len * o2;
        const z = Math.sin(s) * spread * t * len * o2;
        const y = t * len * mix(0.4, 1, op);
        return F([x, y, z]);
      };
      // a gentle upward hook in world space
      const hooked = (t, op) => {
        const p = path(t, op);
        return [p[0], p[1] + 0.22 * size * t * t * op, p[2]];
      };
      b.tube(hooked, {
        r: 0.0022 * Math.max(0.8, size), from: ft + 0.25, to: ft + 0.55,
        color: (t) => mixc(colors.stamen, colors.tip, t * 0.4),
        mat, phase: seed,
      });
      if (!lite) {
        b.blob(hooked(1, 1), 0.008 * size, {
          from: ft + 0.55, to: ft + 0.6, open: [ft + 0.5, ft + 0.7], color: () => colors.anther, mat,
        });
      }
    }
  }
}

// one tepal: narrow strip that rises, then curls right back on itself
function tepal(u, v, open, theta, L, W, wave) {
  const e0 = mix(1.35, 0.75, open);
  const e1 = mix(1.5, -2.1, open); // < -π/2: the tip curls under
  const de = e1 - e0, e = e0 + de * u;
  const rho = 0.008 + L * (Math.abs(de) < 1e-4 ? Math.cos(e0) * u : (Math.sin(e) - Math.sin(e0)) / de);
  const h = L * (Math.abs(de) < 1e-4 ? Math.sin(e0) * u : (Math.cos(e0) - Math.cos(e)) / de);
  // narrow, with a crinkled (wavy) edge — the lycoris look
  const w0 = W * Math.sin(PI * Math.pow(u, 0.6)) * (2 * v - 1);
  const crinkle = 0.006 * Math.sin(u * 26 + wave) * Math.abs(2 * v - 1) ** 2 * open;
  const twist = 0.5 * Math.sin(u * 3 + wave) * open; // the strip twists as it curls
  const nr = -Math.sin(e), nh = Math.cos(e);
  const lift = crinkle + Math.abs(w0) * 0.5;
  const w = w0 * Math.cos(twist);
  const R = rho + lift * nr + w0 * Math.sin(twist) * 0.6 * nr;
  const H = h + lift * nh;
  const c = Math.cos(theta), s = Math.sin(theta);
  return [c * R - s * w, H, s * R + c * w];
}

function tepalColor(u, v, C) {
  const edge = Math.abs(2 * v - 1);
  let c = mixc(C.base, C.mid, smooth(0, 0.35, u));
  c = mixc(c, C.tip, smooth(0.4, 1, u) * 0.45 + smooth(0.7, 1, edge) * 0.25);
  return shade(c, 0.85 + 0.3 * (1 - edge));
}

// ── idle: violet haze drifts behind them ──
export const meta = {
  id: 'lycoris',
  title: 'Mor Örümcek Zambakları',
  caption: 'karanlıkta parlayan likoris — her ercik ince bir eğri',
  frame: { w: 2.7, h: 3.0, y: 0.02 },
  light: [-0.2, 0.7, 0.7],
  turn: 0.3,
  cell: 0.62,
  bg: {
    top: '#0b0420', bottom: '#020005', smoke: 0.5, smokeColor: '#4b2a9a',
    bokeh: { color: '#6a3cff', amount: 0.12 },
  },
  sparkle: 0.8,
};
