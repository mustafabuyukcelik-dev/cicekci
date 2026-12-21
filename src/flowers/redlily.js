// Red spider lily: one tall stalk standing over a whole field of them,
// printed like an old grainy poster (halftone dots on dark red paper).
// The flower heads come from the violet lycoris module.
import { hex, shade, mixc, norm, bezier, material, rng, smooth } from '../engine/kit.js';
import { spiderHead } from './lycoris.js';

const RED = {
  base: hex('#4a0208'), mid: hex('#b80c18'), tip: hex('#ff3b2e'),
  stamen: hex('#c41a22'), anther: hex('#ffc07a'),
};
const STEM = hex('#5f7a2a');
const FIELD = 30;

// ── grow: one stalk rises out of the field ──
export function build(b) {
  const top = [0.3, 0.5, 0.15];
  b.tube((t) => bezier([0.22, -1.25, 0.1], [0.26, -0.5, 0.1], [0.34, 0.05, 0.15], top, t), {
    r: (t) => 0.011 - 0.003 * t, from: 0, to: 0.85,
    color: (t) => shade(STEM, 0.55 + 0.6 * t),
  });

  // the field: small heads on short stalks, in rows going back
  const r = rng(11);
  const field = [];
  for (let i = 0; i < FIELD; i++) {
    const row = i % 3;
    const x = -1.15 + (i / FIELD) * 2.3 + r.range(-0.05, 0.05);
    const z = 0.3 - row * 0.45 + r.range(-0.08, 0.08);
    const y = -1.02 + row * 0.12 + r.range(-0.06, 0.06);
    field.push({ at: [x, y, z], size: 0.3 - row * 0.04 + r.range(-0.04, 0.04), t: r() * 0.3 });
    b.tube((t) => [x + 0.02 * t, -1.35 + (y + 1.35) * t, z], {
      r: 0.006, from: 0.2 + field[i].t, to: 0.75 + field[i].t,
      color: (t) => shade(STEM, 0.4 + 0.5 * t),
    });
  }

  // ── bloom: the tall one opens first, then the field catches fire ──
  const ink = material({ spec: 0.15, shin: 14, rim: 0.35, emit: 0.02, wrap: 0.4 });
  spiderHead(b, { at: top, dir: norm([0.1, 1, 0.3]), size: 1.15, t0: 1.0, seed: 3, mat: ink, colors: RED });
  field.forEach((f, i) => {
    spiderHead(b, {
      at: f.at, dir: norm([0, 1, 0.4]), size: f.size, t0: 1.15 + f.t + smooth(-1.3, 1.3, f.at[0]) * 0.25,
      seed: 20 + i, mat: ink, colors: RED, florets: 5, lite: true,
    });
  });
}

// ── idle: grain, scratches, the paper breathes ──
export const meta = {
  id: 'redlily',
  title: 'Kırmızı Örümcek Zambağı',
  caption: 'tek uzun sap ve bir tarla likoris — eski bir afiş gibi',
  frame: { w: 2.9, h: 3.05, y: -0.12 },
  light: [-0.4, 0.7, 0.6],
  turn: 0.18,
  cell: 0.8,
  style: 'halftone',
  bg: {
    top: '#3a070c', bottom: '#120204',
    poster: { color: '#9a1222', panel: [-1.25, -1.45, 1.25, 1.2] },
    stars: 0,
  },
};
