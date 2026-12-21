// WebGL2 compositor: turns the cell buffer into glowing character cells,
// with background (rays / smoke / moon / snow ground / stars), bloom,
// scanlines and film grain.

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uData, uGlow, uAtlas;
uniform vec2 uRes, uGrid;
uniform float uCell, uTime, uFade, uDot, uGlyphs;
uniform vec3 uTop, uBot, uSmokeCol;
uniform float uRays, uSmoke, uStars;
uniform vec4 uMoon;   // cx, cy, r (cells), strength
uniform vec4 uGround; // row, strength, -, -
out vec4 o;

float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5;} return s; }

vec3 background(vec2 cell){
  vec2 uv = cell / uGrid;
  vec3 c = mix(uTop, uBot, uv.y);
  if (uRays > 0.) { // light shafts from the upper left
    vec2 q = uv - vec2(-0.15, -0.2);
    float ang = atan(q.y, q.x);
    float bands = pow(0.5+0.5*sin(ang*26. + sin(ang*7.+uTime*.2)*2.), 3.);
    c += vec3(1., .72, .45) * bands * uRays * .22 * smoothstep(1.3, .1, length(q));
  }
  if (uSmoke > 0.) { // drifting glowing smoke
    vec2 q = uv*vec2(uGrid.x/uGrid.y, 1.)*3.;
    float n = fbm(q + vec2(uTime*.04, -uTime*.06) + fbm(q*1.5 - uTime*.05)*1.6);
    float wisps = smoothstep(.45, .85, n) * (.6 + .4*sin(n*18.));
    c += uSmokeCol * wisps * uSmoke;
  }
  if (uMoon.w > 0.) { // full moon: lit sphere with mottled maria
    vec2 d = (cell - uMoon.xy) / uMoon.z;
    float r2 = dot(d, d);
    if (r2 < 1.) {
      vec3 n = vec3(d, sqrt(1.-r2));
      float lit = clamp(dot(n, normalize(vec3(-.4,.35,.85))), 0., 1.)*.8 + .2;
      float m = fbm(d*3.5 + 4.) ; float cr = smoothstep(.55,.75, fbm(d*9.));
      vec3 mc = mix(vec3(.62,.54,.5), vec3(.36,.3,.3), smoothstep(.45,.7,m)) * (1.-cr*.25);
      c = mix(c, mc*lit*1.7, uMoon.w);
    } else c += vec3(.5,.42,.4) * .08 * uMoon.w * exp(-(sqrt(r2)-1.)*4.);
  }
  if (uGround.y > 0. && cell.y > uGround.x) { // snowy ground
    float d = (cell.y - uGround.x) / (uGrid.y - uGround.x + 1.);
    float wave = .5+.5*sin(cell.x*.08 + sin(cell.y*.15)*3. + d*20.);
    vec3 snow = mix(vec3(.55,.6,.78), vec3(.85,.86,.95), wave*.6 + d*.3);
    c = mix(c, snow*(0.55+0.45*smoothstep(0.,.6,d)), uGround.y*smoothstep(0., .3, d));
  }
  if (uStars > 0.) {
    float s = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    if (s > 1. - uStars*.012) c += vec3(.9,.9,1.) * (.5+.5*sin(uTime*2. + s*100.)) * .7;
  }
  return c;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 cf = px / uCell;
  vec2 cell = floor(cf);
  vec2 lc = fract(cf);
  vec4 d = texelFetch(uData, ivec2(min(cell, uGrid-1.)), 0);
  vec3 col = d.a > 0. ? d.rgb * 2. : background(cell + .5);
  float lum = dot(col, vec3(.3, .55, .15));
  float c;
  if (uDot > .5) {
    vec2 q = abs(lc - .5);
    c = (1. - smoothstep(.34, .46, max(q.x, q.y))) * 1.15;
  } else {
    float gi = clamp(floor(lum * uGlyphs * .8), 0., uGlyphs - 1.);
    float m = texture(uAtlas, vec2((gi + lc.x) / uGlyphs, lc.y)).r;
    c = 0.32 + 0.95 * m;
  }
  vec3 outc = col * c;
  // bloom from the soft (linearly filtered) copy of the cell buffer
  vec2 g = cf / uGrid; vec2 st = 1. / uGrid;
  vec3 b1 = vec3(0.), b2 = vec3(0.);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .785 + .3;
    vec2 dir = vec2(cos(a), sin(a));
    b1 += texture(uGlow, g + dir * st * 1.6).rgb;
    b2 += texture(uGlow, g + dir * st * 4.5).rgb;
  }
  vec3 bloom = (b1 * .5 + b2 * .32) / 8. * 2.;
  outc += bloom * bloom * .55 + bloom * .12;
  // scanlines, grain, vignette
  outc *= .9 + .1 * sin(gl_FragCoord.y * 3.14159 * .5);
  outc += (h21(px + fract(uTime) * 917.) - .5) * .045;
  vec2 v = gl_FragCoord.xy / uRes - .5;
  outc *= 1. - dot(v, v) * .55;
  outc = outc / (1. + outc * .18) * 1.12;
  o = vec4(outc * uFade, 1.);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

// glyphs sorted by how much ink they use, so brightness picks a glyph
function makeAtlas() {
  const chars = ".,:;'-~=+*!ixocv%#&$@8WMB0oe".split('');
  const S = 32;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const scored = chars.map((ch) => {
    g.clearRect(0, 0, S, S);
    g.fillStyle = '#fff';
    g.font = `bold ${S * 0.82}px ui-monospace, Menlo, Consolas, monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(ch, S / 2, S / 2 + 1);
    const px = g.getImageData(0, 0, S, S).data;
    let ink = 0;
    for (let i = 3; i < px.length; i += 4) ink += px[i];
    return { ch, ink };
  });
  scored.sort((a, b) => a.ink - b.ink);
  // keep 16 evenly spaced by ink
  const pick = [];
  for (let i = 0; i < 16; i++) pick.push(scored[Math.round((i / 15) * (scored.length - 1))].ch);
  const atlas = document.createElement('canvas');
  atlas.width = S * 16; atlas.height = S;
  const a = atlas.getContext('2d');
  a.fillStyle = '#000';
  a.fillRect(0, 0, atlas.width, S);
  a.fillStyle = '#fff';
  a.font = `bold ${S * 0.82}px ui-monospace, Menlo, Consolas, monospace`;
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  pick.forEach((ch, i) => a.fillText(ch, i * S + S / 2, S / 2 + 1));
  return atlas;
}

export class GPU {
  constructor(canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: !!opts.preserve });
    if (!gl) throw new Error('WebGL2 not available');
    this.gl = gl;
    this.canvas = canvas;
    const pr = gl.createProgram();
    gl.attachShader(pr, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    this.pr = pr;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(pr, i);
      this.u[info.name] = gl.getUniformLocation(pr, info.name);
    }
    this.tData = this.tex(gl.NEAREST);
    this.tGlow = this.tex(gl.LINEAR);
    this.tAtlas = this.tex(gl.LINEAR);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.tAtlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, makeAtlas());
    gl.uniform1i(this.u.uData, 0);
    gl.uniform1i(this.u.uGlow, 1);
    gl.uniform1i(this.u.uAtlas, 2);
    gl.uniform1f(this.u.uGlyphs, 16);
  }

  tex(filter) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // f: frame params { cols, rows, cell, data, time, fade, bg, moon, groundRow }
  draw(f) {
    const gl = this.gl, u = this.u;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const [unit, t] of [[0, this.tData], [1, this.tGlow]]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, f.cols, f.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, f.data);
    }
    const bg = f.bg;
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uGrid, f.cols, f.rows);
    gl.uniform1f(u.uCell, f.cell);
    gl.uniform1f(u.uTime, f.time);
    gl.uniform1f(u.uFade, f.fade);
    gl.uniform1f(u.uDot, f.dot ? 1 : 0);
    gl.uniform3fv(u.uTop, bg.top);
    gl.uniform3fv(u.uBot, bg.bottom);
    gl.uniform1f(u.uRays, bg.rays || 0);
    gl.uniform1f(u.uSmoke, bg.smoke || 0);
    gl.uniform3fv(u.uSmokeCol, bg.smokeColor || [0, 0, 0]);
    gl.uniform1f(u.uStars, bg.stars || 0);
    gl.uniform4fv(u.uMoon, f.moon || [0, 0, 1, 0]);
    gl.uniform4fv(u.uGround, f.ground || [0, 0, 0, 0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
