// Neon Lotus — four rings of glowing petals on still water, seen on an old blue tube
import { PI, sin, cos, abs, exp, pow, sqrt, mix, smooth, curve, hash,
  wave, norm, rgb } from '../render/math.js';

// ── grow: a bud rises through the water ──
const WATER = -0.56;
// [petals, length, openness]   from the heart outwards
const RINGS = [[5, 1.36, 1], [6, 1.36, 1], [8, 1.24, 1], [9, 1.06, 1]];

export function build(b) {
  const leafy = b.mesh({ at: petal, nu: 26, nv: 17, keys: 6, kinds: 4,
    skin: 'petal' });
  const heart = b.mesh({ at: pod, nu: 12, nv: 25, keys: 2,
    skin: 'pod', closed: true });
  const bone = b.stem({ from: [0.05, -1.2, 0], to: [0, -0.5, 0],
    dir: [0.02, 1, 0.1], size: 1, spin: 0.22, r: 0.035,
    grow: [0, 0.85], hold: 0.3, sway: 0.3, color: '#0b5a78',
    tip: '#1aa0b8', budSize: 0.42 });
  RINGS.forEach(([n, long, open], r) => {
    // in every other ring one petal looks straight at the viewer
    const first = -PI / 2 - 0.22 + (r % 2 ? PI / n : 0);
    for (let k = 0; k < n; k++) { // outer rings open first
      const start = 1 + 0.13 * (3 - r) + 0.018 * k;
      b.put(leafy, { bone, kind: r, turn: first + (k / n) * PI * 2 +
        b.rnd.sym(0.05), pos: [0, 0.03 * (3 - r) - 0.02, 0],
        scale: long * b.rnd.range(0.94, 1.05), open: open *
        b.rnd.range(0.93, 1), width: b.rnd.range(0.95, 1.06),
        twist: b.rnd.sym(0.12), from: start, to: start + 0.62,
          tint: b.rnd() });
    }
  });
  b.put(heart, { bone, from: 1, to: 1.6 });
  // a second bud, still closed, further back
  const small = b.stem({ from: [0.98, -0.8, -0.8],
    to: [1.06, 0.22, -0.85], dir: [0.18, 1, 0.1], size: 0.5,
    spin: 0.5, r: 0.022, grow: [0.1, 1], color: '#0b5a78',
    tip: '#1aa0b8' });
  for (let k = 0; k < 6; k++) b.put(leafy,
    { bone: small, kind: k % 2 ? 1 : 2, turn: (k / 6) * PI * 2,
    open: 0.05 + 0.05 * (k % 2), scale: k % 2 ? 0.94 : 1, from: 1,
    to: 1.6, tint: b.rnd() });

  const pads = b.mesh({ at: pad, nu: 12, nv: 61, keys: 3, kinds: 3,
    skin: 'pad', shadow: false, frame: false });
  [[-1.3, 0.7, 0.42, 0.5], [1.12, 0.95, 0.34, 2.2],
    [-0.78, 1.45, 0.24, 3.6], [1.75, -0.5, 0.5, 4.4],
    [-1.9, -0.9, 0.56, 1.2], [0.62, 1.6, 0.17, 5.3]]
    .forEach(([x, z, scale, turn], i) => b.put(pads,
      { pos: [x, WATER + 0.012, z], turn, scale, kind: i % 3,
      appear: [0.2 + 0.08 * i, 0.7 + 0.08 * i], from: 0.4, to: 1.2,
      tint: b.rnd() }));
  b.put(b.mesh({ at: (u, v) => [v * 9, WATER, mix(-9, 4.5, u)], nu: 2,
    nv: 2, keys: 1, skin: 'water', shadow: false, ao: false,
    water: true, glass: true }), {});
}

// ── bloom: a broad teardrop, hollow like a spoon, that ends in a fine point ──
const DROP = curve([0, 0.24], [0.2, 0.56], [0.42, 0.88], [0.6, 1],
  [0.76, 0.9], [0.88, 0.62], [0.96, 0.28], [1, 0.0]);
// how far each ring leans out from the flower's axis, from the foot to the tip
const LEAN = [curve([0, 0.5], [0.3, 0.3], [0.7, 0.08], [1, 0.14]),
  curve([0, 0.95], [0.3, 0.68], [0.7, 0.36], [1, 0.34]),
  curve([0, 1.2], [0.3, 0.94], [0.7, 0.62], [1, 0.62]),
    curve([0, 1.5], [0.3, 1.36], [0.7, 1.06], [1, 0.74])];
const SHUT = curve([0, 0.9], [0.25, 0.42], [0.6, -0.05], [1, -0.42]);
function petal(t, v, open, r) {
  const u = 1 - (1 - t) ** 1.6, w = 0.25 * DROP(u) *
    mix(0.8, 1, open) * (r === 0 ? 0.92 : 1), n = 10, long = 0.92;
  let x = 0.05, y = 0, a = 0;
  for (let i = 0; i < n; i++) { a = mix(SHUT(((i + 0.5) / n) * u),
    LEAN[r](((i + 0.5) / n) * u), open); x += (sin(a) * u * long) / n;
    y += (cos(a) * u * long) / n; }
  const d = -0.95 * w * v * v * (1 - 0.4 * u) + 0.012 *
    exp(-((v / 0.14) ** 2)) * sin(PI * u) + 0.012 *
    sin(u * 9 + r * 2 + (v > 0 ? 1.5 : 0)) * abs(v) ** 3;
  return [x + d * cos(a), y - d * sin(a), v * w];
}
function pod(u, v) { // the receptacle: a cone with a flat, pitted top
  const a = v * PI, side = smooth(0, 0.6, u), r = u < 0.6 ?
    mix(0.05, 0.15, side) : 0.15 * (1 - (u - 0.6) / 0.4);
  return [r * cos(a), mix(0.02, 0.24, side) + 0.012 *
    smooth(0.6, 0.8, u), -r * sin(a)];
}
// a round leaf with one narrow notch, its margin slightly turned up
function pad(u, v, open, k) {
  const a = v * (PI - 0.14 * (1.2 - u)), r = u * mix(0.3, 1, open) *
    (1 + 0.02 * sin(a * 5 + k * 2));
  return [r * cos(a), 0.02 * u ** 6 * (1 + sin(a * 3 + k)) + 0.006 *
    cos(a * 9) * u, -r * sin(a)];
}

export const skins = {
  petal: /* glsl */ `
float relief(vec2 uv, float seed){ return .0022 *
  noise(vec2(uv.y * 11. * (1.1 - .6 * uv.x) + seed * 30., uv.x * 2.)); }
void skin(inout Surf s){
  float u = s.uv.x, v = abs(s.uv.y),
    ao = clamp(s.side > 0. ? vAO.x : vAO.y, 0., 1.);
  float fan = s.uv.y * (13. - 5. * u),
    vein = pow(.5 + .5 * cos(fan * 6.2832 * .5), 14.) *
    smoothstep(.04, .3, u) * smoothstep(1., .75, u);
  float edge = smoothstep(.9, .985, max(v, smoothstep(.93, 1., u))),
    soft = smoothstep(.35, 1., v) * smoothstep(.0, .5, u);
  // deep violet at the foot, blue in the hollow, cyan towards the light
  vec3 body = mix(${rgb('#2a1c8c')}, ${rgb('#0f6cc8')},
    smoothstep(.02, .42, u));
    body = mix(body, ${rgb('#3ad0e8')}, smoothstep(.3, .95, u) * .9);
  body = mix(body, ${rgb('#4a34b8')}, .35 * s.tint * (1. - u));
  // the outside of a petal stays deeper than its lit hollow
  if (s.side > 0.) body = mix(body, ${rgb('#0a4cae')}, .2);
  s.col = body * .8;
  float keep = pow(ao, 1.7);
  s.glow = ${rgb('#8ff2ff')} * edge * (.5 + .75 * keep) +
    ${rgb('#22b4e6')} * (soft * soft * .22 + .3 *
    smoothstep(.2, 1., u)) * keep + ${rgb('#48c8f0')} * vein * .14 * keep;
  s.glow += ${rgb('#5a3ae0')} * .14 * smoothstep(.6, .0, u) * keep;
  s.trans = body * .5; s.rough = .4; s.spec = .6; s.sheen = .4;
  s.wrap = .3; s.rim = 1.2;
}`,
  pod: `void skin(inout Surf s){ float d = smoothstep(.7, .9,
    cos(s.uv.y * 22.)) * step(.62, s.uv.x) * step(s.uv.x, .86);
    s.col = mix(${rgb('#1c86a0')}, ${rgb('#a8f0c8')}, .5 * s.uv.x);
  s.glow = ${rgb('#6af0d0')} * (.06 + .5 * d); }`,
  pad: /* glsl */ `
void skin(inout Surf s){
  float a = s.uv.y, u = s.uv.x,
    rib = pow(.5 + .5 * cos(a * 44.), 26.) * smoothstep(.05, .2, u),
    rim = smoothstep(.93, .985,
    max(u, smoothstep(.9, 1., abs(a)) * step(.1, u)));
  float far = smoothstep(5.5, 1.5, length(s.P.xz));
  s.col = mix(${rgb('#062a4c')}, ${rgb('#0d6a86')}, u * .6 + .3 *
    s.tint) * .6; s.glow = (${rgb('#4ad8f0')} * rim * .55 +
    ${rgb('#1c90b8')} * rib * .14) * far; s.rough = .35; s.spec = .8;
}`,
  stem: `void skin(inout Surf s){ s.col = s.base;
    s.glow = ${rgb('#38c8e0')} * .3 * pow(1. - s.facing, 2.);
    s.rough = .4; }`,
  water: /* glsl */ `
// a dark mirror; slow rings run out from the flower and break the picture up
void skin(inout Surf s){
  vec2 p = s.P.xz; float d = length(p), far = smoothstep(7., 1.4, d);
  float w = d * 15. - uTime * 1.1 + .8 * noise(p * 1.6),
    calm = exp(-d * .42);
  vec2 slope = p / max(d, .05) * cos(w) * calm * .55 + .5 *
    (vec2(noise(p * 3.2 + uTime * .12),
    noise(p * 3.2 + 9. - uTime * .1)) - .5);
  vec2 at = gl_FragCoord.xy * uPix + slope * vec2(.016, .03);
  // a soft reflection, drawn out downwards
  vec3 m = vec3(0.); float grain = fract(52.98 *
    fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
  for (int i = 0; i < 9; i++) m += textureLod(uMirror,
    at + vec2(.0, .0042) * (float(i) + grain - 4.5), 0.).rgb / 9.;
  float glancing = mix(.2, .62, pow(1. - s.facing, 2.)) *
    mix(1., .5, smoothstep(.6, 2.2, s.P.z));
  float crest = pow(.5 + .5 * sin(w), 9.) * calm * smoothstep(.25, .7, d);
  s.glow = min(m, vec3(1.2)) * glancing * ${rgb('#b4d4f0')} * 1.1 +
    ${rgb('#1a90c4')} * crest * .11 * far + ${rgb('#0a2a66')} * .07 * far;
  s.alpha = smoothstep(8., 3.2, d); s.glow *= s.alpha;
  s.col = vec3(0.); s.spec = 0.; s.rim = 0.; s.rough = 1.;
}`,
};

export const backdrop = /* glsl */ `
// night over the water, and the faint measuring grid of the tube
vec3 backdrop(vec2 p, vec2 uv){
  float d = length((p - vec2(uDrift * .15, .05)) * vec2(.8, 1.));
  vec3 c = ${rgb('#020410')} + ${rgb('#0c2a78')} * .2 *
    exp(-d * d * 1.2) + ${rgb('#1c5ab0')} * .05 * exp(-sq((p.y + .3) * 5.));
  vec2 g = abs(fract(p * 2.4 + .5) - .5) / 2.4;
  float line = smoothstep(.006, .0, min(g.x, g.y)),
    cross = smoothstep(.007, .0, min(g.x, g.y)) * step(max(g.x, g.y), .035);
  c += ${rgb('#2a78c8')} * (line * .028 + cross * .16) *
    smoothstep(2.4, .6, length(p));
  // the beam passes slowly
  c += ${rgb('#3a90e0')} * .012 *
    smoothstep(.1, .0, abs(fract(p.y * .3 - uTime * .05) - .5));
  return c;
}`;

// ── idle: rings run over the water, the light breathes ──
export const meta = {
  id: 'lotus',
  title: 'Neon Lotus',
  caption: 'mavi bir CRT ekranında açan lotus — dört halka yaprak',
  pitch: 0.16,
  mirror: WATER,
  look: {
    key: [-0.45, 0.8, 0.45], keyColor: '#a8dcff', keyPower: 1.25,
      fill: [0.7, 0.1, 0.6], fillColor: '#4a3ac0', fillPower: 0.5,
    rim: [0.5, 0.5, -0.7], rimColor: '#8ae8ff', rimPower: 0.8,
      sky: '#3a6aa8', ground: '#1a1450', skyPower: 0.6,
      exposure: 0.95, ao: 2.2, soft: 0.016, bloom: 0.1, glowFrom: 0.6,
      scan: 0.3,
  },
  motes: { count: 40, color: '#7ae0ff', size: [1.1, 4.5], rise: 0.006,
    power: 0.8 },
  glints: 5,
};
