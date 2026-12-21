// Glowing pink lilies: six recurved tepals per bloom, speckled throat,
// long stamens, all hanging in drifting pink smoke.
import {
  TAU, PI, mix, smooth, hex, mixc, shade, orient, norm, bezier,
  material, leaf, rng,
} from '../engine/kit.js';

const MAGENTA = hex('#e2458e');
const BLUSH = hex('#ffd2e6');
const THROAT = hex('#eef2b4');
const STEM = hex('#3c7a3e');

const BLOOMS = [
  { at: [-0.32, 0.42, 0.18], dir: [-0.35, 0.55, 0.85], open: 1, spin: 0.3 },
  { at: [0.36, 0.78, -0.05], dir: [0.35, 0.8, 0.55], open: 1, spin: 1.2 },
  { at: [-0.5, -0.28, 0.12], dir: [-0.65, 0.35, 0.7], open: 0.9, spin: 2.0 },
  { at: [0.52, 0.12, 0.12], dir: [0.55, 0.85, 0.2], open: 0.12, spin: 0.7, bud: true },
  { at: [0.02, 1.02, -0.15], dir: [0.05, 1, 0.1], open: 0.08, spin: 2.6, bud: true },
];

// ── grow: stems and leaves ──
export function build(b) {
  const root = [0.02, -1.3, 0];
  BLOOMS.forEach((f, i) => {
    const d = norm(f.dir);
    const c1 = [root[0] + f.at[0] * 0.15, -0.6, 0.02];
    const c2 = [f.at[0] - d[0] * 0.45, f.at[1] - d[1] * 0.45, f.at[2] - d[2] * 0.45];
    b.tube((t) => bezier(root, c1, c2, f.at, t), {
      r: (t) => 0.016 - 0.006 * t, from: 0.05 * i, to: 0.75 + 0.05 * i,
      color: (t) => shade(STEM, 0.55 + 0.6 * t),
    });
  });
  const r = rng(3);
  for (let i = 0; i < 7; i++) {
    const y = -1.0 + i * 0.17;
    const side = i % 2 ? 1 : -1;
    leaf(b, [0.02 + side * 0.02, y, 0], [side * 0.8, 1, r.range(-0.3, 0.4)], {
      length: 0.38, width: 0.045, bend: 0.8, spin: side, color: hex('#2f6b38'),
      from: 0.3 + i * 0.07, to: 0.95,
    });
  }

  // ── bloom: tepals open and curl back ──
  const glow = material({ spec: 0.3, shin: 16, rim: 0.8, emit: 0.22, wrap: 0.4 });
  BLOOMS.forEach((f, i) => {
    const F = orient(f.at, f.dir, f.spin);
    const t0 = 1.0 + i * 0.12;
    for (let k = 0; k < 6; k++) {
      const inner = k >= 3;
      const theta = (k % 3) * (TAU / 3) + (inner ? PI / 3 : 0);
      const L = (f.bud ? 0.3 : 0.46) * (inner ? 0.96 : 1);
      const W = (f.bud ? 0.05 : 0.085) * (inner ? 1.15 : 1);
      b.surface((u, v, o) => F(tepal(u, v, o * f.open, theta, L, W)), {
        from: t0, to: t0 + 0.12, open: [t0 + 0.05, t0 + 0.7], mat: glow, phase: i,
        color: (u, v) => tepalColor(u, v, k * 7 + i),
      });
    }
    if (!f.bud) stamens(b, F, t0 + 0.3, i);
  });
}

// one tepal: a strip whose elevation sweeps from e0 to e1 along its length
function tepal(u, v, open, theta, L, W) {
  const e0 = mix(1.45, 0.95, open), e1 = mix(1.72, -0.55, open);
  const de = e1 - e0, e = e0 + de * u;
  const rho = 0.012 + L * (Math.abs(de) < 1e-4 ? Math.cos(e0) * u : (Math.sin(e) - Math.sin(e0)) / de);
  const h = L * (Math.abs(de) < 1e-4 ? Math.sin(e0) * u : (Math.cos(e0) - Math.cos(e)) / de);
  const w = W * Math.sin(PI * Math.pow(u, 0.72)) * (2 * v - 1);
  const cup = (0.35 + 0.65 * open) * Math.abs(w) * 0.9; // edges lift: a channel down the middle
  const ruffle = 0.012 * Math.sin(u * 34 + v * 3) * (2 * v - 1) ** 4 * open;
  const nr = -Math.sin(e), nh = Math.cos(e); // in-plane normal of the strip
  const R = rho + (cup + ruffle) * nr, H = h + (cup + ruffle) * nh;
  const c = Math.cos(theta), s = Math.sin(theta);
  return [c * R - s * w, H, s * R + c * w];
}

function tepalColor(u, v, seed) {
  const mid = 1 - Math.abs(2 * v - 1);
  let c = mixc(MAGENTA, BLUSH, mid ** 3 * 0.8 + smooth(0.85, 1, u) * 0.2);
  c = mixc(c, THROAT, (1 - smooth(0.05, 0.3, u)) * 0.8);
  // freckles on the inner half
  const n = Math.sin(u * 91.7 + v * 47.3 + seed) * 43758.5;
  if (u > 0.12 && u < 0.55 && n - Math.floor(n) > 0.93) c = shade(MAGENTA, 0.45);
  return shade(c, 0.75 + 0.35 * mid);
}

function stamens(b, F, t0, i) {
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + i;
    const pistil = k === 6;
    const len = pistil ? 0.36 : 0.32;
    const path = (t) => {
      const out = pistil ? 0.02 * t : 0.11 * Math.sin(t * 1.4);
      return F([Math.cos(a) * out, t * len, Math.sin(a) * out]);
    };
    b.tube(path, { r: 0.004, from: t0, to: t0 + 0.25, color: () => hex('#d8e6a8') });
    const tip = path(1);
    b.blob(tip, pistil ? 0.014 : [0.02, 0.011, 0.011], {
      from: t0 + 0.25, to: t0 + 0.3, color: () => (pistil ? hex('#cfe08a') : hex('#c4561c')),
      mat: material({ spec: 0.2, emit: 0.1 }),
    });
  }
}

// ── idle: smoke, glow, sparkles ──
export const meta = {
  id: 'lilies',
  title: 'Işıltılı Lilyumlar',
  caption: 'pembe dumanın içinde açan lilyumlar — her tepal bir denklem',
  frame: { w: 2.0, h: 2.6, y: -0.12 },
  light: [-0.3, 0.6, 0.8],
  turn: 0.25,
  bg: { top: '#1d0715', bottom: '#060106', smoke: 0.55, smokeColor: '#8a2457' },
  fall: { kind: 'petal', color: '#f07ab0', count: 8, size: 0.03 },
  sparkle: 0.9,
};
