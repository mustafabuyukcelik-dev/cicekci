// Pembe Lale Buketi — twelve rose tulips in two layers of kraft paper
import { PI, sin, cos, abs, exp, pow, sqrt, mix, smooth, bump, curve,
  wave, hash, mad, norm, rgb } from '../render/math.js';
import { bow, blade, leaf, satin, breath,
  breathSkin } from '../render/parts.js';

// ── grow: stems cross at the tie, leaves rise between them ──
// [x, y, z, size, openness, lean x, lean z]   (the tie is at the origin)
const HEADS = [
  [-0.1, 2.12, -0.42, 0.98, 0.2, -0.05, -0.05],
    [-0.5, 1.96, -0.3, 0.94, 0.3, -0.25, 0.05],
  [0.46, 2.0, -0.34, 0.96, 0.15, 0.2, -0.05],
    [0.18, 1.84, -0.14, 0.88, 0.36, 0.12, 0.15],
  [-0.24, 1.72, 0.06, 0.98, 0.18, -0.1, 0.22],
    [0.66, 1.68, -0.04, 0.92, 0.42, 0.5, 0.1],
  [-0.74, 1.54, -0.02, 0.92, 0.16, -0.5, 0.15],
    [0.21, 1.48, 0.26, 1.0, 0.4, 0.08, 0.32],
  [-0.46, 1.34, 0.24, 0.98, 0.24, -0.26, 0.3],
    [0.62, 1.32, 0.2, 0.98, 0.2, 0.34, 0.3],
  [-0.12, 1.16, 0.42, 1.04, 0.46, -0.08, 0.4],
    [0.36, 1.12, 0.4, 0.94, 0.14, 0.18, 0.38],
];

export function build(b) {
  const outer = b.mesh({ at: petal, nu: 22, nv: 13, kinds: 6,
    skin: 'petal' });
  const heart = b.mesh({ at: pistil, nu: 8, nv: 9, keys: 2,
    skin: 'pistil', closed: true });

  HEADS.forEach(([x, y, z, full, loose, lx, lz], i) => {
    const size = full * 0.9, open = loose * 0.6,
      dir = norm([lx, 1, lz]), base = mad([x, y, z], dir, -0.27 * size);
    const a = i * 2.4, tie = [cos(a) * 0.07, 0, sin(a) * 0.05];
    const bone = b.stem({ from: [-x * 0.22, -0.6, -z * 0.2], tie,
      to: base, dir, size, spin: i * 1.9, r: 0.03, r1: 0.024,
      grow: [0.02 * i, 0.85 + 0.01 * i], sway: 0.7, color: '#5b8a34',
        tip: '#8fae58' });
    const start = 1 + 0.045 * i;
    // three outer petals, three inner ones between them
    for (let k = 0; k < 6; k++)
      b.put(outer, { bone, turn: (k * 2 * PI) / 3 +
        (k > 2 ? PI / 3 : 0) + b.rnd.sym(0.07), kind: k, open: open *
        b.rnd.range(0.8, 1.2),
        from: start + 0.04 * k, to: start + 0.7 + 0.04 * k,
          curl: b.rnd.sym(0.05), width: b.rnd.range(0.96, 1.05),
          tint: b.rnd() });
    b.put(heart, { bone, scale: 0.9, from: start, to: start + 0.5 });
  });

  const leaves = b.mesh({ at: blade({ wide: 0.15, lean: 0.16,
    curl: 0.22, fold: 0.5 }), nu: 20, nv: 7, keys: 4, kinds: 3,
    skin: 'leaf' });
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4 + 0.3, front = sin(a) > -0.2;
    b.put(leaves, { pos: [cos(a) * 0.08, 0.02, sin(a) * 0.08],
      turn: -a, tilt: b.rnd.range(0.05, 0.3),
      scale: b.rnd.range(0.9, front ? 1.02 : 1.6), kind: i % 3,
      appear: [0.25 + i * 0.03, 0.9 + i * 0.02], from: 0.5, to: 1.5,
        open: b.rnd.range(0.5, 1), tint: b.rnd() });
  }
  breath(b, [[-0.32, 2.12, -0.3], [0.2, 2.1, -0.34],
    [0.7, 1.96, -0.2], [-0.72, 1.76, 0.0], [-0.38, 1.6, 0.1],
    [0.42, 1.66, 0.14], [-0.14, 1.42, 0.3], [0.86, 1.46, 0.02]]
    .map((to) => ({ from: [0, 0.05, 0], to, n: 8, r: 0.12 })),
      { avoid: HEADS.map(([x, y, z, s]) => [x, y, z, 0.31 * s]) });

  const paper = b.mesh({ at: wrap, nu: 28, nv: 72, keys: 4, kinds: 3,
    skin: 'kraft' });
  b.put(paper, { kind: 0, from: 0.95, to: 1.6, appear: [0.9, 1.2] });
  b.put(paper, { kind: 1, from: 1.05, to: 1.7, appear: [1.0, 1.3] });
  b.put(paper, { kind: 2, from: 1.15, to: 1.8, appear: [1.1, 1.4] });
  b.put(b.mesh({ at: skirt, nu: 16, nv: 84, keys: 3, skin: 'kraft',
    closed: true }), { from: 1.1, to: 1.75, appear: [1.05, 1.35] });
  bow(b, { pos: [0, 0.0, 0.2], size: 0.66, when: [1.4, 1.9] });
  b.fall(outer, { count: 16, scale: 0.26, kinds: 6 });
}

// ── bloom: one petal of an egg-shaped cup ──
// u runs from the stem to the tip, v from edge to edge, open 0 = bud .. 1 = open
const RADIUS = [curve([0, 0.05], [0.08, 0.55], [0.25, 0.93],
  [0.45, 1], [0.72, 0.87], [0.9, 0.62], [0.97, 0.5], [1, 0.52]),
  curve([0, 0.05], [0.08, 0.55], [0.25, 0.96], [0.5, 1.1],
    [0.78, 1.06], [0.92, 0.98], [0.97, 0.98], [1, 1.06])];
const HEIGHT = curve([0, 0], [0.08, 0.02], [0.25, 0.15], [0.5, 0.44],
  [0.8, 0.82], [1, 1]);
// half angle, radians
const WIDTH = curve([0, 0.5], [0.15, 0.95], [0.42, 1.16], [0.7, 1.24],
  [0.88, 1.4], [1, 1.55]);

function petal(u, v, open, k) {
  const inner = k > 2, s = 1 - (1 - u) ** 1.6; // more vertices near the tip
  // broad, then round
  const q = max0(s - 0.55) / 0.45, tip = 0.9 * sqrt(1 - pow(q, 2.8)) +
    0.1 * (1 - q);
  const a = v * WIDTH(s) * tip * (inner ? 0.94 : 1);
  let r = 0.245 * mix(RADIUS[0](s), RADIUS[1](s), open) *
    (inner ? 0.88 : 1);
  // edges stand off the petal below
  r *= 1 + 0.05 * v * v * (inner ? 0.4 : 1) * smooth(0.1, 0.5, s);
  // the crease down the middle
  r -= 0.012 * exp(-((v / 0.16) ** 2)) * sin(PI * s) ** 0.7;
  // uneven rim
  r += (0.01 * wave(v * 2.2 + 7, k) + 0.012 *
    wave(v * 4 + s * 3, k + 9)) * s ** 3;
  const lean = 0.05 * open * smooth(0.6, 1, s) * (hash(k, 1) - 0.2);
  const h = 0.56 * HEIGHT(s) * (inner ? 1.02 : 1) *
    (0.97 + 0.06 * hash(k, 2)) - 0.02 * v * v * s * s;
  return [(r + lean) * cos(a), h, (r + lean) * sin(a)];
}

function pistil(u, v) {
  const a = v * PI, r = 0.03 * sqrt(1 - (2 * u - 1) ** 4) *
    (1 + 0.12 * cos(3 * a));
  return [r * cos(a), 0.03 + 0.2 * u, r * sin(a)];
}

// kraft paper: tall behind the flowers, a deep V in front, the rim folded over
const RIM = [curve([0, 1.62], [0.24, 1.74], [0.34, 1.86],
  [0.43, 1.66], [0.62, 1.2], [0.84, 0.66], [0.96, 0.42], [1.06, 0.4]),
  curve([0, 1.4], [0.26, 1.58], [0.35, 1.68], [0.44, 1.48],
    [0.62, 1.06], [0.84, 0.54], [0.96, 0.31], [1.06, 0.3]),
  curve([0, 1.2], [0.28, 1.42], [0.36, 1.5], [0.46, 1.28],
    [0.62, 0.92], [0.84, 0.42], [0.96, 0.2], [1.06, 0.19])];
function wrap(u, v, open, k) {
  // v = 0 is the front; the seam is hidden at the back
  const t = 1.03 - sqrt(v * v + 0.0012), a = v * PI * 1.03, rim = RIM[k](t);
  const up = min1(u / 0.86), over = smooth(0.86, 1, u),
    fold = max0(u - 0.86) / 0.14;
  let y = rim * up - (0.09 + 0.07 * rim) * fold;
  const cone = 0.12 + 0.6 * pow(max0(y), 0.88) + 0.054 * k;
  const pleat = 0.07 * abs(sin(a * 6.5 + 0.8 + y * 0.3)) *
    exp(-y * 0.75) + 0.022 * sin(a * 3 + 1) * up * up + 0.01 *
    wave(a * 4, 3) * up;
  const r = (cone + pleat + 0.045 * sin(min1(fold * 1.4) * PI * 0.5) +
    (v > 0 ? 0.025 : 0) * smooth(0.2, 0, t)) * mix(1.12, 1, open);
  return [-r * sin(a) * 1.02, y * mix(0.5, 1, open) - 0.02,
    r * cos(a) * 0.78];
}
function skirt(u, v, open) {
  const a = v * PI, pleat = cos(a * 11 + 0.6 * sin(a * 2));
  const r = (0.12 + 0.26 * pow(u, 0.7) + 0.028 * pleat *
    smooth(0, 0.35, u) + 0.02 * sin(a * 3) * u) * mix(0.5, 1, open);
  return [r * cos(a), -u * 0.62 * mix(0.4, 1, open) - 0.025 *
    sin(a * 5) * u, r * sin(a) * 0.85];
}
const min1 = (x) => (x > 1 ? 1 : x), max0 = (x) => (x < 0 ? 0 : x);

export const skins = {
  petal: /* glsl */ `
// veins stay parallel instead of meeting at the tip
float across(vec2 uv){ return uv.y *
  mix(1., sqrt(1. - pow(max(uv.x - .2, 0.) / .8, 4.)), .85); }
float relief(vec2 uv, float seed){
  float x = across(uv), s = noise(vec2(x * 13. + seed * 40.,
    uv.x * 1.6)) + .3 * noise(vec2(x * 34. + seed * 90., uv.x * 2.));
  return .0026 * s * smoothstep(0., .25, uv.x);
}
void skin(inout Surf s){
  float u = s.uv.x, v = s.uv.y, x = across(s.uv), n = s.seed * 40.;
  float streak = noise(vec2(x * 15. + n, u * 1.6)) * .55 +
    noise(vec2(x * 40. + n, u * 2.4)) * .45;
  // cream comes in from the rim and the tip, in feathers along the veins
  float rim = smoothstep(.54, 1.04, abs(v) + .34 * (streak - .5) +
    .1 * u) * smoothstep(.15, .6, u);
  float tip = smoothstep(.58, 1.0, u + .3 * (streak - .5) - .06 *
    cos(v * 3.));
  float cream = clamp(rim + tip, 0., 1.);
  vec3 rose = mix(${rgb('#bf3450')}, ${rgb('#dc7386')}, .55 * streak +
    .4 * s.tint);
  rose = mix(rose, ${rgb('#9c1f3e')}, smoothstep(.7, .05, u) * .6);
  vec3 c = mix(rose, ${rgb('#edcdbf')}, cream * .78);
  c = mix(c, ${rgb('#e9d9a0')}, smoothstep(.1, .0, u) * .6);
  // deeper inside the cup
  if (s.side < 0.) c = mix(c, ${rgb('#9c2c48')}, .4);
  s.col = c * (.93 + .1 * streak);
  s.trans = mix(c, ${rgb('#f0566a')}, .5) * .6;
  s.rough = .5; s.spec = .75; s.sheen = .8; s.wrap = .5; s.rim = .7;
}`,
  pistil: `void skin(inout Surf s){ s.col = ${rgb('#b9b25a')};
    s.trans = s.col * .3; }`,
  leaf: leaf('#3a6a2c', '#7aa850', '#b4cf84'),
  ribbon: satin('#e8798c', '#a83a54'),
  breath: breathSkin('#fbf6e6'),
  kraft: /* glsl */ `
float relief(vec2 uv, float seed){ vec2 p = uv * vec2(9., 14.) +
  seed * 9.; return .006 * abs(noise(p) - .5) + .004 *
  abs(noise(p * 2.3 + 4.) - .5) + .0012 * noise(uv * vec2(160., 60.)); }
void skin(inout Surf s){
  float fibre = noise(s.uv * vec2(220., 70.)) * .5 +
    noise(s.uv * vec2(40., 260.)) * .5;
  s.col = mix(${rgb('#927a60')}, ${rgb('#c4ab8b')}, .3 + .7 * fibre);
  s.col = mix(s.col, ${rgb('#e6c99c')}, .5 * smoothstep(.985, 1., s.uv.x));
  s.trans = ${rgb('#c98a4a')} * .25; s.rough = .8; s.spec = .25;
  s.wrap = .15; s.rim = .5;
}`,
};

export const backdrop = /* glsl */ `
// a dark room with warm light falling in from the upper left
vec3 backdrop(vec2 p, vec2 uv){
  vec3 c = mix(${rgb('#160d08')}, ${rgb('#070403')},
    smoothstep(-.2, 1.6, length(p * vec2(.8, .7) - vec2(-.5, .5))));
  vec2 q = p - vec2(-2.6 + uDrift * .3, 2.4);
  float a = atan(q.y, q.x), d = length(q);
  float ray = noise(vec2(a * 9., uTime * .05)) * .6 +
    noise(vec2(a * 21. + 3., uTime * .08)) * .4;
  c += ${rgb('#c98a4c')} * .16 * smoothstep(.35, .85, ray) *
    exp(-d * .42) * smoothstep(.2, 1.2, d);
  c += ${rgb('#8a5a34')} * .05 *
    exp(-dot(p - vec2(uDrift * .2, .25), p - vec2(uDrift * .2, .25)) * 1.4);
  return c;
}`;

// ── idle: warm light, drifting petals ──
export const meta = {
  id: 'tulips',
  title: 'Pembe Lale Buketi',
  caption: 'kraft kâğıda sarılmış pembe laleler — tamamen kodla çizildi',
  pitch: 0.16,
  look: {
    key: [-0.62, 0.72, 0.55], keyColor: '#ffe8cf', keyPower: 1.6,
      fill: [0.8, 0.0, 0.6], fillColor: '#8a6a78', fillPower: 0.5,
    rim: [0.7, 0.4, -0.6], rimColor: '#ffd2a8', rimPower: 0.8,
      sky: '#8c7c78', ground: '#3a2418', saturation: 0.98,
      skyPower: 1.25, exposure: 0.92, soft: 0.02, ao: 1.1,
      bloom: 0.035, glowFrom: 0.9,
  },
  motes: { count: 26, color: '#e8b070', size: [1.5, 5], rise: 0.012 },
  glints: 2.2,
};
