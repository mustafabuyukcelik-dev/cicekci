// Scene builder: what a flower module talks to.
//   b.mesh({ at, nu, nv, keys, kinds, skin })   a surface function at(u, v, open, kind) -> [x, y, z],
//                                               evaluated at several "open" values (keyframes)
//   b.stem({ from, tie, to, dir, ... })         a stem; returns the bone that carries its head
//   b.put(mesh, { bone, turn, ... })            one instance of a mesh
// The result is plain typed arrays; renderer.js uploads them.
import { max, clamp, mix, add, sub, mul, mad, norm, qMul, qUp, qRot, bezier, bezierDir, rng, hash, linear, smooth, len } from './math.js';

const ID = [0, 0, 0, 1];
export const INST = 24; // floats per instance
export const STEM = 24; // floats per stem

// pack a unit vector in 32 bits (octahedral, 2 x snorm16)
function packN(x, y, z) {
  const s = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z) || 1);
  let a = x * s, b = y * s;
  if (z < 0) { const t = a; a = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(t)) * (b >= 0 ? 1 : -1); }
  return ((Math.round(clamp(a, -1, 1) * 32767) & 0xffff) | ((Math.round(clamp(b, -1, 1) * 32767) & 0xffff) << 16)) >>> 0;
}

// evaluate a surface function on a grid, for every keyframe and kind
function* bake(m) {
  const { at, nu, nv, keys, kinds, closed } = m;
  const n = nu * nv, W = 1024, frames = keys * kinds;
  const H = Math.ceil((n * frames) / W);
  const f32 = new Float32Array(W * H * 4), u32 = new Uint32Array(f32.buffer);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  let lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let k = 0; k < kinds; k++) {
    for (let q = 0; q < keys; q++) {
      const open = keys > 1 ? q / (keys - 1) : 1;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const p = at(i / (nu - 1), (j / (nv - 1)) * 2 - 1, open, k), o = (i * nv + j) * 3;
        P[o] = p[0]; P[o + 1] = p[1]; P[o + 2] = p[2];
      }
      N.fill(0);
      const ix = m.index;
      for (let t = 0; t < ix.length; t += 3) {
        const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
        const x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2];
        const x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2];
        const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
        for (const o of [a, b, c]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
      }
      if (closed) for (let i = 0; i < nu; i++) { // weld the seam v = -1 / v = +1
        const a = i * nv * 3, b = (i * nv + nv - 1) * 3;
        for (let c = 0; c < 3; c++) N[a + c] = N[b + c] = N[a + c] + N[b + c];
      }
      const base = (k * keys + q) * n;
      for (let i = 0; i < n; i++) {
        const o = (base + i) * 4, s = i * 3, l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1;
        f32[o] = P[s]; f32[o + 1] = P[s + 1]; f32[o + 2] = P[s + 2];
        u32[o + 3] = packN(N[s] / l, N[s + 1] / l, N[s + 2] / l);
      }
      if (q === keys - 1) for (let i = 0; i < n * 3; i++) { const c = i % 3; if (P[i] < lo[c]) lo[c] = P[i]; if (P[i] > hi[c]) hi[c] = P[i]; }
      yield;
    }
  }
  m.data = u32; m.texW = W; m.texH = H; m.lo = lo; m.hi = hi;
}

function grid(nu, nv) {
  const uv = new Float32Array(nu * nv * 2), index = new Uint16Array((nu - 1) * (nv - 1) * 6);
  for (let i = 0, o = 0; i < nu; i++) for (let j = 0; j < nv; j++) { uv[o++] = i / (nu - 1); uv[o++] = (j / (nv - 1)) * 2 - 1; }
  let t = 0;
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) {
    const a = i * nv + j, b = a + nv;
    // alternate the diagonal so ridges stay symmetric
    if (j < (nv - 1) / 2) index.set([a, b, b + 1, a, b + 1, a + 1], t); else index.set([a, b, a + 1, a + 1, b, b + 1], t);
    t += 6;
  }
  return { uv, index };
}

export class Builder {
  constructor(seed = 11, lite = false) {
    this.rnd = rng(seed);
    this.lite = lite; // phones: coarser grids
    this.meshes = [];
    this.stems = []; this.farStems = [];
    this.bones = [{ kind: 'root', pos: [0, 0, 0], rot: ID, scale: 1 }];
    this.root = 0;
    this.fallers = null;
  }

  // a surface: at(u 0..1, v -1..1, open 0..1, kind)
  mesh({ at, nu = 16, nv = 9, keys = 5, kinds = 1, skin = 'petal', closed = false, shadow = true, ao = true, glass = false, water = false, frame = true, far = false }) {
    if (this.lite) { nu = Math.max(4, Math.round(nu * 0.8)); nv = Math.max(4, Math.round(nv * 0.8)); }
    if (far) shadow = ao = frame = false; // far: softly out of focus, behind everything
    const m = { at, nu, nv, keys, kinds, skin, closed, shadow, ao, glass, water, frame, far, list: [], ...grid(nu, nv) };
    this.meshes.push(m);
    return m;
  }

  put(m, o = {}) {
    const { bone = 0, pos = [0, 0, 0], rot, turn = 0, tilt = 0, scale = 1, open = 1, from = 1, to = 2, kind = 0, curl = 0, width = 1, twist = 0, appear = [-1, -0.9], tint = 0, shade = 1, seed = this.rnd() } = o;
    // turn = around the flower's axis, tilt = lean outwards
    let q = rot;
    if (!q) {
      const a = turn / 2, t = -tilt / 2;
      q = qMul([0, Math.sin(a), 0, Math.cos(a)], [0, 0, Math.sin(t), Math.cos(t)]);
    }
    m.list.push([...q, ...pos, scale, from, to, open, kind, curl, width, seed, bone, appear[0], appear[1], tint, shade, twist, o.gloss ?? 1, m.list.length, 0]);
    return this;
  }

  // a stem from the cut end, through the tie, to a head that faces `dir`.
  // Returns the bone that carries the head: it rides the growing tip and sways.
  stem({ from, tie, to, dir = [0, 1, 0], r = 0.02, r1 = r * 0.8, grow = [0, 1], hold = 0.35, sway = 1, size = 1, spin = 0, bud = [grow[0] + 0.15, grow[1] + 0.1], color = '#4f7a2c', tip = color, tieAt = 0.3, budSize = 0.35, far = false, seen = 0 }) {
    dir = norm(dir);
    const L = len(sub(to, tie || from));
    const p3 = to, p2 = mad(to, dir, -hold * L), p0 = from;
    let p1;
    if (tie) { // choose p1 so that the curve passes through the tie
      const t = tieAt, s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t;
      p1 = [0, 1, 2].map((i) => (tie[i] - b0 * p0[i] - b2 * p2[i] - b3 * p3[i]) / b1);
    } else p1 = mad(from, sub(p2, from), 0.45);
    const p = [p0, p1, p2, p3];
    const swayBone = this.bones.push({ kind: 'sway', pos: to, sway, seed: this.rnd() * 100, rot: ID, scale: 1 }) - 1;
    const head = this.bones.push({ kind: 'head', p, dir, spin, swayBone, grow, bud, budSize, size, seed: this.rnd() * 100 }) - 1;
    (far ? this.farStems : this.stems).push({ p, r, r1, grow, color, tip, seen, b0: 0, b1: swayBone, seed: this.rnd() });
    return head;
  }

  // a free curve (twig, filament, sprig) attached to a bone
  thread({ p, bone = 0, tipBone = bone, r = 0.006, r1 = r, grow = [1, 2], color = '#c9c08a', tip = color, far = false }) {
    (far ? this.farStems : this.stems).push({ p, r, r1, grow, color, tip, b0: bone, b1: tipBone, seed: this.rnd() });
  }

  // a scene made of writing: pose(put, T, time) places every word anew for each frame
  words(o) { this.text = o; }

  // petals of the same mesh tumbling through the air
  fall(m, { count = 12, scale = 1, kinds = 1, from = 1.4, flat = false }) { this.fallers = { m, count, scale, kinds, from, flat }; }

  // generator, so that baking can be spread over many frames
  *finish() {
    if (this.fallers) {
      const { m, count, kinds } = this.fallers;
      const f = { ...m, list: [], ao: false, shadow: false, share: m.list.length ? m : undefined, fall: true };
      this.fallers.first = this.bones.length;
      for (let i = 0; i < count; i++) {
        const bone = this.bones.push({ kind: 'fall', i, seed: this.rnd() * 100, pos: [0, 0, 0], rot: ID, scale: 0 }) - 1;
        this.put(f, { bone, kind: i % kinds, open: this.rnd.range(0.5, 1), from: -2, to: -1, curl: this.rnd.sym(0.5), tint: this.rnd() });
      }
      this.meshes.push(f);
    }
    for (const m of this.meshes) {
      if (!m.share) yield* bake(m);
      m.inst = new Float32Array(m.list.flat());
      m.count = m.list.length;
      yield;
    }
    for (const m of this.meshes) if (m.share) { m.data = m.share.data; m.texW = m.share.texW; m.texH = m.share.texH; }
    [this.stemData, this.farData] = [this.stems, this.farStems].map((list) => { const s = new Float32Array(list.length * STEM); list.forEach((t, i) => {
      s.set([...t.p.flat(), t.r, t.r1, t.grow[0], t.grow[1], ...linear(t.color), t.b0, ...linear(t.tip), t.b1], i * STEM);
    }); return s; });
    this.boneData = new Float32Array(this.bones.length * 8);
    this.tris = this.meshes.reduce((n, m) => n + (m.index.length / 3) * m.count, 0) + this.stems.length * 288 + this.farStems.length * 48;
    return this;
  }

  // pose every bone for timeline position T (0..1 grow, 1..2 bloom, 2..3 idle)
  pose(T, time, { frame, still = false, wind = 1 } = {}) {
    const out = this.boneData, w = (still ? 0.0001 : 1) * wind;
    const calm = smooth(0.2, 1.2, T);
    this.bones.forEach((b, i) => {
      let { pos, rot, scale } = b;
      if (b.kind === 'sway') {
        const s = b.seed, g = calm * w * b.sway;
        const gust = 0.6 + 0.4 * Math.sin(time * 0.31 + pos[0] * 0.8);
        const dx = (Math.sin(time * 0.83 + pos[0] * 1.1 + s * 0.05) + 0.45 * Math.sin(time * 1.71 + s)) * 0.022 * g * gust;
        const dz = (Math.sin(time * 0.67 + s) + 0.4 * Math.sin(time * 1.37 + s * 2)) * 0.014 * g;
        b.off = [dx, -Math.abs(dx) * 0.12, dz];
        // the tip leans about the head, so the stem bends instead of sliding
        rot = [dz * 1.2, 0, -dx * 1.2, 1];
        const l = Math.hypot(...rot); rot = rot.map((x) => x / l);
        // rotate around the head position: p' = R (p - c) + c + off
        pos = add(sub(pos, qRot(rot, pos)), b.off);
        b.q = rot; b.t = pos;
      } else if (b.kind === 'head') {
        const g = smooth(b.grow[0], b.grow[1], T), sb = this.bones[b.swayBone];
        const t = Math.max(0.02, g);
        const mv = (p) => add(qRot(sb.q, p), sb.t);
        const pp = [b.p[0], b.p[1], mv(b.p[2]), mv(b.p[3])];
        pos = bezier(pp, t);
        const d = bezierDir(pp, t), s = b.seed;
        // the head follows a little later than its stem
        const lag = 0.05 * calm * w;
        const dir = norm([d[0] + lag * Math.sin(time * 0.83 + b.p[3][0] * 1.1 - 0.9 + s * 0.05), d[1], d[2] + lag * 0.7 * Math.sin(time * 0.67 + s - 0.8)]);
        rot = qUp(dir, b.spin);
        const up = smooth(b.bud[0], b.bud[1], T), full = smooth(1, 1.75, T);
        scale = b.size * mix(b.budSize * up, 1, full) * (still ? 1 : 1 + 0.006 * Math.sin(time * 1.1 + s));
      } else if (b.kind === 'fall' && frame) {
        const f = this.fallers, r = f.flat ? (k) => hash(b.i + 1, k * 7 + 2) : (k) => { const x = Math.sin(b.i * 91.7 + k * 47.3) * 9341.7; return x - Math.floor(x); };
        const speed = mix(0.1, 0.2, r(1)), span = frame.h;
        const y = frame.y + span / 2 - ((r(2) * span + time * speed) % span);
        let z = mix(-1.6, 1.3, r(3));
        // keep the middle free: petals drift down beside the bouquet, or behind it
        let x = (r(4) * 2 - 1) * frame.w * 0.46;
        if (Math.abs(x) < frame.w * 0.2) x += Math.sign(x || 1) * frame.w * 0.12;
        if (Math.abs(x) < frame.w * 0.36) z = -1.1 - 0.5 * r(3);
        pos = [x + 0.12 * Math.sin(time * 0.5 + b.i * 2.1), y, z];
        const a = time * mix(0.35, 0.9, r(5)) + b.i, c = time * mix(0.2, 0.6, r(6)) + b.i * 1.7;
        rot = qMul([Math.sin(a / 2), 0, 0, Math.cos(a / 2)], [0, Math.sin(c / 2) * 0.6, Math.sin(c / 2) * 0.8, Math.cos(c / 2)]);
        if (f.flat) { // snowflakes: everywhere, slowly turning, facing the viewer
          x = (r(4) * 2 - 1) * frame.w * 0.5; z = Math.abs(x) < frame.w * 0.3 && r(3) > 0.12 ? -1.2 - r(8) : mix(-1.8, 1.4, r(3));
          pos = [x + 0.1 * Math.sin(time * 0.4 + b.i * 2.1), y, z];
          rot = qMul([Math.sin(c * 0.5) * 0.35, Math.cos(a * 0.4) * 0.35, 0, 0.87], [0, 0, Math.sin(a * 0.3), Math.cos(a * 0.3)]);
          const l = Math.hypot(...rot); rot = rot.map((v) => v / l);
        }
        // they shrink away before they reach the wordmark, the title or the selector
        const h = (y - frame.y) / frame.h + 0.5, w = pos[0] / frame.w + 0.5;
        const free = smooth(0.03, 0.14, h) * smooth(0.98, 0.88, h) * smooth(0, 0.05, w) * smooth(1, 0.95, w);
        const title = frame.wide ? smooth(0.2, 0.32, max(h, w - 0.16)) * smooth(0.12, 0.2, max(1 - h, w)) : 1;
        scale = f.scale * mix(0.7, 1.15, r(7)) * smooth(f.from, f.from + 0.4, T) * free * title;
      }
      out.set([...rot, ...pos, scale], i * 8);
    });
    return out;
  }

  // every n-th vertex in full bloom, used to frame the camera
  *points() {
    if (this.text) yield* this.text.points;
    this.pose(2.6, 0, { still: true });
    const B = this.boneData, bone = (i, p) => add(mul(qRot([B[i * 8], B[i * 8 + 1], B[i * 8 + 2], B[i * 8 + 3]], p), B[i * 8 + 7]), [B[i * 8 + 4], B[i * 8 + 5], B[i * 8 + 6]]);
    for (const m of this.meshes) {
      if (m.fall || m.water || !m.frame || m.list.length > 1200 || (m.list.length > 500 && !m.shadow)) continue; // swarms of tiny parts sit inside the flower
      const f = new Float32Array(m.data.buffer), n = m.nu * m.nv, su = Math.max(1, (m.nu / 5) | 0), sv = Math.max(1, (m.nv / 4) | 0);
      for (const I of m.list) {
        const k = I[11], base = (k * m.keys + Math.round(I[10] * (m.keys - 1))) * n;
        for (let i = m.nu - 1; i >= 0; i -= su) for (let j = 0; j < m.nv; j += sv) {
          const o = (base + i * m.nv + j) * 4;
          yield bone(I[15], add(qRot(I.slice(0, 4), mul([f[o], f[o + 1], f[o + 2] * I[13]], I[7])), I.slice(4, 7)));
        }
      }
    }
    for (const s of this.stems) for (const t of [s.seen || 0, 0.5, 1]) yield bone(s.b0, bezier(s.p, t));
  }
}
