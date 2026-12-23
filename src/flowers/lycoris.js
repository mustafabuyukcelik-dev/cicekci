// Mor Örümcek Zambakları — spider lilies: ribbons that roll far back, stamens that reach out twice as far
import {
  PI, sin, cos, exp, pow, abs, mix, smooth, curve, hash, wave,
  norm, mad, add, mul, qUp, qMul, qAxis, rgb,
} from '../render/math.js';

// ── grow: bare stalks, each with a ring of florets on top ──
export const meshes = (b, far = false) => ({
  far,
  ribbon: b.mesh({ at: ribbon, nu: far ? 16 : 34, nv: far ? 4 : 9,
    keys: 7, kinds: 5, skin: 'petal', far }),
  anther: b.mesh({ at: bean, nu: 6, nv: 7, keys: 2, skin: 'anther',
    closed: true, shadow: false, far }),
  ovary: b.mesh({ at: bean, nu: 6, nv: 9, keys: 2, skin: 'ovary',
    closed: true, shadow: false, far }),
});

// one head: `count` florets in a ring, six ribbons each, and long arching stamens
export function spider(b, m, bone,
  { count = 7, start = 1, long = 1, color = '#7a5cff',
  tip = '#e8deff', stalk = '#4a3a9a', spin = 0, r = 0.0055 }) {
  const { far } = m, R = b.rnd;
  for (let i = 0; i < count; i++) {
    const a = ((i + R.sym(0.13)) / count) * PI * 2 + spin,
      e = R.range(0.02, 0.36);
    const out = norm([cos(a) * cos(e), sin(e), sin(a) * cos(e)]),
      foot = mul(out, 0.1), t0 = start + 0.05 * i;
    if (!far) b.thread({ bone,
      p: [[0, -0.02, 0], mul(out, 0.03), mul(out, 0.06), foot],
      r: 0.016, r1: 0.014, grow: [t0 - 0.2, t0], color: stalk,
      tip: color });
    b.put(m.ovary, { bone, pos: mad(foot, out, -0.02), rot: qUp(out),
      scale: 0.05, from: 0.9, to: 1, appear: [t0 - 0.1, t0 + 0.1] });
    for (let k = 0; k < 6; k++)
      b.put(m.ribbon, { bone, pos: foot,
        rot: qMul(qUp(out, R.sym(0.3)),
        qAxis([0, 1, 0], (k / 6) * PI * 2 + R.sym(0.16))),
        kind: (k * 2 + i) % 5, scale: R.range(0.9, 1.1),
        open: R.range(0.86, 1), curl: R.sym(0.22), twist: R.sym(0.8),
          width: R.range(0.9, 1.12), tint: R(), from: t0 + 0.02 * k,
          to: t0 + 0.7 + 0.02 * k });
    // stamens: they leave with the floret, sweep outwards and then rise
    const side = norm([-sin(a), 0, cos(a)]), n = far ? 4 : 6;
    for (let k = 0; k < n; k++) {
      const s = (k - (n - 1) / 2) / n, reach = long *
        R.range(0.86, 1.2), lift = R.range(0.12, 0.66) + 0.3 * e;
      const fan = add(mul(out, reach * 0.86),
        mul(side, s * 0.8 * reach)),
        end = add(add(foot, fan), [0, lift * long, 0]);
      const p1 = add(foot, add(mul(out, reach * 0.4),
        mul(side, s * 0.1))), p2 = add(add(foot, mul(fan, 1.02)),
        [0, lift * long * 0.12 - 0.1, 0]);
      b.thread({ bone, p: [foot, p1, p2, end], r, r1: r * 0.8,
        grow: [t0 + 0.2, t0 + 0.95], color, tip, far });
      b.put(m.anther, { bone, pos: end,
        rot: qUp(norm([R.sym(), R.sym(0.4), R.sym()])), scale: 0.042,
        from: 1, to: 1.2, appear: [t0 + 0.75, t0 + 1] });
    }
  }
}

const NEAR = [ // [x, y, z, size, where the head tilts x y z, foot x, spin]
  [-0.2, 0.36, 0.0, 1.06, -0.1, 1, 0.42, 0.06, 0.22],
  [0.74, -0.72, 0.4, 0.7, 0.24, 1, 0.45, 0.6, 0.5],
];
const FAR = [[-1.0, -0.72, -1.3, 0.62], [-0.42, -1.06, -1.1, 0.52],
  [1.4, 0.2, -2.2, 0.62], [-1.5, 0.06, -2.6, 0.6],
  [0.12, -0.98, -1.9, 0.5]];

export function build(b) {
  const near = meshes(b), back = meshes(b, true);
  NEAR.forEach(([x, y, z, size, dx, dy, dz, foot, spin], i) => {
    const bone = b.stem({ from: [foot, -1.6, z * 0.4], to: [x, y, z],
      dir: norm([dx, dy, dz]), size, r: 0.03, r1: 0.024, hold: 0.34,
      grow: [0.1 * i, 0.9 + 0.08 * i], sway: 1, color: '#5a2a9c',
      tip: '#8a4ad8', budSize: 0.4 });
    spider(b, near, bone, { count: 7, start: 1.02 + 0.12 * i, spin });
  });
  FAR.forEach(([x, y, z, size], i) => {
    const bone = b.stem({ from: [x * 0.9, -2.4, z], to: [x, y, z],
      dir: norm([0.3 * hash(i) - 0.15, 1, 0.3]), size, r: 0.026,
      grow: [0.05 * i, 0.9], color: '#4a2488', tip: '#6a3ab0', far: true });
    spider(b, back, bone, { count: 6, start: 1 + 0.08 * i, spin: i,
      r: 0.009 });
  });
}

// ── bloom: a ribbon seven times longer than wide; it rolls back on itself ──
const ROLL = curve([0, 0.2], [0.2, 0.5], [0.42, 0.94], [0.62, 1.5],
  [0.8, 2.25], [1, 3.5]);
const SLIM = curve([0, 0.28], [0.18, 0.74], [0.36, 1], [0.54, 0.84],
  [0.72, 0.52], [0.88, 0.22], [1, 0.02]);
function ribbon(t, v, open, k) {
  const u = 1 - (1 - t) ** 1.15, long = 0.98, w = 0.078 * SLIM(u) *
    mix(0.7, 1, open), n = 16, roll = (0.84 + 0.3 * hash(k, 1)) *
    pow(open, 1.2);
  let x = 0.012, y = 0, a = 0;
  for (let i = 0; i < n; i++) { a = mix(0.03,
    ROLL(((i + 0.5) / n) * u) * roll, smooth(0, 0.35, open));
    x += (sin(a) * u * long) / n; y += (cos(a) * u * long) / n; }
  // a channel along the middle and margins that ripple out of step
  const e = abs(v), wavy = (0.02 *
    sin(u * 21 + k * 2 + (v > 0 ? 1.9 : 0)) + 0.014 *
    wave(u * 9 + (v > 0 ? 7 : 0), k)) * e * e * smooth(0.1, 0.4, u) * open;
  const d = 0.4 * w * (v * v - 0.35) * (1 - 1.6 * smooth(0.4, 1, u)) + wavy;
  return [x - d * cos(a), y + d * sin(a), v * w + 0.02 *
    sin(u * 5 + k * 2) * u];
}
function bean(u, v) {
  const a = v * PI, r = 0.24 * Math.sqrt(1 - (2 * u - 1) ** 4);
  return [r * cos(a), u - 0.5, -r * sin(a)];
}

export const skins = {
  petal: /* glsl */ `
float relief(vec2 uv, float seed){ return .0016 *
  noise(vec2(uv.y * 7. + seed * 30., uv.x * 5.)) - .003 *
  exp(-uv.y * uv.y * 30.); }
void skin(inout Surf s){
  float u = s.uv.x, v = abs(s.uv.y),
    ao = clamp(s.side > 0. ? vAO.x : vAO.y, 0., 1.),
    vein = noise(vec2(s.uv.y * 8. + s.seed * 30., u * 4.));
  // the face that ends up outside when the ribbon rolls back
  float inside = step(0., -s.side);
  // lavender with soft streaks, a deeper violet star in the throat
  vec3 body = mix(${rgb('#7a5ae6')}, ${rgb('#a48cf8')},
    .25 + .35 * inside + .4 * vein);
  body = mix(body, ${rgb('#8a3cf0')}, .8 * smoothstep(.42, .05, u +
    .25 * v));
  // the bright margin is thin and comes and goes along the petal
  float keep = pow(ao, 1.3), run = noise(vec2(u * 6. + s.seed * 50.,
    sign(s.uv.y) * 3.)), edge = smoothstep(.8 + .1 * run, .98, v) *
    smoothstep(.22, .75, run), halo = smoothstep(.3, .95, v);
  s.col = body * .7;
  s.glow = mix(${rgb('#a890ff')}, ${rgb('#f4eeff')}, edge) *
    (edge * (.2 + .9 * keep) + halo * halo * .06 * keep);
  s.glow += body * mix(.3, .46, inside) * (.12 + .88 * keep);
  s.trans = ${rgb('#8a5cff')} * .3; s.rough = .42; s.spec = .7;
  s.sheen = .5; s.wrap = .3; s.rim = 1.2;
}`,
  stem: /* glsl */ `
void skin(inout Surf s){
  // the stalks rise out of the dark
  float low = smoothstep(-1.6, -1.0, s.P.y), fine = step(vC.w, .012);
  s.col = s.base * .5 * low;
  s.glow = s.base * mix(.1 + .5 * pow(1. - s.facing, 2.),
    .42 + .5 * s.uv.x * s.uv.x, fine) * mix(low, 1., fine) +
    vec3(.012, .003, .045) * (1. - low) * (1. - fine); s.rough = .5;
    s.rim = low;
}`,
  anther: `void skin(inout Surf s){ s.col = ${rgb('#d8ccff')} * .6;
    s.glow = ${rgb('#cbb8ff')} * .8; }`,
  ovary: `void skin(inout Surf s){ s.col = ${rgb('#4a34a8')};
    s.glow = s.col * .1; }`,
};

export const backdrop = /* glsl */ `
vec3 backdrop(vec2 p, vec2 uv){ // violet haze lies low between the stalks
  vec2 q = p - vec2(uDrift * .3, .1);
  vec3 c = ${rgb('#04020c')} + ${rgb('#48189c')} * .24 *
    exp(-dot(q, q) * 1.1);
  float mist = fbm(vec2(p.x * 1.1 + uDrift + uTime * .02,
    p.y * 2.2 - uTime * .008));
  c += ${rgb('#6a2cc8')} * .2 * smoothstep(.3, .85, mist) *
    exp(-sq((p.y + .75) * 1.25));
  return c;
}`;

// ── idle: the stamens tremble, light runs along every edge ──
export const meta = {
  id: 'lycoris',
  title: 'Mor Örümcek Zambakları',
  caption: 'karanlıkta parlayan likoris — her ercik ince bir eğri',
  pitch: 0.12,
  look: {
    key: [-0.4, 0.85, 0.4], keyColor: '#c8b8ff', keyPower: 1.0,
      fill: [0.7, 0.1, 0.6], fillColor: '#5a3ae0', fillPower: 0.5,
    rim: [0.5, 0.5, -0.7], rimColor: '#c0a8ff', rimPower: 0.8,
      sky: '#5a48b0', ground: '#1c1050', skyPower: 0.55,
    exposure: 0.95, ao: 1.5, soft: 0.004, bloom: 0.13, glowFrom: 0.55,
      thin: 0.5, fog: 0.4, blur: 0.01,
  },
  motes: { count: 60, color: '#b8a0ff', size: [1.1, 6], rise: 0.006,
    power: 0.8 },
  glints: 4,
};
