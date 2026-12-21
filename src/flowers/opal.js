// Iridescent opal tulips: four wide-open blooms whose ribbed petals
// shift hue with the viewing angle (thin-film shimmer in the material).
import {
  TAU, PI, mix, smooth, hex, mixc, shade, orient, norm, bezier, rotate,
  material, leaf,
} from '../engine/kit.js';

const LILAC = hex('#c6b2e8');
const ROSE = hex('#f0b5cc');
const PEACH = hex('#f6cfae');
const GOLD = hex('#f4c440');

const BLOOMS = [
  { at: [0.0, 0.78, -0.05], dir: [0.1, 0.75, 0.65], open: 0.5, size: 1.0, tint: ROSE },
  { at: [-0.42, 0.35, 0.05], dir: [-0.55, 0.45, 0.7], open: 0.6, size: 0.95, tint: LILAC },
  { at: [0.32, 0.05, 0.15], dir: [0.25, 0.55, 0.8], open: 0.75, size: 1.05, tint: PEACH },
  { at: [-0.28, -0.42, 0.18], dir: [-0.6, 0.3, 0.75], open: 0.45, size: 0.9, tint: LILAC },
];

// ── grow: long curving stems and broad leaves ──
export function build(b) {
  const root = [0.05, -1.3, 0];
  BLOOMS.forEach((f, i) => {
    const d = norm(f.dir);
    const c1 = [0.05 + f.at[0] * 0.2, -0.75, 0.05];
    const c2 = [f.at[0] - d[0] * 0.5, f.at[1] - d[1] * 0.5, f.at[2] - d[2] * 0.5];
    b.tube((t) => bezier(root, c1, c2, f.at, t), {
      r: 0.013, from: i * 0.06, to: 0.8 + i * 0.05,
      color: (t) => mixc(hex('#5f8a2c'), hex('#c9d45a'), t),
      mat: material({ spec: 0.3, rim: 0.4 }),
    });
  });
  leaf(b, [0.05, -1.25, 0], [0.35, 1, 0.3], { length: 0.75, width: 0.11, bend: 0.5, twist: 0.6, color: hex('#2c8a86'), from: 0.3, to: 0.9 });
  leaf(b, [0.05, -1.25, 0], [-0.4, 1, 0.2], { length: 0.6, width: 0.1, bend: 0.7, twist: -0.5, spin: 2, color: hex('#2a7480'), from: 0.4, to: 0.95 });

  // ── bloom: ribbed petals unfurl ──
  const opal = material({ spec: 0.55, shin: 26, rim: 0.7, iri: 0.55, wrap: 0.35, emit: 0.05 });
  BLOOMS.forEach((f, i) => {
    const F = orient(f.at, f.dir, i * 1.3);
    const t0 = 1.0 + i * 0.13;
    for (let k = 0; k < 6; k++) {
      const outer = k < 3;
      const theta = (k % 3) * (TAU / 3) + (outer ? 0 : PI / 3);
      b.surface((u, v, o) => F(petal(u, v, o * f.open, theta, outer, f.size)), {
        from: t0, to: t0 + 0.12, open: [t0 + 0.05, t0 + 0.65], mat: opal, phase: i,
        color: (u, v) => petalColor(u, v, f.tint),
      });
    }
    // golden stamens
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      b.blob(F([Math.cos(a) * 0.035, 0.09, Math.sin(a) * 0.035]), [0.011, 0.024, 0.011], {
        from: t0 + 0.35, to: t0 + 0.45, color: () => GOLD, mat: material({ emit: 0.35, spec: 0.4 }),
      });
    }
    b.blob(F([0, 0.07, 0]), [0.022, 0.05, 0.022], { from: t0 + 0.3, to: t0 + 0.4, color: () => hex('#b8d080') });
  });
}

// broad tulip petal with lengthwise ribs, opening into a wide cup
function petal(u, v, open, theta, outer, size) {
  const H = 0.36 * size, R = 0.13 * size;
  const bulge = Math.sin(PI * (0.12 + 0.7 * u));
  const rho = R * (0.25 + 0.75 * bulge);
  const span = (outer ? 1.45 : 1.3) * (1 - 0.5 * u ** 3);
  const rib = 0.006 * size * Math.cos((v - 0.5) * 9 * PI) * smooth(0.1, 0.5, u);
  const a = theta + (v - 0.5) * span;
  let p = [Math.cos(a) * (rho + rib), u * H, Math.sin(a) * (rho + rib)];
  const axis = [-Math.sin(theta), 0, Math.cos(theta)];
  p = rotate(p, axis, -open * (0.35 + 0.75 * u) * (outer ? 1 : 0.75));
  return p;
}

function petalColor(u, v, tint) {
  const ribs = 0.85 + 0.15 * Math.cos((v - 0.5) * 9 * PI);
  let c = mixc(mixc(GOLD, PEACH, 0.5), tint, smooth(0.05, 0.35, u));
  c = mixc(c, hex('#ffffff'), smooth(0.75, 1, u) * 0.35);
  return shade(c, ribs * 0.8);
}

// ── idle: shimmer and sparkles ──
export const meta = {
  id: 'opal',
  title: 'Opal Laleler',
  caption: 'sedef gibi parıldayan laleler — renk bakış açısıyla değişiyor',
  frame: { w: 1.9, h: 2.6, y: -0.2 },
  light: [-0.35, 0.75, 0.65],
  turn: 0.4,
  bg: {
    top: '#140c22', bottom: '#030206', stars: 0.6, smoke: 0.35, smokeColor: '#8a6ac8',
    bokeh: { color: '#b8a2ff', amount: 0.1 },
  },
  sparkle: 1.0,
};
