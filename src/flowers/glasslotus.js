// Cam Lotus — eighteen blown-glass petals that mirror a studio of soft lamps
import { PI, sin, cos, exp, pow, sqrt, abs, mix, smooth, curve, hash,
  rgb } from '../render/math.js';

// ── grow: a ribbed stem lifts the seed pod, the petals are blown around it ──
// [petals, length, turn, height of the ring]   inner ring upright, middle ring spread, outer ring hanging
const RINGS = [[6, 0.94, 0.25, 0.03], [7, 1.06, 0.0, 0.0],
  [5, 0.94, 0.3, -0.03]];

export function build(b) {
  const pane = b.mesh({ at: petal, nu: 24, nv: 17, keys: 6, kinds: 3,
    skin: 'glass', shadow: false, ao: false, glass: true });
  const pod = b.mesh({ at: seedpod, nu: 26, nv: 41, keys: 2,
    skin: 'pod', closed: true });
  const seed = b.mesh({ at: ball, nu: 8, nv: 13, keys: 2,
    skin: 'seed', closed: true });
  const bone = b.stem({ from: [0.16, -1.62, -0.05], to: [0, -0.32, 0],
    dir: [-0.04, 1, 0.5], size: 1, spin: 0.3, r: 0.042, r1: 0.036,
    grow: [0, 0.9], hold: 0.35, sway: 0.5, color: '#2a2448',
    tip: '#3c3466', budSize: 0.4 });
  RINGS.forEach(([n, long, turn, y], r) => {
    for (let k = 0; k < n; k++) {
      const start = 1.02 + 0.16 * (2 - r) + 0.03 * k;
      b.put(pane, { bone, kind: r, turn: ((k + turn) / n) * PI * 2 +
        b.rnd.sym(0.09), pos: [0, y, 0], scale: long *
        b.rnd.range(0.92, 1.08), open: b.rnd.range(0.9, 1),
        width: b.rnd.range(0.94, 1.08), twist: b.rnd.sym(0.16),
        from: start, to: start + 0.62, tint: b.rnd() });
    }
  });
  b.put(pod, { bone, from: 1, to: 1.5 });
  for (let k = 0; k < 13; k++) { // seeds set into the flat top
    const q = sqrt((k + 0.4) / 13) * 0.125, a = k * 2.39996;
    b.put(seed, { bone, pos: [q * cos(a), 0.232, q * sin(a)],
      scale: 0.021, from: 1, to: 1.5 });
  }
}

// ── bloom: a hollow, pointed oval; the glass is thick at the foot and thin at the rim ──
const OVAL = curve([0, 0.2], [0.16, 0.5], [0.4, 0.9], [0.58, 1],
  [0.76, 0.88], [0.9, 0.55], [0.97, 0.25], [1, 0]);
const LEAN = [curve([0, 0.75], [0.3, 0.42], [0.7, 0.16], [1, 0.16]),
  curve([0, 1.3], [0.3, 1.02], [0.7, 0.72], [1, 0.6]),
  curve([0, 1.6], [0.3, 1.6], [0.7, 1.82], [1, 1.9])];
const SHUT = curve([0, 0.9], [0.25, 0.42], [0.6, -0.05], [1, -0.4]);
function petal(t, v, open, r) {
  const u = 1 - (1 - t) ** 1.6, w = 0.232 * OVAL(u) *
    mix(0.8, 1, open), n = 10, long = 0.92;
  let x = 0.06, y = 0, a = 0;
  for (let i = 0; i < n; i++) { const s = ((i + 0.5) / n) * u;
    a = mix(SHUT(s), LEAN[r](s), open); x += (sin(a) * u * long) / n;
    y += (cos(a) * u * long) / n; }
  // blown, never quite even
  const d = -0.8 * w * v * v + 0.014 * exp(-((v / 0.2) ** 2)) *
    sin(PI * u) + 0.01 * sin(u * 8 + r * 2) * v;
  return [x + d * cos(a), y - d * sin(a), v * w];
}
// an upturned cone with a rounded shoulder and a flat top
function seedpod(u, v) {
  const a = v * PI, s = smooth(0, 0.62, u), r = u < 0.7 ?
    mix(0.05, 0.165, s) + 0.006 * cos(a * 14) * s : 0.165 *
    sqrt(abs(1 - ((u - 0.7) / 0.3) ** 2));
  return [r * cos(a), u < 0.7 ? mix(-0.02, 0.22, u / 0.7) : 0.22 +
    0.014 * smooth(0.7, 0.8, u), -r * sin(a)];
}
function ball(u, v) { const a = v * PI, r = sin(u * PI);
  return [r * cos(a), -cos(u * PI) * 0.8, -r * sin(a)]; }

// the studio: what the glass reflects. A few soft light boxes in a dark indigo room
const STUDIO = /* glsl */ `
// one rectangular light box
float lamp(vec3 r, vec3 c, vec3 up, vec2 size, float soft){
  vec3 z = normalize(c), x = normalize(cross(up, z)), y = cross(z, x);
  float d = dot(r, z); if (d < .02) return 0.;
  vec2 q = abs(vec2(dot(r, x), dot(r, y)) / d) / size;
  return smoothstep(1. + soft, 1. - soft, max(q.x, q.y)); }
vec3 studio(vec3 r){
  vec3 c = mix(${rgb('#0a0820')}, ${rgb('#2c2856')},
    smoothstep(-.7, .9, r.y));
  // tall white strip, left
  c += vec3(1., .97, 1.) * 2.6 *
    lamp(r, vec3(-.8, .75, .55), vec3(0., 1., 0.), vec2(.16, .7), .1);
  // electric blue, right
  c += ${rgb('#3a6cff')} * 3.4 *
    lamp(r, vec3(.95, .25, .35), vec3(0., 1., 0.), vec2(.26, .8), .2);
  // pink, low on the left
  c += ${rgb('#ff5ab0')} * 2.6 *
    lamp(r, vec3(-.55, -.25, .8), vec3(.3, 1., 0.), vec2(.3, .34), .25);
  // the ceiling
  c += ${rgb('#c8c4ff')} * 1.7 *
    lamp(r, vec3(.1, 1., -.1), vec3(0., 0., 1.), vec2(.75, .4), .5);
  // violet, from behind
  c += ${rgb('#8a5cff')} * 1.5 *
    lamp(r, vec3(.2, .1, -1.), vec3(0., 1., 0.), vec2(.8, .5), .7);
  return c; }
// colours of a thin layer
vec3 film(float d){ return .5 + .5 *
  cos(6.2832 * (d + vec3(.0, .36, .66))); }
`;

export const skins = {
  glass: STUDIO + /* glsl */ `
void skin(inout Surf s){
  float u = s.uv.x, v = abs(s.uv.y), q = s.seed * 40.;
  // blown glass is never flat: reflections run over it like water
  vec2 w = vec2(s.uv.y * 1.6 + q, u * 2.6);
  vec3 V = s.V, N = normalize(vN) + .34 *
    (vec3(noise(w), noise(w + 17.), noise(w + 31.)) - .5) + .07 *
    (vec3(noise(w * 3.), noise(w * 3. + 9.), noise(w * 3. + 23.)) - .5);
  N = normalize(N); if (dot(N, V) < 0.) N = -N;
  float nv = max(dot(N, V), .03);
  vec3 R = reflect(-V, N);
  float fres = .045 + .955 * pow(1. - nv, 5.);
  // glass gathers at the foot
  float thick = mix(2.6, .75, smoothstep(.0, .8, u)) * (1. - .4 * v * v);
  // and looks darker the longer the way through it
  float path = thick / mix(.3, 1., nv);
  vec3 tint = exp(-path * mix(vec3(.95, 1.05, .5), vec3(.8, 1.1, .62),
    s.tint));
  float layer = nv * 1.15 + .5 * u + .25 * s.uv.y + s.tint * .5;
  vec3 oil = mix(vec3(1.), film(layer) * vec3(1.5, 1., 1.8), .62);
  // both faces of the pane mirror the room: a crisp front, a dimmer picture from inside the glass
  vec3 back = studio(reflect(-V, normalize(N + .22 * V)));
  vec3 c = studio(R) * oil * (fres * 1.3 + .115) + back * oil * tint * .09;
  // what shines through
  c += studio(refract(-V, N, .82)) * tint * .12;
  c += mix(${rgb('#4a3c9a')}, ${rgb('#8a4a9c')}, film(layer + .3).r) *
    .05 * (1. - tint.g);
  // the lamp itself
  c += vec3(1., .97, 1.) * (3. *
    pow(max(dot(N, normalize(V + uKey)), 0.), 260.) + .14 *
    pow(max(dot(N, normalize(V + uKey)), 0.), 18.));
  float rim = smoothstep(.93, .985, max(v, smoothstep(.95, 1., u))),
    line = smoothstep(.8, .9, v) * smoothstep(.95, .9, v);
  c += mix(${rgb('#dcdcff')}, oil * vec3(.9, .9, 1.2), .45) * rim *
    (.42 + .6 * fres) + ${rgb('#7a8cff')} * line * .07;
  s.alpha = clamp(1. - dot(tint, vec3(.36)) * (1. - fres) * .92 +
    .35 * rim, .2, .97);
  // all light is in the reflections
  s.col = vec3(0.); s.trans = vec3(0.); s.glow = c; s.spec = 0.;
  s.wrap = 0.; s.rim = 0.;
}`,
  pod: STUDIO + /* glsl */ `
float relief(vec2 uv, float seed){ return .004 *
  noise(vec2(uv.y * 26., uv.x * 7.)); }
void skin(inout Surf s){
  vec3 R = reflect(-s.V, s.N); s.col = ${rgb('#1c1530')};
  s.glow = studio(R) * (.2 + .5 * pow(1. - s.facing, 4.));
  s.rough = .3; s.spec = 1.4; s.rim = .8; }`,
  seed: STUDIO + `void skin(inout Surf s){ s.col = ${rgb('#6a4e8c')};
    s.glow = studio(reflect(-s.V, s.N)) *
    (.3 + .5 * pow(1. - s.facing, 4.)); s.rough = .2; s.spec = 2.; }`,
  stem: STUDIO + /* glsl */ `
void skin(inout Surf s){ // smoked glass, ribbed along its length
  vec3 N = normalize(s.N + .28 * sin(s.uv.y * 31.) *
    normalize(cross(s.V, vec3(0., 1., 0.)))), R = reflect(-s.V, N);
    float nv = max(dot(N, s.V), 0.);
  float fade = smoothstep(-1.65, -1.2, s.P.y);
  s.col = s.base * .25 * fade;
  s.glow = (studio(R) * (.1 + .8 * pow(1. - nv, 4.)) +
    ${rgb('#4a3c9a')} * .06) * fade + vec3(.004, .003, .02) *
    (1. - fade); s.rough = .2; s.spec = 1.4 * fade; s.rim = fade; }`,
};

export const backdrop = /* glsl */ `
// deep indigo, one soft spotlight on the wall
vec3 backdrop(vec2 p, vec2 uv){
  vec2 q = p - vec2(-.1 + uDrift * .3, .22);
  float d = length(q * vec2(1., .88));
  vec3 c = ${rgb('#06051a')} + ${rgb('#4038a0')} * .2 *
    exp(-d * d * 1.3) + ${rgb('#7a5ac8')} * .07 * exp(-d * d * 4.);
  float cone = smoothstep(.55, .0,
    abs(p.x + .1 - (p.y - 2.4) * .05) / (2.9 - p.y)) *
    smoothstep(-1.4, 1.6, p.y);
  return c * (.96 + .08 * noise(p * 1.7 + uTime * .02)) +
    ${rgb('#5a58c8')} * cone * .025;
}`;

// ── idle: lamps slide over the glass as the camera drifts ──
export const meta = {
  id: 'glasslotus',
  title: 'Cam Lotus',
  caption: 'üflenmiş camdan bir lotus — ışığı büküyor, rengi yansımalardan geliyor',
  pitch: 0.24,
  room: 0.035,
  look: {
    key: [-0.6, 0.7, 0.5], keyColor: '#f4f0ff', keyPower: 1.3,
      fill: [0.8, 0.1, 0.5], fillColor: '#3a5cd8', fillPower: 0.5,
    rim: [0.5, 0.4, -0.7], rimColor: '#c0b8ff', rimPower: 1,
      sky: '#5a54a0', ground: '#1c1440', skyPower: 0.6, exposure: 1.0,
      ao: 1.4, soft: 0.016, bloom: 0.07, glowFrom: 0.8,
  },
  motes: { count: 36, color: '#b0b0ff', size: [1.1, 5], rise: 0.003,
    power: 0.6 },
  glints: 6,
};
