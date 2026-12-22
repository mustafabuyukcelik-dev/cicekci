// Papatya Buketi — eleven daisies, two dozen thin stems and a peach satin bow
import { PI, sin, cos, abs, exp, pow, sqrt, mix, smooth, curve, hash,
  wave, mad, norm, rgb, qAxis } from '../render/math.js';
import { bow, blade, leaf, satin } from '../render/parts.js';

// ── grow: thin stems cross under the bow and fan out below it ──
// [x, y, z, size, where it looks x y z]   (the tie is at the origin)
const HEADS = [
  [0.2, 0.98, 0.44, 1.22, 0.06, 0.28, 1],
    [0.42, 1.9, -0.06, 1.1, 0.24, 0.42, 0.9],
    [-0.3, 1.86, -0.04, 1.12, -0.2, 0.7, 0.8],
  [0.13, 1.5, 0.12, 1.08, 0.0, 0.5, 0.9],
    [-0.86, 1.4, -0.06, 1.02, -0.8, 0.46, 0.7],
    [-0.42, 1.3, 0.24, 1.12, -0.22, 0.4, 0.9],
  [0.76, 1.42, -0.04, 1.06, 0.6, 0.4, 0.75],
    [0.84, 0.88, 0.02, 1.0, 0.85, 0.1, 0.7],
    [-0.86, 0.9, 0.02, 0.98, -0.75, 0.2, 0.7],
  [-0.36, 0.72, 0.36, 1.0, -0.2, 0.2, 0.95],
    [0.04, 2.14, -0.36, 0.92, 0.05, 0.85, 0.5],
];
const DISC = 0.1;

export function build(b) {
  const rays = b.mesh({ at: petal, nu: 14, nv: 9, kinds: 7,
    skin: 'petal' });
  const dome = b.mesh({ at: disc, nu: 7, nv: 17, keys: 2,
    skin: 'disc', closed: true });
  const floret = b.mesh({ at: bead, nu: 4, nv: 7, keys: 2,
    skin: 'floret', closed: true, shadow: false });
  const cup = b.mesh({ at: calyx, nu: 6, nv: 17, keys: 3,
    skin: 'calyx', closed: true });

  HEADS.forEach(([x, y, z, size, ...look], i) => {
    const a = i * 2.4, tie = [cos(a) * 0.05, 0, sin(a) * 0.04],
      fan = [-cos(a) * 0.2 - x * 0.1, -1.02 - 0.05 * hash(i),
      -sin(a) * 0.16];
    const bone = b.stem({ from: fan, tie, to: [x, y, z],
      dir: norm(look), size, spin: i, r: 0.017, r1: 0.014, hold: 0.16,
      tieAt: 0.36,
      grow: [0.02 * i, 0.9], color: '#4c7a2a', tip: '#7ea048',
        budSize: 0.55 });
    const start = 0.95 + 0.06 * hash(i, 5) + 0.05 * i, n = 12;
    // two loose rings, the upper one a little shorter
    for (let k = 0; k < n * 2; k++) {
      const up = k % 2, turn = (k / (n * 2)) * PI * 2 + b.rnd.sym(0.06);
      b.put(rays, { bone, turn, pos: [0, up ? 0.008 : -0.004, 0],
        tilt: up ? -0.12 : b.rnd.range(-0.02, 0.1),
        kind: (k * 3 + i) % 7, scale: (up ? 0.93 : 1) *
        b.rnd.range(0.93, 1.06),
        from: start + 0.012 * k, to: start + 0.62 + 0.012 * k,
          open: b.rnd.range(0.9, 1), curl: b.rnd.range(-0.22, 0.42),
          twist: b.rnd.sym(0.4), width: b.rnd.range(0.9, 1.12),
          tint: b.rnd() });
    }
    b.put(dome, { bone, from: start, to: start + 0.6,
      appear: [start + 0.08, start + 0.36] }).put(cup,
      { bone, from: start, to: start + 0.6 });
    // the disc: tiny florets on a sunflower spiral
    for (let k = 0; k < 150; k++) {
      const q = sqrt((k + 0.5) / 150), t = k * 2.39996, r = q * DISC * 1.02;
      b.put(floret, { bone, pos: [r * cos(t), domeAt(q), r * sin(t)],
        rot: qAxis([sin(t), 0, -cos(t)], q * 0.9),
        scale: mix(0.0085, 0.0125, smooth(0.2, 0.8, q)), tint: q,
        from: start, to: start + 0.5,
        appear: [start + 0.12, start + 0.42] });
    }
  });

  for (let i = 0; i < 15; i++) { // more stems that end behind the flowers
    const a = i * 2.4 + 1, q = sqrt((i + 0.5) / 15),
      to = [cos(a) * 0.5 * q, 0.75 + 0.4 * hash(i, 2), sin(a) * 0.2 - 0.08];
    b.stem({ from: [-cos(a) * 0.26 * q, -1.0 - 0.1 * hash(i, 7),
      -sin(a) * 0.2 * q], tie: [cos(a) * 0.07 * q, 0, sin(a) * 0.05 *
      q], to, dir: [cos(a) * 0.4, 1, 0], r: 0.015, tieAt: 0.42, hold: 0.2,
      grow: [0.02 * i, 0.8], color: '#4a7828', tip: '#6f9640' });
  }
  const leaves = b.mesh({ at: blade({ wide: 0.27, lean: 0.35,
    curl: 0.45, fold: 0.35, ruffle: 0.03 }), nu: 16, nv: 9, keys: 4,
    kinds: 3, skin: 'leaf' });
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + 0.4;
    if (sin(a) > 0.55) continue; // keep the knot of the bow free
    b.put(leaves, { pos: [cos(a) * 0.06, 0.1 + 0.12 * hash(i, 4),
      sin(a) * 0.06], turn: -a, tilt: b.rnd.range(0.1, 0.75),
      scale: b.rnd.range(0.42, 0.66), kind: i % 3,
      appear: [0.4 + 0.03 * i, 1], from: 0.6, to: 1.5, tint: b.rnd() });
  }
  bow(b, { pos: [0, 0, 0.1], size: 0.86, when: [1.3, 1.85],
    second: false, lift: 0.3, tail: 1.02, wide: 0.27 });
  b.fall(rays, { count: 9, scale: 0.8, kinds: 7 });
}

// ── bloom: one slim, grooved petal; it lies flat, dips at the end and has a toothed tip ──
const OUTLINE = curve([0, 0.4], [0.2, 0.66], [0.55, 1], [0.8, 1.0],
  [1, 0.9]);
function petal(t, v, open, k) {
  // more rows near the tip, so it can be round
  const u = 1 - (1 - t) ** 1.7;
  const long = 0.3 * mix(0.45, 1, open), w = 0.058 *
    mix(0.55, 1, open) * OUTLINE(u) * sqrt(1 - pow(u, 9)) *
    (0.9 + 0.2 * hash(k, 1));
  // a bud folds over its disc
  const lift = mix(1.5, 0.2, open),
    droop = mix(-1.3, 0.35 + 0.75 * hash(k, 2), open);
  let x = DISC * 0.86, y = 0.0;
  const tooth = 1 - (0.022 * (1 - cos(v * PI * 3)) + 0.02 *
    wave(v * 1.5, k + 4)) * smooth(0.7, 1, u), n = 8;
  for (let i = 0; i < n; i++) { const a = lift - droop *
    pow(((i + 0.5) / n) * u, 1.6);
    x += (cos(a) * long * u * tooth) / n;
  y += (sin(a) * long * u * tooth) / n; }
  // two grooves along its length
  const groove = 0.0055 * cos(v * PI * 2) * smooth(0, 0.3, u) *
    (1 - 0.5 * u);
  const side = (hash(k, 3) - 0.5) * 0.05 * u * u;
  return [x, y - 0.32 * w * v * v + groove + 0.006 *
    wave(u * 3 + v, k) * u, v * w + side];
}

// slightly dimpled in the middle
const domeAt = (q) => 0.012 + 0.042 * sqrt(1 - q * q * 0.94) - 0.012 *
  exp(-((q / 0.3) ** 2));
function disc(u, v) {
  const a = v * PI, q = 1 - u;
  return [DISC * q * cos(a), domeAt(q) - 0.006, -DISC * q * sin(a)];
}
function bead(u, v) { // a floret bud: a tiny blunt cone
  const a = v * PI, r = 0.95 * sqrt(1 - u * u);
  return [r * cos(a), 1.7 * u, -r * sin(a)];
}
function calyx(u, v, open) {
  const a = v * PI, r = mix(0.012, DISC * mix(0.92, 1.05, open),
    pow(u, 0.6)), scale = 1 + 0.05 * cos(a * 13) * u;
  return [r * scale * cos(a), mix(-0.055, 0.004, u * u) + 0.02 *
    (1 - open) * u, -r * scale * sin(a)];
}

export const skins = {
  petal: /* glsl */ `
float relief(vec2 uv, float seed){ return .0018 *
  noise(vec2(uv.y * 9. + seed * 30., uv.x * 1.5)) + .0016 *
  cos(uv.y * 25.) * smoothstep(0., .2, uv.x); }
void skin(inout Surf s){
  float u = s.uv.x, v = s.uv.y,
    vein = noise(vec2(v * 12. + s.seed * 50., u * 2.));
  vec3 white = mix(${rgb('#dcd5cc')}, ${rgb('#f3ecdc')}, .5 * vein +
    .5 * s.tint);
  float groove = smoothstep(.2, 1., -cos(v * 6.2832)) * (1. - .6 * u);
  s.col = mix(white, ${rgb('#9a90a4')}, .42 * groove);
  // cool shade towards the disc
  s.col = mix(s.col, ${rgb('#7d728c')}, smoothstep(.6, .0, u) * .75);
  s.col = mix(s.col, ${rgb('#c9cf9a')}, smoothstep(.14, .0, u) * .5);
  s.trans = ${rgb('#d9cbb4')} * .36; s.rough = .55; s.spec = .5;
  s.sheen = .3; s.wrap = .3; s.rim = .5;
}`,
  floret: /* glsl */ `
void skin(inout Surf s){
  float q = s.tint; vec3 c = mix(${rgb('#b87414')}, ${rgb('#e89a14')},
    smoothstep(.12, .5, q)); c = mix(c, ${rgb('#fbb01f')},
    smoothstep(.55, 1., q));
  s.col = c * mix(.35, 1.1, s.uv.x) * (.8 + .4 * s.seed);
  s.trans = c * .4; s.glow = c * ${rgb('#c8a040')} * .12;
  s.rough = .5; s.spec = .5; s.wrap = .5;
}`,
  disc: `void skin(inout Surf s){ s.col = ${rgb('#8a5a12')};
    s.trans = s.col * .3; }`,
  calyx: `void skin(inout Surf s){ s.col = mix(${rgb('#5d8436')},
    ${rgb('#8fae5a')}, .5 + .5 * cos(s.uv.y * 40.));
    s.trans = s.col * .3; }`,
  leaf: leaf('#2c5c28', '#5f9440', '#a3c070'),
  ribbon: satin('#f6c49c', '#cf8a5e'),
};

export const backdrop = /* glsl */ `
// last light of the evening, far away and out of focus
vec3 backdrop(vec2 p, vec2 uv){
  vec3 c = mix(${rgb('#1c0f12')}, ${rgb('#0a0814')},
    smoothstep(-1.1, .5, p.y));
  c = mix(c, ${rgb('#04040a')}, smoothstep(.2, 1.5, p.y));
  c += ${rgb('#d06a34')} * .085 * exp(-sq((p.y + 1.02) * 2.6)) *
    (.7 + .5 * fbm(p * vec2(1.2, 3.) + uDrift));
  c += ${rgb('#6a5aa0')} * .035 *
    exp(-dot(p - vec2(0., .4), p - vec2(0., .4)) * .9);
  // soft discs of distant lamps
  for (int i = 0; i < 11; i++) { float f = float(i);
    vec2 q = vec2(h11(f) * 4.4 - 2.2 + uDrift * (.5 + h11(f + 9.)),
      h11(f + 3.) * 1.3 - 1.35 + .03 * sin(uTime * .2 + f));
      float r = .06 + .13 * h11(f + 5.), d = length(p - q) / r;
    c += mix(${rgb('#ff9a50')}, ${rgb('#ffd9a0')}, h11(f + 7.)) *
      .035 * h11(f + 11.) * (smoothstep(1.05, .85, d) + .5 *
      smoothstep(.2, .0, abs(d - .95))); }
  return c;
}`;

// ── idle: soft light and glints on the petals ──
export const meta = {
  id: 'daisies',
  title: 'Papatya Buketi',
  caption: 'hiç solmayan bir papatya buketi — sadece kod ve ışık',
  pitch: 0.12,
  room: 0.03,
  look: {
    key: [-0.62, 0.78, 0.36], keyColor: '#ffefd8', keyPower: 1.5,
      fill: [0.8, -0.1, 0.6], fillColor: '#a08fb0', fillPower: 0.3,
    rim: [0.6, 0.5, -0.6], rimColor: '#ffe6c8', rimPower: 0.6,
      sky: '#94909c', ground: '#33292e', skyPower: 0.66,
      exposure: 0.76, ao: 1.6, soft: 0.014, bloom: 0.03,
  },
  motes: { count: 70, color: '#dfe2ff', size: [1.1, 6], rise: 0.002,
    power: 0.7 },
  glints: 4,
};
