// Small maths kit shared by the flower modules and the renderer.
export const PI = Math.PI, TAU = Math.PI * 2;
export const { sin, cos, abs, sqrt, pow, exp, min, max, floor, hypot, atan2, sign } = Math;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bump = (c, w, x) => exp(-(((x - c) / w) ** 2));

// vectors are plain [x, y, z] arrays
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const mixv = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// quaternions [x, y, z, w]
export const qAxis = (axis, ang) => { const s = sin(ang / 2), a = norm(axis); return [a[0] * s, a[1] * s, a[2] * s, cos(ang / 2)]; };
export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qRot = (q, v) => {
  const t = mul(cross(q, v), 2);
  return add(add(v, mul(t, q[3])), cross(q, t));
};
// shortest rotation taking direction a to direction b
export const qFromTo = (a, b) => {
  a = norm(a); b = norm(b);
  const d = dot(a, b);
  if (d < -0.9999) return qAxis(abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), PI);
  const c = cross(a, b), q = [c[0], c[1], c[2], 1 + d], l = hypot(...q);
  return q.map((x) => x / l);
};
export const qUp = (dir, spin = 0) => qMul(qFromTo([0, 1, 0], dir), qAxis([0, 1, 0], spin));

// smooth curve through [x, y] knots (monotone cubic: never overshoots)
export function curve(...k) {
  const n = k.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (x) => {
    if (x <= k[0][0]) return k[0][1];
    if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0;
    while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return k[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + k[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}

export const bezier = (p, t) => {
  const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
  return [0, 1, 2].map((i) => a * p[0][i] + b * p[1][i] + c * p[2][i] + d * p[3][i]);
};
export const bezierDir = (p, t) => {
  const s = 1 - t, a = 3 * s * s, b = 6 * s * t, c = 3 * t * t;
  return norm([0, 1, 2].map((i) => a * (p[1][i] - p[0][i]) + b * (p[2][i] - p[1][i]) + c * (p[3][i] - p[2][i])));
};

export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.sym = (a = 1) => (f() * 2 - 1) * a;
  f.pick = (arr) => arr[floor(f() * arr.length)];
  return f;
}
// fixed random number for a pair of integers, handy inside petal functions
export const hash = (i, j = 0) => { const x = sin(i * 127.1 + j * 311.7 + 3.1) * 43758.5453; return x - floor(x); };
// smooth 1D noise in -1..1
export const wave = (x, seed = 0) => {
  const i = floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return mix(hash(i, seed), hash(i + 1, seed), s) * 2 - 1;
};

// "#rrggbb" -> linear light, as an array or as GLSL source
export const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export const rgb = (hex) => `vec3(${linear(hex).map((x) => x.toFixed(4)).join(',')})`;
