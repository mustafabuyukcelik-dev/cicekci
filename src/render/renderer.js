// WebGL2 renderer: soft shadow map -> HDR scene (MSAA) -> bloom -> film grade -> character cells.
import * as G from './glsl.js';
import { INST, STEM } from './scene.js';
import { qRot, norm, cross, dot, linear, rng, sub, mul, add } from './math.js';

const lin = (c) => (typeof c === 'string' ? linear(c) : c);

// column-major matrices
const mat = (x, y, z, e, sx, sy, sz, ox = 0, oy = 0, oz = 0) => new Float32Array([
  x[0] * sx, y[0] * sy, z[0] * sz, 0, x[1] * sx, y[1] * sy, z[1] * sz, 0, x[2] * sx, y[2] * sy, z[2] * sz, 0,
  -dot(x, e) * sx + ox, -dot(y, e) * sy + oy, -dot(z, e) * sz + oz, 1]);
function ortho(dir, c, r) { // looks along -dir at a sphere
  const z = norm(dir), x = norm(cross(Math.abs(z[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], z)), y = cross(z, x);
  return mat(x, y, z, c, 1 / r, 1 / r, -1 / r);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.init();
  }

  init() {
    const gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 yok');
    this.gl = gl;
    this.float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.hdr = this.float ? gl.RGBA16F : gl.RGBA8;
    this.maxSamples = Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, this.hdr, gl.SAMPLES) || [0]));
    this.empty = gl.createVertexArray();
    this.cache = new Map();
    this.q = { scale: 1, msaa: 4, shadow: 2048, taps: 12, soft: true };
    this.size = null;
    this.targets = {};
    this.boneTex = this.tex(gl.NEAREST);
    this.sampCmp = gl.createSampler(); this.sampRaw = gl.createSampler();
    for (const [s, f] of [[this.sampCmp, gl.LINEAR], [this.sampRaw, gl.NEAREST]]) {
      gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f);
      gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.samplerParameteri(this.sampCmp, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.samplerParameteri(this.sampCmp, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    // shared stem meshes: a cap ring and `rings` more; a coarse one serves the blurred distance
    const tube = (rings, n) => {
      const uv = [], ix = [];
      for (let i = 0; i <= rings; i++) for (let j = 0; j < n; j++) uv.push(i ? 1 / 18 + ((17 / 18) * (i - 1)) / (rings - 1) : 0, (j / (n - 1)) * 2 - 1);
      for (let i = 0; i < rings; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, b, a + 1, a + 1, b, b + 1); }
      return [this.buffer(new Float32Array(uv)), this.buffer(new Uint16Array(ix), gl.ELEMENT_ARRAY_BUFFER), ix.length];
    };
    [this.stemUV, this.stemIX, this.stemN] = tube(18, 9); this.farTube = tube(8, 4);
    this.sprites = gl.createBuffer();
    this.spriteVAO = gl.createVertexArray();
    gl.bindVertexArray(this.spriteVAO); gl.bindBuffer(gl.ARRAY_BUFFER, this.sprites);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    gl.bindVertexArray(null);
    this.wordBuf = gl.createBuffer(); this.wordVAO = gl.createVertexArray();
    gl.bindVertexArray(this.wordVAO); gl.bindBuffer(gl.ARRAY_BUFFER, this.wordBuf);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    gl.bindVertexArray(null);
    this.post = {};
    for (const [k, vs, fs] of [['copy', G.VS_FULL, G.FS_COPY], ['far', G.VS_FULL, G.FS_FAR], ['down', G.VS_FULL, G.FS_DOWN], ['up', G.VS_FULL, G.FS_UP], ['grade', G.VS_FULL, G.FS_GRADE],
      ['cell', G.VS_FULL, G.FS_CELL], ['mark', G.VS_FULL, G.FS_MARK], ['sprite', G.VS_SPRITE, G.FS_SPRITE], ['point', G.VS_POINT, G.FS_SPRITE], ['word', G.VS_WORD, G.FS_WORD]]) this.post[k] = this.program(vs, fs);
  }

  buffer(data, target = this.gl.ARRAY_BUFFER) {
    const b = this.gl.createBuffer();
    this.gl.bindVertexArray(null);
    this.gl.bindBuffer(target, b); this.gl.bufferData(target, data, this.gl.STATIC_DRAW);
    return b;
  }
  tex(f = this.gl.LINEAR) {
    const gl = this.gl, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  bind(unit, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }

  // programs compile in the background where the browser can; ready(p) tells when
  program(vs, fs) {
    const id = vs + fs;
    if (this.cache.has(id)) return this.cache.get(id);
    const gl = this.gl, p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s;
    });
    gl.linkProgram(p);
    const P = { p, sh, u: null, fs };
    this.cache.set(id, P);
    return P;
  }
  ready(P) { return P.u || !this.par || this.gl.getProgramParameter(P.p, this.par.COMPLETION_STATUS_KHR); }
  use(P) {
    const gl = this.gl;
    if (!P.u) {
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error((gl.getProgramInfoLog(P.p) || '') + P.sh.map((s) => gl.getShaderInfoLog(s)).join('\n'));
      P.u = {};
      const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i); P.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(P.p, a.name), a.type]; }
    }
    gl.useProgram(P.p);
    return P;
  }
  set(P, vals) {
    const gl = this.gl;
    for (const k in vals) {
      const u = P.u[k]; if (!u) continue;
      const v = vals[k], [l, t] = u;
      if (t === gl.FLOAT) gl.uniform1f(l, v);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v);
      else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v);
      else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v);
      else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v);
      else if (t === gl.INT_VEC3) gl.uniform3iv(l, v);
      else if (t === gl.INT_VEC4) gl.uniform4iv(l, v);
      else gl.uniform1i(l, v);
    }
  }

  // ---------------- sizes ----------------
  resize(w, h, dpr, cellCss, renderDpr) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    if (this.canvas.width !== W) this.canvas.width = W;
    if (this.canvas.height !== H) this.canvas.height = H;
    this.cell = Math.max(2, Math.round(cellCss * dpr));
    this.cols = Math.ceil(W / this.cell); this.rows = Math.ceil(H / this.cell);
    // the scene covers whole cells, so a cell always sees the same patch
    this.full = [this.cols * this.cell, this.rows * this.cell];
    this.renderK = Math.min(1, renderDpr / dpr);
    this.dpr = dpr;
    this.alloc();
  }
  target(name, w, h, fmt, { filter, samples = 0, depth = false, colors = 1 } = {}) {
    const gl = this.gl, old = this.targets[name];
    if (old) { old.tex.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(old.fb); old.rb.forEach((r) => gl.deleteRenderbuffer(r)); }
    const T = { w, h, fb: gl.createFramebuffer(), tex: [], rb: [] };
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb);
    for (let i = 0; i < colors; i++) {
      if (samples) {
        const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, r); T.rb.push(r);
      } else {
        const t = this.tex(filter); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); T.tex.push(t);
      }
    }
    if (depth) {
      const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); T.rb.push(r);
    }
    if (colors > 1) gl.drawBuffers([...Array(colors)].map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    this.targets[name] = T;
    return T;
  }
  depthTarget(name, n) {
    const gl = this.gl, old = this.targets[name];
    if (old && old.w === n) return old;
    if (old) { old.tex.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(old.fb); }
    const t = this.tex(gl.NEAREST), fb = gl.createFramebuffer();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    return (this.targets[name] = { w: n, h: n, fb, tex: [t], rb: [] });
  }
  alloc() {
    const gl = this.gl, k = this.renderK * this.q.scale;
    const w = Math.max(4, Math.round(this.full[0] * k)), h = Math.max(4, Math.round(this.full[1] * k));
    const key = [w, h, this.q.msaa, this.cols, this.rows].join();
    if (key === this.size) return;
    this.size = key;
    const ms = Math.min(this.q.msaa, this.maxSamples);
    this.target('scene', w, h, this.hdr, { samples: ms, depth: true });
    if (ms) this.target('flat', w, h, this.hdr);
    this.target('back', Math.ceil(w / 3), Math.ceil(h / 3), this.hdr);
    this.mirrorSize = [w >> 1, h >> 1];
    if (this.targets.far) this.target('far', ...this.mirrorSize, this.hdr, { depth: true });
    if (this.targets.mirror) this.target('mirror', ...this.mirrorSize, this.hdr, { depth: true });
    this.levels = [];
    for (let i = 1, a = w, b = h; i <= 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.levels.push(this.target('b' + i, a, b, this.hdr)); }
    this.target('graded', w, h, gl.RGBA8);
    this.target('cells', this.cols, this.rows, gl.RGBA8, { filter: gl.NEAREST, colors: 2 });
    this.target('prev', this.cols, this.rows, gl.RGBA8, { filter: gl.NEAREST });
    this.to(this.targets.prev); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  to(T) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.fb : null); if (T) gl.viewport(0, 0, T.w, T.h); else gl.viewport(0, 0, this.canvas.width, this.canvas.height); }

  // ---------------- scene upload (one mesh per step, so it can be spread out) ----------------
  material(mod, name, stem) {
    const q = this.q, skin = mod.skins?.[name] ?? this.library[name], def = stem ? '#define STEM\n' : '';
    if (!skin) throw new Error('skin yok: ' + name);
    const d = `${def}${mod.meta.mirror !== undefined ? '#define CLIP\n' : ''}#define TAPS ${q.taps}\n${q.soft ? '#define SOFT\n' : ''}${/float relief\s*\(/.test(skin) ? '#define RELIEF\n' : ''}`;
    return this.program(G.VS_MAIN(def), G.FS_MAIN(d, skin.replace(/void skin\s*\(/, `void skin_${name}(`), name));
  }
  // everything a flower needs from the shader compiler, one program at a time
  *warm(mod) {
    for (const name of new Set([...Object.keys(mod.skins), 'stem'])) yield this.material(mod, name, name === 'stem');
    yield this.program(G.VS_FULL, G.FS_BACK(mod.backdrop));
  }

  *upload(scene, mod) {
    const gl = this.gl, U = { groups: [], scene, mod, own: [] };
    let at = 0;
    const defs = (m) => (m.stem ? '#define STEM\n' : '');
    const inst = (vao, buf, n) => {
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (let i = 0; i < n / 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, n * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
      gl.bindVertexArray(null);
    };
    const make = (m, uvBuf, ixBuf, instData, n) => {
      const vao = gl.createVertexArray(), ib = this.buffer(instData);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ixBuf);
      inst(vao, ib, n);
      const verts = m.stem ? 19 * 9 : m.nu * m.nv;
      const g = { m, vao, ib, n: m.far && m.stem ? this.farTube[2] : m.stem ? this.stemN : m.index.length, count: m.count, verts, aoAt: at, vt: null, mesh: [verts, m.keys || 1, m.texW || 1, 0] };
      if (m.ao !== false) at += verts * m.count;
      g.depth = this.program(G.VS_DEPTH(defs(m)), G.FS_DEPTH);
      g.bakeP = this.program(G.VS_BAKE(defs(m)), G.FS_BAKE);
      g.main = () => this.material(mod, m.skin, m.stem);
      g.main();
      U.groups.push(g); U.own.push([vao, ib]);
      return g;
    };
    const shared = new Map();
    for (const m of scene.meshes) {
      if (!m.count) continue;
      const uv = this.buffer(m.uv), ix = this.buffer(m.index, gl.ELEMENT_ARRAY_BUFFER), g = make(m, uv, ix, m.inst, INST);
      U.own.push([null, uv], [null, ix]);
      if (m.share) g.vt = shared.get(m.share);
      else {
        g.vt = this.tex(gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, m.texW, m.texH, 0, gl.RGBA_INTEGER, gl.UNSIGNED_INT, m.data);
        shared.set(m, g.vt); U.own.push([null, null, g.vt]);
      }
      // hand the driver one material at a time: several at once make the picture stall
      while (this.bakeStep < 16 && !this.ready(g.main())) yield 'wait';
      yield 'wait';
    }
    const calm = function* (r, P) { while (r.bakeStep < 16 && !r.ready(P)) yield 'wait'; yield 'wait'; };
    if (scene.stems.length) yield* calm(this, make({ stem: true, count: scene.stems.length, skin: 'stem' }, this.stemUV, this.stemIX, scene.stemData, STEM).main());
    if (scene.farStems.length) make({ stem: true, far: true, shadow: false, ao: false, count: scene.farStems.length, skin: 'stem' }, this.farTube[0], this.farTube[1], scene.farData, STEM);
    yield* calm(this, (U.back = this.program(G.VS_FULL, G.FS_BACK(mod.backdrop))));
    if (scene.text) { // the sheet with all the words
      U.sheet = this.tex(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, scene.text.canvas); gl.generateMipmap(gl.TEXTURE_2D);
      U.own.push([null, null, U.sheet]); scene.text.canvas = null; yield 'wait';
    }
    // bounds in full bloom
    let lo = [99, 99, 99], hi = [-99, -99, -99];
    U.points = [];
    for (const p of scene.points()) if (U.points.push(p) % 500 === 0) yield;
    for (const p of U.points) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p[c]); hi[c] = Math.max(hi[c], p[c]); }
    U.center = mul(add(lo, hi), 0.5); U.radius = Math.max(...U.points.map((p) => Math.hypot(...sub(p, U.center)))) * 1.04;
    U.aoSize = [1024, Math.max(1, Math.ceil(at / 1024))];
    yield;
    // the outermost points are enough to frame the camera
    U.hull = [];
    for (let i = 0; i < 90; i++) {
      const y = 1 - (2 * (i + 0.5)) / 90, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [r * Math.cos(a), y, r * Math.sin(a)];
      let best = -99, q = null;
      for (const p of U.points) { const s = dot(p, d); if (s > best) { best = s; q = p; } }
      U.hull.push(q);
      if (i % 15 === 14) yield;
    }
    // let the driver finish compiling before the first draw needs the programs
    const progs = [U.back, ...Object.values(this.post), ...U.groups.flatMap((g) => [g.depth, g.bakeP, g.main()])];
    while (!progs.every((p) => this.ready(p))) yield 'wait';
    for (const p of progs) { this.use(p); yield; }
    if (U.groups.length) yield* this.bake(U);
    // one invisible draw per material, so the driver builds its pipelines now and not in the first visible frame
    for (const g of U.groups) {
      const sh = this.depthTarget('shadow', this.q.shadow); // asked for every time: its size may change between two steps
      this.bones(scene.boneData); this.to(this.targets.scene); gl.viewport(0, 0, 1, 1); gl.enable(gl.DEPTH_TEST);
      this.bind(2, sh.tex[0]); gl.bindSampler(2, this.sampCmp); this.bind(4, sh.tex[0]); gl.bindSampler(4, this.sampRaw); if (U.ao) this.bind(5, U.ao);
      this.drawGroup({ ...g, count: 1 }, this.use(g.main()), { uShadow: 2, uShadowZ: 4, uAO: 5, uT: 2.5 });
      gl.bindSampler(2, null); gl.bindSampler(4, null);
      yield 'wait';
    }
    U.ready = () => this.ready(U.back) && U.groups.every((g) => this.ready(g.main()));
    return U;
  }
  dispose(U) {
    const gl = this.gl;
    if (!U) return;
    for (const [v, b, t] of U.own) { if (v) gl.deleteVertexArray(v); if (b) gl.deleteBuffer(b); if (t) gl.deleteTexture(t); }
    if (U.ao) gl.deleteTexture(U.ao);
  }

  bones(data) {
    const gl = this.gl, n = data.length / 4, h = Math.ceil(n / 1024), w = 1024;
    if (!this.boneBuf || this.boneBuf.length < w * h * 4) this.boneBuf = new Float32Array(w * h * 4);
    this.boneBuf.set(data);
    this.bind(15, this.boneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, this.boneBuf);
  }
  drawGroup(g, P, extra) {
    const gl = this.gl;
    this.bind(0, this.boneTex); if (g.vt) this.bind(1, g.vt);
    this.set(P, { uBones: 0, uVerts: 1, uMesh: g.mesh, ...extra });
    gl.bindVertexArray(g.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, g.count);
  }
  depthPass(U, T, vp, time) {
    const gl = this.gl;
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const g of U.groups) if (g.m.shadow !== false && !g.m.water) this.drawGroup(g, this.use(g.depth), { uVP: vp, uT: T, uTime: time });
  }

  // ambient light: look at the bloomed flower from many directions and add up what each vertex can see
  *bake(U) {
    const gl = this.gl;
    if (!this.float) return;
    const ao = this.tex(gl.NEAREST), [w, h] = U.aoSize, fb = gl.createFramebuffer(), N = 64, size = 512;
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ao, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const D = this.depthTarget('ao', size);
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const dir = [r * Math.cos(a), y, r * Math.sin(a)], vp = ortho(dir, U.center, U.radius);
      this.bones(U.scene.pose(2.5, 0, { still: true }));
      this.to(D);
      this.depthPass(U, 2.5, vp, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      this.bind(2, D.tex[0]); gl.bindSampler(2, this.sampCmp);
      for (const g of U.groups) if (g.m.ao !== false) {
        const P = this.use(g.bakeP);
        this.bind(0, this.boneTex); if (g.vt) this.bind(1, g.vt);
        this.set(P, { uBones: 0, uVerts: 1, uMesh: g.mesh, uVP: vp, uT: 2.5, uTime: 0, uAoAt: [g.aoAt, g.verts, 1], uAoSize: [w, h], uDir: dir, uBias: U.radius * 0.005, uDepth: 2, uShare: 4 / N });
        gl.bindVertexArray(g.vao);
        gl.drawArraysInstanced(gl.POINTS, 0, g.verts, g.count);
      }
      gl.bindSampler(2, null); gl.disable(gl.BLEND);
      // cheap for the script but not for the GPU: only a few directions per frame
      yield (i + 1) % (this.bakeStep || 4) ? undefined : 'wait';
    }
    gl.deleteFramebuffer(fb);
    U.ao = ao;
  }

  // fit the whole flower into a rectangle of the canvas (fractions, y down), for the full camera drift
  frame(U, rect, yaw, pitch) {
    const [x0, y0, x1, y1] = rect, W = this.canvas.width, H = this.canvas.height;
    const rw = (x1 - x0) * W, rh = (y1 - y0) * H, asp = rw / rh, F = 4.2;
    const views = [-yaw, 0, yaw].map((a) => this.basis(a, pitch));
    let cy = U.center[1], cx = 0, D = 12;
    for (let k = 0; k < 24; k++) {
      let l = 9, r = -9, t = -9, b = 9;
      for (const v of views) for (const p of U.hull) {
        const q = sub(p, [0, cy, 0]), z = D - dot(q, v.z), X = (F * dot(q, v.x)) / z, Y = (F * dot(q, v.y)) / z;
        if (X < l) l = X; if (X > r) r = X; if (Y < b) b = Y; if (Y > t) t = Y;
      }
      cx = (l + r) / 2 / 1; cy += (((t + b) / 2) * D) / F * 0.8;
      const need = Math.max((t - b) / 2, (r - l) / 2 / asp);
      D *= 1 + (need - 1) * 0.9;
    }
    const half = D / F; // world half-height of the rectangle at the flower
    return { D, F, cy, ox: ((x0 + x1) * W) / W - 1 - (cx * rh) / W, oy: 1 - (y0 + y1), kx: rh / W, ky: rh / H, half, mid: [(x0 + x1) / 2, 1 - (y0 + y1) / 2], ph: rh / 2 };
  }
  basis(yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return { z: [sy * cp, sp, cy * cp], x: [cy, 0, -sy], y: [-sy * sp, cp, -cy * sp] };
  }
  camera(f, yaw, pitch, zoom = 1) {
    const { x, y, z } = this.basis(yaw, pitch), D = f.D * zoom, eye = add([0, f.cy, 0], mul(z, D)), n = 0.5, fa = D + 14;
    // perspective with an off-centre picture
    const sx = f.F * f.kx, sy = f.F * f.ky, A = -(fa + n) / (fa - n), B = (-2 * fa * n) / (fa - n);
    const v = [x, y, z], o = new Float32Array(16);
    for (let c = 0; c < 3; c++) {
      const X = v[0][c], Y = v[1][c], Z = v[2][c];
      o[c * 4] = sx * X - f.ox * Z; o[c * 4 + 1] = sy * Y - f.oy * Z; o[c * 4 + 2] = A * Z; o[c * 4 + 3] = -Z;
    }
    const ex = -dot(x, eye), ey = -dot(y, eye), ez = -dot(z, eye);
    o[12] = sx * ex - f.ox * ez; o[13] = sy * ey - f.oy * ez; o[14] = A * ez + B; o[15] = -ez;
    return { vp: o, eye, x, y, z };
  }
  project(vp, p) {
    const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
    return [(vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w, (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w, w];
  }

  // instances of a see-through mesh have to be drawn from far to near
  sort(g, B, cam) {
    const { inst, lo, hi, count } = g.m, c = mul(add(lo, hi), 0.5), n = INST, gl = this.gl, order = [];
    for (let i = 0; i < count; i++) {
      const I = inst.subarray(i * n, i * n + n), b = I[15] * 8, q = [B[b], B[b + 1], B[b + 2], B[b + 3]];
      const p = add(mul(qRot(q, add(qRot(I, mul(c, I[7])), [I[4], I[5], I[6]])), B[b + 7]), [B[b + 4], B[b + 5], B[b + 6]]);
      order.push([dot(p, cam.z), I]);
    }
    order.sort((a, b) => a[0] - b[0]);
    const out = (g.sorted ??= new Float32Array(inst.length));
    order.forEach(([, I], i) => out.set(I, i * n));
    gl.bindBuffer(gl.ARRAY_BUFFER, g.ib); gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW);
  }

  full3() { const gl = this.gl; gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  drawSprites(list, prog = 'sprite', extra = {}) {
    if (!list.length) return;
    const gl = this.gl, P = this.use(this.post[prog]), s = this.targets.scene;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sprites); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STREAM_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    this.set(P, { uRes: [s.w, s.h], ...extra });
    gl.bindVertexArray(this.spriteVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / 8);
    gl.disable(gl.BLEND);
  }

  // every word where the scene wants it, far ones first
  words(f) {
    const gl = this.gl, { text } = f.U.scene, list = [], { x, y, z } = f.cam;
    text.pose((w, p, size, tilt, c, a, shadow) => { const W = text.words[w]; list.push([dot(p, z), ...p, size, ...W.rect, ...c, a, tilt, shadow, W.long, 0]); }, f.T, f.time);
    list.sort((a, b) => a[0] - b[0]);
    const data = (f.U.wordData ??= new Float32Array(text.count * 16)); list.forEach((v, i) => { for (let k = 0; k < 16; k++) data[i * 16 + k] = v[k + 1]; });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.wordBuf); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, list.length * 16), gl.STREAM_DRAW);
    f.wordCount = list.length; f.axes = { uRight: x, uUp: y };
  }
  drawWords(f, crisp) {
    const gl = this.gl, P = this.use(this.post.word); this.bind(3, f.U.sheet);
    this.set(P, { uA: 3, uVP: f.cam.vp, ...f.axes, uPanel: f.panel, uCrisp: crisp ? 1 : 0, uCell: this.cell });
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.bindVertexArray(this.wordVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.wordCount); gl.disable(gl.BLEND);
  }

  // one frame. f: { U, T, time, cam, frame, look, panel, drift, motes, glints, mix, raw }
  draw(f) {
    const gl = this.gl, { U, T, time, cam, look } = f, S = this.targets.scene;
    gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
    this.bones(U.scene.boneData);
    // 1. shadow map from the key light
    const n = this.q.shadow, sh = this.depthTarget('shadow', n), key = norm(look.key);
    const R = U.radius * 1.02, lvp = ortho(key, U.center, R);
    this.to(sh); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    this.depthPass(U, T, lvp, time);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // 2. backdrop, small and soft
    const mid = f.frame.mid, fr = [mid[0], mid[1], S.w / S.h / f.frame.ky, 1 / f.frame.ky].map((x, i) => (i > 1 ? x * 2 : x));
    this.to(this.targets.back); gl.disable(gl.DEPTH_TEST);
    let P = this.use(U.back);
    this.set(P, { uFrame: fr, uTime: time, uT: T, uDrift: f.drift, uPanel: f.panel });
    this.full3();
    // 3. the scene
    const far = U.groups.filter((g) => g.m.far);
    if (far.length && !this.targets.far) this.target('far', ...this.mirrorSize, this.hdr, { depth: true });
    if (U.mod.meta.mirror !== undefined && !this.targets.mirror) this.target('mirror', ...this.mirrorSize, this.hdr, { depth: true });
    const front = () => { this.to(S); gl.clear(gl.DEPTH_BUFFER_BIT);
    P = this.use(this.post.copy); this.bind(3, this.targets.back.tex[0]); this.set(P, { uA: 3 }); this.full3();
    this.drawSprites(f.motes); };
    if (!far.length) front();
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    this.bind(2, sh.tex[0]); gl.bindSampler(2, this.sampCmp);
    this.bind(4, sh.tex[0]); gl.bindSampler(4, this.sampRaw);
    if (U.ao) this.bind(5, U.ao);
    const c = (k, d) => lin(look[k] || d), p = (k, d) => mul(c(k + 'Color', d), look[k + 'Power'] ?? 1);
    const common = {
      uVP: cam.vp, uT: T, uTime: time, uEye: cam.eye, uKey: key, uKeyCol: p('key', '#fff2e0'),
      uFill: norm(look.fill || [0.7, 0.1, 0.7]), uFillCol: p('fill', '#8fa4d8'), uRim: norm(look.rim || [0.6, 0.5, -0.7]), uRimCol: p('rim', '#ffffff'),
      uSky: mul(c('sky', '#8a90a8'), look.skyPower ?? 1), uGround: mul(c('ground', '#2a2018'), look.skyPower ?? 1), uAoPow: look.ao ?? 1.2,
      uThin: (look.thin ?? 0) * this.cell / (f.frame.F * f.frame.ph), uShadow: 2, uShadowZ: 4, uAO: 5, uMirror: 6, uPix: [1 / S.w, 1 / S.h], uClip: -99, uLightVP: lvp, uShadowP: [1 / n, R * 2.2 / n + 0.004 * R, 2.2 / n + 0.0012, look.soft ?? 0.014],
    };
    const paint = (g, more) => this.drawGroup(g, this.use(g.main()), { ...common, ...more, uAoAt: [g.aoAt, g.verts, U.ao && g.m.ao !== false ? 1 : 0] });
    const see = (more) => { // solid things first, then glass and gauze from back to front
      for (const g of U.groups) if (!g.m.glass && !g.m.far && !(more && g.m.water)) paint(g, more);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); gl.depthMask(false);
      for (const g of U.groups) if (g.m.glass && !(more && g.m.water)) {
        if (g.m.glass === 'sheet') { gl.enable(gl.CULL_FACE); for (const f of [gl.FRONT, gl.BACK]) { gl.cullFace(f); paint(g, more); } gl.disable(gl.CULL_FACE); } else if (g.m.water) paint(g, more); else {
          // pane by pane: first its depth alone, so a petal that folds over itself shows one clean surface
          this.sort(g, U.scene.boneData, cam);
          const { count } = g, gem = g.m.glass === 'gem'; g.count = 1;
          for (let i = 0; i < count; i++) {
            gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.ib);
            for (let a = 0; a < INST / 4; a++) gl.vertexAttribPointer(a + 1, 4, gl.FLOAT, false, INST * 4, i * INST * 4 + a * 16);
            if (gem) { gl.enable(gl.CULL_FACE); for (const f of [gl.FRONT, gl.BACK]) { gl.cullFace(f); paint(g, more); } gl.disable(gl.CULL_FACE); continue; } // solid glass: its far side first, then the near one
            gl.colorMask(false, false, false, false); gl.depthMask(true); paint(g, more);
            gl.colorMask(true, true, true, true); gl.depthMask(false); paint(g, more);
          }
          g.count = count;
        }
      }
      gl.disable(gl.BLEND); gl.depthMask(true);
    };
    if (far.length) { // distant flowers, blurred into the backdrop
      const F = this.targets.far, B = this.targets.back;
      this.to(F); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const g of far) paint(g);
      gl.disable(gl.DEPTH_TEST); this.to(B); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA);
      P = this.use(this.post.far); this.bind(3, F.tex[0]); this.set(P, { uA: 3, uFog: look.fog ?? 0.6, uPx: [(look.blur ?? 0.006) * S.h / S.w, look.blur ?? 0.006] }); this.full3(); gl.disable(gl.BLEND);
      front(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    }
    if (U.mod.meta.mirror !== undefined) { // what the water sees: the same scene, upside down
      const M = this.targets.mirror, y = U.mod.meta.mirror, v = cam.vp, m = v.slice();
      for (let r = 0; r < 4; r++) { m[4 + r] = -v[4 + r]; m[12 + r] = v[12 + r] + 2 * y * v[4 + r]; }
      this.to(M); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.frontFace(gl.CW);
      see({ uVP: m, uClip: y });
      gl.frontFace(gl.CCW); this.to(S); this.bind(6, M.tex[0]);
    }
    // under the code panel only the backdrop shows
    if (f.panel < 1) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, Math.ceil(f.panel * S.w), S.h); }
    see(); gl.disable(gl.SCISSOR_TEST);
    if (U.sheet) { this.words(f); this.drawWords(f); }
    gl.bindSampler(2, null); gl.bindSampler(4, null);
    gl.disable(gl.DEPTH_TEST);
    this.drawSprites(f.glints);
    let flat = S;
    if (this.targets.scene.tex.length === 0) {
      flat = this.targets.flat;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.fb);
      gl.blitFramebuffer(0, 0, S.w, S.h, 0, 0, S.w, S.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    }
    // 4. bloom
    let src = flat;
    P = this.use(this.post.down);
    this.levels.forEach((L, i) => {
      this.to(L); this.bind(3, src.tex[0]); this.set(P, { uA: 3, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : look.glowFrom ?? 0.75 }); this.full3(); src = L;
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    P = this.use(this.post.up);
    for (let i = this.levels.length - 1; i > 0; i--) { const a = this.levels[i], b = this.levels[i - 1]; this.to(b); this.bind(3, a.tex[0]); this.set(P, { uA: 3, uPx: [0.5 / a.w, 0.5 / a.h], uGain: 0.8 }); this.full3(); }
    gl.disable(gl.BLEND);
    // 5. exposure, film curve
    this.to(this.targets.graded);
    P = this.use(this.post.grade); this.bind(3, flat.tex[0]); this.bind(4, this.levels[0].tex[0]);
    this.set(P, { uA: 3, uB: 4, uExp: look.exposure ?? 1, uBloom: look.bloom ?? 0.04, uTime: time, uSat: look.saturation ?? 1.05, uFrame: fr, uPanel: f.panel });
    this.full3();
    // 6. character cells
    this.to(this.targets.cells);
    P = this.use(this.post.cell); this.bind(3, this.targets.graded.tex[0]); this.bind(4, this.targets.prev.tex[0]);
    this.set(P, { uA: 3, uPrev: 4, uGrid: [this.cols, this.rows], uMix: f.mix }); this.full3();
    if (U.sheet) { // the words themselves are laid over the finished picture at full resolution
      this.to(this.targets.graded); P = this.use(this.post.grade); this.bind(3, this.targets.back.tex[0]); this.bind(4, this.levels[0].tex[0]); this.set(P, { uA: 3, uB: 4 }); this.full3();
      this.bind(3, this.targets.graded.tex[0]);
    }
    this.to(null);
    if (f.raw) {
      P = this.use(this.post.copy); this.set(P, { uA: 3 }); this.full3();
      this.over(f, flat); return;
    }
    P = this.use(this.post.mark); this.bind(5, this.targets.cells.tex[0]); this.bind(6, this.targets.cells.tex[1]);
    this.set(P, { uA: 3, uCells: 5, uEdges: 6, uGrid: [this.cols, this.rows], uCell: this.cell, uTime: time, uScan: look.scan ?? 0, uPrint: look.print ? f.panel : 0, uFine: U.sheet ? 1 : 0, uPaper: f.paper || [0.5, 0.5, 0.44, 0.44], uStrength: (look.cells ?? 1) * (this.cell < 5 ? 0.72 : 1) });
    this.full3();
    this.over(f, flat);
  }
  over(f, flat) {
    if (f.U.sheet) {
      this.drawWords(f, true);
      const k = this.canvas.width / flat.w, g = f.glints.map((v, i) => (i % 8 === 2 ? v * k : v));
      if (g.length) { this.bind(3, flat.tex[0]); this.drawSprites(g, 'point', { uA: 3, uGain: f.mix, uRes: [this.canvas.width, this.canvas.height] }); }
    }
    this.points(f, flat);
  }
  points(f, flat) {
    if (!f.points?.length) return;
    this.bind(3, flat.tex[0]);
    this.drawSprites(f.points, 'point', { uA: 3, uGain: f.mix, uRes: [this.canvas.width, this.canvas.height] });
  }

  // remember the picture on screen; the next flower dissolves out of it cell by cell
  keep() {
    const gl = this.gl, c = this.targets.cells, p = this.targets.prev;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, c.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, p.fb);
    gl.blitFramebuffer(0, 0, c.w, c.h, 0, 0, p.w, p.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
}
