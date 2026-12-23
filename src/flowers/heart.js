// "I Love You" Kalbi — a heart written, not drawn: ribbons of words, then every language fills it
import { PI, TAU, sin, cos, exp, sqrt, max, min, mix, smooth, hash,
  hypot, linear, rgb } from '../render/math.js';
import { typeset } from '../render/text.js';

// the first one is the largest; it sits in the middle of the heart
const LOVE = ['Seni seviyorum', 'I love you', 'Te amo', 'Je t’aime',
  'Ich liebe dich', 'Ti amo', '愛してる', 'Я тебя люблю', '사랑해요',
  'Eu te amo', 'أحبك', 'Σ’ αγαπώ', 'मैं तुमसे प्यार करता हूँ',
  'Kocham cię', 'אני אוהב אותך', 'ฉันรักคุณ', 'Jag älskar dig', '我爱你',
    'Szeretlek', 'Rakastan sinua', 'Səni sevirəm', 'Ik hou van jou',
    'Anh yêu em', 'Te iubesc', 'Я тебе кохаю', 'Nakupenda',
    'Volim te', 'Miluji tě', 'Jeg elsker dig', 'Aku cinta kamu',
    'Mahal kita', 'T’estimo'];
const PINKS = ['#ea80b0', '#f4a6c8', '#ffd3e4', '#f08ab4', '#d86aa0',
  '#f7b8cf'].map(linear), WHITE = linear('#fff2f7'),
  ROSE = linear('#ea80b0');

// the heart curve, two units wide
const outline = (t) => {
  const a = t * TAU;
  return [sin(a) ** 3, (13 * cos(a) - 5 * cos(2 * a) - 2 *
    cos(3 * a) - cos(4 * a)) / 16.5 + 0.13];
};
const EDGE = Array.from({ length: 240 }, (_, i) => outline(i / 240));
// where the line at height y is inside the heart: [[x0, x1], …]
const inside = (y, k) => {
  const x = [];
  EDGE.forEach(([a, b], i) => { const [c, d] = EDGE[(i + 1) % 240];
    if ((b * k > y) !== (d * k > y)) x.push(k *
    (a + ((y / k - b) / (d - b)) * (c - a))); });
  x.sort((p, q) => p - q);
  return x.reduce((out, v, i) => (i % 2 ? out :
    [...out, [v, x[i + 1]]]), []);
};
// a cushion: thick in the middle, thin at the seam
const thick = (x, y, k) => 0.42 *
  sqrt(min(1, min(...EDGE.map(([a, b]) => hypot(a * k - x,
  b * k - y))) / 0.5));

// ── grow: the ribbon writes itself, one tilted "I love you" after the other ──
const LAYERS = 4, TILT = PI / 6;
function ribbon(size, long) {
  const out = [];
  for (let k = 0; k < LAYERS; k++) {
    const s = 1.02 - 0.045 * k, z = (k - 1.5) * 0.17;
    let walked = 0, next = 0, [px, py] = outline(0);
    for (let i = 1; i <= 2400; i++) {
      const [x, y] = outline(i / 2400), dx = (x - px) * s,
        dy = (y - py) * s, d = hypot(dx, dy);
      walked += d; px = x; py = y;
      if (walked < next) continue;
      out.push({ word: 1, to: [x * s, y * s, z], size, tilt: TILT,
        when: (i / 2400) * 0.82 + 0.03 * k, layer: k });
      // lines stand one below the other; where the ribbon runs along the words they follow each other
      const across = Math.abs(dx * sin(TILT) - dy * cos(TILT)) / (d || 1);
      next = walked + min((size * 0.86) / max(across, 0.05),
        size * long * 0.94);
    }
  }
  return out;
}

// ── bloom: words of the world fly in and fill the cushion, row by row ──
const BIG = { y: 0.16, size: 0.36 };
function cushion(size, words, rnd) {
  const out = [], K = 0.97, wide = (BIG.size * words[0].long) / 2 + 0.07;
  // [which side, how deep, share of the brightness]
  [[1, 1, 1.25], [1, 0.45, 0.66], [-1, 0.35, 0.42],
    [-1, 1, 0.22]].forEach(([side, deep, light], layer) => {
    let bag = [];
    for (let row = 0, y = 1.02 - layer * size * 0.17; y > -1; row++,
      y -= size * 0.69) {
      for (let [x0, x1] of inside(y, K)) {
        const open = layer === 0 && Math.abs(y - BIG.y) < BIG.size *
          0.44 ? [[x0, -wide], [wide, x1]] : [[x0, x1]];
        for (let [x, end] of open) while (end - x > size * 1.1) {
          if (bag.length < 6) bag = [...bag,
            ...LOVE.map((_, i) => i).sort(() => rnd() - 0.5)];
          // the longest of the next few words that still fits
          const room = end - x, fit = bag.slice(0,
            6).filter((w) => words[w].long * size * 1.07 <= room +
            size * 0.3);
          if (!fit.length) { const small = [2, 6, 10,
            17].filter((w) => words[w].long * size * 1.07 <= room +
            size * 0.3); if (!small.length || rnd() < 0.4) break;
            fit.push(small[(rnd() * small.length) | 0]); }
          const word = fit[0], w = words[word].long * size * 1.07,
            cx = x + w / 2;
          const at = bag.indexOf(word); if (at >= 0) bag.splice(at, 1);
          out.push({ word, to: [cx, y, side * deep * thick(cx, y, K)],
            size, tilt: 0, light, layer: LAYERS + layer, when: 1.12 +
            0.5 * rnd() + 0.05 * layer,
            from: [rnd() * TAU, rnd.range(2.2, 3.6),
            rnd.range(-1.6, 1.6)], pink: PINKS[(rnd() *
            PINKS.length) | 0], seed: rnd() * 9 });
          x += w;
        }
      }
    }
  });
  out.push({ word: 0, to: [0, BIG.y, 0.62], size: BIG.size, tilt: 0,
    light: 1, layer: 9, when: 1.62, from: [PI / 2, 2.4, 0],
    pink: WHITE, seed: 0 });
  return out;
}

export function build(b) {
  const { canvas, words } = typeset(LOVE.map((text,
    i) => (i ? { text, weight: i === 1 ? 500 : 600, spacing: i === 1 ?
    2 : 0 } : { text, font: '"Cormorant Garamond"',
    weight: 'italic 500', stroke: 1.6 })));
  const size = b.lite ? 0.125 : 0.1,
    list = [...ribbon(b.lite ? 0.145 : 0.13, words[1].long),
    ...cushion(size, words, b.rnd)];
  b.words({ canvas, words, count: list.length, pose: (put, T, time) => {
    // one slow turn while the ribbon is written; it comes to rest facing you
    const turn = TAU * smooth(0, 1, min(1, T / 1.3)) + 0.12 *
      sin(time * 0.31) * smooth(1.6, 2.2, T), c = cos(turn), s = sin(turn);
    const beat = (time * 0.85) % 1, pulse = 1 + 0.022 *
      smooth(1.7, 2, T) * (exp(-(((beat - 0.12) / 0.06) ** 2)) + 0.6 *
      exp(-(((beat - 0.34) / 0.07) ** 2)));
    // the ribbon steps back behind the filled heart
    const full = smooth(1.25, 1.9, T);
    const near = mix(0.86, 1, smooth(1, 1.35, T)); // room for the turn
    for (const p of list) {
      let [x, y, z] = p.to.map((v) => v * (p.from ? 1 : near)), a,
        glow = 1, color = ROSE;
      if (p.from) {
        const t = smooth(p.when, p.when + 0.42, T); if (t <= 0) continue;
        // a wide spiral inwards
        const [w, r, h] = p.from, angle = w + (1 - t) * 1.6,
          far = (1 - t) ** 2;
        x = mix(x, r * cos(angle), far); y = mix(y, h, far);
        z = mix(z, r * sin(angle), far);
        a = t; color = p.pink; glow = p.light *
          (0.86 + 0.14 * sin(time * 0.9 + p.seed * 7)) * (p.word ? 1 : 1.1);
      } else {
        a = smooth(p.when, p.when + 0.07, T); if (a <= 0) continue;
        x *= 1 + 0.03 * full; y *= 1 + 0.03 * full; z -= 0.45 * full;
        glow = (1 + 1.6 * exp(-(((T - p.when) / 0.05) ** 2))) *
          mix(1.15, 0.42, full);
      }
      const X = (x * c + z * s) * pulse, Z = (z * c - x * s) * pulse,
        shade = p.word ? mix(0.3, 1, smooth(-0.6, 0.45, Z)) : 1;
      put(p.word, [X, y * pulse, Z], p.size * (p.word ? 1 : pulse),
        p.tilt, color.map((v) => v * glow * shade), a, p.from ? 0.95 : 0.5);
    }
  }, points: EDGE.flatMap(([x, y]) => [[x * 1.12 + 0.05,
    y * 1.05 + 0.02, 0.3], [x * 1.12 + 0.05, y * 1.05 + 0.02, -0.3]]) });
}

export const skins = {};

export const backdrop = /* glsl */ `
// a dark room lit only by the words
vec3 backdrop(vec2 p, vec2 uv){
  float beat = fract(uTime * .85),
    warm = exp(-sq((beat - .12) / .08)) + .6 * exp(-sq((beat - .34) / .09));
  float d = length(p * vec2(.85, 1.));
  vec3 c = ${rgb('#0a0409')} * .5 + ${rgb('#8a2454')} *
    (.055 + .02 * warm * smoothstep(1.7, 2., uT)) * exp(-d * d * 1.3);
  return c + ${rgb('#4a1c50')} * .05 *
    smoothstep(.4, .8, fbm(p * 1.3 + uTime * .02)) * exp(-d * .8);
}`;

// ── idle: it beats ──
export const meta = {
  id: 'heart',
  title: '"I Love You" Kalbi',
  caption: 'kurdele kurdele "I love you" — dönen 3B bir kalp',
  fonts: ['italic 500 60px "Cormorant Garamond"'],
  pitch: 0.03,
  look: { key: [-0.4, 0.7, 0.6], exposure: 1.0, bloom: 0.16,
    glowFrom: 0.35 },
  motes: { count: 90, color: '#ffc8de', size: [1.1, 5], rise: 0.004,
    power: 0.7 },
  glints: 10,
};
