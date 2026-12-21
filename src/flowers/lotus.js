// A lotus on a CRT screen: four rings of pointed, cupped petals around a
// seed pod, lily pads floating on the water, all in blue scanline neon.
import { TAU, PI, mix, smooth, hex, mixc, shade, orient, material, rng } from '../engine/kit.js';

const DEEP = hex('#1a2bd6');
const BLUE = hex('#4f86ff');
const ICE = hex('#d6e8ff');
const POD = hex('#9fd0ff');
const PAD = hex('#1f4fd0');
const WATER = -0.62;

// ring: count, petal length, width, tilt from vertical (closed → open), arc bend
const RINGS = [
  { n: 7, L: 0.34, W: 0.13, a: [0.08, 0.32], k: -0.25, t: 0.3 },
  { n: 8, L: 0.42, W: 0.16, a: [0.15, 0.68], k: 0.15, t: 0.18 },
  { n: 10, L: 0.48, W: 0.17, a: [0.25, 1.08], k: 0.35, t: 0.08 },
  { n: 9, L: 0.42, W: 0.15, a: [0.4, 1.42], k: 0.5, t: 0 },
];

// ── grow: stem rises from the water, pads unfurl on the surface ──
export function build(b) {
  const head = [0, -0.18, 0];
  b.tube((t) => [0.04 * Math.sin(t * 2.2), mix(WATER - 0.05, head[1], t), 0.02 * t], {
    r: 0.016, from: 0, to: 0.55, color: (t) => shade(BLUE, 0.35 + 0.4 * t),
  });
  const r = rng(5);
  const pads = [
    [-0.72, 0.1, 0.36], [0.68, -0.15, 0.3], [-0.25, -0.55, 0.22], [0.35, 0.45, 0.26], [-0.95, -0.35, 0.18],
  ];
  pads.forEach(([x, z, R], i) => pad(b, [x, WATER, z], R, r() * TAU, 0.15 + i * 0.1));

  // ── bloom: petals part ring by ring, the pod rises in the middle ──
  const neon = material({ spec: 0.6, shin: 30, rim: 0.9, emit: 0.18, wrap: 0.5 });
  const S = 1.5; // the bloom is drawn at unit size, then scaled up
  const F0 = orient(head, [0, 1, 0.1]);
  const F = (p) => F0([p[0] * S, p[1] * S, p[2] * S]);
  RINGS.forEach((ring, j) => {
    for (let i = 0; i < ring.n; i++) {
      const theta = (i / ring.n) * TAU + j * 0.4;
      const t0 = 1.0 + ring.t + (i % 3) * 0.02;
      b.surface((u, v, o) => F(petal(u, v, o, theta, ring)), {
        from: t0, to: t0 + 0.15, open: [t0 + 0.05, t0 + 0.75], mat: neon, phase: j,
        color: (u, v) => petalColor(u, v, j),
      });
    }
  });
  // seed pod: a flat-topped cone with seed holes
  b.surface((u, v) => {
    const a = v * TAU, R = mix(0.035, 0.1, u), h = 0.04 + 0.12 * u;
    return F([Math.cos(a) * R, h, Math.sin(a) * R]);
  }, { from: 1.2, to: 1.35, open: [1.2, 1.5], mat: neon, color: () => shade(POD, 0.7) });
  b.surface((u, v) => {
    const a = v * TAU, R = 0.1 * u;
    return F([Math.cos(a) * R, 0.16, Math.sin(a) * R]);
  }, {
    from: 1.3, to: 1.4, open: [1.3, 1.5], mat: neon, along: 'u',
    color: (u, v) => {
      const hole = Math.cos(u * PI * 5) * Math.cos(v * TAU * 6);
      return hole > 0.6 && u > 0.2 ? shade(DEEP, 0.6) : POD;
    },
  });
}

// one pointed, cupped petal on an arc that tilts out as it opens
function petal(u, v, open, theta, ring) {
  const { L, W, a, k } = ring;
  const p0 = mix(a[0], a[1], open);
  const kk = Math.abs(k) < 1e-3 ? 1e-3 : k * (0.4 + 0.6 * open);
  const p = p0 + kk * u;
  const rho = 0.03 + (L * (Math.cos(p0) - Math.cos(p))) / kk;
  const h = (L * (Math.sin(p) - Math.sin(p0))) / kk;
  const w = W * Math.sin(PI * Math.pow(u, 0.8)) * (2 * v - 1);
  const cup = (0.55 - 0.25 * open) * W * (2 * v - 1) ** 2; // edges curl up/in: a spoon
  const R = rho - cup * Math.cos(p), H = h + cup * Math.sin(p);
  const c = Math.cos(theta), s = Math.sin(theta);
  return [c * R - s * w, H, s * R + c * w];
}

function petalColor(u, v, ring) {
  const edge = Math.abs(2 * v - 1);
  let c = mixc(ICE, BLUE, smooth(0.1, 0.9, u) * 0.6 + edge * 0.3);
  c = mixc(c, DEEP, smooth(0.75, 1, u) * 0.5 + ring * 0.06);
  const vein = 0.88 + 0.12 * Math.cos(v * PI * 11);
  return shade(c, vein);
}

// a lily pad: a flat disc with a notch, ribs running out from the centre
function pad(b, at, R, spin, t0) {
  b.surface((u, v, o) => {
    const a = spin + 0.25 + v * (TAU - 0.5);
    const rr = R * u * mix(0.3, 1, o);
    const wob = 0.012 * Math.sin(a * 5) * u;
    return [at[0] + Math.cos(a) * rr, at[1] + wob + 0.01 * u * u, at[2] + Math.sin(a) * rr];
  }, {
    from: t0, to: t0 + 0.2, open: [t0 + 0.1, t0 + 0.6], along: 'u', fixed: true,
    color: (u, v) => shade(PAD, (0.6 + 0.4 * u) * (0.85 + 0.15 * Math.cos(v * TAU * 7))),
  });
}

// ── idle: scanlines roll, the HUD sweeps, the water ripples ──
export const meta = {
  id: 'lotus',
  title: 'Neon Lotus',
  caption: 'mavi bir CRT ekranında açan lotus — dört halka yaprak',
  frame: { w: 2.6, h: 2.2, y: -0.12 },
  light: [-0.3, 0.8, 0.6],
  pitch: 0.14,
  turn: 0.35,
  cell: 0.75,
  style: 'dot',
  bg: {
    top: '#020414', bottom: '#000208', stars: 0,
    hud: { color: '#2d5cff', amount: 0.55 },
    mono: { color: '#3d7dff', amount: 0.85 },
    water: { y: WATER, color: '#2a5cff', amount: 0.5 },
    frame: { color: '#3d7dff', amount: 0.5, pad: 1.04 },
  },
  sparkle: 0.4,
};
