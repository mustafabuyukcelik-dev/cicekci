// Işıltılı Lilyumlar — two open lilies and a bud, lit from behind, in pink silk smoke
import { PI, sin, cos, abs, exp, pow, sqrt, mix, smooth, curve, hash,
  wave, mad, add, norm, mul, rgb } from '../render/math.js';
import { blade, leaf } from '../render/parts.js';

// ── grow: one strong stem that divides into three ──
const HEADS = [ // throat, where it looks, size, spin, openness
  { at: [0.22, 0.52, 0.0], dir: [0.04, 0.5, 0.86], size: 1.5,
    spin: 0.5, open: 1, from: [0.28, -1.6, 0], hold: 0.3 },
  { at: [-0.62, -0.26, 0.34], dir: [-0.42, 0.46, 0.8], size: 1.2,
    spin: 0.2, open: 0.9, from: [0.24, -1.6, 0.03], hold: 0.34 },
  { at: [0.74, -0.74, 0.12], dir: [0.16, 1, 0.16], size: 1.36,
    spin: 0.7, open: 0.0, from: [0.32, -1.6, 0.03], hold: 0.3 },
];

export function build(b) {
  const tepal = b.mesh({ at: petal, nu: 30, nv: 21, keys: 7, kinds: 6,
    skin: 'petal' });
  const anther = b.mesh({ at: bean, nu: 9, nv: 9, keys: 2,
    skin: 'anther', closed: true });
  HEADS.forEach(({ at, dir, size, spin, open, from, hold }, i) => {
    const bone = b.stem({ from, to: at, dir, size, spin, hold,
      r: 0.05 - 0.006 * i, r1: 0.026,
      grow: [0.05 + 0.12 * i, 0.9 + 0.05 * i], sway: 0.8,
      color: '#4f7a38', tip: '#a9c078', budSize: 0.5 });
    const start = 1 + 0.12 * i;
    // three narrow outer tepals, three broad ones in front of them
    for (let k = 0; k < 6; k++) {
      const inner = k > 2;
      b.put(tepal, { bone, kind: k, turn: (k * 2 * PI) / 3 +
        (inner ? PI / 3 : 0) + b.rnd.sym(0.05),
        pos: [0, inner ? 0.012 : 0, 0],
        scale: b.rnd.range(0.96, 1.05), open: open > 0.5 ? open *
        b.rnd.range(0.92, 1) : open,
        from: start + 0.05 * k, to: start + 0.8 + 0.03 * k,
          twist: b.rnd.sym(0.12), width: b.rnd.range(0.96, 1.05),
          tint: b.rnd() });
    }
    if (open < 0.5) return;
    // six stamens and the pistil: long arcs that rise towards the light
    for (let k = 0; k < 7; k++) {
      const a = (k * PI) / 3 + 0.3, long = k === 6 ? 0.66 : 0.52 +
        0.06 * hash(k, i), out = k === 6 ? 0.05 : 0.17;
      const ray = (r, y) => [cos(a) * r, y, sin(a) * r],
        end = ray(out, long);
      b.thread({ bone, p: [ray(0.02, 0.02), ray(0.03, long * 0.4),
        ray(out * 0.45, long * 0.78), end], r: k === 6 ? 0.013 :
        0.009, r1: k === 6 ? 0.01 : 0.006,
        grow: [start + 0.15, start + 0.75], color: '#f0eadc',
        tip: '#c4d89c' });
      if (k < 6) b.put(anther, { bone, pos: end, turn: a, tilt: 1.35,
        scale: 0.12, tint: 0, from: start, to: start + 0.5,
        appear: [start + 0.4, start + 0.8] });
      else b.put(anther, { bone, pos: mad(end, [0, 1, 0], -0.01),
        scale: 0.075, tint: 1, from: start, to: start + 0.5,
        appear: [start + 0.4, start + 0.8] });
    }
  });
  const leaves = b.mesh({ at: blade({ wide: 0.13, lean: 0.25,
    curl: 0.4, fold: 0.45, ruffle: 0.015 }), nu: 24, nv: 9, keys: 4,
    kinds: 3, skin: 'leaf' });
  [[0.34, -1.5, -0.9, 0.5, 0.8], [0.27, -1.5, 3.6, 0.5, 0.86],
    [0.28, -1.5, 0.6, 0.2, 0.8], [0.26, -0.85, 3.3, 0.45, 0.62],
    [0.27, -1.54, 2.5, 0.8, 0.7], [0.32, -1.54, 5.7, 0.95, 0.62],
    [0.26, -0.7, 1.2, 0.35, 0.7]]
    .forEach(([x, y, turn, tilt, scale], i) => b.put(leaves,
      { pos: [x, y, 0], turn, tilt, scale, kind: i % 3,
      appear: [0.3 + 0.05 * i, 1], from: 0.5, to: 1.6, tint: b.rnd() }));
}

// ── bloom: a tepal leaves the throat as a tube, opens out and rolls its tip back ──
const LEAN = curve([0, 0.1], [0.18, 0.34], [0.42, 0.95], [0.7, 1.45],
  [0.88, 2.05], [1, 2.7]);
const BROAD = curve([0, 0.1], [0.12, 0.2], [0.35, 0.72], [0.56, 1],
  [0.76, 0.86], [0.92, 0.42], [1, 0.02]);
const SLIM = curve([0, 0.12], [0.12, 0.24], [0.35, 0.66],
  [0.55, 0.78], [0.76, 0.62], [0.92, 0.3], [1, 0.02]);
// the closed bud
const POD = curve([0, 0.022], [0.15, 0.045], [0.4, 0.1],
  [0.66, 0.135], [0.88, 0.09], [1, 0.012]);

function petal(t, v, open, k) {
  const u = 1 - (1 - t) ** 1.25, inner = k > 2, e = abs(v), n = 12,
    long = 0.86;
  const w = 0.25 * (inner ? BROAD(u) : SLIM(u));
  let x = 0.02, y = 0, a = 0;
  for (let i = 0; i < n; i++) { a = LEAN(((i + 0.5) / n) * u) *
    mix(0.55, 1, open) * (0.94 + 0.12 * hash(k, 4));
    x += (sin(a) * u * long) / n; y += (cos(a) * u * long) / n; }
  // across: a deep channel along the middle, edges that roll back and ripple
  const cup = -0.5 * w * v * v * smooth(0.75, 0.2, u) + 0.35 * w * v *
    v * smooth(0.45, 0.9, u);
  const rib = 0.016 * exp(-((v / 0.13) ** 2)) * smooth(0.02, 0.2, u) *
    smooth(1, 0.7, u) + 0.006 * cos(v * 9) * e;
  const ruffle = (0.034 * sin(u * 17 + k * 2.1 + (v > 0 ? 1.3 : 0)) +
    0.03 * wave(u * 6 + (v > 0 ? 9 : 0), k)) * e ** 2.5 *
    smooth(0.15, 0.45, u) * smooth(1, 0.85, u) * (inner ? 1 : 0.6);
  const d = cup + rib + ruffle, side = 0.06 * (hash(k, 6) - 0.5) * u * u;
  const flat = [x + d * cos(a), y - d * sin(a), v * w + side];
  // the same tepal wrapped into the bud
  const q = v * (inner ? 1.2 : 1.32) * smooth(1.02, 0.9, u) ** 0.4,
    r = POD(u) * (inner ? 0.86 : 1 + 0.04 * v) + 0.014 *
    exp(-((v / 0.2) ** 2)) * sin(PI * u);
  const shut = [r * cos(q), 0.74 * u, r * sin(q)],
    m = smooth(0.02, 0.6, open);
  return [0, 1, 2].map((i) => mix(shut[i], flat[i], m));
}
function bean(u, v) { // an anther, balanced on its filament
  const a = v * PI, r = 0.13 * sqrt(1 - (2 * u - 1) ** 4) *
    (1 + 0.2 * cos(2 * a));
  return [r * cos(a), u - 0.5 + 0.0, r * sin(a) + 0.12 * (2 * u - 1) ** 2];
}

export const skins = {
  petal: /* glsl */ `
float spots(vec2 uv, float seed){ // little raised freckles near the throat
  vec2 g = uv * vec2(34., 8.) + seed * 17., i = floor(g),
    f = fract(g) - .5 - .5 * (vec2(h21(i), h21(i + 7.)) - .5);
  return smoothstep(.3, .12, length(f * vec2(1., .8))) *
    step(.45, h21(i + 3.)) * smoothstep(.12, .2, uv.x) *
    smoothstep(.56, .36, uv.x + .16 * abs(uv.y)); }
float relief(vec2 uv, float seed){
  return .0022 * noise(vec2(uv.y * 13. + seed * 40., uv.x * 2.)) +
    .0012 * noise(vec2(uv.y * 34. + seed * 9., uv.x * 3.)) + .005 *
    spots(uv, seed); }
void skin(inout Surf s){
  float u = s.uv.x, v = abs(s.uv.y),
    n = noise(vec2(s.uv.y * 9. + s.seed * 30., u * 2.)),
    fine = noise(vec2(s.uv.y * 30. + s.seed * 50., u * 4.));
  vec3 rose = mix(${rgb('#8a1850')}, ${rgb('#c03e7c')}, .5 * n + .25 *
    fine + .3 * s.tint);
  rose = mix(rose, ${rgb('#6a0e40')}, .55 * smoothstep(.2, .55, u) *
    smoothstep(1., .6, u) * (1. - v));
  // a white star in the throat runs out along the midrib; the margin pales softly
  float star = smoothstep(.6, .22, u + .3 * v *
    smoothstep(.1, .5, u) - .2 * (n - .5) - .12 * fine);
  float rib = exp(-v * v * 55.) * smoothstep(1., .3, u);
  float margin = smoothstep(.62, 1., v + .12 * (fine - .5)),
    hem = smoothstep(.93, .985, max(v, smoothstep(.9, 1., u))) *
    smoothstep(.22, .5, u);
  vec3 c = mix(rose, ${rgb('#f4dfe6')},
    clamp(star + .5 * rib, 0., 1.) * .92);
  c = mix(c, ${rgb('#eeb4cc')}, margin * .5);
  c = mix(c, ${rgb('#7d1040')}, .8 * spots(s.uv, s.seed) *
    step(s.side, 0.));
  c = mix(c, ${rgb('#b8c890')}, .45 * smoothstep(.14, .0, u));
  if (s.side > 0.) c = mix(c, ${rgb('#d690ac')}, .22);
  s.col = c * .9; s.trans = mix(c, ${rgb('#e84a94')}, .35) * .75;
  s.glow = ${rgb('#ffb8d8')} * (hem * .75 + margin * margin * .06) +
    ${rgb('#ffd0e2')} * star * star * (.13 + .12 * rib) * step(s.side, 0.);
  s.rough = .46; s.spec = .8; s.sheen = .9; s.wrap = .4; s.rim = 1.5;
}`,
  stem: /* glsl */ `
void skin(inout Surf s){ // the three stems melt into the dark below
  float fade = smoothstep(-1.6, -1.2, s.P.y); if (vC.w < .012) fade = 1.;
  s.col = s.base * (.86 + .14 * sin(s.uv.y * 25.)) * fade;
  s.trans = s.col * .5; s.glow = s.base * .2 * step(vC.w, .014);
  s.rough = .42; s.spec = .9 * fade; s.wrap = .3; s.rim = fade;
}`,
  anther: `void skin(inout Surf s){ s.col = mix(${rgb('#b8561e')},
    ${rgb('#a8b070')}, s.tint) *
    (.7 + .5 * noise(s.uv * vec2(30., 20.))); s.trans = s.col * .3;
    s.rough = .8; s.wrap = .4; }`,
  leaf: leaf('#24502e', '#5a9450', '#a8d08c'),
};

export const backdrop = /* glsl */ `
// smoke drawn out into veils: the plane is bent again and again, then combed into fine lines
float silk(vec2 p, float k){
  float t = uTime * .05;
  for (int i = 0; i < 5; i++) { float f = float(i);
    p += (.42 / (1. + f * .6)) *
    sin(p.yx * (1.25 + f * .8) +
    vec2(k + f * 1.7 + t, k * 2. - f - t * .7)); }
  float x = p.x * 2.6 + p.y * .5 + k, v = abs(sin(x)), veil = exp(-v * 3.6);
  float comb = .55 + .45 * noise(vec2(x * 26., p.y * 1.3));
  return (veil * comb + .45 * exp(-v * 30.)) *
    smoothstep(.12, .7, noise(p * .9 + k)); }
vec3 backdrop(vec2 p, vec2 uv){
  vec2 q = p + vec2(uDrift * .3, 0.);
  float edge = smoothstep(.15, 1.3, length(q * vec2(1., .7)));
  vec3 c = ${rgb('#0a0409')} + ${rgb('#5a1a3c')} * .1 *
    exp(-dot(q, q) * .7);
  c += (${rgb('#d86a9c')} * silk(q * 1.1, 2.) * .2 +
    ${rgb('#8a4a90')} * silk(q * 1.5 + 3., 7.) * .15) * mix(.2, 1., edge);
  return c;
}`;

// ── idle: light glides along the edges, sparks settle on the tepals ──
export const meta = {
  id: 'lilies',
  title: 'Işıltılı Lilyumlar',
  caption: 'pembe dumanın içinde açan lilyumlar — her tepal bir denklem',
  pitch: 0.06,
  look: {
    key: [-0.4, 0.75, -0.35], keyColor: '#ffd8e6', keyPower: 1.7,
      fill: [-0.3, 0.35, 0.9], fillColor: '#c890a8', fillPower: 0.75,
    rim: [0.6, 0.5, -0.6], rimColor: '#ffc8e4', rimPower: 1.1,
      sky: '#8c7088', ground: '#3c1c30', skyPower: 0.7, exposure: 1.0,
      saturation: 1.05, ao: 1.4, soft: 0.02, bloom: 0.09, glowFrom: 0.65,
  },
  motes: { count: 60, color: '#ffc0dc', size: [1.1, 5], rise: 0.005,
    power: 0.7 },
  glints: 8,
};
