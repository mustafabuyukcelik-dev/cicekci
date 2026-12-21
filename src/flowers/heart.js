// A rotating 3D heart made of ribbons of "I love you".
// Four slanted ribbons follow the classic heart curve
//   x = 16 sin³t,  y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t.
// The words are typeset onto a hidden strip canvas, and every inked pixel
// of that strip becomes a point on a ribbon.
import { TAU, mix, smooth, hex, mixc, norm, cross, material } from '../engine/kit.js';

const PINK = hex('#f29ac2');
const ROSE = hex('#ff6fa6');
const PEARL = hex('#fff1f7');
const STRANDS = 3;
const TEXT = 0.068; // letter height (a ribbon holds two lines of words)
const SLANT = 0.55; // ribbons lean out of the heart's plane (radians)
const WORDS = 'I love you';

const heartAt = (t) => {
  const a = t * TAU;
  const x = 16 * Math.sin(a) ** 3;
  const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
  return [x / 17, y / 17 + 0.1];
};

// ── grow: write the words along each ribbon ──
export function build(b) {
  // arc length of the curve, so letters keep their proportions
  let length = 0;
  for (let i = 0, p = heartAt(0); i < 400; i++) {
    const q = heartAt((i + 1) / 400);
    length += Math.hypot(q[0] - p[0], q[1] - p[1]);
    p = q;
  }
  // on coarse (phone) grids keep letters at least ~9 cells tall so they stay readable
  const text = Math.max(TEXT, 9 * b.spacing), BAND = text * 2.5;
  const neon = material({ emit: 0.6, rim: 0.5, spec: 0.3, wrap: 0.6 });
  for (let k = 0; k < STRANDS; k++) {
    const scale = 1 - k * 0.07;
    const W = Math.ceil((length * scale) / b.spacing), H = Math.ceil(BAND / b.spacing);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const px = text / b.spacing;
    g.font = `600 ${px.toFixed(1)}px ui-monospace, Consolas, monospace`;
    // two lines of words per ribbon, the second one shifted half a word
    const step = g.measureText(WORDS + '  ').width;
    for (let row = 0; row < 2; row++) {
      const y = H * (row ? 0.74 : 0.26);
      for (let x = -step * (row * 0.5 + k * 0.33); x < W + step; x += step) g.fillText(WORDS, x, y);
    }
    const ink = g.getImageData(0, 0, W, H).data;

    // ── bloom: the ribbons peel apart into depth ──
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const a = ink[(j * W + i) * 4 + 3];
        if (a < 100) continue;
        const u = (i + 0.5) / W, v = 1 - (j + 0.5) / H;
        const p = heartAt(u), q = heartAt(u + 0.001);
        const tan = norm([q[0] - p[0], q[1] - p[1], 0]);
        const out = [tan[1], -tan[0], 0]; // outward normal in the plane
        const keys = [0, 1, 2, 3].map((f) => {
          const t = smooth(0, 1, f / 3);
          const s = mix(1, scale, t), z = mix(0, (k - 1) * 0.15, t);
          const lean = SLANT * t;
          const off = (v - 0.5) * BAND;
          return [
            p[0] * s + out[0] * off * Math.cos(lean),
            p[1] * s + out[1] * off * Math.cos(lean),
            z + off * Math.sin(lean),
          ];
        });
        const n = norm(cross(tan, [out[0] * Math.cos(SLANT), out[1] * Math.cos(SLANT), Math.sin(SLANT)]));
        const glow = (a / 255) * (0.9 + 0.2 * Math.sin(u * 40 + k)) * (1 - k * 0.12);
        const c = mixc(mixc(ROSE, PINK, 0.4 + k * 0.15), PEARL, smooth(0.4, 1, v) * 0.35);
        b.point(keys[3], n, [c[0] * glow, c[1] * glow, c[2] * glow], {
          keys, birth: u * 0.85 + k * 0.03, open: [1 + k * 0.12, 1.55 + k * 0.12], sway: 0, phase: k,
          mat: neon,
        });
      }
    }
  }
}

// ── idle: it turns slowly, glowing, with a heartbeat ──
export const meta = {
  id: 'heart',
  title: '"I Love You" Kalbi',
  caption: 'kurdele kurdele "I love you" — dönen 3B bir kalp',
  frame: { w: 2.5, h: 2.35, y: -0.05 },
  light: [-0.2, 0.5, 0.9],
  cell: 0.45,
  detail: 1.2,
  turn: 0.85,
  style: 'dot',
  pulse: 'heart',
  pitch: 0.05,
  bg: {
    top: '#07030a', bottom: '#000000', stars: 0.4, smoke: 0.08, smokeColor: '#7a2450',
    frame: { color: '#f2c4d8', amount: 0.55, pad: 1.06 },
  },
  sparkle: 1.2,
};
