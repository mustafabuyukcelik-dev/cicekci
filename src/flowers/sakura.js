// Sakura Buketi — two dozen cherry blossoms in an organza wrap, leaning towards a full moon
import { PI, sin, cos, abs, exp, pow, sqrt, mix, smooth, curve, hash,
  wave, norm, mad, rgb, qAxis } from '../render/math.js';
import { bow, blade, satin } from '../render/parts.js';

// ── grow: bare twigs fan out of one tie; the whole bouquet leans to the moon ──
// [x, y, z, size, where it looks x y z]   (the tie is at the origin)
const HEADS = [
  [-0.74, 1.9, -0.12, 1.08, -0.1, 0.5, 0.9],
    [-0.38, 1.84, -0.2, 0.98, 0.1, 0.6, 0.8],
    [-0.06, 1.76, -0.1, 1.1, 0.25, 0.45, 0.9],
  [-1.06, 1.64, -0.08, 1.06, -0.45, 0.35, 0.85],
    [-0.68, 1.42, 0.22, 1.2, -0.1, 0.2, 1],
    [-0.35, 1.5, 0.06, 1.0, 0.05, 0.4, 0.9],
  [-0.14, 1.26, 0.26, 1.16, 0.12, 0.16, 1],
    [0.2, 1.48, 0.0, 1.04, 0.45, 0.35, 0.85],
    [-1.16, 1.24, 0.06, 1.0, -0.55, 0.1, 0.85],
  [0.36, 1.12, 0.12, 1.0, 0.4, 0.05, 0.9],
    [0.58, 1.36, -0.12, 0.9, 0.75, 0.25, 0.65],
    [-0.92, 1.0, 0.28, 0.98, -0.2, 0.1, 1],
  [-0.54, 1.0, 0.4, 1.18, -0.02, 0.05, 1],
    [-0.16, 0.86, 0.36, 1.08, 0.2, -0.1, 1],
    [0.1, 1.14, -0.16, 0.92, 0.2, 0.3, 0.9],
  [0.62, 0.92, -0.02, 0.9, 0.8, -0.1, 0.65],
    [-1.3, 0.86, 0.12, 0.96, -0.6, -0.05, 0.8],
    [-0.76, 0.68, 0.36, 0.98, -0.25, -0.15, 0.95],
  [0.2, 0.76, 0.26, 0.94, 0.45, -0.2, 0.9],
    [-1.1, 0.56, 0.24, 0.94, -0.5, -0.25, 0.85],
    [-0.42, 1.24, -0.2, 0.86, 0, 0.3, 0.9],
  [-0.9, 1.4, -0.26, 0.86, -0.3, 0.5, 0.8],
    [-0.44, 2.14, -0.34, 0.84, 0.0, 0.9, 0.5],
    [0.14, 1.86, -0.34, 0.82, 0.4, 0.7, 0.5],
];
const BUDS = [[-0.98, 1.96, -0.2], [-1.42, 1.4, 0.0],
  [0.42, 1.74, -0.2], [0.82, 1.18, -0.1], [-0.56, 1.7, 0.02],
  [-1.5, 1.06, -0.05], [0.06, 1.56, 0.16], [-0.24, 2.1, -0.2],
  [0.46, 0.68, 0.22]];

export function build(b) {
  const rnd = b.rnd;
  const rosy = b.mesh({ at: petal, nu: 13, nv: 15, kinds: 5,
    skin: 'petal' });
  const hair = b.mesh({ at: filament, nu: 5, nv: 5, keys: 2, kinds: 3,
    skin: 'stamen', closed: true, shadow: false });
  const dot = b.mesh({ at: bead, nu: 4, nv: 6, keys: 2,
    skin: 'pollen', closed: true, shadow: false });
  const cup = b.mesh({ at: calyx, nu: 7, nv: 11, keys: 2,
    skin: 'calyx', closed: true });
  const twig = (to, dir, o) => b.stem({ from: [0.02 + to[0] * 0.02,
    -0.16, 0], tie: [to[0] * 0.03, 0, to[2] * 0.06], to, dir,
    r: 0.013, r1: 0.008, hold: 0.24, tieAt: 0.12, color: '#6e3c2c',
    tip: '#b07a5a', ...o });

  HEADS.forEach(([x, y, z, size, ...look], i) => {
    const bone = twig([x, y, z],
      norm([look[0] * 0.8, look[1] + 0.25, look[2]]),
      { size: size * 0.93, spin: i * 2.1, grow: [0.015 * i, 0.9],
      budSize: 0.4 });
    const start = 0.95 + 0.7 * hash(i, 5) * 0.8, loose = i > 19 ?
      0.72 : rnd.range(0.86, 1);
    for (let k = 0; k < 5; k++) b.put(rosy,
      { bone, turn: (k / 5) * PI * 2 + rnd.sym(0.08),
      pos: [0, 0.004 * (k % 2), 0], kind: (k + i) % 5,
      tilt: rnd.sym(0.09), scale: rnd.range(0.94, 1.06),
      width: rnd.range(0.94, 1.06), open: loose,
      twist: rnd.sym(0.35), curl: rnd.sym(0.12), from: start + 0.03 *
        k, to: start + 0.6 + 0.03 * k, tint: rnd() });
    b.put(cup, { bone, from: start, to: start + 0.4 });
    // fine stamens, each with a grain of pollen
    for (let k = 0; k < 15; k++) {
      const a = k * 2.39996, r = 0.35 + 0.65 * hash(k, i), h = 0.066 +
        0.03 * hash(k, i + 40), kind = k % 3, q = 0.075 * r;
      b.put(hair, { bone, turn: a, scale: 1, kind, width: 1,
        pos: [0, 0.006, 0], rot: qAxis([sin(a), 0, -cos(a)],
        0.95 * r), from: start + 0.3, to: start + 0.7,
        appear: [start + 0.25, start + 0.6] });
      b.put(dot, { bone, pos: [cos(a) * sin(0.95 * r) * LONG[kind],
        0.006 + cos(0.95 * r) * LONG[kind], sin(a) * sin(0.95 * r) *
        LONG[kind]], scale: 0.0072, from: start + 0.3, to: start +
        0.7, appear: [start + 0.4, start + 0.7], tint: h + q });
    }
  });
  BUDS.forEach(([x, y, z], i) => {
    const bone = twig([x, y, z], norm([x + 0.4, 0.7, 0.3 + z]),
      { size: 0.8, spin: i, r: 0.01, grow: [0.03 * i, 1], budSize: 0.5 });
    for (let k = 0; k < 5; k++) b.put(rosy,
      { bone, turn: (k / 5) * PI * 2, kind: k, open: 0.02 + 0.2 *
      hash(i, 8), scale: 0.9, from: 1, to: 1.9, tint: 1 });
    b.put(cup, { bone, scale: 1.2, from: 1, to: 1.4 });
  });
  // twigs without flowers, seen through the wrap
  for (let i = 0; i < 14; i++) {
    const a = mix(-1.05, 0.5, i / 13) + rnd.sym(0.05),
      l = rnd.range(0.7, 1.15);
    twig([sin(a) * l * 1.05, cos(a) * l, rnd.range(-0.25, 0.3)],
      [sin(a), cos(a) + 0.3, 0.2],
      { r: rnd.range(0.007, 0.013), r1: 0.005, grow: [0.02 * i, 0.8] });
  }
  // the bare ends below the bow
  [[0.14, -1.24, 0.03, 0.01], [0.27, -0.96, 0.02, -0.015],
    [0.46, -0.86, 0.05, 0.02], [0.02, -0.78, -0.03, -0.02]]
    .forEach(([x, y, z, t], i) => b.stem({ from: [x, y, z],
      to: [t - x * 0.18, 0.16, z * 0.3],
      dir: [-x - 0.06 + 0.08 * i, 1, 0], r: 0.018 - 0.0015 * i,
      r1: 0.013, hold: 0.4, grow: [0, 0.4], color: '#7c4632',
      tip: '#8a5640' }));

  const leaves = b.mesh({ at: blade({ wide: 0.2, lean: 0.35,
    curl: 0.5, fold: 0.4, ruffle: 0.03 }), nu: 14, nv: 9, keys: 4,
    kinds: 3, skin: 'leaf' });
  [[-1.2, 1.44, -0.1, 2.9, 1.2, 0.42],
    [-1.16, 1.36, -0.05, 3.3, 1.6, 0.36],
    [-0.56, 1.66, -0.1, 1.9, 0.9, 0.34],
    [0.5, 1.28, -0.15, 0.1, 1.0, 0.32],
    [-0.3, 0.6, 0.1, 1.2, 1.3, 0.34],
    [0.04, 0.6, 0.0, 0.4, 0.9, 0.36],
    [-1.0, 0.76, 0.0, 3.0, 1.5, 0.34], [0.0, 1.62, 0.0, 0.8, 0.7, 0.3]]
    .forEach(([x, y, z, turn, tilt, scale], i) => b.put(leaves,
      { pos: [x, y, z], turn, tilt, scale, kind: i % 3,
      appear: [0.85, 1.2], from: 0.9, to: 1.6, tint: rnd() }));

  const veil = b.mesh({ at: organza, nu: 26, nv: 181, keys: 4,
    kinds: 2, skin: 'organza', closed: true, shadow: false, ao: false,
    glass: 'sheet' });
  b.put(veil, { kind: 1, from: 0.9, to: 1.6,
    appear: [0.85, 1.05] }).put(veil,
    { kind: 0, from: 1, to: 1.7, appear: [0.95, 1.15] });
  b.put(b.mesh({ at: frill, nu: 9, nv: 121, keys: 3, skin: 'organza',
    closed: true, shadow: false, ao: false, glass: 'sheet' }),
    { from: 1.1, to: 1.7, appear: [1.05, 1.25] });
  const tie = { pos: [0.0, 0.0, 0.09], skin: 'ribbon',
    when: [1.4, 1.9], turn: 0.05 };
  bow(b, { ...tie, size: 0.74, wide: 0.105, loop: 0.62, lift: 0.34,
    tail: 0.95, spread: 0.56, wave: 2.4, extra: true });
  b.fall(rosy, { count: 14, scale: 0.75, kinds: 5 });
}

// ── bloom: a broad petal with a notch at the end, softly ruffled ──
const BROAD = curve([0, 0.12], [0.12, 0.3], [0.38, 0.8], [0.66, 1],
  [0.88, 0.9], [1, 0.66]);
function petal(t, v, open, k) {
  const u = 1 - (1 - t) ** 1.25, e = abs(v), w = 0.142 * BROAD(u) *
    mix(0.72, 1, open);
  const notch = 0.17 * exp(-(((v - 0.12 *
    (hash(k, 4) - 0.5)) / 0.17) ** 2)) + 0.1 * e ** 3, teeth = 0.035 *
    wave(v * 5 + k * 3, k + 2);
  const long = 0.21 * mix(0.75, 1, open) *
    (1 - (notch - teeth) * smooth(0.55, 1, u)), n = 8;
  const lift = mix(1.75, 0.46, open),
    droop = mix(1.5, 0.62 + 0.3 * hash(k, 2), open) *
    (open < 0.5 ? mix(-1, 1, open * 2) : 1);
  let x = 0.012, y = 0;
  for (let i = 0; i < n; i++) { const a = lift - droop *
    (((i + 0.5) / n) * u) ** 1.2; x += (cos(a) * long * u) / n;
    y += (sin(a) * long * u) / n; }
  const cup = mix(1.0, 0.34, open) * w * v * v, crease = -0.007 *
    exp(-((v / 0.16) ** 2)) * smooth(0.05, 0.3, u);
  const ruffle = (0.013 * sin(v * 7 + k * 2.2) + 0.011 *
    wave(v * 4 + u * 3, k + 7)) * u ** 2.5 * mix(0.3, 1, open);
  return [x, y + cup + crease + ruffle, v * w + (hash(k, 3) - 0.5) *
    0.02 * u];
}
const LONG = [0.07, 0.084, 0.098];
function filament(u, v, open, k) { const a = v * PI, r = 0.0032 *
  (1 - 0.3 * u); return [r * cos(a), u * LONG[k] * mix(0.4, 1, open),
  -r * sin(a)]; }
function bead(u, v) { const a = v * PI, r = sin(u * PI);
  return [r * cos(a), 1 - 2 * cos(u * PI) * 0.6, -r * sin(a)]; }
function calyx(u, v, open) { // a slim red-green cup behind the petals
  const a = v * PI, r = mix(0.012, 0.034, smooth(0.1, 0.9, u)) *
    (1 + 0.3 * u * u * cos(a * 5));
  return [r * cos(a), -0.07 * (1 - u), -r * sin(a)];
}

// ---- organza: one sheet gathered at the tie, open at the top, with a wavy hem ----
function organza(u, v, open, k) {
  const a = v * PI + k * 0.9, rim = 1 + 0.08 *
    sin(a * 3 + 1 + k * 2) + 0.035 * sin(a * 5 + k), s = u * rim *
    (k ? 0.92 : 0.84);
  const gather = 0.35 + 0.65 * smooth(0, 0.5, u),
    pleat = cos(a * 24 + 2.4 * sin(a * 3)) + 0.4 * cos(a * 41 + k);
  const r = (0.045 + (0.5 + 0.05 * k) * pow(s, 0.92) *
    mix(0.35, 1, open)) * (1 + 0.052 * pleat * gather) + 0.05 *
    smooth(0.82, 1, u) * (1 + 0.4 * sin(a * 5 + k));
  // the axis leans with the bouquet
  const lean = 0.36 * s * mix(0.6, 1, open);
  return [r * cos(a) * (1 + 0.1 * s) - lean,
    s * 0.74 * mix(0.6, 1, open) + 0.03 * sin(a * 5 + k) *
    smooth(0.7, 1, u) + 0.09 * cos(a) * s, -r * sin(a) * 0.74];
}
function frill(u, v, open) {
  const a = v * PI, pleat = cos(a * 17 + 2 * sin(a * 2));
  const r = 0.05 + 0.12 * u * mix(0.4, 1, open) * (1 + 0.16 * pleat);
  return [r * cos(a) + 0.09 * u, -u * (0.3 + 0.05 * sin(a * 5)) *
    open, -r * sin(a) * 0.8];
}

export const skins = {
  petal: /* glsl */ `
float relief(vec2 uv, float seed){ return .0016 *
  noise(vec2(uv.y * 8. * (1.2 - .5 * uv.x) + seed * 40., uv.x * 2.)) +
  .0009 * noise(vec2(uv.y * 22. + seed * 9., uv.x * 3.)); }
void skin(inout Surf s){
  float u = s.uv.x, v = s.uv.y,
    n = noise(vec2(v * 9. + s.seed * 40., u * 2.)),
    fine = noise(vec2(v * 26. + s.seed * 70., u * 3.));
  vec3 c = mix(${rgb('#e9b9c4')}, ${rgb('#f4dcdf')},
    smoothstep(.25, .95, u + .2 * (n - .5)));
  c = mix(c, ${rgb('#dc92a6')}, .35 * s.tint * (1. - u) + .12 * fine);
  // the rose star: a deep heart whose rays run out along the veins
  float ray = smoothstep(.68, .14, u + .34 * abs(v) - .2 *
    (fine - .4) + .16 * smoothstep(.0, .5, abs(v)));
  c = mix(c, ${rgb('#a81a46')}, clamp(ray * 1.2, 0., .95));
  c = mix(c, ${rgb('#c2476c')}, .5 * exp(-v * v * 120.) *
    smoothstep(.85, .2, u));
  if (s.open < .3) c = mix(c, ${rgb('#cf5478')}, .7);
  if (s.side > 0.) c = mix(c, ${rgb('#d99aac')}, .4);
  s.col = c * .93; s.trans = mix(c, ${rgb('#f07898')}, .4) * .6;
  s.rough = .58; s.spec = .5; s.sheen = .6; s.wrap = .36; s.rim = 1.1;
}`,
  stamen: `void skin(inout Surf s){ s.col = mix(${rgb('#c43a60')},
    ${rgb('#f2c8cc')}, s.uv.x); s.trans = s.col * .5;
    s.glow = s.col * .06; s.wrap = .6; }`,
  pollen: `void skin(inout Surf s){ s.col = ${rgb('#f0c25a')};
    s.glow = s.col * .14; s.wrap = .6; }`,
  calyx: `void skin(inout Surf s){ s.col = mix(${rgb('#7c8a44')},
    ${rgb('#9c3a4a')}, smoothstep(.2, .9, s.uv.x));
    s.trans = s.col * .3; }`,
  stem: /* glsl */ `
void skin(inout Surf s){ // bark: dark rings, tiny pale pores
  float ring = noise(vec2(s.uv.x * 60. + s.seed * 30., s.uv.y * 2.)),
    pore = step(.86, noise(vec2(s.uv.x * 90., s.uv.y * 6. + s.seed * 9.)));
  s.col = s.base * (.7 + .5 * ring) + vec3(.16, .1, .07) * pore;
  s.trans = s.col * .1; s.rough = .5; s.spec = .7; s.wrap = .2; s.rim = 1.;
}`,
  leaf: /* glsl */ `
float relief(vec2 uv, float seed){ return -.01 *
  exp(-uv.y * uv.y * 200.) + .002 * sin(abs(uv.y) * 18. - uv.x * 30.); }
void skin(inout Surf s){
  float v = abs(s.uv.y), vein = exp(-v * v * 300.);
  s.col = mix(mix(${rgb('#6a4e24')}, ${rgb('#a88a48')}, .4 * s.tint +
    .5 * v), ${rgb('#d8bc7c')}, .5 * vein + .4 * smoothstep(.9, 1., v));
  s.trans = ${rgb('#c89a48')} * .5; s.rough = .45; s.spec = .8;
}`,
  ribbon: satin('#8f7fe0', '#4a3a9c'),
  organza: /* glsl */ `
// a woven veil: almost clear face-on, denser where a fold turns away or two layers meet
void skin(inout Surf s){
  float turn = 1. - s.facing, hem = smoothstep(.97, .99, s.uv.x) *
    (s.kind < .5 && s.P.z > -.02 ? .8 : .12),
    root = smoothstep(.35, .0, s.uv.x);
  float weave = .85 + .15 * noise(s.uv * vec2(70., 420.));
  float dens = (.07 + .62 * turn * turn * turn + .12 * root) * weave;
  s.alpha = clamp(dens + hem * .6, 0., .9);
  s.col = ${rgb('#ead8dc')} * (dens * 1.1 + hem * .7);
  s.trans = ${rgb('#f0dce4')} * dens * .9;
  s.glow = ${rgb('#ffeaf0')} * hem * .3;
  s.rough = .42; s.spec = .5 * dens + .12; s.wrap = .5; s.rim = .18 + hem;
}`,
};

export const backdrop = /* glsl */ `
// height slope of round craters, lit from the upper left
float crater(vec2 q, float size, float k){
  vec2 g = q * size, i = floor(g); float h = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(x, y), o = c + .5 + .6 *
      (vec2(h21(c + k), h21(c + k + 9.)) - .5);
      float r = mix(.14, .5, sq(h21(c + k + 4.)));
    if (h21(c + k + 2.) < .35) continue;
    vec2 d = g - o; float l = length(d) / r,
      slope = dot(d / max(length(d), 1e-3), vec2(-.7, .7));
    h += slope * (-smoothstep(.2, .85, l) * smoothstep(1.02, .85, l) +
      .8 * smoothstep(.88, 1.02, l) * smoothstep(1.45, 1.02, l)); }
  return h; }
float blot(vec2 q, vec2 c,
  vec2 r){ return smoothstep(1.12, .84, length((q - c) / r)); }
// a young crater: bright rim, streaks thrown far out
float rays(vec2 q, vec2 c, float k){ vec2 d = q - c; float l = length(d);
  return pow(noise(vec2(atan(d.y, d.x) * 7. + k * 9., k)), 2.) *
    exp(-l * 3.2) * smoothstep(.03, .08, l) + .8 *
    smoothstep(.022, .0, abs(l - .05)); }
vec3 backdrop(vec2 p, vec2 uv){
  vec3 c = mix(${rgb('#0a070c')}, ${rgb('#040308')},
    smoothstep(-.6, 1.2, p.y));
  vec2 m = (p - vec2(-.5 + uDrift * .28, .33)) / .5;
  float r2 = dot(m, m), r = sqrt(r2);
  if (r < 1.) {
    // the map bends away towards the limb
    float z = sqrt(1. - r2); vec2 q = m / (.45 + .55 * z);
    vec2 w = q + .3 * (vec2(fbm(q * 3.1), fbm(q * 3.1 + 7.)) - .5) +
      .12 * (vec2(noise(q * 9.), noise(q * 9. + 5.)) - .5);
    // the seas: several separate plains with ragged shores
    float sea = max(max(max(blot(w, vec2(-.42, .46), vec2(.27, .2)),
      blot(w, vec2(-.66, .06), vec2(.15, .32))),
      max(blot(w, vec2(.06, .5), vec2(.17, .13)),
      blot(w, vec2(.3, .28), vec2(.19, .15)))),
      max(max(blot(w, vec2(-.3, -.22), vec2(.24, .13)),
        blot(w, vec2(.62, .42), vec2(.09, .13))),
        max(blot(w, vec2(.46, .02), vec2(.13, .16)),
        blot(w, vec2(-.02, -.02), vec2(.12, .08)))));
    float relief = crater(q, 2.6, 1.) * 1.1 + crater(q, 5.5, 5.) +
      crater(q, 11., 9.) * .8;
    float tone = .7 + .3 * fbm(q * 6. + 2.),
      ray = rays(q, vec2(.1, -.6), 1.) + .7 *
      rays(q, vec2(-.34, .12), 4.) + .6 * rays(q, vec2(.44, -.3), 7.);
    vec3 land = ${rgb('#b8a29a')} * tone, mare = ${rgb('#5a4854')} *
      (.8 + .35 * fbm(q * 8.));
    vec3 moon = mix(land, mare, sea * .86) *
      (1. + relief * mix(.5, .2, sea)) + ${rgb('#d8c4bc')} * ray * .42;
    moon *= .3 + .7 * pow(z, .4) * (.8 + .2 * dot(m, vec2(-.6, .6)));
    c = mix(c, moon * .5, smoothstep(1., .966, r));
  }
  c += ${rgb('#8a7078')} * .1 * exp(-max(r - 1., 0.) * 4.5) * step(1., r);
  float cloud = smoothstep(.42, .85,
    fbm(vec2(p.x * .9 + uTime * .012, p.y * 4.4 + .5 *
    noise(p * 1.4)))) * exp(-sq((p.y - .42) * 1.7));
  return mix(c, ${rgb('#4a3e48')} * .34, cloud * .55 *
    smoothstep(1.9, .7, abs(p.x + .4)));
}`;

// ── idle: moonlight, petals on the wind ──
export const meta = {
  id: 'sakura',
  title: 'Sakura Buketi',
  caption: 'dolunayın önünde hiç solmayan bir sakura buketi',
  pitch: 0.06,
  look: {
    key: [-0.55, 0.72, 0.55], keyColor: '#fff0f2', keyPower: 1.4,
      fill: [0.8, 0.0, 0.6], fillColor: '#8c6a90', fillPower: 0.4,
    rim: [-0.5, 0.6, -0.6], rimColor: '#f0dcec', rimPower: 0.9,
      sky: '#94889a', ground: '#3a2430', skyPower: 0.62,
      exposure: 0.88, ao: 1.9, soft: 0.014, bloom: 0.045, glowFrom: 0.8,
  },
  stars: 110,
  motes: { count: 14, color: '#ffe0ea', size: [1.1, 5], rise: 0.003,
    power: 0.6 },
  glints: 5,
};
