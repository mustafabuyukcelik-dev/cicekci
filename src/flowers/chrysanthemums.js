// Altın Kasımpatı — eleven golden heads, four layers of spoon-shaped petals each, and an orange satin bow
import { PI, sin, cos, abs, exp, pow, sqrt, mix, smooth, curve, hash,
  wave, norm, rgb, qAxis } from '../render/math.js';
import { bow, blade, leaf, satin } from '../render/parts.js';

// ── grow: a loose sheaf, tied low, with air between the heads ──
// [x, y, z, size, where it looks x y z, warmth]   (the tie is at the origin)
const HEADS = [
  [0.25, 0.98, 0.42, 1.26, 0.08, 0.3, 1, 0.1],
    [-0.42, 1.52, 0.2, 1.14, -0.1, 0.42, 0.95, 0.2],
    [0.42, 1.98, -0.02, 1.06, 0.2, 0.75, 0.6, 0.45],
  [-0.36, 2.2, -0.12, 1.06, -0.18, 0.75, 0.65, 0.3],
    [0.62, 2.42, -0.2, 1.02, 0.3, 0.6, 0.72, 0.5],
    [0.94, 1.56, -0.04, 0.98, 0.62, 0.3, 0.75, 0.6],
  [-0.4, 0.92, 0.3, 1.02, -0.28, 0.24, 0.95, 0.35],
    [-0.98, 1.6, -0.1, 0.94, -0.66, 0.35, 0.7, 0.7],
    [1.0, 0.84, 0.06, 0.96, 0.78, 0.06, 0.65, 0.65],
  [-0.86, 0.52, 0.2, 0.94, -0.55, -0.02, 0.85, 0.9],
    [0.06, 1.72, -0.3, 0.84, 0.0, 0.5, 0.8, 1],
];
// [petals, length, tilt, height, width] from the outside in
const LAYERS = [[21, 1, 0.0, 0, 1], [19, 0.9, 0.24, 0.018, 0.98],
  [16, 0.74, 0.46, 0.032, 0.94], [11, 0.42, 0.62, 0.036, 0.8]];

export function build(b) {
  const ray = b.mesh({ at: petal, nu: 13, nv: 7, kinds: 6, skin: 'petal' });
  const dome = b.mesh({ at: disc, nu: 6, nv: 15, keys: 2,
    skin: 'disc', closed: true });
  const floret = b.mesh({ at: bead, nu: 4, nv: 7, keys: 2,
    skin: 'floret', closed: true, shadow: false });
  const cup = b.mesh({ at: calyx, nu: 6, nv: 15, keys: 2,
    skin: 'calyx', closed: true });

  HEADS.forEach(([hx, hy, z, full, lx, ly, lz, warm], i) => {
    const x = hx * 0.88, y = 0.16 + hy * 0.84, size = full * 1.12;
    const a = i * 2.4, tie = [cos(a) * 0.05, 0, sin(a) * 0.04],
      fan = [-cos(a) * 0.22 - x * 0.12, -1.02 - 0.06 * hash(i),
      -sin(a) * 0.16];
    const bone = b.stem({ from: fan, tie, to: [x, y, z],
      dir: norm([lx, ly, lz]), size, spin: i, r: 0.018, r1: 0.014,
      hold: 0.2, tieAt: 0.34,
      grow: [0.02 * i, 0.9], color: '#44702a', tip: '#7c9a44',
        budSize: 0.5 });
    const start = 0.95 + 0.05 * i;
    LAYERS.forEach(([n, long, tilt, up, wide], l) => {
      for (let k = 0; k < n; k++) // the outer layer opens first
        b.put(ray, { bone, turn: ((k + 0.5 * (l % 2)) / n) * PI * 2 +
          l * 0.37 + b.rnd.sym(0.09),
          pos: [0, up + b.rnd.sym(0.004), 0], tilt: -tilt +
          b.rnd.sym(0.09), kind: (k * 5 + l * 2 + i) % 6,
          scale: long * b.rnd.range(0.9, 1.08),
          width: (wide / long ** 0.45) * b.rnd.range(0.92, 1.08),
            open: b.rnd.range(0.86, 1), curl: b.rnd.range(-0.3, 0.25),
            twist: b.rnd.sym(0.35), from: start + 0.1 * l + 0.008 * k,
            to: start + 0.6 + 0.1 * l + 0.008 * k,
          tint: warm * 0.75 + 0.25 * b.rnd(), shade: 1 - 0.07 * l });
    });
    b.put(dome, { bone, from: start, to: start + 0.6,
      appear: [start + 0.1, start + 0.4] }).put(cup,
      { bone, from: start, to: start + 0.6 });
    for (let k = 0; k < 90; k++) {
      const q = sqrt((k + 0.5) / 90), t = k * 2.39996, r = q * 0.1;
      b.put(floret, { bone, pos: [r * cos(t), domeAt(q), r * sin(t)],
        rot: qAxis([sin(t), 0, -cos(t)], q * 0.8),
        scale: mix(0.009, 0.014, q), tint: q, from: start, to: start +
        0.5, appear: [start + 0.12, start + 0.42] });
    }
  });

  for (let i = 0; i < 15; i++) { // stems that end between the flowers
    const a = i * 2.4 + 1, q = sqrt((i + 0.5) / 15);
    b.stem({ from: [-cos(a) * 0.28 * q, -1.0 - 0.12 * hash(i, 7),
      -sin(a) * 0.2 * q], tie: [cos(a) * 0.07 * q, 0, sin(a) * 0.05 *
      q], to: [cos(a) * 0.5 * q, 0.7 + 0.5 * hash(i, 2),
      sin(a) * 0.2 - 0.1], dir: [cos(a) * 0.4, 1, 0], r: 0.015,
      tieAt: 0.42, hold: 0.2,
      grow: [0.02 * i, 0.8], color: '#3f6a28', tip: '#6c8c3c' });
  }
  const leaves = b.mesh({ at: blade({ wide: 0.24, lean: 0.35,
    curl: 0.4, fold: 0.35, ruffle: 0.035 }), nu: 16, nv: 9, keys: 4,
    kinds: 3, skin: 'leaf' });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + 0.4;
    if (sin(a) > 0.6) continue; // keep the knot of the bow free
    b.put(leaves, { pos: [cos(a) * 0.06, 0.12 + 0.2 * hash(i, 4),
      sin(a) * 0.06], turn: -a, tilt: b.rnd.range(0.05, 0.65),
      scale: b.rnd.range(0.4, 0.68), kind: i % 3,
      appear: [0.4 + 0.03 * i, 1], from: 0.6, to: 1.5, tint: b.rnd() });
  }
  bow(b, { pos: [0, 0, 0.1], size: 0.9, when: [1.3, 1.85],
    second: false, lift: 0.34, tail: 1.0, wide: 0.27 });
  b.fall(ray, { count: 10, scale: 0.8, kinds: 6 });
}

// ── bloom: a slim channelled petal, widest near the end, with a small pointed tip that turns up ──
const OUTLINE = curve([0, 0.42], [0.25, 0.62], [0.6, 0.96], [0.78, 1],
  [0.92, 0.74], [1, 0.12]);
function petal(t, v, open, k) {
  const u = 1 - (1 - t) ** 1.4, long = 0.33 * mix(0.5, 1, open),
    w = 0.041 * mix(0.6, 1, open) * OUTLINE(u) * (0.92 + 0.16 * hash(k, 1));
  const lift = mix(1.45, 0.22, open),
    droop = mix(-1.2, 0.5 + 0.35 * hash(k, 2), open), n = 8;
  let x = 0.085, y = 0;
  for (let i = 0; i < n; i++) { const s = ((i + 0.5) / n) * u,
    a = lift - droop * s ** 1.3 + 0.6 * smooth(0.72, 1, s) * open;
    x += (cos(a) * long * u) / n; y += (sin(a) * long * u) / n; }
  const side = (hash(k, 3) - 0.5) * 0.06 * u * u;
  return [x, y + 0.62 * w * v * v - 0.004 * exp(-((v / 0.25) ** 2)) +
    0.005 * wave(u * 3 + v, k) * u, v * w + side];
}
const domeAt = (q) => 0.045 + 0.04 * sqrt(1 - q * q * 0.94);
function disc(u, v) { const a = v * PI,
  q = 1 - u; return [0.1 * q * cos(a), domeAt(q) - 0.006,
  -0.1 * q * sin(a)]; }
function bead(u, v) { const a = v * PI, r = 0.9 * sqrt(1 - u * u);
  return [r * cos(a), 2 * u, -r * sin(a)]; }
function calyx(u, v, open) {
  const a = v * PI, r = mix(0.012, 0.085, pow(u, 0.6)) *
    (1 + 0.06 * cos(a * 9) * u);
  return [r * cos(a), mix(-0.06, 0.0, u * u), -r * sin(a)];
}

export const skins = {
  petal: /* glsl */ `
float relief(vec2 uv, float seed){ return .0016 *
  noise(vec2(uv.y * 5. + seed * 30., uv.x * 1.5)) + .0012 *
  cos(uv.y * 12.) * smoothstep(0., .3, uv.x); }
void skin(inout Surf s){
  float u = s.uv.x, v = s.uv.y,
    vein = noise(vec2(v * 7. + s.seed * 50., u * 2.));
  vec3 cream = mix(${rgb('#f5ebcc')}, ${rgb('#efc673')},
    s.tint * .85), gold = mix(${rgb('#eec05e')}, ${rgb('#dc9030')},
    s.tint * .8);
  s.col = mix(gold, cream, smoothstep(.1, .7, u + .25 * (vein - .5)));
  // deep amber where the layers meet
  s.col = mix(s.col, ${rgb('#c06c14')}, .8 * smoothstep(.42, .0, u));
  s.col *= .86 + .2 * smoothstep(.0, .8, abs(v)) + .06 * vein;
  if (s.side > 0.) s.col *= ${rgb('#ecd6b4')}; // the back is browner
  s.trans = mix(s.col, ${rgb('#eea030')}, .55) * .6;
  s.glow = ${rgb('#d88a24')} * .05 * smoothstep(.55, .0, u);
  s.rough = .5; s.spec = .55; s.sheen = .3; s.wrap = .34; s.rim = .6;
}`,
  floret: /* glsl */ `
void skin(inout Surf s){
  vec3 c = mix(${rgb('#c26a12')}, ${rgb('#f0aa28')},
    smoothstep(.1, .8, s.tint)); s.glow = c * .1;
  s.col = c * mix(.4, 1.1, s.uv.x) * (.8 + .4 * s.seed);
  s.trans = c * .4; s.rough = .5; s.wrap = .5;
}`,
  disc: `void skin(inout Surf s){ s.col = ${rgb('#8a4a10')}; }`,
  calyx: `void skin(inout Surf s){ s.col = mix(${rgb('#4d7030')},
    ${rgb('#86a052')}, .5 + .5 * cos(s.uv.y * 28.));
    s.trans = s.col * .3; }`,
  leaf: leaf('#24501f', '#557f34', '#9ab45e'),
  ribbon: satin('#f09a4e', '#b85a20'),
};

export const backdrop = /* glsl */ `
// near black, a low amber glow and slow dust in one soft beam
vec3 backdrop(vec2 p, vec2 uv){
  vec2 q = p - vec2(uDrift * .25, .25);
  vec3 c = ${rgb('#070403')} + ${rgb('#6a3a12')} * .11 *
    exp(-dot(q, q) * 1.1);
  float beam = exp(-sq((p.x + .55 - p.y * .42) * 1.5)) *
    smoothstep(-1.5, 1.4, p.y);
  c += ${rgb('#b8742c')} * beam * .035 *
    (.6 + .8 * fbm(vec2(p.x * 2. - p.y * .8, p.y * .5 - uTime * .02)));
  c += ${rgb('#8a3c14')} * .05 * exp(-sq((p.y + 1.25) * 2.2)) *
    (.6 + .6 * noise(vec2(p.x * 1.6 + uDrift, 3.)));
  return c;
}`;

// ── idle: gold dust and glints ──
export const meta = {
  id: 'chrysanthemums',
  title: 'Altın Kasımpatı',
  caption: 'altın kasımpatılar, turuncu fiyonk — piksel piksel açılıyor',
  pitch: 0.1,
  look: {
    key: [-0.6, 0.78, 0.4], keyColor: '#fff0d6', keyPower: 1.75,
      fill: [0.8, -0.1, 0.6], fillColor: '#8a5a48', fillPower: 0.45,
    rim: [0.6, 0.5, -0.6], rimColor: '#ffcf90', rimPower: 0.8,
      sky: '#a4988c', ground: '#3a2010', skyPower: 0.85,
      exposure: 0.92, ao: 1.7, soft: 0.013, bloom: 0.035, glowFrom: 0.9,
  },
  motes: { count: 60, color: '#ffd08a', size: [1.1, 5], rise: 0.004,
    power: 0.7 },
  glints: 6,
};
