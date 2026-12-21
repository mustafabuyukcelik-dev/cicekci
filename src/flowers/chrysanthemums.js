// Golden chrysanthemum bouquet with a striped orange satin bow.
// Each head is a flat, many-rayed disc: six rings of narrow spoon florets.
// The inner rings stay cupped around the centre, the outer ones fan out
// flat and droop at the tips, so every head reads as a starburst.
import {
  TAU, PI, mix, smooth, hex, mixc, shade, orient, dome,
  material, stemPath, bow, leaf, rng,
} from '../engine/kit.js';

const AMBER = hex('#f3b24a');
const HONEY = hex('#ffd98a');
const EMBER = hex('#c8621e');
const STEM = hex('#4a7a3a');
const RINGS = 6;

// ── grow: stems and leaves ──
export function build(b) {
  const heads = dome(9, { radius: 0.72, height: 0.5, top: 0.6, tilt: 0.5, face: 1.5, seed: 31 });
  for (const h of heads) {
    b.tube(stemPath(h.pos, h.dir, { seed: h.seed, tie: -0.4, base: -1.2 }), {
      r: 0.012, from: 0, to: 0.75 + h.f * 0.2,
      color: (t) => shade(STEM, 0.5 + 0.6 * t),
    });
  }
  const r = rng(12);
  for (let i = 0; i < 10; i++) {
    const a = r() * TAU;
    leaf(b, [Math.cos(a) * 0.1, -0.3 + r() * 0.45, Math.sin(a) * 0.07], [Math.cos(a), 0.7, Math.sin(a) * 0.8], {
      length: 0.2, width: 0.07, bend: 1.4, twist: 0.8, spin: a, color: hex('#2c5e2b'),
      from: 0.4 + i * 0.05, to: 0.95,
    });
  }

  // ── bloom: rings of florets fan open ──
  const satin = material({ spec: 0.35, shin: 14, rim: 0.4, wrap: 0.08 });
  heads.forEach((h, i) => {
    const F = orient(h.pos, h.dir, h.spin);
    const t0 = 1.0 + (i / heads.length) * 0.4;
    const size = 1.0 + 0.3 * ((h.seed % 100) / 100);
    const glow = 0.8 + 0.4 * ((h.seed % 37) / 37); // each head its own shade of gold
    for (let ring = 0; ring < RINGS; ring++) {
      const n = 12 + ring * 6;
      const f = ring / (RINGS - 1); // 0 = centre, 1 = outside
      for (let k = 0; k < n; k++) {
        const theta = (k / n) * TAU + ring * 0.7;
        const delay = t0 + (1 - f) * 0.05;
        const tone = 0.55 + 0.7 * ((k * 7919 + ring * 104729) % 97) / 97;
        b.surface((u, v, o) => F(floret(u, v, o, theta, f, size)), {
          from: delay, to: delay + 0.1, open: [t0 + 0.05 + (1 - f) * 0.15, t0 + 0.55 + (1 - f) * 0.1],
          along: 'u', mat: satin, phase: i,
          color: (u, v) => {
            let c = mixc(EMBER, AMBER, smooth(0, 0.7, f + u * 0.4));
            c = mixc(c, HONEY, smooth(0.6, 1, u) * f * 0.6);
            return shade(c, glow * tone * (0.35 + 0.65 * smooth(0, 0.6, u)) * (0.55 + 0.45 * Math.sin(v * PI)));
          },
        });
      }
    }
  });

  bow(b, {
    at: [0, -0.4, 0.2], size: 0.36, width: 0.13, stripes: 9, tails: 0.75,
    color: hex('#f08a32'), from: 1.3, to: 1.75,
    mat: material({ spec: 0.55, shin: 30, rim: 0.3 }),
  });
}

// a spoon-shaped floret; f = ring position, inner rings are shorter + steeper
function floret(u, v, open, theta, f, size) {
  const L = (0.035 + 0.135 * f ** 0.8) * size;
  const e = mix(1.45, mix(1.35, -0.05, f), open);
  const bend = (f < 0.4 ? 0.5 : -0.45 * f) * u * u * open; // centre curls in, rim droops
  const w = (0.006 + 0.006 * f) * size * Math.sin(PI * (0.08 + 0.92 * u) ** 0.7) * (2 * v - 1);
  const spoon = Math.abs(w) * 0.8;
  const ee = e + bend;
  const s = u * L;
  const r0 = 0.006 + 0.022 * f * size;
  const R = r0 + s * Math.cos(ee) - spoon * Math.sin(ee);
  const H = 0.025 * (1 - f) * size + s * Math.sin(ee) + spoon * Math.cos(ee);
  const c = Math.cos(theta), sn = Math.sin(theta);
  return [c * R - sn * w, H, sn * R + c * w];
}

// ── idle: warm sparkles ──
export const meta = {
  id: 'chrysanthemums',
  title: 'Altın Kasımpatı',
  caption: 'altın kasımpatılar, turuncu fiyonk — piksel piksel açılıyor',
  frame: { w: 2.05, h: 2.6, y: -0.2 },
  light: [-0.5, 0.85, 0.55],
  bg: { top: '#120a04', bottom: '#020100', bokeh: { color: '#c9781e', amount: 0.22 } },
  fall: { kind: 'petal', color: '#f1b04a', count: 7, size: 0.02 },
  sparkle: 0.8,
};
