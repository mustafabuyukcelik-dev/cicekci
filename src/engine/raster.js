// CPU rasteriser: projects the point cloud into a grid of character cells.
// Output is an RGBA byte buffer (one texel per cell) for the GPU compositor.
import { K, clamp } from './kit.js';

// sine lookup table: the hot loop calls it three times per point
const LUT = new Float32Array(4096);
for (let i = 0; i < 4096; i++) LUT[i] = Math.sin((i / 4096) * Math.PI * 2);
const fsin = (x) => LUT[((x * 651.8986) | 0) & 4095];
const fcos = (x) => LUT[((x * 651.8986 + 1024) | 0) & 4095];

export class Raster {
  constructor() {
    this.cols = 0;
    this.rows = 0;
  }

  resize(cols, rows) {
    if (cols === this.cols && rows === this.rows) return;
    this.cols = cols;
    this.rows = rows;
    this.zbuf = new Float32Array(cols * rows);
    this.data = new Uint8Array(cols * rows * 4);
    this.occupied = new Int32Array(cols * rows);
  }

  // cam: { cx, cy, S (cells per world unit), D (camera distance), camY, yaw, pitch }
  // st:  { T (timeline), time (s), fade, light:[x,y,z], pulse }
  draw(cloud, cam, st, extras) {
    const { cols, rows, zbuf, data } = this;
    zbuf.fill(1e9);
    data.fill(0);
    const { P, N, C, T, S, M, count } = cloud;
    const { cx, cy, S: sc, D, camY } = cam;
    const cy0 = Math.cos(cam.yaw), sy0 = Math.sin(cam.yaw);
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    let [lx, ly, lz] = st.light;
    const ll = Math.hypot(lx, ly, lz);
    lx /= ll; ly /= ll; lz /= ll;
    // half vector with view (0,0,1)
    let hx = lx, hy = ly, hz = lz + 1;
    const hl = Math.hypot(hx, hy, hz);
    hx /= hl; hy /= hl; hz /= hl;
    const time = st.time, TT = st.T, fade = st.fade;
    const idle = clamp((TT - 1.9) / 0.6);
    const pulse = st.pulse || 0;
    const mats = cloud.mats;
    let occ = 0;
    const occupied = this.occupied;

    for (let i = 0; i < count; i++) {
      const birth = T[i * 3];
      if (TT < birth) continue;
      // keyframe blend
      const o0 = T[i * 3 + 1], o1 = T[i * 3 + 2];
      let s = (TT - o0) / (o1 - o0);
      s = s < 0 ? 0 : s > 1 ? 1 : s;
      s = s * s * (3 - 2 * s);
      const w = S[i * 2], ph = S[i * 2 + 1];
      if (idle > 0 && w > 0) s -= idle * 0.07 * (0.5 + 0.5 * fsin(time * 1.1 + ph)) * s;
      let f = s * (K - 1);
      let k0 = f | 0;
      if (k0 > K - 2) k0 = K - 2;
      const t = f - k0;
      const b0 = i * K * 3 + k0 * 3, b1 = b0 + 3;
      let x = P[b0] + (P[b1] - P[b0]) * t;
      let y = P[b0 + 1] + (P[b1 + 1] - P[b0 + 1]) * t;
      let z = P[b0 + 2] + (P[b1 + 2] - P[b0 + 2]) * t;
      let nx = N[b0] + (N[b1] - N[b0]) * t;
      let ny = N[b0 + 1] + (N[b1 + 1] - N[b0 + 1]) * t;
      let nz = N[b0 + 2] + (N[b1 + 2] - N[b0 + 2]) * t;
      const mm = M[i];
      const fixed = mm & 256;
      if (!fixed) {
        // gentle sway + breathing
        if (w > 0) {
          const a = w * 0.035;
          x += a * fsin(time * 0.9 + ph);
          z += a * 0.6 * fcos(time * 0.7 + ph * 1.3);
        }
        if (pulse) {
          const k = 1 + pulse;
          x *= k; y = (y - 0.1) * k + 0.1; z *= k;
        }
        // yaw
        const rx = x * cy0 + z * sy0, rz = -x * sy0 + z * cy0;
        x = rx; z = rz;
        const rnx = nx * cy0 + nz * sy0, rnz = -nx * sy0 + nz * cy0;
        nx = rnx; nz = rnz;
      }
      // pitch (camera looks slightly down)
      const yy = y - camY;
      const py = yy * cp - z * sp, pz = yy * sp + z * cp;
      const qny = ny * cp - nz * sp, qnz = ny * sp + nz * cp;
      const zc = D - pz;
      if (zc < 0.1) continue;
      const k = (sc * D) / zc;
      const col = (cx + x * k) | 0;
      const row = (cy - py * k) | 0;
      if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
      const idx = row * cols + col;
      if (zc >= zbuf[idx]) continue;
      if (zbuf[idx] === 1e9) occupied[occ++] = idx;
      zbuf[idx] = zc;
      // ---- lighting ----
      let l = Math.sqrt(nx * nx + qny * qny + qnz * qnz) || 1;
      let ux = nx / l, uy = qny / l, uz = qnz / l;
      if (uz < 0) { ux = -ux; uy = -uy; uz = -uz; } // two-sided
      const mat = mats[mm & 255];
      const ndl = ux * lx + uy * ly + uz * lz;
      const diff = Math.max(0, ndl * (1 - mat.wrap) + mat.wrap);
      const ndh = Math.max(0, ux * hx + uy * hy + uz * hz);
      const spec = mat.spec > 0 ? mat.spec * Math.pow(ndh, mat.shin) : 0;
      const rim = mat.rim * (1 - uz) * (1 - uz);
      let r = C[i * 3], g = C[i * 3 + 1], bl = C[i * 3 + 2];
      if (mat.iri) {
        // thin-film shimmer: hue rotates with viewing angle
        const h = uz * 5 + x * 3 + time * 0.3;
        r += mat.iri * (0.5 + 0.5 * Math.cos(h)) * 0.6;
        g += mat.iri * (0.5 + 0.5 * Math.cos(h + 2.1)) * 0.5;
        bl += mat.iri * (0.5 + 0.5 * Math.cos(h + 4.2)) * 0.7;
      }
      const lit = 0.22 + diff * 0.95 + mat.emit;
      const depth = clamp(1.25 - (zc - D) * 0.35, 0.55, 1.25);
      // freshly born points flash white like a pen tip
      const age = TT - birth;
      const flash = age < 0.12 ? (0.12 - age) * 9 : 0;
      const m = lit * depth * fade;
      r = (r * m + (spec + rim * r + flash) * fade);
      g = (g * m + (spec + rim * g + flash) * fade);
      bl = (bl * m + (spec + rim * bl + flash) * fade);
      const o = idx * 4;
      data[o] = r > 2 ? 255 : r * 127.5;
      data[o + 1] = g > 2 ? 255 : g * 127.5;
      data[o + 2] = bl > 2 ? 255 : bl * 127.5;
      data[o + 3] = 255;
    }

    if (extras) extras(this, cam);

    // close one-cell holes so surfaces read as solid
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const i = r * cols + c, o = i * 4;
        if (data[o + 3]) continue;
        const L = o - 4, R = o + 4, U = o - cols * 4, Dn = o + cols * 4;
        let src = -1;
        if (data[L + 3] && data[R + 3]) src = zbuf[i - 1] < zbuf[i + 1] ? L : R;
        else if (data[U + 3] && data[Dn + 3]) src = U;
        if (src >= 0) {
          data[o] = data[src] * 0.92; data[o + 1] = data[src + 1] * 0.92; data[o + 2] = data[src + 2] * 0.92;
          data[o + 3] = 254;
        }
      }
    }
    this.occ = occ;
    return occ;
  }

  // used by particle effects: write a cell if nearer than what's there
  plot(col, row, zc, r, g, b) {
    col |= 0; row |= 0;
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    const idx = row * this.cols + col;
    if (zc >= this.zbuf[idx]) return;
    this.zbuf[idx] = zc;
    const o = idx * 4, d = this.data;
    d[o] = r > 2 ? 255 : r * 127.5;
    d[o + 1] = g > 2 ? 255 : g * 127.5;
    d[o + 2] = b > 2 ? 255 : b * 127.5;
    d[o + 3] = 255;
  }
}
