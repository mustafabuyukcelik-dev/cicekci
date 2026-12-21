// A puffy 3D heart woven from "I love you" in many languages.
// The phrases are typeset into a hidden canvas, clipped by the heart curve
// (x² + y² − 1)³ − x²y³ < 0, and every inked pixel becomes a point whose
// depth follows the heart's thickness.
import { mix, smooth, hex, mixc, rng, TAU } from '../engine/kit.js';

const PHRASES = [
  'I love you', 'Seni seviyorum', 'Te amo', "Je t'aime", 'Ich liebe dich', 'Ti amo',
  '사랑해요', '我爱你', '愛してる', 'Я тебя люблю', 'Σ αγαπώ', 'Eu te amo', 'Ik hou van jou',
  'Kocham cię', 'Jag älskar dig', 'Rakastan sinua', 'Te iubesc', 'Szeretlek', 'Miluji tě',
  'Ana behibak', 'मैं तुमसे प्यार करता हूँ', 'אני אוהב אותך', 'Anh yêu em', 'Aku cinta kamu',
  'Nakupenda', 'Mahal kita', 'Eg elska deg', 'Volim te', 'Unë të dua', 'Es tevi mīlu',
];
const PINK = hex('#f59ac0');
const ROSE = hex('#ff5f95');
const PEARL = hex('#fff0f6');

const inside = (x, y) => (x * x + y * y - 1) ** 3 - x * x * y * y * y < 0;

// ── grow: typeset the words inside the heart ──
export function build(b) {
  const W = 2.3, H = 2.1; // world size of the heart
  const px = Math.ceil(W / b.spacing), py = Math.ceil(H / b.spacing);
  const cv = document.createElement('canvas');
  cv.width = px; cv.height = py;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const lines = 19, lh = py / lines;
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.font = `600 ${Math.round(lh * 0.82)}px "Segoe UI", system-ui, sans-serif`;
  const r = rng(14);
  for (let row = 0; row < lines; row++) {
    let x = -r() * lh * 4;
    while (x < px) {
      const word = r.pick(PHRASES);
      g.globalAlpha = r.range(0.6, 1);
      g.fillText(word, x, (row + 0.5) * lh);
      x += g.measureText(word).width + lh * 0.5;
    }
  }
  const ink = g.getImageData(0, 0, px, py).data;

  // ── bloom: the words fly in and the heart inflates ──
  const toHeart = (i, j) => [((i / px) * 2 - 1) * 1.25, (1 - j / py) * 2.25 - 1.1];
  const memo = new Map();
  const depth = (x, y) => {
    const key = Math.round(x * 50) * 1000 + Math.round(y * 50);
    if (memo.has(key)) return memo.get(key);
    let d = 0; // distance to the outline, sampled along 8 directions
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      let s = 0;
      while (s < 1.2 && inside(x + Math.cos(a) * s, y + Math.sin(a) * s)) s += 0.04;
      d += Math.min(s, 0.6);
    }
    const z = 0.5 * Math.sqrt(d / 8);
    memo.set(key, z);
    return z;
  };
  for (let j = 0; j < py; j++) {
    for (let i = 0; i < px; i++) {
      const a = ink[(j * px + i) * 4 + 3];
      if (a < 90) continue;
      const [hx, hy] = toHeart(i, j);
      if (!inside(hx, hy)) continue;
      const x = hx * (W / 2.5), y = hy * (H / 2.25) + 0.12;
      const z = depth(hx, hy);
      const zx = depth(hx + 0.05, hy) - z, zy = depth(hx, hy + 0.05) - z;
      const n = [-zx * 8, -zy * 8, 1];
      // where each glyph-dot starts: scattered on a wide ring
      const ang = Math.atan2(hy - 0.2, hx) + r.range(-0.4, 0.4);
      const far = 1.6 + r() * 1.2;
      const k0 = [Math.cos(ang) * far, Math.sin(ang) * far * 0.8, r.range(-1, 1)];
      const keys = [0, 1, 2, 3].map((k) => {
        const t = smooth(0, 1, k / 3);
        const swirl = (1 - t) * 1.2;
        const sx = mix(k0[0], x, t), sy = mix(k0[1], y, t);
        return [sx * Math.cos(swirl) - sy * Math.sin(swirl) * 0.3, sy, mix(k0[2], z * t, t)];
      });
      const sweep = (Math.atan2(hx, hy - 0.4) / TAU + 0.5) * 0.85;
      const tone = (a / 255) * (0.75 + 0.6 * z);
      const c = mixc(mixc(ROSE, PINK, smooth(0, 0.35, z)), PEARL, smooth(0.3, 0.5, z) * 0.6);
      b.point(keys[3], n, [c[0] * tone, c[1] * tone, c[2] * tone], {
        keys, birth: sweep, open: [1 + sweep * 0.5, 1.45 + sweep * 0.5], sway: 0, phase: 0,
      });
    }
  }
}

// ── idle: heartbeat and sparkles ──
export const meta = {
  id: 'heart',
  title: '"Seni Seviyorum" Kalbi',
  caption: 'onlarca dilde "seni seviyorum" — saf matematikle örülmüş 3B bir kalp',
  frame: { w: 2.9, h: 2.85, y: 0.08 },
  light: [-0.3, 0.5, 0.9],
  cell: 0.5,
  detail: 1.25,
  turn: 0.28,
  pulse: 'heart',
  pitch: 0,
  bg: { top: '#030203', bottom: '#000000', stars: 0.5 },
  sparkle: 1.6,
};
