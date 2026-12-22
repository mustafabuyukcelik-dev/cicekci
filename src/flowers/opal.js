// Opal Laleler — four mother-of-pearl tulips whose colour turns with the eye
import { PI, sin, cos, abs, exp, pow, sqrt, mix, smooth, curve, hash, wave, mad, norm, rgb } from '../render/math.js';
import { blade } from '../render/parts.js';

// ── grow: four slim stems rise out of the dark ──
const HEADS = [ // base of the head, where it points, size, openness of each petal
  { at: [0.1, 0.62, -0.1], dir: [0.06, 1, 0.16], size: 0.98, foot: [0.1, -1.95, -0.05], open: [0.6, 0.5, 0.56, 0.46, 0.62, 0.5], spin: 0.02 },
  { at: [-0.3, 0.27, 0.1], dir: [-0.62, 0.8, 0.22], size: 0.92, foot: [0.24, -1.95, 0.06], open: [0.56, 0.46, 0.5, 0.6, 0.44, 0.4], spin: 0.9 },
  { at: [0.42, -0.42, 0.32], dir: [0.12, 0.86, 0.5], size: 0.98, foot: [0.3, -1.95, 0.12], open: [1, 0.7, 0.9, 0.56, 0.62, 0.96], spin: 0.5 },
  { at: [-0.12, -0.98, 0.26], dir: [-0.6, 0.8, 0.3], size: 0.86, foot: [0.14, -1.95, 0.2], open: [0.5, 0.6, 0.42, 0.46, 0.54, 0.4], spin: 2.0 },
];

export function build(b) {
  const pearl = b.mesh({ at: petal, nu: 22, nv: 41, keys: 6, kinds: 6, skin: 'petal' });
  const anther = b.mesh({ at: bean, nu: 7, nv: 9, keys: 2, skin: 'gold', closed: true });
  HEADS.forEach(({ at, dir, size, foot, open, spin }, i) => {
    dir = norm(dir);
    const bone = b.stem({ from: foot, to: at, dir, size, spin, r: 0.03, r1: 0.024, hold: 0.3, grow: [0.06 * i, 0.9 + 0.03 * i], sway: 1.2, color: '#5d6a26', tip: '#8c8a3a', budSize: 0.42 });
    const start = 1.0 + 0.13 * i;
    open.forEach((o, k) => b.put(pearl, { bone, turn: (k * PI) / 3 + b.rnd.sym(0.12), kind: k, pos: [0, k % 2 ? 0.012 : 0, 0], scale: (k % 2 ? 0.95 : 1.04) * b.rnd.range(0.86, 1.06), open: o,
      from: start + 0.07 * k, to: start + 0.85 + 0.07 * k, twist: b.rnd.sym(0.16), width: b.rnd.range(0.94, 1.08), tint: b.rnd(), seed: b.rnd() }));
    for (let k = 0; k < 6; k++) { // stamens around a small green pistil
      const a = k * PI / 3 + 0.4, end = [cos(a) * 0.12, 0.25 + 0.03 * hash(k, i), sin(a) * 0.12];
      b.thread({ bone, p: [[cos(a) * 0.03, 0.02, sin(a) * 0.03], [cos(a) * 0.08, 0.08, sin(a) * 0.08], [cos(a) * 0.1, 0.16, sin(a) * 0.1], end], r: 0.007, r1: 0.005, grow: [start, start + 0.6], color: '#d98a2a', tip: '#f0b040' });
      b.put(anther, { bone, pos: end, turn: a, tilt: 0.2, scale: 0.05, from: start, to: start + 0.5, appear: [start + 0.3, start + 0.7] });
    }
    b.put(anther, { bone, pos: [0, 0.03, 0], scale: 0.2, tint: 1, from: start, to: start + 0.5, appear: [start, start + 0.4] });
  });
  const leaves = b.mesh({ at: blade({ wide: 0.17, lean: 0.12, curl: 0.35, fold: 0.42, ruffle: 0.015 }), nu: 26, nv: 11, keys: 4, kinds: 2, skin: 'leaf' });
  b.put(leaves, { pos: [0.24, -1.92, 0.3], turn: 0.5, tilt: -0.02, scale: 0.86, kind: 0, appear: [0.3, 1], from: 0.5, to: 1.5 });
  b.put(leaves, { pos: [0.1, -1.95, 0.05], turn: 2.7, tilt: 0.12, scale: 0.7, kind: 1, appear: [0.4, 1.1], from: 0.6, to: 1.6 });
}

// ── bloom: a broad fan of a petal; the ribs run from its narrow foot to a ruffled rim ──
const FAN = curve([0, 0.1], [0.12, 0.3], [0.35, 0.66], [0.62, 0.95], [0.82, 1], [1, 0.86]);
// lean away from the flower's axis (radians) along the petal: bud, cup, wide open
const LEAN = [curve([0, 1.1], [0.2, 0.42], [0.5, 0.05], [1, -0.34]), curve([0, 1.25], [0.2, 0.86], [0.5, 0.42], [1, 0.16]), curve([0, 1.5], [0.2, 1.4], [0.5, 1.12], [0.8, 1.2], [1, 1.75])];
const lean = (s, open) => (open < 0.5 ? mix(LEAN[0](s), LEAN[1](s), open * 2) : mix(LEAN[1](s), LEAN[2](s), open * 2 - 1));

function petal(u, v, open, k) {
  const e = abs(v), rim = 1 - 0.3 * pow(e, 2.1) - 0.045 * smooth(0.35, 0, abs(v - 0.12 * (hash(k, 1) - 0.5))) * hash(k, 2) + 0.022 * wave(v * 4.5 + 3, k); // length of this rib
  const s = u * rim, w = 0.35 * FAN(u) * (0.92 + 0.16 * hash(k, 3)) * mix(0.62, 1, smooth(0, 0.5, open));
  let x = 0.018, y = 0, a = 0;
  const n = 10;
  for (let i = 0; i < n; i++) { a = lean(((i + 0.5) / n) * s, open); x += (sin(a) * s) / n; y += (cos(a) * s) / n; }
  // cupped across, ribbed along, ruffled at the rim: all measured along the petal's own normal
  const cup = -(0.62 - 0.42 * open) * w * v * v;
  const ribs = 0.013 * (1 - 1.6 * pow(abs(sin(((v + 0.07 * sin(v * 5 + k * 2)) * PI * 6.5 + k) / 2)), 1.3)) * (1 + 0.35 * wave(v * 3, k)) * smooth(0.02, 0.3, u) * (1 - 0.35 * u);
  const ruffle = (0.05 * wave(v * 2.6 + k * 3.1, k + 5) + 0.026 * sin(v * 11 + k * 2)) * pow(u, 3) * (0.35 + 0.65 * e) * mix(0.35, 1, open);
  const d = cup + ribs + ruffle, side = 0.05 * (hash(k, 6) - 0.5) * u * u;
  return [x + d * cos(a), y - d * sin(a), v * w + side];
}
function bean(u, v) {
  const a = v * PI, r = 0.2 * sqrt(1 - pow(2 * u - 1, 4)) * (1 + 0.16 * cos(3 * a));
  return [r * cos(a), u, -r * sin(a)];
}

export const skins = {
  petal: /* glsl */ `
float ridge(float v, float k){ return .5 + .5 * cos((v + .07 * sin(v * 5. + k * 2.)) * 20.42 + k); } // same ribs as the mesh
float relief(vec2 uv, float seed){ float f = (uv.y + .07 * sin(uv.y * 5. + vC.y * 2.)) * 20.42 + vC.y; return (.0016 * cos(f * 2.) + .0011 * cos(f * 5. + 1.)) * smoothstep(.0, .2, uv.x) * (1. - .4 * uv.x); }
vec3 pearl(float t){ // lilac > rose > cream > pale green > ice blue > lilac
  t = fract(t) * 5.; vec3 c = mix(${rgb('#a893bf')}, ${rgb('#e0a4b4')}, smoothstep(0., 1., t)); c = mix(c, ${rgb('#efd8c2')}, smoothstep(1., 2., t));
  c = mix(c, ${rgb('#a9d0bd')}, smoothstep(2., 3., t)); c = mix(c, ${rgb('#92b6dc')}, smoothstep(3., 4., t)); return mix(c, ${rgb('#a893bf')}, smoothstep(4., 5., t)); }
void skin(inout Surf s){
  float u = s.uv.x, v = s.uv.y, r = ridge(v, s.kind), n = noise(vec2(v * 3. + s.seed * 30., u * 1.4));
  // the colour depends on the angle you look from, on the rib and on the petal
  float look = abs(dot(s.form, s.V));
  float t = s.seed * 3.1 + look * .12 + v * .3 + n * .12 + u * .42 + dot(s.V, vec3(.9, .5, .1)) * .9;
  vec3 c = pearl(t);
  c = mix(c, vec3(dot(c, vec3(.33))), .22);
  c = mix(c, ${rgb('#f2e6e4')}, .5 * smoothstep(.45, 1., look) * n);                       // milky where it faces you
  c = mix(c * ${rgb('#a58fb8')}, c, .3 + .7 * smoothstep(.0, .6, r));                  // violet in the grooves
  float line = smoothstep(.955, 1., r) * smoothstep(.04, .3, u);
  c = mix(c, ${rgb('#f3ecf4')}, .6 * line);                                              // light catches every ridge
  float amber = exp(-u * 5.2) * (.75 + .6 * r);
  c = mix(c, ${rgb('#e8862c')}, clamp(amber * 1.15, 0., .95));
  float edge = max(smoothstep(.978, .996, u), smoothstep(.978, .996, abs(v)));
  c *= mix(.36, 1., smoothstep(-1.05, .0, s.P.y)) * mix(.62, 1.05, smoothstep(.1, .8, u));     // the lowest flower stands in the dusk
  s.col = c * .9; s.trans = mix(pearl(t + .3), ${rgb('#ffb27a')}, .25 + .5 * amber) * .5;
  s.glow = ${rgb('#ff8a2a')} * amber * .3 + vec3(.8, .8, .92) * edge * .5;
  s.rough = .38; s.spec = 1.9; s.sheen = 1.1; s.wrap = .22; s.rim = 1.3;
}`,
  gold: `void skin(inout Surf s){ s.col = mix(${rgb('#e8961e')}, ${rgb('#b9b83a')}, step(.9, s.tint)); s.glow = s.col * .08; s.trans = s.col * .3; }`,
  stem: /* glsl */ `
void skin(inout Surf s){ // olive, with a thin light running up both sides, fading into the dark below
  float fade = smoothstep(-1.95, -1.35, s.P.y);
  s.col = s.base * (.7 + .3 * sin(s.uv.y * 19.)) * fade; s.trans = s.col * .5; s.spec = 1.2 * fade; s.rough = .4; s.rim = 1.6 * fade;
  s.glow = ${rgb('#b8b04a')} * .14 * pow(1. - s.facing, 2.) * fade;
}`,
  leaf: /* glsl */ `
float relief(vec2 uv, float seed){ return .003 * sin(uv.y * 34.) - .014 * exp(-uv.y * uv.y * 200.); }
void skin(inout Surf s){
  float v = abs(s.uv.y), fade = smoothstep(-1.95, -1.4, s.P.y), rib = .5 + .5 * sin(s.uv.y * 34.);
  vec3 c = mix(${rgb('#0d4a4c')}, ${rgb('#3f9a90')}, .25 * rib + .6 * smoothstep(.2, 1., s.uv.x)); c = mix(c, ${rgb('#9adcc8')}, .6 * exp(-v * v * 500.) + .8 * smoothstep(.93, .99, v));
  s.col = c * fade; s.trans = ${rgb('#2fa08c')} * .5 * fade; s.rough = .38; s.spec = 1.4 * fade; s.rim = fade;
}`,
};

export const backdrop = /* glsl */ `
vec3 backdrop(vec2 p, vec2 uv){ // almost black, a breath of violet haze behind the flowers
  vec2 q = p - vec2(uDrift * .25, .1);
  float haze = fbm(q * 1.1 + vec2(uTime * .015, -uTime * .01) + fbm(q * 1.7) * .8);
  vec3 c = ${rgb('#07050d')} * .6 + mix(${rgb('#4a3a78')}, ${rgb('#2c4a70')}, noise(q * .9 + 4.)) * .13 * smoothstep(.3, .85, haze) * exp(-dot(q, q) * .55);
  return c;
}`;

// ── idle: the pearl shimmers as the camera drifts ──
export const meta = {
  id: 'opal',
  title: 'Opal Laleler',
  caption: 'sedef gibi parıldayan laleler — renk bakış açısıyla değişiyor',
  pitch: 0.1,
  look: {
    key: [-0.55, 0.62, 0.62], keyColor: '#fff2ee', keyPower: 1.3, fill: [0.85, 0.05, 0.5], fillColor: '#8c80b0', fillPower: 0.4,
    rim: [0.5, 0.5, -0.7], rimColor: '#cfd4ff', rimPower: 0.9, sky: '#9292a8', ground: '#2c2036', skyPower: 0.5, exposure: 0.98, saturation: 1.16, ao: 1.5, soft: 0.016, bloom: 0.07, glowFrom: 0.7,
  },
  motes: { count: 60, color: '#cfc8ff', size: [1.1, 5], rise: 0.003, power: 0.65 },
  glints: 5,
};
