// Small math + geometry kit shared by every flower module.
// A flower is described as a cloud of 3D points. Each point stores K keyframes
// of position/normal (petal "open" amount 0..1), a colour, a birth time and an
// opening window. The rasteriser interpolates between keyframes every frame.

export const TAU = Math.PI * 2;
export const PI = Math.PI;
export const K = 4; // keyframes per point (open = 0, 1/3, 2/3, 1)

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

// deterministic random (mulberry32)
export function rng(seed = 1) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + (b - a) * next();
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  return next;
}

// ---------- colours ----------
export function hex(h) {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
export const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// ---------- vectors ----------
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function bezier(p0, p1, p2, p3, t) {
  const s = 1 - t;
  const a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
  return [
    a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
  ];
}

// rotate vector v around unit axis k by angle a (Rodrigues)
export function rotate(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const kv = cross(k, v), kd = dot(k, v) * (1 - c);
  return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
}

// A local frame: y axis = dir, spun around it. Returns local -> world mapper.
export function orient(origin, dir, spin = 0) {
  const up = norm(dir);
  const ref = Math.abs(up[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let side = norm(cross(ref, up));
  side = rotate(side, up, spin);
  const fwd = cross(side, up);
  return (p) => [
    origin[0] + side[0] * p[0] + up[0] * p[1] + fwd[0] * p[2],
    origin[1] + side[1] * p[0] + up[1] * p[1] + fwd[1] * p[2],
    origin[2] + side[2] * p[0] + up[2] * p[1] + fwd[2] * p[2],
  ];
}

// points spread over a dome (golden angle) — where bouquet heads sit
export function dome(n, { radius = 0.6, height = 0.35, top = 0.55, tilt = 0.25, face = 0, seed = 7 } = {}) {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const a = i * 2.39996 + r.range(-0.3, 0.3);
    const d = Math.sqrt(f) * radius * r.range(0.85, 1.05);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d * 0.8 + 0.05;
    const y = top - (d / radius) ** 2 * height + r.range(-0.05, 0.05);
    const dir = norm([x * tilt * 2.2, 1, z * tilt * 2.2 + face]);
    out.push({ pos: [x, y, z], dir, spin: r() * TAU, seed: Math.floor(r() * 1e9), i, f });
  }
  return out;
}

// ---------- materials ----------
// spec: highlight strength, rim: edge glow, emit: self light, iri: opal shimmer
let MATERIALS = [];
export function newMaterials() {
  MATERIALS = [];
  material({});
  return MATERIALS;
}
export function material(m = {}) {
  const full = { spec: 0.2, shin: 18, rim: 0.25, emit: 0, iri: 0, wrap: 0.45, ...m };
  const key = JSON.stringify(full);
  let i = MATERIALS.findIndex((x) => x.key === key);
  if (i < 0) {
    MATERIALS.push({ ...full, key });
    i = MATERIALS.length - 1;
  }
  return i;
}

// ---------- point cloud builder ----------
class Grow {
  constructor(n) {
    this.a = new Float32Array(n);
    this.n = 0;
  }
  push(v) {
    if (this.n >= this.a.length) {
      const b = new Float32Array(this.a.length * 2);
      b.set(this.a);
      this.a = b;
    }
    this.a[this.n++] = v;
  }
  done() {
    return this.a.slice(0, this.n);
  }
}

export class Builder {
  constructor({ spacing = 0.012, seed = 1, maxPoints = 140000 } = {}) {
    this.spacing = spacing;
    this.rand = rng(seed);
    this.maxPoints = maxPoints;
    this.P = new Grow(1 << 18); // K * xyz
    this.N = new Grow(1 << 18); // K * xyz
    this.C = new Grow(1 << 16); // rgb
    this.T = new Grow(1 << 16); // birth, open0, open1
    this.S = new Grow(1 << 16); // sway weight, phase
    this.M = []; // material, fixed
    this.group = 0;
    this.count = 0;
    this.mats = newMaterials();
  }

  // emit one point with K positions + K normals
  emit(ps, ns, color, birth, o0, o1, opt) {
    if (this.count >= this.maxPoints) return;
    for (let k = 0; k < K; k++) {
      this.P.push(ps[k][0]); this.P.push(ps[k][1]); this.P.push(ps[k][2]);
      this.N.push(ns[k][0]); this.N.push(ns[k][1]); this.N.push(ns[k][2]);
    }
    this.C.push(color[0]); this.C.push(color[1]); this.C.push(color[2]);
    this.T.push(birth); this.T.push(o0); this.T.push(o1);
    const y = ps[K - 1][1];
    const w = opt.fixed ? 0 : opt.sway ?? clamp((y + 0.9) / 1.9) ** 1.6;
    this.S.push(w); this.S.push(opt.phase ?? this.group * 1.7);
    this.M.push((opt.mat ?? 0) | (opt.fixed ? 256 : 0));
    this.count++;
  }

  // Parametric surface f(u, v, open) -> [x,y,z]; u,v in [0,1].
  // Density is chosen from the surface size so neighbouring points sit
  // about `spacing` apart on screen.
  surface(f, o = {}) {
    const {
      color = () => [1, 1, 1], from = 0, to = 1, open = [1, 1.5], along = 'v',
      mat = 0, fixed = false, density = 1, sway, maxN = 220,
    } = o;
    this.group++;
    const phase = o.phase ?? this.group * 1.7;
    // estimate the size at full bloom
    let lu = 0, lv = 0;
    const g = 6;
    for (let i = 0; i <= g; i++) {
      for (let j = 0; j < g; j++) {
        lu += len(sub(f(j / g, i / g, 1), f((j + 1) / g, i / g, 1)));
        lv += len(sub(f(i / g, j / g, 1), f(i / g, (j + 1) / g, 1)));
      }
    }
    lu /= g + 1;
    lv /= g + 1;
    const sp = this.spacing / density;
    const nu = Math.max(2, Math.min(maxN, Math.ceil(lu / sp) + 1));
    const nv = Math.max(2, Math.min(maxN, Math.ceil(lv / sp) + 1));
    // evaluate grids for every keyframe
    const grids = [];
    for (let k = 0; k < K; k++) {
      const op = k / (K - 1);
      const grid = new Array(nu * nv);
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) grid[j * nu + i] = f(i / (nu - 1), j / (nv - 1), op);
      grids.push(grid);
    }
    const ps = new Array(K), ns = new Array(K);
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const u = i / (nu - 1), v = j / (nv - 1);
        for (let k = 0; k < K; k++) {
          const G = grids[k];
          const a = G[j * nu + Math.min(nu - 1, i + 1)], b = G[j * nu + Math.max(0, i - 1)];
          const c = G[Math.min(nv - 1, j + 1) * nu + i], d = G[Math.max(0, j - 1) * nu + i];
          ps[k] = G[j * nu + i];
          ns[k] = norm(cross(sub(a, b), sub(c, d)));
        }
        const t = along === 'u' ? u : along === 'none' ? 0 : v;
        this.emit(ps, ns, color(u, v), mix(from, to, t), open[0], open[1], { mat, fixed, sway, phase });
      }
    }
  }

  // Tube along a path(t) -> [x,y,z] with radius r(t). Grows along t.
  tube(path, o = {}) {
    const { r = 0.01, from = 0, to = 1, color = () => [0.3, 0.6, 0.3] } = o;
    const rad = typeof r === 'function' ? r : () => r;
    this.surface((u, v, op) => {
      const t = v;
      const p = path(t, op);
      const q = path(Math.min(1, t + 0.01), op), q0 = path(Math.max(0, t - 0.01), op);
      const tan = norm(sub(q, q0));
      const ref = Math.abs(tan[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const s = norm(cross(ref, tan)), b = cross(tan, s);
      const a = u * TAU, rr = rad(t);
      return [
        p[0] + (s[0] * Math.cos(a) + b[0] * Math.sin(a)) * rr,
        p[1] + (s[1] * Math.cos(a) + b[1] * Math.sin(a)) * rr,
        p[2] + (s[2] * Math.cos(a) + b[2] * Math.sin(a)) * rr,
      ];
    }, { ...o, from, to, along: 'v', color: (u, v) => color(v, u), maxN: 400 });
  }

  // ellipsoid helper
  blob(center, radii, o = {}) {
    const [rx, ry, rz] = Array.isArray(radii) ? radii : [radii, radii, radii];
    this.surface((u, v, op) => {
      const a = u * TAU, b = v * PI;
      const s = o.grow ? mix(0.2, 1, op) : 1;
      return [
        center[0] + Math.sin(b) * Math.cos(a) * rx * s,
        center[1] - Math.cos(b) * ry * s,
        center[2] + Math.sin(b) * Math.sin(a) * rz * s,
      ];
    }, { along: 'none', ...o });
  }

  // raw single point (normal given)
  point(p, n, color, o = {}) {
    const ps = o.keys || [p, p, p, p];
    const ns = [n, n, n, n];
    this.emit(ps, ns, color, o.birth ?? 0, o.open?.[0] ?? 1, o.open?.[1] ?? 1.5, o);
  }

  done() {
    return {
      count: this.count,
      P: this.P.done(),
      N: this.N.done(),
      C: this.C.done(),
      T: this.T.done(),
      S: this.S.done(),
      M: Uint16Array.from(this.M),
      mats: this.mats,
    };
  }
}

// ---------- shared bouquet parts ----------

// stem from the bottom of the bundle, through the tie point, up to a head
export function stemPath(head, dir, { base = -1.2, tie = -0.55, spread = 0.09, seed = 1 } = {}) {
  const r = rng(seed);
  const b = [head[0] * spread + r.range(-0.03, 0.03), base, head[2] * spread * 0.6 + r.range(-0.02, 0.02)];
  const t = [head[0] * 0.08, tie, head[2] * 0.05];
  const c = [head[0] - dir[0] * 0.35, head[1] - dir[1] * 0.35, head[2] - dir[2] * 0.35];
  return (s) => {
    if (s < 0.35) return lerp3(b, t, s / 0.35);
    return bezier(t, [t[0], t[1] + 0.25, t[2]], c, head, (s - 0.35) / 0.65);
  };
}

// cone of pleated wrapping paper: a tall back sheet + two front flaps
// that cross in a V, leaving the flowers visible
export function paperWrap(b, o) {
  const {
    bottom = -0.62, top = 0.35, r0 = 0.1, r1 = 0.72, pleats = 7, depth = 0.06,
    color = [0.85, 0.74, 0.58], front = true, from = 0.45, to = 1, lines = 0, mat, frontTop = -0.05,
  } = o;
  const sheet = (u, v, a0, a1, edgeAt, push, tone) => {
    const a = mix(a0, a1, u);
    const pleat = Math.abs(Math.sin(a * pleats));
    const edge = edgeAt(u) + 0.035 * Math.sin(a * 7.3) + 0.02 * Math.cos(a * 13.1);
    const y = mix(bottom, edge, v);
    const f = clamp((y - bottom) / (top - bottom));
    const r = (mix(r0, r1, f ** 0.85) + push) * (1 + depth * pleat * f);
    const p = [Math.sin(a) * r, y, -Math.cos(a) * r * 0.9];
    const fiber = lines ? 0.93 + 0.07 * Math.sin(u * lines * TAU) : 1;
    const c = shade(color, tone * fiber * (0.72 + 0.28 * pleat) * (0.7 + 0.3 * f));
    return { p, c };
  };
  const back = (u, v) => sheet(u, v, -PI * 0.68, PI * 0.68, (u) => top - 0.08 * Math.abs(u - 0.5), 0, 1);
  b.surface((u, v) => back(u, v).p, { from, to, mat, sway: 0.04, color: (u, v) => back(u, v).c });
  if (!front) return;
  for (const side of [-1, 1]) {
    const a0 = side * PI * 0.42, a1 = side * PI * 1.06;
    const fl = (u, v) => sheet(u, v, a0, a1, (u) => mix(top - 0.12, frontTop, u), 0.03 + 0.015 * u, 1.1);
    b.surface((u, v) => fl(u, v).p, { from: from + 0.1, to, mat, sway: 0.04, color: (u, v) => fl(u, v).c });
  }
}

// ribbon bow tied at the bundle
export function bow(b, o) {
  const {
    at = [0, -0.6, 0.16], size = 0.24, width = 0.07, color = [0.95, 0.6, 0.65],
    stripes = 0, from = 1.0, to = 1.4, mat, tails = 0.5,
  } = o;
  const tone = (u, v) => {
    let c = shade(color, 0.7 + 0.3 * Math.sin(v * PI));
    if (stripes) c = shade(c, Math.sin(v * stripes * PI) > 0 ? 1.05 : 0.72);
    return c;
  };
  // two loops
  for (const s of [-1, 1]) {
    const loop = (u, v) => {
      const a = u * TAU;
      const cx = s * size * 0.55 * (1 - Math.cos(a)) ;
      const cy = size * 0.38 * Math.sin(a) + size * 0.12 * (1 - Math.cos(a));
      const w = (v - 0.5) * width * (0.6 + 0.6 * Math.sin(a / 2));
      return [at[0] + cx, at[1] + cy + w * 0.3, at[2] + w + 0.03 * Math.sin(a / 2)];
    };
    b.surface(loop, { from, to, along: 'u', color: tone, mat, sway: 0.03 });
    // tails hanging down with a notched end
    const tail = (u, v) => {
      const notch = 1 - 0.18 * (1 - Math.abs(2 * v - 1));
      const t = u * notch;
      const x = s * (0.03 + t * size * 0.55) + 0.02 * Math.sin(t * 5 + s);
      const y = -t * size * 2.2 * tails;
      const w = (v - 0.5) * width;
      return [at[0] + x + w * 0.25 * s, at[1] + y, at[2] + w * 0.4 + 0.03 * Math.sin(t * 6)];
    };
    b.surface(tail, { from: from + 0.05, to: to + 0.1, along: 'u', color: tone, mat, sway: 0.03 });
  }
  b.blob(at, [width * 0.55, width * 0.6, width * 0.45], { from: from, to: from + 0.05, color: () => shade(color, 0.85), mat });
}

// long pointed leaf blade
export function leaf(b, base, dir, o = {}) {
  const { length = 0.45, width = 0.06, bend = 0.6, twist = 0.3, color = [0.2, 0.45, 0.22], spin = 0 } = o;
  const F = orient(base, dir, spin);
  b.surface((u, v) => {
    const w = Math.sin(PI * Math.pow(u, 0.7)) * width * (v - 0.5) * 2;
    const y = u * length;
    const z = -bend * u * u * length * 0.5 + Math.abs(w) * 0.4;
    const tw = twist * u;
    return F([w * Math.cos(tw), y, z + w * Math.sin(tw)]);
  }, { along: 'u', ...o, color: (u, v) => shade(color, 0.7 + 0.35 * u - 0.25 * Math.abs(v - 0.5)) });
}
