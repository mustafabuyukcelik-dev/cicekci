// A cozy winter bouquet: white roses, red berries and silver eucalyptus in
// pleated paper, a striped bow, ice crystals growing out of the snow.
import {
  TAU, PI, mix, smooth, hex, mixc, shade, orient, dome, rotate,
  material, stemPath, paperWrap, bow, leaf, rng,
} from '../engine/kit.js';

const IVORY = hex('#f1ece6');
const BLUSH = hex('#e7c3c6');
const BERRY = hex('#d8344b');
const PINKBERRY = hex('#f08aa0');
const SAGE = hex('#9fb8ab');
const ICE = hex('#b9d6f2');

// ── grow: ice, stems, greenery, paper ──
export function build(b) {
  const r = rng(77);
  const ice = material({ spec: 0.9, shin: 40, rim: 0.8, iri: 0.12, wrap: 0.3, emit: 0.08 });
  for (let i = 0; i < 13; i++) {
    const side = i % 2 ? 1 : -1;
    const a = side * r.range(0.25, 1.35);
    const base = [Math.sin(a) * r.range(0.25, 0.55), -1.12, Math.cos(a) * r.range(0.05, 0.4)];
    const dir = [Math.sin(a) * r.range(0.4, 1.1), 1, Math.cos(a) * 0.4];
    crystal(b, base, dir, r.range(0.2, 0.55), r.range(0.03, 0.06), { mat: ice, from: r.range(0, 0.5), to: 0.9 });
  }
  // snowballs resting on the ground
  for (let i = 0; i < 9; i++) {
    const x = r.range(-0.9, 0.9);
    b.blob([x, -1.11, r.range(0.2, 0.7)], 0.03 + r() * 0.015, {
      fixed: true, from: 0.2, to: 0.3, color: () => hex('#dfe6f5'), mat: ice,
    });
  }

  const heads = dome(22, { radius: 0.6, height: 0.4, top: 0.5, tilt: 0.45, face: 0.8, seed: 9 });
  for (const h of heads) {
    b.tube(stemPath(h.pos, h.dir, { seed: h.seed, tie: -0.55, base: -1.05 }), {
      r: 0.01, from: 0.1, to: 0.8, color: (t) => shade(hex('#4c6e48'), 0.5 + 0.5 * t),
    });
  }
  // silver eucalyptus + needle sprigs between the flowers
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + r() * 0.3;
    const base = [Math.cos(a) * 0.3, 0.15 + r() * 0.2, Math.sin(a) * 0.22];
    const dir = [Math.cos(a), 0.9 + r() * 0.5, Math.sin(a) * 0.8];
    leaf(b, base, dir, {
      length: r.range(0.35, 0.55), width: i % 2 ? 0.014 : 0.04, bend: 0.8, spin: a,
      color: i % 2 ? hex('#6f9486') : SAGE, from: 0.5 + i * 0.02, to: 1,
      mat: material({ spec: 0.2, rim: 0.6 }),
    });
  }
  paperWrap(b, {
    bottom: -0.78, top: 0.12, r0: 0.08, r1: 0.62, pleats: 9, depth: 0.08, frontTop: -0.3,
    color: hex('#c9d0de'), lines: 0, from: 0.45, to: 1,
    mat: material({ spec: 0.3, shin: 20, rim: 0.5 }),
  });

  // ── bloom: roses unfurl, berries ripen ──
  const satin = material({ spec: 0.25, shin: 14, rim: 0.5, wrap: 0.35 });
  const shine = material({ spec: 0.9, shin: 50, rim: 0.3 });
  heads.forEach((h, i) => {
    const t0 = 1.0 + (i / heads.length) * 0.4;
    if (i % 2 === 0) return rose(b, orient(h.pos, h.dir, h.spin), t0, satin, i);
    // a cluster of berries
    const F = orient(h.pos, h.dir, h.spin);
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + i, d = 0.03 + (k % 3) * 0.025;
      const c = i % 2 ? BERRY : PINKBERRY;
      b.blob(F([Math.cos(a) * d, 0.02 + (k % 2) * 0.03, Math.sin(a) * d]), 0.028, {
        from: t0 + k * 0.03, to: t0 + 0.1 + k * 0.03, grow: true, open: [t0, t0 + 0.4],
        mat: shine, color: (u, v) => shade(c, 0.7 + 0.3 * Math.sin(v * PI)),
      });
    }
  });
  bow(b, {
    at: [0, -0.6, 0.18], size: 0.3, width: 0.11, stripes: 8, tails: 0.6,
    color: hex('#d6dbe6'), from: 1.3, to: 1.75, mat: material({ spec: 0.5, shin: 24, rim: 0.4 }),
  });
}

// rose: five rings of cupped petals around a tight spiral bud; the outer
// rings open and their rims roll back, catching the light on the edge
function rose(b, F, t0, mat, seed) {
  const RINGS = [3, 4, 5, 6, 7];
  RINGS.forEach((n, j) => {
    for (let k = 0; k < n; k++) {
      const theta = (k / n) * TAU + j * 0.9 + seed;
      const r = 0.014 + j * 0.026, H = 0.085 + j * 0.02;
      const span = (TAU / n) * (j === 0 ? 1.9 : 1.5);
      b.surface((u, v, o) => {
        const bulge = Math.sin(PI * (0.25 + 0.6 * u));
        const rho = r * (0.55 + 0.45 * bulge) + 0.008;
        const a = theta + (v - 0.5) * span * (1 - 0.3 * u * u);
        // rounded top edge: the petal is shorter at its sides
        const top = 1 - 0.18 * (2 * v - 1) ** 2;
        let p = [Math.cos(a) * rho, u * H * top, Math.sin(a) * rho];
        const f = j / 4;
        const curl = o * (0.06 + f * 0.35 + f * 1.1 * smooth(0.55, 1, u) ** 1.5);
        return F(rotate(p, [-Math.sin(theta), 0, Math.cos(theta)], -curl));
      }, {
        from: t0 + (3 - j) * 0.04, to: t0 + 0.15, open: [t0 + 0.05, t0 + 0.6], mat, phase: seed,
        color: (u, v) => {
          const edge = Math.abs(2 * v - 1);
          const c = mixc(BLUSH, IVORY, smooth(0.1, 0.8, u) * 0.85);
          const lip = 1 + 0.3 * smooth(0.85, 1, u); // bright rolled rim
          const depth = 0.55 + 0.11 * j + 0.25 * u; // deeper petals sit in shadow
          return shade(c, lip * depth * (1 - 0.35 * edge ** 3));
        },
      });
    }
  });
}

// hexagonal ice prism with a pointed tip
function crystal(b, base, dir, length, radius, o) {
  const F = orient(base, dir, length * 10);
  b.surface((u, v) => {
    const s = u * 6, i = Math.floor(s) % 6, f = s - Math.floor(s);
    const a0 = (i / 6) * TAU, a1 = ((i + 1) / 6) * TAU;
    const x = mix(Math.cos(a0), Math.cos(a1), f), z = mix(Math.sin(a0), Math.sin(a1), f);
    const taper = v < 0.78 ? 1 : 1 - (v - 0.78) / 0.22;
    return F([x * radius * taper, v * length, z * radius * taper]);
  }, {
    ...o, fixed: true, along: 'v',
    color: (u, v) => shade(mixc(ICE, hex('#ffffff'), v * 0.4), 0.55 + 0.45 * ((Math.floor(u * 6) % 3) / 2)),
  });
}

// ── idle: snowfall ──
export const meta = {
  id: 'winter',
  title: 'Kış Buketi',
  caption: 'kar yağarken açan sıcacık bir kış buketi',
  frame: { w: 2.3, h: 2.6, y: -0.3 },
  light: [-0.4, 0.8, 0.6],
  turn: 0.22,
  bg: { top: '#06070d', bottom: '#0a0c16', stars: 0.6, ground: -1.12 },
  fall: { kind: 'snow', color: '#e8eeff', count: 260, size: 0.012 },
  sparkle: 1.1,
};
