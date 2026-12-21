// Pink tulip bouquet in kraft paper, tied with a satin bow.
// Every petal is a parametric cup: f(u, v, open) -> [x, y, z].
import {
  TAU, PI, mix, smooth, hex, mixc, shade, rotate, orient, dome,
  material, stemPath, paperWrap, bow, leaf,
} from '../engine/kit.js';

const DEEP = hex('#c43c5c');
const PINK = hex('#f27b90');
const BLUSH = hex('#ffc4cc');
const STEM = hex('#4a7a3c');

// ── grow: stems, leaves, paper ──
export function build(b) {
  const heads = dome(13, { radius: 0.56, height: 0.36, top: 0.55, tilt: 0.34, face: 0.35, seed: 4 });

  for (const h of heads) {
    const path = stemPath(h.pos, h.dir, { seed: h.seed, tie: -0.58 });
    b.tube(path, {
      r: (t) => 0.012 - t * 0.003,
      from: 0, to: 0.7 + h.f * 0.2,
      color: (t) => shade(STEM, 0.55 + 0.6 * t),
    });
  }

  // blade leaves peeking between the cups
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4;
    const base = [Math.cos(a) * 0.18, 0.0, Math.sin(a) * 0.12];
    const dir = [Math.cos(a) * 0.9, 1.1, Math.sin(a) * 0.6];
    leaf(b, base, dir, {
      length: 0.42, width: 0.05, bend: 1.1, spin: a,
      color: hex('#2f6634'), from: 0.35 + i * 0.03, to: 0.9,
    });
  }

  paperWrap(b, {
    bottom: -0.68, top: 0.28, r0: 0.08, r1: 0.7, pleats: 6, frontTop: -0.18,
    color: hex('#b99a72'), from: 0.45, to: 1, lines: 60,
    mat: material({ spec: 0.05, rim: 0.12 }),
  });

  // ── bloom: petals open, bow is tied ──
  heads.forEach((h, i) => tulip(b, h, 1.0 + (i / heads.length) * 0.35));

  bow(b, {
    at: [0, -0.62, 0.22], size: 0.3, width: 0.1,
    color: hex('#eea0ab'), from: 1.15, to: 1.6,
    mat: material({ spec: 0.45, shin: 30, rim: 0.3 }),
  });
}

function tulip(b, h, delay) {
  const F = orient(h.pos, h.dir, h.spin);
  const silk = material({ spec: 0.35, shin: 20, rim: 0.4, wrap: 0.25 });
  for (let p = 0; p < 6; p++) {
    const outer = p < 3;
    const theta = (p % 3) * (TAU / 3) + (outer ? 0 : PI / 3);
    b.surface((u, v, open) => F(petal(u, v, open, theta, outer)), {
      from: delay, to: delay + 0.15, open: [delay + 0.05, delay + 0.55],
      mat: silk, phase: h.i,
      color: (u, v) => petalColor(u, v, outer),
    });
  }
}

// one cupped petal; `open` tips it outward around its base
function petal(u, v, open, theta, outer) {
  const H = outer ? 0.26 : 0.24;
  const R = 0.105;
  const bulge = Math.sin(PI * (0.16 + 0.72 * u));
  const pinch = 1 - 0.22 * u ** 3 * (1 - open);
  const rho = R * (0.3 + 0.7 * bulge) * pinch * (outer ? 1.04 : 0.96);
  const span = (outer ? 1.3 : 1.15) * (1 - 0.6 * u ** 4);
  const a = theta + (v - 0.5) * span;
  let p = [Math.cos(a) * rho, u * H, Math.sin(a) * rho];
  const axis = [-Math.sin(theta), 0, Math.cos(theta)];
  p = rotate(p, axis, -open * (0.18 + 0.45 * u) * (outer ? 1 : 0.7));
  return p;
}

function petalColor(u, v, outer) {
  const edge = Math.abs(v - 0.5) * 2;
  let c = mixc(DEEP, PINK, smooth(0, 0.55, u));
  c = mixc(c, BLUSH, smooth(0.6, 1, u) * 0.6 + edge ** 3 * 0.35);
  const vein = 0.9 + 0.1 * Math.sin(v * 38 + u * 3);
  const rim = 1 - 0.45 * edge ** 5; // darker seam where petals overlap
  const throat = 0.75 + 0.25 * smooth(0, 0.35, u);
  return shade(c, vein * rim * throat * (outer ? 1.1 : 0.9));
}

// ── idle: light, drifting petals, sparkles ──
export const meta = {
  id: 'tulips',
  title: 'Pembe Lale Buketi',
  caption: 'kraft kâğıda sarılmış pembe laleler — tamamen kodla çizildi',
  frame: { w: 2.1, h: 2.55, y: -0.25 },
  light: [-0.6, 0.8, 0.55],
  bg: { top: '#2a1a10', bottom: '#060403', rays: 0.9, rayColor: '#ffc27a' },
  fall: { kind: 'petal', color: '#f08a9c', count: 22, size: 0.03 },
  sparkle: 0.3,
};
