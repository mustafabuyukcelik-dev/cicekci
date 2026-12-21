// Sakura bouquet in front of a full moon, wrapped in lined paper and
// tied with a violet ribbon. Each blossom: five notched petals with darker
// seams, a red star at the heart and a ring of tiny golden stamens.
import {
  TAU, PI, mix, smooth, hex, mixc, shade, orient, dome, rotate,
  material, stemPath, paperWrap, bow, rng,
} from '../engine/kit.js';

const PETAL = hex('#f7cdd6');
const ROSE = hex('#e98aa0');
const STAR = hex('#b8324e');
const BARK = hex('#7a5241');

// ── grow: branches and paper ──
export function build(b) {
  const heads = dome(26, { radius: 0.72, height: 0.42, top: 0.62, tilt: 0.55, face: 1.4, seed: 52 });
  // thin woody twigs, a few per cluster
  for (const h of heads.filter((_, i) => i % 2 === 0)) {
    b.tube(stemPath(h.pos, h.dir, { seed: h.seed, tie: -0.62, base: -1.25 }), {
      r: (t) => 0.01 - 0.005 * t, from: 0, to: 0.8 + h.f * 0.15,
      color: (t) => shade(BARK, 0.6 + 0.5 * t),
    });
  }
  paperWrap(b, {
    bottom: -0.72, top: 0.2, r0: 0.07, r1: 0.66, pleats: 10, depth: 0.04, frontTop: -0.2,
    color: hex('#cbbfbe'), lines: 140, from: 0.4, to: 1,
    mat: material({ spec: 0.15, rim: 0.5, emit: 0.05 }),
  });

  // ── bloom: blossoms open, ribbon is tied ──
  const silk = material({ spec: 0.2, shin: 12, rim: 0.55, wrap: 0.5, emit: 0.05 });
  const r = rng(5);
  heads.forEach((h, i) => {
    const F = orient(h.pos, h.dir, h.spin);
    const t0 = 1.0 + r() * 0.45;
    const size = r.range(0.85, 1.15);
    for (let k = 0; k < 5; k++) {
      const theta = (k / 5) * TAU;
      b.surface((u, v, o) => F(petal(u, v, o, theta, size)), {
        from: t0, to: t0 + 0.12, open: [t0 + 0.05, t0 + 0.5], along: 'u', mat: silk, phase: i,
        color: (u, v) => petalColor(u, v),
      });
    }
    // a ring of stamens: short filaments tipped with gold
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + i;
      const tip = F([Math.cos(a) * 0.03 * size, 0.035 * size, Math.sin(a) * 0.03 * size]);
      b.tube((t) => F([Math.cos(a) * 0.03 * size * t, 0.012 + 0.023 * size * t, Math.sin(a) * 0.03 * size * t]), {
        r: 0.0025, from: t0 + 0.3, to: t0 + 0.4, color: () => hex('#f6d8e0'),
      });
      b.blob(tip, 0.0055, { from: t0 + 0.4, to: t0 + 0.42, color: () => hex('#f4c34e'), mat: material({ emit: 0.4 }) });
    }
  });
  // a few closed buds
  for (let i = 0; i < 12; i++) {
    const a = r() * TAU, d = r.range(0.5, 0.82);
    const at = [Math.cos(a) * d, 0.35 + r() * 0.35 - d * 0.3, Math.sin(a) * d * 0.7];
    b.blob(at, [0.022, 0.03, 0.022], { from: 1.2 + r() * 0.4, to: 1.5, color: () => ROSE, mat: silk });
  }
  bow(b, {
    at: [0, -0.62, 0.2], size: 0.3, width: 0.08, tails: 0.75,
    color: hex('#7d62e0'), from: 1.3, to: 1.75,
    mat: material({ spec: 0.6, shin: 34, rim: 0.5 }),
  });
}

// a rounded petal with a small notch at its tip, cupped while closed
function petal(u, v, open, theta, size) {
  const L = 0.13 * size;
  const notch = 1 - 0.2 * Math.exp(-(((v - 0.5) / 0.09) ** 2)) * smooth(0.72, 1, u);
  const w = 0.064 * size * Math.sin(PI * Math.pow(u, 0.5)) ** 0.7 * (2 * v - 1);
  const e = mix(1.2, 0.1, open) - 0.12 * u * open;
  const s = u * L * notch;
  const cup = w * w * 6;
  let p = [0.006 + s * Math.cos(e) - cup * Math.sin(e), 0.01 + s * Math.sin(e) + cup * Math.cos(e), w];
  p = rotate(p, [0, 1, 0], -theta);
  return p;
}

function petalColor(u, v) {
  const edge = Math.abs(2 * v - 1);
  let c = mixc(PETAL, ROSE, 0.15 + 0.25 * smooth(0.2, 0.9, u) * edge);
  c = mixc(c, STAR, (1 - smooth(0.06, 0.32, u)) * (0.75 + 0.25 * (1 - edge)));
  const veins = 0.92 + 0.08 * Math.sin(v * 40);
  const seam = 1 - 0.55 * smooth(0.75, 1, edge) - 0.3 * smooth(0.93, 1, u); // dark outline
  return shade(c, veins * seam);
}

// ── idle: the moon, drifting petals, stars ──
export const meta = {
  id: 'sakura',
  title: 'Sakura Buketi',
  caption: 'dolunayın önünde hiç solmayan bir sakura buketi',
  frame: { w: 2.1, h: 2.6, y: -0.2 },
  light: [-0.4, 0.7, 0.7],
  bg: {
    top: '#070814', bottom: '#020203', stars: 1.2, smoke: 0.12, smokeColor: '#2a3354',
    moon: { pos: [0.6, 0.82, -1.4], r: 0.5 },
  },
  fall: { kind: 'petal', color: '#f4bfcb', count: 26, size: 0.03 },
  sparkle: 0.9,
};
