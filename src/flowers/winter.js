// Kış Buketi — silver roses, frosted berries and ice crystals on fresh snow
import { PI, sin, cos, abs, exp, pow, sqrt, mix, smooth, curve, hash,
  wave, norm, mad, bezier, bezierDir, qAxis, qMul, qUp,
  rgb } from '../render/math.js';
import { bow, blade, satin } from '../render/parts.js';

// height of the ground; the tie of the bouquet is at the origin
const SNOW = -0.56;
// [x, y, z, size, where it looks x y z]
const ROSES = [
  [-0.22, 1.04, 0.62, 1.26, -0.1, 0.22, 1],
    [0.4, 1.26, 0.5, 1.22, 0.3, 0.32, 0.95],
    [-0.56, 1.44, 0.34, 1.16, -0.4, 0.45, 0.85],
  [0.04, 1.66, 0.28, 1.1, 0.05, 0.7, 0.8],
    [0.72, 0.9, 0.34, 1.04, 0.6, 0.05, 0.8],
    [-0.82, 0.96, 0.26, 1.0, -0.65, 0.08, 0.8],
  [0.62, 1.62, 0.0, 0.96, 0.6, 0.7, 0.5],
    [-0.32, 1.84, -0.1, 0.9, -0.3, 0.9, 0.5],
    [0.3, 1.9, -0.2, 0.8, 0.3, 1, 0.3],
    [-0.9, 1.44, -0.1, 0.84, -0.9, 0.5, 0.4]];
const BERRIES = [ // clusters: x, y, z, how many, pink or red
  [-0.1, 1.4, 0.6, 11, 0], [0.2, 0.92, 0.72, 11, 0],
    [-0.56, 0.82, 0.56, 9, 1], [0.78, 1.24, 0.3, 11, 0],
    [-0.88, 1.24, 0.2, 10, 0],
  [-0.28, 1.7, 0.34, 9, 1], [0.36, 1.62, 0.34, 11, 0],
    [1.02, 1.04, 0.08, 9, 1], [0.02, 1.98, 0.0, 10, 0],
    [-0.66, 1.72, 0.04, 11, 0], [0.92, 1.46, 0.0, 9, 1],
    [-1.08, 1.1, 0.02, 9, 0], [0.5, 1.9, -0.06, 8, 1],
    [0.5, 0.94, 0.6, 7, 1]];
const BAUBLES = [[0.36, 0.7, 0.62, 0.14], [-0.56, 1.13, 0.56, 0.12],
  [0.74, 1.46, 0.26, 0.12], [-0.12, 1.92, 0.14, 0.11],
  [-1.06, 1.3, 0.0, 0.11]];
// a string of tiny warm lamps
const LAMPS = [[0.12, 1.24, 0.72], [-0.44, 1.3, 0.62],
  [0.7, 1.12, 0.52], [-0.72, 1.24, 0.42], [0.22, 1.56, 0.54],
  [-0.3, 1.62, 0.46], [0.48, 0.74, 0.5], [-0.3, 0.78, 0.66],
  [0.98, 1.32, 0.02], [0.4, 1.96, 0.02], [-0.96, 1.6, -0.02]];
// crystals: x, z, height, thickness, lean x, lean z
const ICE = [[-0.66, 0.1, 1.42, 0.13, -0.2, 0.0],
  [-0.74, 0.3, 0.98, 0.12, -0.42, 0.1],
  [-0.84, 0.36, 0.76, 0.1, -0.85, 0.15],
  [-0.6, 0.46, 0.5, 0.06, -0.4, 0.4],
  [-0.9, 0.12, 0.6, 0.08, -1.3, 0.0],
  [-0.44, -0.16, 1.1, 0.085, -0.2, -0.1],
  [0.6, 0.12, 1.3, 0.12, 0.5, 0.0],
    [0.66, 0.3, 0.96, 0.11, 0.75, 0.12],
    [0.6, 0.46, 0.56, 0.065, 0.36, 0.35],
    [0.8, 0.2, 0.78, 0.09, 1.1, 0.05],
    [0.88, 0.42, 0.44, 0.06, 1.5, 0.3],
    [0.46, -0.14, 1.0, 0.085, 0.14, -0.1],
    [-0.8, 0.52, 0.28, 0.045, -0.9, 0.5],
    [0.4, 0.56, 0.26, 0.045, 0.2, 0.6]];

// ── grow: first the ice, then the paper folds up between the crystals ──
export function build(b) {
  const rnd = b.rnd;
  const gem = b.mesh({ at: crystal, nu: 5, nv: 31, keys: 1,
    kinds: ICE.length, skin: 'ice', closed: true, shadow: false,
    ao: false, glass: 'gem' });
  ICE.forEach(([x, z, h, , lx, lz], i) => b.put(gem,
    { pos: [x, SNOW - 0.13, z],
    rot: qUp(norm([lx * 0.7, 1, lz * 0.7]), i * 1.7), scale: h,
    kind: i, appear: [0.02 + 0.03 * i, 0.5 + 0.03 * i], from: -2,
    to: -1 }));
  const ball = b.mesh({ at: globe, nu: 16, nv: 29, keys: 1,
    skin: 'bauble', closed: true });
  for (let i = 0; i < 9; i++) { // snowballs that rolled away, clear of the caption
    const x = -0.5 + 0.18 * i + rnd.sym(0.08), r = rnd.range(0.022, 0.036);
    b.put(ball, { pos: [x, SNOW + r * 0.7, 0.78 + 0.2 * sin(i * 2.3)],
      scale: r, tint: 0, kind: 0,
      appear: [0.3 + 0.03 * i, 0.5 + 0.03 * i], from: -2, to: -1 });
  }

  const branch = (to, dir, o = {}) => b.stem({ from: [-to[0] * 0.12,
    -0.42, -to[2] * 0.1], tie: [to[0] * 0.04, 0, to[2] * 0.05], to,
    dir, r: 0.013, tieAt: 0.28, hold: 0.22, grow: [0.3, 1],
    color: '#2c4038', tip: '#5a7a68', ...o });
  // ── bloom: the roses unwind petal by petal ──
  const silk = b.mesh({ at: petal, nu: 13, nv: 13, keys: 5,
    kinds: STEPS, skin: 'petal' });
  ROSES.forEach(([x, y, z, size, ...look], i) => {
    const bone = branch([x, y - 0.16 * look[1], z - 0.12], norm(look),
      { size, spin: i * 1.9, budSize: 0.5 }), start = 1 + 0.05 * i,
      loose = rnd.range(0.86, 1);
    for (let k = 0; k < PETALS; k++) {
      const q = k / (PETALS - 1), late = 0.16 * (1 - q);
      b.put(silk, { bone, turn: k * 2.39996 + rnd.sym(0.12),
        kind: Math.min(STEPS - 1, (q * STEPS) | 0),
        scale: rnd.range(0.96, 1.05), open: loose *
        rnd.range(0.92, 1), curl: q > 0.5 ? rnd.sym(0.12) : 0,
        width: rnd.range(0.94, 1.06), twist: rnd.sym(0.08),
        from: start + late, to: start + late + 0.66, tint: q });
    }
  });
  const berry = b.mesh({ at: globe, nu: 9, nv: 15, keys: 1,
    skin: 'berry', closed: true });
  BERRIES.forEach(([x, y, z, n, pink], i) => {
    const dir = norm([x, y - 1.0, z + 0.25]),
      bone = branch(mad([x, y, z], dir, -0.1), dir,
      { r: 0.009, budSize: 0.6 });
    for (let k = 0; k < n; k++) {
      const a = k * 2.39996 + i, s = sqrt((k + 0.3) / n),
        r = rnd.range(0.044, 0.058),
        p = [cos(a) * s * 0.115, 0.1 + 0.05 * (1 - s * s) +
        rnd.sym(0.012), sin(a) * s * 0.115];
      if (k > n - 5) b.thread({ bone,
        p: [[0, 0, 0], [0, 0.03, 0], [p[0] * 0.7, 0.05, p[2] * 0.7],
        p], r: 0.005, grow: [0.9, 1.3], color: '#3c4a3a' });
      b.put(berry, { bone, pos: p,
        rot: qMul(qAxis([rnd.sym(), 0, rnd.sym()], 0.7),
        qAxis([0, 1, 0], a)), scale: r, tint: pink,
        appear: [1.1 + 0.03 * k, 1.5 + 0.03 * k], from: -2, to: -1 });
    }
  });
  BAUBLES.forEach(([x, y, z, r], i) => {
    b.put(ball, { bone: branch([x, y, z], [x, 0.5, 0.6],
      { budSize: 0.2 }), pos: [0, 0, 0], scale: r, tint: 1, from: -2,
      to: -1, appear: [1.05 + 0.04 * i, 1.4 + 0.04 * i] });
  });
  const lamp = b.mesh({ at: globe, nu: 6, nv: 9, keys: 1,
    skin: 'lamp', closed: true, shadow: false, ao: false });
  LAMPS.forEach((pos, i) => b.put(lamp,
    { pos, scale: 0.02, appear: [1.5 + 0.03 * i, 1.6 + 0.03 * i],
    from: -2, to: -1 }));

  // frosted sprigs that break the outline
  const slim = b.mesh({ at: blade({ wide: 0.3, lean: 0.12, curl: 0.3,
    fold: 0.3, ruffle: 0.02 }), nu: 9, nv: 5, keys: 2, kinds: 3,
    skin: 'frosted' });
  const needle = b.mesh({ at: (u, v) => { const a = v * PI,
    r = 0.022 * (1 - u * u); return [r * cos(a), u, -r * sin(a)];
    }, nu: 4, nv: 4, keys: 1, skin: 'needle', closed: true,
    shadow: false, ao: false });
  const sprig = (at, dir, long, pine) => {
    dir = norm(dir);
    const bone = branch(at, dir,
      { r: 0.008, spin: rnd() * 6, sway: 1.6 }), bend = rnd.sym(0.16),
      p = [[0, -0.05, 0], [0, long * 0.35, 0],
      [bend * 0.4, long * 0.7, bend * 0.3], [bend, long, bend * 0.6]];
    b.thread({ bone, p, r: 0.007, r1: 0.003, grow: [0.8, 1.3],
      color: '#6c8078', tip: '#b4c4c4' });
    const n = pine ? 46 : 11;
    for (let k = 0; k < n; k++) {
      const t = pine ? 0.12 + 0.88 * k / n : 0.16 + 0.84 *
        (k / (n - 1)), a = pine ? k * 2.39996 : k * PI + 1.1 *
        sin(k * 2.7 + at[0] * 9), d = bezierDir(p, t),
        up = k === n - 1 ? 1 : pine ? 0.75 : rnd.range(0.9, 1.7);
      const side = norm([cos(a) + d[0] * up, d[1] * up + 0.25,
        sin(a) + d[2] * up]);
      b.put(pine ? needle : slim,
        { bone, pos: bezier(p, t), rot: qUp(side, pine ? 0 : -a),
        scale: (pine ? 0.13 : 0.24) * mix(1.1, 0.75, t) *
        rnd.range(0.75, 1.2), kind: k % 3, tint: rnd(),
        appear: [0.85 + 0.3 * t, 1.1 + 0.3 * t], from: 0.9, to: 1.6 });
    }
  };
  [[-1.0, 1.36, 0.0, -1, 0.5, 0.1], [-0.84, 1.82, -0.1, -0.8, 1, 0],
    [-0.4, 2.12, -0.1, -0.35, 1, 0.1], [0.1, 2.2, -0.1, 0.1, 1, 0],
    [0.52, 2.02, -0.1, 0.5, 1, 0.1], [0.94, 1.7, -0.1, 0.9, 0.8, 0],
    [1.08, 1.3, 0.0, 1, 0.45, 0.1], [-1.02, 0.86, 0.16, -1, 0.12, 0.3],
    [0.98, 0.8, 0.2, 1, 0.1, 0.3],
      [-0.5, 1.12, 0.46, -0.5, -0.1, 1]].forEach(([x, y, z, ...d],
      i) => sprig([x * 0.86, y * 0.93, z], d, i > 8 ? 0.2 :
      rnd.range(0.4, 0.58), false));
  [[-0.7, 1.96, -0.2, -0.6, 1, 0], [0.3, 2.16, -0.2, 0.2, 1, 0],
    [0.86, 1.92, -0.2, 0.7, 1, 0], [-1.1, 1.14, 0, -1, 0.3, 0.1],
    [1.06, 1.06, 0.1, 1, 0.2, 0.2], [0.0, 0.78, 0.66, 0, -0.1, 1],
    [-0.32, 1.38, 0.5, -0.2, 0.3, 1], [0.62, 1.2, 0.46, 0.5, 0.1, 1]]
    .forEach(([x, y, z, ...d], i) => sprig([x * 0.88, y * 0.94, z], d,
      i > 4 ? 0.2 : 0.4, true));
  const dark = b.mesh({ at: blade({ wide: 0.3, lean: 0.35, curl: 0.5,
    fold: 0.35, ruffle: 0.03 }), nu: 12, nv: 7, keys: 3, kinds: 3,
    skin: 'leaf' });
  for (let i = 0; i < 46; i++) { // a dark bed of leaves under the flowers
    const y = 1 - 1.5 * (i + 0.5) / 46, r = sqrt(1 - y * y),
      a = i * 2.39996, d = [cos(a) * r, y, sin(a) * r];
    if (d[2] < -0.5) continue;
    b.put(dark, { pos: [d[0] * 0.5, 1.1 + d[1] * 0.42, d[2] * 0.22],
      rot: qUp(norm([d[0], d[1] + 0.3, d[2]]), rnd() * 6),
      scale: rnd.range(0.34, 0.5), kind: i % 3, tint: rnd(),
      appear: [0.7, 1.1], from: 0.8, to: 1.5 });
  }

  const paper = b.mesh({ at: wrap, nu: 22, nv: 169, keys: 4, kinds: 4,
    skin: 'paper', closed: true });
  [3, 0, 1, 2].forEach((kind, i) => b.put(paper,
    { kind, from: 0.3 + 0.12 * i, to: 1.15 + 0.12 * i,
    appear: [0.24 + 0.08 * i, 0.5 + 0.08 * i], tint: kind / 3 }));
  bow(b, { pos: [0, 0, 0.13], size: 0.74, wide: 0.2, loop: 0.6,
    tail: 0.62, lift: 0.16, spread: 0.42, when: [1.2, 1.75] });
  b.put(b.mesh({ at: drifts, nu: 64, nv: 81, keys: 1, skin: 'snow',
    shadow: false, frame: false }), {});
  const flake = b.mesh({ at: (u, v) => [u * cos(v * PI),
    u * sin(v * PI), 0], nu: 4, nv: 13, keys: 1, skin: 'flake',
    shadow: false, ao: false, glass: 'sheet' });
  b.fall(flake, { count: b.lite ? 26 : 44, scale: 0.05, from: 0.1,
    flat: true });
}

// one petal of a rose: cupped round the heart, its rim rolled outwards. k = 0 heart … STEPS-1 outermost
const STEPS = 8, PETALS = 27;
const SHAPE = curve([0, 0.3], [0.2, 0.62], [0.5, 0.95], [0.7, 1],
  [0.84, 0.86], [0.94, 0.55], [1, 0.06]);
function petal(t, v, open, k) {
  const q = k / (STEPS - 1), u = 1 - (1 - t) ** 1.5, o = open,
    e = abs(v), n = 12;
  const long = mix(0.2, 0.3, q ** 0.8) * mix(0.8, 1, o),
    top = 1 - 0.2 * e ** 2.2 + 0.03 * exp(-((v / 0.2) ** 2)) * q;
  // how far the petal leans away from the axis: foot, belly, shoulder, rolled rim
  const foot = mix(0.75, 1.5, q),
    belly = mix(0.0, mix(-0.05, 0.86, q ** 1.3), o),
    neck = mix(-0.4, mix(-0.12, 0.66, q ** 1.2), o),
    roll = o * mix(0.5, 2.1, smooth(0.05, 0.75, q));
  let x = 0.008 + 0.012 * q, y = -0.02 * q, a = 0;
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * u;
    a = s < 0.35 ? mix(foot, belly, smooth(0, 0.35, s)) :
      mix(belly, neck, smooth(0.35, 0.75, s));
    a += roll * smooth(0.74, 1.02, s + 0.05 * e) ** 1.4;
    x += (sin(a) * long * u * top) / n; y += (cos(a) * long * u * top) / n;
  }
  const w = mix(0.085, 0.165, q ** 0.7) * SHAPE(u) * mix(0.85, 1, o),
    R = mix(Math.max(0.022, x * 1.0), mix(0.1, 0.24, q),
    smooth(0.1, 0.9, q));
  // one side slips under its neighbour: the spiral
  const ang = (v * w) / R, side = 0.014 * v * (1 - 0.6 * q);
  const back = 0.05 * q * o * e ** 4 * u + 0.008 *
    wave(v * 2.2 + u * 2 + 5, k + 3) * u * u;
  return [x + side + back - R * (1 - cos(ang)), y - 0.4 * back,
    R * sin(ang)];
}
function globe(u, v) { const a = v * PI, r = sin(u * PI);
  return [r * cos(a), -cos(u * PI), -r * sin(a)]; }
// a six-sided prism with an uneven point
function crystal(u, v, open, k) {
  const S = 0.88 - 1.5 * (ICE[k][3] / ICE[k][2]) + 0.08 * hash(k, 9),
    h = u < 0.667 ? (u / 0.667) * S : u < 0.76 ? S :
    mix(S, 1, (u - 0.75) / 0.25);
  const s = (v + 1) * 3, i = Math.floor(Math.min(s, 5.999)),
    f = s - i, tip = u > 0.76 ? 1 - (u - 0.75) / 0.25 : 1;
  const c = (j) => { const a = (j % 6) * PI / 3 + 0.3 *
    (hash(j % 6, k) - 0.5), r = (ICE[k][3] / ICE[k][2]) *
    (0.66 + 0.5 * hash(j % 6, k + 7)) * mix(1.12, 0.86, h);
    return [cos(a) * r, -sin(a) * r]; };
  const p = c(i), q = c(i + 1), low = 0.5 * (ICE[k][3] / ICE[k][2]) *
    cos(s * PI / 3 + k) * (u > 0.6 && u < 0.8 ? 1 : 0);
  return [mix(p[0], q[0], f) * tip + (1 - tip) * 0.03 *
    (hash(k, 3) - 0.5), h + low, mix(p[1], q[1], f) * tip];
}
// silver paper in sharp pleats. 0 tall sheet behind, 1 and 2 crossing in front, 3 the skirt under the bow
const FOLDS = 21;
function wrap(u, v, open, k) {
  const a = v * PI + PI / 2, front = sin(a), x = v * FOLDS + 0.35 * k,
    tri = 2 * abs(x - Math.floor(x) - 0.5) * 2 - 1;
  if (k === 3) { const r = 0.075 + 0.2 * pow(u, 1.2) *
    mix(0.3, 1, open), d = 1 + 0.16 * tri * (0.4 + 0.6 * u);
    return [r * d * cos(a), -u * 0.64, r * d * 0.8 *
    sin(a)]; }
  // each front sheet falls away to one side
  const dir = k === 1 ? -1 : 1, slope = k ?
    smooth(-1, 1, dir * cos(a) * 1.1 + 0.1) : 0;
  const tall = k ? mix(0.42, 0.86, slope) *
    mix(0.9, 1, smooth(-0.2, 0.6, front)) :
    mix(1.06, 0.62, smooth(-0.5, 0.7, front));
  const s = u * tall * mix(0.7, 1, open), wide = 0.09 +
    mix(0.35, 1, open) * (0.8 + 0.03 * k) * pow(s, 0.86) *
    (1 + 0.1 * smooth(0.8, 1, u));
  const r = wide * (1 + 0.075 * tri *
    (0.35 + 0.65 * smooth(0, 0.4, u))) + 0.012 * k;
  return [r * cos(a), s * 0.98 + 0.016 * tri * u, r * sin(a) * 0.8];
}
// soft drifts, highest far behind
function drifts(u, v) {
  const z = mix(-7, 4.2, pow(u, 0.62)), x = v * abs(v) ** 0.5 * 7,
    d = sqrt(x * x + z * z);
  let heap = 0; // snow piled up against the ice
  for (const [a, b, h] of ICE) heap = Math.max(heap,
    0.075 * h ** 0.5 * exp(-((x - a) ** 2 + (z - b) ** 2) / 0.035));
  return [x, SNOW + (0.05 * wave(x * 0.9 + z * 0.5, 3) + 0.04 *
    wave(z * 1.3 - x * 0.4 + 9, 5)) * smooth(0.7, 2.2, d) + 0.025 *
    exp(-d * d * 1.2) + heap, z];
}

// warm light of the little lamps on whatever is close to them
const WARM = /* glsl */ `
const vec3 LAMP[${LAMPS.length}] = vec3[${LAMPS.length}](${LAMPS.map((p) => `vec3(${p.map((x) => x.toFixed(2)).join(',')})`).join(', ')});
vec3 warm(vec3 P, vec3 N){ float w = 0.;
  for (int i = 0; i < ${LAMPS.length}; i++) { vec3 d = LAMP[i] - P;
  float r2 = dot(d, d); if (r2 < .09) w += max(dot(N, d) / sqrt(r2 +
  1e-4) * .7 + .3, 0.) * .0035 / (r2 + .0035) * smoothstep(.09, .02, r2); }
  return ${rgb('#ff9a3c')} * w * 1.6 * smoothstep(1.5, 1.9, uT); }
float frost(vec3 P){ return noise(P.xy * 60. + P.z * 37.) * .6 +
  noise(P.zy * 130. + P.x * 50.) * .4; }
float glitter(vec3 P, vec3 V){ vec3 c = floor(P * 110.);
  float h = h21(c.xy + c.z * 7.3);
  return step(.985, h) * pow(max(0.,
  sin(h * 900. + dot(V, vec3(31., 17., 23.)))), 6.); }
`;

export const skins = {
  petal: WARM + /* glsl */ `
float relief(vec2 uv, float seed){ return .0016 *
  noise(vec2(uv.y * 9. + seed * 30., uv.x * 2.)); }
void skin(inout Surf s){
  float u = s.uv.x, v = abs(s.uv.y), q = s.tint,
    n = noise(vec2(s.uv.y * 11. + s.seed * 40., u * 2.));
  vec3 c = mix(${rgb('#c2c8d8')}, ${rgb('#fdfdff')},
    smoothstep(.1, .85, u + .15 * (n - .5)));
  // a breath of rose in the heart
  c = mix(c, ${rgb('#c9a9b4')}, .3 * (1. - q) * smoothstep(.9, .2, u));
  c *= mix(.55, 1., smoothstep(.05, .6, u));
  float rim = smoothstep(.93, .99, max(u, v));
  s.col = mix(c, ${rgb('#f6f8ff')}, rim * .7) * .92;
  s.trans = ${rgb('#b8c4dc')} * .3;
  float f = smoothstep(.62, .8, frost(s.P)) *
    smoothstep(.0, .8, s.N.y) * smoothstep(.6, .95, max(u, v));
  s.col = mix(s.col, vec3(.86, .9, .97), f * .7);
  s.glow = s.col * warm(s.P, s.N) + vec3(.8, .9, 1.) *
    (rim * .1 + glitter(s.P, s.V) * .9);
  s.rough = .5; s.spec = .7; s.sheen = .5; s.wrap = .26; s.rim = .7;
}`,
  berry: WARM + /* glsl */ `
void skin(inout Surf s){
  float n = noise(s.uv.yx * vec2(3., 2.) + s.seed * 30.);
  vec3 c = mix(mix(${rgb('#8a0a1c')}, ${rgb('#cf1f34')}, .35 + .65 *
    n), ${rgb('#dc6a80')}, s.tint * .75);
  // the dry tip of the fruit
  c = mix(c, ${rgb('#2a1210')}, smoothstep(.93, .98, s.uv.x));
  float cap = smoothstep(.42, .62, s.N.y + .35 * (frost(s.P) - .5) +
    .2 * (s.seed - .5)), film = .16 * smoothstep(.5, .8, frost(s.P * .6));
  s.col = mix(c, ${rgb('#e4ebf8')}, max(cap * .94, film));
  s.trans = c * .25 * (1. - cap); s.wrap = .12 + .3 * cap;
  s.glow = s.col * warm(s.P, s.N) + vec3(1.) * glitter(s.P, s.V) * cap;
  s.rough = mix(.2, .7, cap); s.spec = mix(3.2, .5, cap); s.rim = .7;
}`,
  bauble: WARM + /* glsl */ `
float relief(vec2 uv, float seed){ return .003 *
  noise(uv * vec2(9., 26.) + seed * 9.); }
void skin(inout Surf s){
  float f = frost(s.P), ice = 1. - s.tint;
  s.col = mix(mix(${rgb('#c4ccdc')}, ${rgb('#dde3ee')}, f),
    ${rgb('#9cc0e4')}, ice * .5); s.trans = ${rgb('#a8c0e0')} * .25;
  s.glow = s.col * warm(s.P, s.N) + vec3(.9, .95, 1.) *
    glitter(s.P * .8, s.V) * 1.2;
  s.rough = .42; s.spec = 1.6; s.wrap = .3; s.rim = 1.1;
}`,
  lamp: `void skin(inout Surf s){ s.col = vec3(.2, .1, .03);
    s.glow = ${rgb('#ffb050')} *
    (9. + 2. * sin(uTime * 1.3 + s.seed * 40.)); }`,
  frosted: WARM + /* glsl */ `
void skin(inout Surf s){
  float v = abs(s.uv.y), f = frost(s.P);
  vec3 c = mix(${rgb('#3c5a56')}, ${rgb('#7e9a9c')}, .3 + .5 * s.tint);
  float ice = clamp(smoothstep(.55, 1., v) * .7 + .55 *
    exp(-v * v * 60.) + .5 * smoothstep(.45, .75, f) + .3 * s.uv.x, 0., 1.);
  s.col = mix(c, ${rgb('#d6e0ee')}, ice * .85); s.trans = c * .35;
  s.glow = s.col * warm(s.P, s.N) + glitter(s.P, s.V) * .7;
  s.rough = .5; s.spec = .8; s.wrap = .3; s.rim = 1.2;
}`,
  needle: `void skin(inout Surf s){ s.col = mix(${rgb('#33564e')},
    ${rgb('#cfdcea')}, smoothstep(.15, .9, s.uv.x) *
    (.6 + .4 * s.tint)); s.trans = s.col * .2; s.wrap = .4; s.rim = 1.; }`,
  leaf: WARM + /* glsl */ `
float relief(vec2 uv, float seed){ return -.012 *
  exp(-uv.y * uv.y * 260.) + .002 * sin(abs(uv.y) * 26. - uv.x * 20.); }
void skin(inout Surf s){
  float v = abs(s.uv.y), f = frost(s.P);
  s.col = mix(${rgb('#14302c')}, ${rgb('#3c6258')}, .5 * s.tint + .3 *
    s.uv.x);
  s.col = mix(s.col, ${rgb('#c8d6e6')}, .75 * smoothstep(.84, 1., v) *
    smoothstep(.3, .6, f) + .3 * exp(-v * v * 400.) + .25 *
    smoothstep(.6, .8, f));
  s.trans = s.col * .3; s.glow = s.col * warm(s.P, s.N);
  s.rough = .42; s.spec = .9;
}`,
  stem: `void skin(inout Surf s){ s.col = s.base; s.trans = s.col *
    .2; s.rough = .5; s.wrap = .3; }`,
  paper: WARM + /* glsl */ `
void skin(inout Surf s){
  // 1 on the ridge, 0 in the valley
  float x = s.uv.y * ${FOLDS.toFixed(1)} + .35 * s.kind,
    f = abs(fract(x) - .5) * 2., w = fwidth(x) * 2.;
  float ridge = smoothstep(.12 + w, .0, 1. - f),
    valley = smoothstep(.16 + w, .0, f),
    grain = noise(vec2(x * 9., s.uv.x * 60.));
  vec3 c = mix(${rgb('#989fb2')}, ${rgb('#d3d8e3')}, .35 + .4 * f +
    .25 * grain);
  if (s.side < 0. && s.kind < 2.5) c *= .8;
  c *= 1. - .45 * valley; c = mix(c, ${rgb('#f2f5fc')}, ridge * .6);
  float hem = smoothstep(.965, .985, s.uv.x) * step(s.kind, 2.5);
  s.col = mix(c, ${rgb('#f4f7ff')}, hem * .6) * .86;
  s.trans = ${rgb('#9aa8c4')} * .16;
  s.glow = s.col * warm(s.P, s.N); s.rough = .34; s.spec = 2.2;
  s.sheen = .4; s.wrap = .1; s.rim = .7;
}`,
  ribbon: satin('#c2cad9', '#6c7690'),
  // clear ice: flat facets, bright edges, a dark blue core with white veils frozen in
  ice: /* glsl */ `
vec3 room(vec3 r){ // the night, a cold window and the lit snow
  vec3 c = mix(${rgb('#0a1428')}, ${rgb('#1c3a66')},
    smoothstep(-.2, .9, r.y));
  c += ${rgb('#cfe4ff')} * 1.7 *
    smoothstep(.5, .95, dot(r, normalize(vec3(-.6, .55, .6))));
  c += ${rgb('#7ab0f0')} * .9 *
    smoothstep(.6, .95, dot(r, normalize(vec3(.8, .2, .4))));
  return c + ${rgb('#8a9cc8')} * .5 * smoothstep(.0, -.7, r.y); }
void skin(inout Surf s){
  // one normal per facet
  vec3 N = normalize(cross(dFdx(vP), dFdy(vP))), V = s.V;
  if (dot(N, V) < 0.) N = -N;
  float side = (s.uv.y + 1.) * 3., f = abs(fract(side) - .5) * 2.,
    wf = fwidth(side) * 2., u = s.uv.x, wu = fwidth(u);
  float nv = max(dot(N, V), .02), fres = .05 + .95 * pow(1. - nv, 5.);
  float edge = max(smoothstep(1. - .04 - wf * 1.2, 1. - wf * .2, f),
    smoothstep(.02 + wu, .0, abs(u - .715 - .045)) * .8) ;
  // look into the ice: cracks and veils shift against the surface as the eye moves
  vec3 r = refract(-V, N, .76), p = s.P + r * .09, p2 = s.P + r * .03;
  float veil = fbm(p.xy * vec2(9., 4.) + p.z * 6. + s.seed * 20.),
    crack = smoothstep(.035, .0,
    abs(noise(p2.xy * vec2(10., 5.) + p2.zx * 5. + s.seed * 40.) - .5));
  float low = smoothstep(${(SNOW + 0.42).toFixed(2)},
    ${SNOW.toFixed(2)}, s.P.y), front = step(0., s.side);
  // the core is darker than its skin
  vec3 body = mix(${rgb('#16335c')}, ${rgb('#6a9cd4')},
    smoothstep(.35, .75, veil));
  body = mix(body, ${rgb('#c4dcf6')}, .5 * low + .35 * crack);
  vec3 c = body * (.2 + .4 * smoothstep(-.2, .9, dot(N, uKey))) +
    room(reflect(-V, N)) * (fres + .1) + ${rgb('#e6f2ff')} * edge *
    mix(.32, .62, front) + ${rgb('#bcd8ff')} * crack * .12;
  s.alpha = clamp(mix(.3, .46, front) + .3 *
    smoothstep(.45, .8, veil) + .5 * edge + fres * .5 + .35 * low, 0., .96);
  // the foot melts into the snow around it
  s.alpha *= smoothstep(${(SNOW + 0.05).toFixed(2)},
    ${(SNOW + 0.17).toFixed(2)}, s.P.y + .05 *
    (noise(s.P.xz * 14. + s.P.y * 9.) - .5));
  float h = pow(max(dot(N, normalize(V + uKey)), 0.), 90.);
  s.glow = (c + vec3(1.) * h * 1.2) * mix(.75, 1., front) * s.alpha;
  s.col = vec3(0.); s.spec = 0.; s.rim = 0.; s.wrap = 0.;
}`,
  snow: /* glsl */ `
void skin(inout Surf s){
  vec2 p = s.P.xz; float d = length(p * vec2(.8, 1.));
  float rip = noise(p * vec2(2.2, 5.) + .8 * noise(p * 1.4)),
    fine = noise(p * 80.);
  s.N = normalize(s.N + vec3(rip - .5, 0., noise(p * 7. + 9.) - .5) *
    .16 + vec3(fine - .5, 0., .5 - fine) * .12);
  // dark towards the viewer
  float fall = (exp(-sq(d / 1.75)) + .16 * exp(-d * .5)) *
    mix(.1, .85, smoothstep(1.7, .3, p.y - .3 * p.x));
  // and towards the title and the caption
  vec2 at = gl_FragCoord.xy * uPix;
  fall *= mix(.12, 1., smoothstep(.13, .36, at.y + .22 * at.x));
  s.col = mix(${rgb('#8f98bc')}, ${rgb('#d4d8ee')}, .35 + .4 * rip +
    .25 * fine) * fall * .85;
  vec2 c = floor(p * 70.); float h = h21(c); vec2 o = fract(p * 70.) - .5;
  float star = step(.93, h) * smoothstep(.4, .05, length(o)) *
    pow(.5 + .5 * sin(h * 700. + dot(s.V, vec3(40., 9., 30.)) +
    uTime * .4), 5.);
  s.glow = vec3(.85, .92, 1.) * star * 1.3 * fall; s.trans = vec3(0.);
  s.rough = .8; s.spec = .3 * fall; s.wrap = .3; s.rim = 0.;
  s.glow += ${rgb('#141b30')} * smoothstep(1.6, 4.5, d);
}`,
  flake: /* glsl */ `
void skin(inout Surf s){ // six arms with side twigs
  float r = s.uv.x, a = s.uv.y * PI,
    m = abs(mod(a, PI / 3.) - PI / 6.);
    vec2 q = r * vec2(cos(PI / 6. - m), sin(PI / 6. - m));
  float w = max(fwidth(r) * .8, .05), arm = smoothstep(w, .0, q.y) *
    step(q.x, .96), k = fract(s.seed * 7.);
  float twig = smoothstep(w, .0,
    abs(q.y - (q.x - mix(.34, .46, k)) * 1.) * .8) * step(q.y, .3) +
    smoothstep(w, .0, abs(q.y - (q.x - mix(.62, .7, k))) * .8) *
    step(q.y, .2);
  float v = clamp(arm + twig * .8, 0., 1.) * smoothstep(1., .9, r),
    near = smoothstep(-2., 1., s.P.z);
  s.glow = ${rgb('#dce8ff')} * v * mix(.25, .8, near);
  s.alpha = v * .8 * mix(.4, 1., near); s.col = vec3(0.); s.spec = 0.;
  s.rim = 0.;
}`,
};

export const backdrop = /* glsl */ `
// a clear winter night, cold haze over the snow
vec3 backdrop(vec2 p, vec2 uv){
  vec3 c = mix(${rgb('#0a0e1c')}, ${rgb('#030409')},
    smoothstep(-.7, .9, p.y));
  c += ${rgb('#4a5c90')} * .09 * exp(-sq((p.y + .62) * 3.)) *
    (.6 + .6 * fbm(p * vec2(1., 3.) + uTime * .01 + uDrift));
  return c + ${rgb('#6a80b8')} * .05 *
    exp(-dot(p - vec2(0., .25), p - vec2(0., .25)) * 1.1);
}`;

// ── idle: it snows ──
export const meta = {
  id: 'winter',
  title: 'Kış Buketi',
  caption: 'kar yağarken açan sıcacık bir kış buketi',
  pitch: 0.13,
  look: {
    key: [-0.45, 0.62, 0.68], keyColor: '#eef4ff', keyPower: 1.35,
      fill: [0.85, 0.1, 0.5], fillColor: '#9aa8cc', fillPower: 0.5,
    rim: [0.5, 0.5, -0.7], rimColor: '#bcd4ff', rimPower: 0.8,
      sky: '#8c9ab8', ground: '#5a6488', skyPower: 0.5,
      exposure: 0.95, ao: 1.45, soft: 0.02, bloom: 0.06, glowFrom: 0.85,
  },
  motes: { count: 150, color: '#dfeaff', size: [1.1, 5], rise: -0.02,
    power: 0.75 },
  glints: 5,
};
