// White daisy bouquet with a cream satin ribbon.
// Each daisy: a domed golden disc (Fibonacci florets) + 24 ray petals.
import {
  TAU, PI, mix, smooth, hex, mixc, shade, orient, dome,
  material, stemPath, bow, leaf, rng,
} from '../engine/kit.js';

const WHITE = hex('#f4f1ea');
const CREAM = hex('#e9dcc0');
const GOLD = hex('#f2a91c');
const RUST = hex('#b8560f');
const STEM = hex('#4a7a3a');

// ── grow: stems and leaves ──
export function build(b) {
  const heads = dome(11, { radius: 0.6, height: 0.45, top: 0.55, tilt: 0.55, face: 1.1, seed: 21 });
  for (const h of heads) {
    b.tube(stemPath(h.pos, h.dir, { seed: h.seed, tie: -0.42, base: -1.22 }), {
      r: 0.009, from: 0, to: 0.75 + h.f * 0.2,
      color: (t) => shade(STEM, 0.5 + 0.6 * t),
    });
  }
  const r = rng(8);
  for (let i = 0; i < 8; i++) {
    const a = r() * TAU;
    leaf(b, [Math.cos(a) * 0.08, -0.25 + r() * 0.3, Math.sin(a) * 0.06], [Math.cos(a), 0.9, Math.sin(a) * 0.7], {
      length: 0.26, width: 0.05, bend: 1.2, spin: a, color: hex('#2f6a30'), from: 0.4 + i * 0.05, to: 0.95,
    });
  }

  // ── bloom: discs swell, rays unfold ──
  const satin = material({ spec: 0.25, shin: 14, rim: 0.35, wrap: 0.35 });
  heads.forEach((h, i) => {
    const F = orient(h.pos, h.dir, h.spin);
    const t0 = 1.0 + (i / heads.length) * 0.4;
    const R = 0.08;
    // golden disc: a squashed dome with florets on a sunflower spiral
    b.surface((u, v, o) => {
      const a = u * TAU, rr = R * Math.sqrt(v);
      const dome = (1 - v) * 0.04 * mix(0.6, 1, o);
      return F([Math.cos(a) * rr, 0.012 + dome, Math.sin(a) * rr]);
    }, {
      from: t0, to: t0 + 0.1, open: [t0, t0 + 0.4], along: 'v', mat: material({ spec: 0.1, rim: 0.2 }),
      color: (u, v) => {
        const spiral = 0.75 + 0.25 * Math.sin(u * 55 + Math.sqrt(v) * 70);
        return shade(mixc(RUST, GOLD, smooth(0.05, 0.8, v)), spiral);
      },
    });
    const n = 24;
    for (let k = 0; k < n; k++) {
      const theta = (k / n) * TAU + (k % 2) * 0.06;
      const L = 0.2 * (0.92 + 0.16 * Math.sin(k * 2.3 + i));
      b.surface((u, v, o) => F(ray(u, v, o, theta, R * 0.85, L, k % 2)), {
        from: t0 + 0.05, to: t0 + 0.18, open: [t0 + 0.1, t0 + 0.55], along: 'u', mat: satin, phase: i,
        color: (u, v) => shade(mixc(CREAM, WHITE, smooth(0, 0.35, u)), 0.82 + 0.18 * Math.sin(v * PI)),
      });
    }
  });

  bow(b, {
    at: [0, -0.42, 0.2], size: 0.36, width: 0.13, tails: 0.7,
    color: hex('#f1c58c'), from: 1.3, to: 1.75,
    mat: material({ spec: 0.5, shin: 26, rim: 0.3 }),
  });
}

// one ray petal: rises from the disc edge, droops slightly at the tip
function ray(u, v, open, theta, r0, L, layer) {
  const e = mix(1.35, -0.06 - layer * 0.08, open);
  const w = 0.028 * Math.sqrt(Math.sin(PI * (0.08 + 0.92 * u))) * (2 * v - 1);
  const notch = 1 - 0.06 * Math.exp(-(((v - 0.5) / 0.15) ** 2)) * smooth(0.85, 1, u);
  const s = u * L * notch;
  const R = r0 + s * Math.cos(e);
  const H = 0.012 + s * Math.sin(e) - 0.03 * u * u * open + Math.abs(w) * 0.3 - layer * 0.004;
  const c = Math.cos(theta), sn = Math.sin(theta);
  return [c * R - sn * w, H, sn * R + c * w];
}

// ── idle: soft light and sparkles ──
export const meta = {
  id: 'daisies',
  title: 'Papatya Buketi',
  caption: 'hiç solmayan bir papatya buketi — sadece kod ve ışık',
  frame: { w: 2.0, h: 2.55, y: -0.2 },
  light: [-0.45, 0.8, 0.6],
  bg: {
    top: '#1a1230', bottom: '#0a0503', stars: 0.35,
    dusk: { color: '#ff9a4a', amount: 0.7 },
    bokeh: { color: '#ffd08a', amount: 0.08 },
  },
  fall: { kind: 'petal', color: '#f2efe8', count: 10, size: 0.025 },
  sparkle: 0.8,
};
