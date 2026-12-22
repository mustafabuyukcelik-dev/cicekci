// Florist's supplies shared by the bouquets: ribbon, leaves, filler flowers and their skins.
import { PI, TAU, sin, cos, abs, pow, exp, sqrt, mix, smooth, clamp, bump, curve, rgb, add, mad, norm, len, sub, qAxis, qMul, hash, wave, sign } from './math.js';

// ---------------- skins ----------------
export const library = {
  stem: /* glsl */ `
void skin(inout Surf s){
  float stripes = .88 + .12 * sin(s.uv.y * 25.) * smoothstep(.5, 0., fwidth(s.uv.y) * 4.);
  s.col = s.base * stripes; s.trans = s.col * .35; s.rough = .42; s.spec = .8; s.wrap = .3;
  float cut = smoothstep(.09, .055, s.uv.x) * step(.012, vC.w); // pale, freshly cut end
  s.col = mix(s.col, vec3(.55, .42, .16), cut * step(.0, s.base.g - s.base.r));
}`,
};

export const satin = (color, deep = color) => /* glsl */ `
float relief(vec2 uv, float seed){ // fine creases that gather into the knot
  float g = exp(-uv.x * 5.) + exp(-(1. - uv.x) * 5.) * step(vC.y, 1.5);
  return (noise(vec2(uv.y * 7. + seed * 9., uv.x * 1.5)) * .016 + noise(vec2(uv.y * 17., uv.x * 2. + 4.)) * .006) * (g + .12) + .0012 * noise(uv * vec2(9., 3.));
}
void skin(inout Surf s){
  float hem = smoothstep(.93, .97, abs(s.uv.y)) * step(s.kind, 3.5);
  float sheen = smoothstep(.45, .98, s.facing + .1 * noise(vec2(s.uv.y * 6. + s.seed * 20., s.uv.x * 2.)));
  s.col = mix(${rgb(deep)}, ${rgb(color)}, .25 + .75 * sheen) * mix(1., .8, hem);
  s.trans = ${rgb(color)} * .22; s.rough = .46; s.spec = 5.5; s.sheen = 1.2; s.wrap = .06; s.rim = .5;
}`;

export const leaf = (dark, light, vein = light) => /* glsl */ `
float relief(vec2 uv, float seed){ float v = abs(uv.y); return -.012 * exp(-v * v * 260.) + .0022 * sin(v * 46.) * smoothstep(.0, .3, uv.x); }
void skin(inout Surf s){
  float v = abs(s.uv.y), n = noise(vec2(s.uv.y * 14. + s.seed * 30., s.uv.x * 2.));
  s.col = mix(${rgb(dark)}, ${rgb(light)}, .25 + .45 * n + .3 * smoothstep(.6, 1., s.uv.x)) * (.85 + .3 * s.tint);
  s.col = mix(s.col, ${rgb(vein)}, .55 * exp(-v * v * 420.) + .1 * smoothstep(.6, 1., sin(v * 46.)));
  s.col = mix(s.col, ${rgb(vein)}, .35 * smoothstep(.9, 1., v));
  s.trans = mix(s.col, ${rgb(vein)}, .5) * .9; s.rough = .42; s.spec = .9; s.wrap = .2;
}`;

// ---------------- leaves ----------------
// a long blade with a folded midrib; it leans out and its tip curls
export const blade = ({ wide = 0.1, lean = 0.5, curl = 0.9, fold = 0.45, ruffle = 0.02 } = {}) => {
  const outline = curve([0, 0.35], [0.15, 0.62], [0.42, 1], [0.7, 0.8], [0.9, 0.36], [1, 0]);
  return (u, v, open, k) => {
    const w = outline(u) * wide * mix(0.5, 1, open), a = lean * u * (0.4 + 0.6 * open) + curl * open * u ** 4 * (1 + 0.4 * hash(k, 3));
    const f = fold * (1 - 0.5 * u);
    const x = sin(a) * u, y = cos(a * 0.8) * u;
    const edge = abs(v), wv = ruffle * sin(u * 11 + k * 2 + sign(v)) * edge ** 2 * open;
    return [x - edge * w * f * cos(a) + wv, y + edge * w * f * sin(a), v * w * sqrt(1 - f * f * 0.5) + 0.03 * sin(u * 3 + k) * u];
  };
};

// ---------------- satin bow ----------------
// kinds: 0 right loop, 1 left loop, 2 right tail, 3 left tail, 4 knot
export function bow(b, { pos = [0, 0, 0], size = 1, skin = 'ribbon', bone = 0, when = [1.3, 1.85], loop = 0.62, wide = 0.25, tail = 0.95, lift = 0.22, spread = 0.36, second = true, turn = 0, wave: wavy = 1, extra = false }) {
  const L = (u, v, open, k) => {
    const s = k ? -1 : 1, o = mix(0.35, 1, open), h = k ? 0.94 : 1.04;
    const out = 1 - pow(abs(2 * u - 1), 2.3), side = sin(u * TAU); // out and back, front then behind
    const full = smooth(0.02, 0.62, out), g = (1 - full) ** 1.4;
    const w = wide * mix(0.26, 1, full) * h * (1 - 0.1 * out * out);
    const x = loop * h * out * o * (1 - 0.1 * v * v * out) + 0.02;
    const folds = cos(v * PI * 2.5 + k * 1.3) * 0.045 * g + cos(v * PI * 1.5 + 0.5 + k) * 0.06 * out * (1 - out * 0.6);
    const y = v * w * o + lift * x * (1.1 - x) + 0.03 * sin(u * PI) - 0.06 * x * x;
    const z = 0.05 + side * 0.15 * o * (0.7 + 0.3 * cos(v * 1.4)) + folds * (u < 0.5 ? 1 : 0.6) - v * 0.1 * out;
    return [s * x, y + s * 0.02, z];
  };
  const T = (u, v, open, k) => {
    const s = k ? -1 : 1, len = tail * (k ? 0.92 : 1.05) * mix(0.2, 1, open);
    const t = u * (1 - 0.17 * (1 - abs(v)) * smooth(0.6, 1, u)); // swallow-tail end
    const full = smooth(0, 0.7, t), w = wide * mix(0.2, 0.86, full);
    const sway = 0.05 * wavy * sin(t * 5.2 + k * 2) * t, roll = 0.55 * wavy ** 0.5 * sin(t * 3.4 + k * 1.9 + 0.4) * t;
    const folds = cos(v * PI * 2 + k) * 0.034 * (1 - full * 0.6) + 0.06 * sin(v * 2.6 + t * 3 + k) * full;
    const cx = s * (spread * t * (1.25 - 0.35 * t)) + s * sway;
    return [cx + v * w * cos(roll) + folds * sin(roll), -len * t - v * w * 0.22 * s, 0.1 + 0.1 * sin(t * 2.6) + 0.05 * (wavy - 1) * sin(t * 9 + k) * t + folds + v * w * sin(roll)];
  };
  const K = (u, v, open) => { // the knot: a small pillow with folds across it
    const a = (u - 0.5) * PI, c = pow(cos(a), 0.55), b0 = v * PI, q = (x) => sign(x) * pow(abs(x), 0.75);
    const pinch = 1 - 0.1 * cos(b0 * 6) * c;
    return [q(cos(b0)) * 0.082 * c * pinch, 0.092 * q(sin(a)) + 0.01 * cos(b0 * 5) * c, 0.05 + q(sin(b0)) * 0.1 * c * pinch].map((x, i) => (i === 2 ? x : x * mix(0.4, 1, open)));
  };
  const loops = b.mesh({ at: L, nu: 34, nv: 17, keys: 4, kinds: 2, skin });
  const tails = b.mesh({ at: T, nu: 26, nv: 15, keys: 4, kinds: 2, skin });
  const knot = b.mesh({ at: K, nu: 13, nv: 25, keys: 2, skin, closed: true });
  const [t0, t1] = when, d = t1 - t0, base = { bone, pos, scale: size, rot: qAxis([0, 1, 0], turn) };
  for (const k of [0, 1]) {
    const roll = qMul(base.rot, qAxis([0, 0, 1], k ? -0.1 : 0.12));
    b.put(loops, { ...base, rot: roll, kind: k, from: t0 + 0.05 * k, to: t1, appear: [t0, t0 + d * 0.4] });
    b.put(tails, { ...base, kind: k, from: t0 + 0.1, to: t1 + 0.1, appear: [t0, t0 + d * 0.4] });
    if (extra && k) b.put(tails, { ...base, rot: qMul(base.rot, qAxis([0, 0, 1], 0.42)), pos: mad(pos, [0, 0, -0.03], size), scale: size * 1.12, kind: k, from: t0 + 0.14, to: t1 + 0.12, appear: [t0, t0 + d * 0.4] });
    // a smaller pair of loops behind the first
    if (second) b.put(loops, { ...base, pos: mad(pos, [0, -0.03, -0.06], size), rot: qMul(base.rot, qAxis([0, 0, 1], k ? 0.42 : -0.46)), scale: size * 0.74, kind: k, from: t0 + 0.12, to: t1 + 0.08, appear: [t0, t0 + d * 0.5] });
  }
  b.put(knot, { ...base, kind: 0, from: t0, to: t0 + d * 0.6, appear: [t0 - 0.05, t0 + d * 0.3] });
}

// ---------------- filler: sprigs of tiny white flowers ----------------
export const breathSkin = (petal = '#efe9d6', heart = '#a8b46a') => /* glsl */ `
void skin(inout Surf s){ s.col = mix(${rgb(heart)}, ${rgb(petal)}, smoothstep(.12, .42, s.uv.x)) * (.8 + .2 * s.tint); s.trans = s.col * .5; s.rough = .8; s.spec = .2; s.wrap = .5; }`;
export function breath(b, sprigs, { skin = 'breath', size = 0.036, color = '#6d8448', avoid = [] } = {}) {
  // keep sprigs out of the flower heads: avoid = [[x, y, z, radius], …]
  const clear = (p, gap) => {
    for (let n = 0; n < 4; n++) for (const [x, y, z, r] of avoid) {
      const d = sub(p, [x, y, z]), l = len(d) || 1e-3;
      if (l < r + gap) p = mad([x, y, z], d, (r + gap) / l);
    }
    return p;
  };
  const tiny = (u, v, open) => { // five round petals in one little cup
    const a = v * PI, lobe = 0.62 + 0.38 * sqrt(abs(cos(a * 2.5))), r = u * lobe * mix(0.45, 1, open);
    return [r * cos(a), 0.5 * u * u * (1.4 - open) - 0.12 * sin(u * PI), r * sin(a)];
  };
  const m = b.mesh({ at: tiny, nu: 4, nv: 21, keys: 2, skin, closed: true, shadow: false }), R = b.rnd;
  for (const { from, to: want, n = 7, r = 0.13, grow = [0.4, 1.1] } of sprigs) {
    const to = clear(want, r * 0.7), d = norm(sub(to, from)), fork = mad(to, d, -r * 1.5);
    b.thread({ p: [from, mad(from, sub(fork, from), 0.35), mad(fork, d, -r), fork], r: 0.007, r1: 0.005, grow, color });
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R(), q = sqrt((i + 0.6) / n) * r, end = clear(add(to, [cos(a) * q + R.sym(0.01), R.range(-0.4, 0.5) * r, sin(a) * q]), size);
      b.thread({ p: [fork, mad(fork, d, r * 0.5), mad(end, norm(sub(end, fork)), -r * 0.4), end], r: 0.0045, r1: 0.003, grow: [grow[1] - 0.15, grow[1] + 0.3], color });
      b.put(m, { pos: end, rot: qMul(qAxis([R.sym(), 0, R.sym()], R.range(0.2, 0.9)), qAxis([0, 1, 0], R() * 6)), scale: size * R.range(0.75, 1.2), from: grow[1] + 0.3, to: grow[1] + 0.8, appear: [grow[1] + 0.15 + i * 0.02, grow[1] + 0.4 + i * 0.02], tint: R() });
    }
  }
}
