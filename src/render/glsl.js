// Shader source, in pieces. Flower modules add their own "skins" (petal colour,
// ribs, veins) and backdrop; everything else about light lives here.

import { rgb } from './math.js';

export const COMMON = /* glsl */ `
#define PI 3.14159265
float h11(float x){ return fract(sin(x * 127.1 + 3.1) * 43758.5453); }
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6,1.2,-1.2,1.6) * p + 1.7; a *= .5; } return s; }
float sq(float x){ return x * x; }
`;

const HEAD = `#version 300 es
#define PI 3.14159265
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp sampler2DShadow;
`;

// where a vertex is and which way it faces, for keyframed meshes and for stems
const GEOMETRY = /* glsl */ `
layout(location=0) in vec2 aUV;
layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2;
layout(location=4) in vec4 i3; layout(location=5) in vec4 i4; layout(location=6) in vec4 i5;
uniform sampler2D uBones; uniform float uT, uTime, uThin; uniform mat4 uVP;
vec3 qrot(vec4 q, vec3 v){ vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
void boneAt(float b, out vec4 q, out vec4 t){ int i = int(b) * 2; q = texelFetch(uBones, ivec2(i & 1023, i >> 10), 0); i++; t = texelFetch(uBones, ivec2(i & 1023, i >> 10), 0); }
#ifdef STEM
#define INSTANCE gl_InstanceID
void surface(out vec3 P, out vec3 N, out float open){
  float g = smoothstep(i3.z, i3.w, uT);
  float ring = max(0., (aUV.x * 18. - 1.) / 17.), t = ring * g, s = 1. - t;
  vec4 q0, t0, q1, t1; boneAt(i4.w, q0, t0); boneAt(i5.w, q1, t1);
  vec3 p0 = qrot(q0, vec3(i0.xyz)) * t0.w + t0.xyz;
  vec3 p1 = qrot(q0, vec3(i0.w, i1.xy)) * t0.w + t0.xyz;
  vec3 p2 = qrot(q1, vec3(i1.zw, i2.x)) * t1.w + t1.xyz;
  vec3 p3 = qrot(q1, vec3(i2.yzw)) * t1.w + t1.xyz;
  vec3 C = s*s*s*p0 + 3.*s*s*t*p1 + 3.*s*t*t*p2 + t*t*t*p3;
  vec3 T = normalize(3.*s*s*(p1-p0) + 6.*s*t*(p2-p1) + 3.*t*t*(p3-p2) + vec3(0., 1e-5, 0.));
  vec3 B = normalize(cross(T, vec3(.02, .01, 1.))), Q = cross(B, T);
  float a = aUV.y * PI, r = mix(i3.x, i3.y, t) * smoothstep(0., .04, g) * t0.w;
  if (uThin > 0.) r = max(r, uThin * (uVP * vec4(C, 1.)).w * smoothstep(0., .04, g)); // hair-thin parts never get thinner than about a cell
  N = B * cos(a) + Q * sin(a);
  if (aUV.x < .01) { r = 0.; N = -T; }
  P = C + N * r; open = g;
  if (aUV.x < .01) P = C;
}
#else
#define INSTANCE int(i5.z + .5) // instances may be re-ordered, their number stays
uniform usampler2D uVerts; uniform ivec4 uMesh; // verts per frame, keys, texture width
vec3 unpackN(uint u){ vec2 e = unpackSnorm2x16(u); vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.); n.xy += mix(vec2(t), vec2(-t), step(vec2(0.), n.xy)); return normalize(n); }
void key(int frame, out vec3 p, out vec3 n){ int i = frame * uMesh.x + gl_VertexID; uvec4 d = texelFetch(uVerts, ivec2(i % uMesh.z, i / uMesh.z), 0); p = uintBitsToFloat(d.xyz); n = unpackN(d.w); }
void surface(out vec3 P, out vec3 N, out float open){
  float o = clamp((uT - i2.x) / (i2.y - i2.x), 0., 1.); o = o*o*o*(o*(o*6.-15.)+10.) * i2.z;
  open = o;
  float f = o * float(uMesh.y - 1); int k = min(int(f), max(uMesh.y - 2, 0)); f -= float(k);
  int base = int(i2.w + .5) * uMesh.y;
  vec3 pa, na, pb, nb; key(base + k, pa, na); key(base + min(k + 1, uMesh.y - 1), pb, nb);
  vec3 p = mix(pa, pb, f), n = normalize(mix(na, nb, f));
  p.z *= i3.y; n.z /= max(i3.y, .1);
  // personal curl (bends the petal back along its length) and twist
  float c = i3.x * aUV.x * aUV.x, tw = i5.x * aUV.x;
  float cc = cos(c), sc = sin(c), ct = cos(tw), st = sin(tw);
  p.yz = mat2(ct, st, -st, ct) * p.yz; n.yz = mat2(ct, st, -st, ct) * n.yz;
  p.xy = mat2(cc, -sc, sc, cc) * p.xy; n.xy = mat2(cc, -sc, sc, cc) * n.xy;
  float grow = smoothstep(i4.x, i4.y, uT);
  p *= i1.w * mix(.001, 1., grow);
  vec4 q, t; boneAt(i3.w, q, t);
  P = qrot(q, qrot(i0, p) + i1.xyz) * t.w + t.xyz;
  N = normalize(qrot(q, qrot(i0, n)));
}
#endif
`;

export const VS_MAIN = (defs) => HEAD + defs + GEOMETRY + /* glsl */ `
uniform sampler2D uAO; uniform ivec3 uAoAt; // base index, verts per instance, on/off
out vec3 vP, vN; out vec2 vUV; out vec4 vI; out vec2 vAO; out vec4 vC;
void main(){
  vec3 P, N; float open; surface(P, N, open);
  vP = P; vN = N; vUV = aUV; vAO = vec2(1.);
  if (uAoAt.z == 1) { int i = uAoAt.x + INSTANCE * uAoAt.y + gl_VertexID; vAO = texelFetch(uAO, ivec2(i & 1023, i >> 10), 0).rb; }
#ifdef STEM
  vI = vec4(h_seed(), 0., open, 1.); vC = vec4(mix(i4.rgb, i5.rgb, smoothstep(.0, 1., aUV.x)), i3.x);
#else
  vI = vec4(i3.z, i4.z, open, i4.w); vC = vec4(i5.y, i2.w, i2.z, i1.w);
#endif
  gl_Position = uVP * vec4(P, 1.);
}`.replace('h_seed()', 'fract(i0.x * 7.3 + i2.y * 13.7)');

export const VS_DEPTH = (defs) => HEAD + defs + GEOMETRY + `
void main(){ vec3 P, N; float o; surface(P, N, o); gl_Position = uVP * vec4(P, 1.); }`;
export const FS_DEPTH = HEAD + `void main(){}`;

// ambient-occlusion baking: every vertex is a point in the AO texture that asks
// "can I see the sky in this direction?"; many directions are summed up
export const VS_BAKE = (defs) => HEAD + defs + GEOMETRY + `
uniform ivec3 uAoAt; uniform vec2 uAoSize; uniform vec3 uDir; uniform float uBias;
out vec3 vS; out float vD;
void main(){ vec3 P, N; float o; surface(P, N, o);
  int i = uAoAt.x + INSTANCE * uAoAt.y + gl_VertexID;
  vD = dot(N, uDir);
  vec4 s = uVP * vec4(P + (N * sign(vD) + uDir) * uBias, 1.); vS = s.xyz * .5 + .5;
  gl_PointSize = 1.; gl_Position = vec4((vec2(i & 1023, i >> 10) + .5) / uAoSize * 2. - 1., 0., 1.); }`;
export const FS_BAKE = HEAD + `
in vec3 vS; in float vD; uniform sampler2DShadow uDepth; uniform float uShare; out vec4 o;
void main(){ float v = texture(uDepth, vS); o = vec4(max(vD, 0.) * v, 0., max(-vD, 0.) * v, 1.) * uShare; }`;

export const FS_MAIN = (defs, skin, name) => HEAD + defs + COMMON + /* glsl */ `
in vec3 vP, vN; in vec2 vUV; in vec4 vI; in vec2 vAO; in vec4 vC;
uniform vec3 uEye, uKey, uKeyCol, uFill, uFillCol, uRim, uRimCol, uSky, uGround; uniform float uTime, uT, uAoPow;
uniform sampler2DShadow uShadow; uniform sampler2D uShadowZ; uniform mat4 uLightVP; uniform vec4 uShadowP; // texel, bias, softness, reach
uniform sampler2D uMirror; uniform vec2 uPix; // the scene reflected in water
#ifdef CLIP
uniform float uClip;
#endif
out vec4 o;
struct Surf {
  vec2 uv; float side, seed, tint, open, kind, facing; vec3 P, N, V, base, form; // form = the smooth surface without relief; side +1 = outside of the petal; facing = N.V
  vec3 col, trans, glow; float rough, spec, sheen, wrap, rim, alpha; // alpha: only for glass and gauze
};
${skin}
const vec2 DISC[12] = vec2[12](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
float shadowAt(vec3 P){
  vec3 s = (uLightVP * vec4(P, 1.)).xyz * .5 + .5;
  if (max(abs(s.x - .5), abs(s.y - .5)) > .5) return 1.; // beyond the map everything is lit
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  float rad = uShadowP.z;
#ifdef SOFT
  float zb = 0., nb = 0.;
  for (int i = 0; i < 8; i++) { float z = textureLod(uShadowZ, s.xy + R * DISC[i] * uShadowP.w, 0.).r; if (z < s.z - .002) { zb += z; nb++; } }
  if (nb < .5) return textureLod(uShadow, s, 0.); // the few samples may have missed a thin blocker
  rad = clamp((s.z - zb / nb) * uShadowP.w * 5., uShadowP.w * .22, uShadowP.w);
#endif
  float v = 0.;
  for (int i = 0; i < TAPS; i++) v += textureLod(uShadow, vec3(s.xy + R * DISC[i] * rad, s.z), 0.);
  return v / float(TAPS);
}
vec3 bounce(float a, vec3 c){ return a / (1. - clamp(c, 0., .92) * (1. - a)); } // light that bounces between petals keeps their colour
vec3 sky(vec3 n){ return mix(uGround, uSky, smoothstep(-1., 1., n.y)); }
void main(){
#ifdef CLIP
  if (vP.y < uClip) discard;
#endif
  Surf s; s.uv = vUV; s.side = gl_FrontFacing ? 1. : -1.; s.seed = vI.x; s.tint = vI.y; s.open = vI.z; s.kind = vC.y; s.P = vP; s.base = vC.rgb;
  vec3 N = normalize(vN) * s.side, Ng = N, V = normalize(uEye - vP);
  vec2 ao = s.side > 0. ? vAO : vAO.yx;
#ifdef RELIEF
  { vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUV), uy = dFdy(vUV);
    float h = relief(vUV, s.seed), hx = relief(vUV + ux, s.seed) - h, hy = relief(vUV + uy, s.seed) - h;
    vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
    N = normalize(abs(det) * N - sign(det) * (hx * r1 + hy * r2) * s.side); }
#endif
  s.N = N; s.V = V; s.form = Ng; s.facing = clamp(dot(N, V), 0., 1.);
  s.col = vec3(.5); s.trans = vec3(0.); s.glow = vec3(0.); s.rough = .55; s.spec = .5; s.sheen = 0.; s.wrap = .2; s.rim = 1.; s.alpha = 1.;
  skin_${name}(s);
  float a0 = mix(1., vI.w, .999);
  float aF = pow(clamp(ao.x, 0., 1.), uAoPow) * a0, aB = pow(clamp(ao.y, 0., 1.), uAoPow) * a0;
  vec3 L = uKey; float nl = dot(N, L), nv = max(s.facing, .02);
  float ng = dot(Ng, L), lit = shadowAt(vP + (Ng * (ng > 0. ? 1. : -1.) * (1.6 - abs(ng)) + L) * uShadowP.y);
  nl = mix(nl, ng, .35 * smoothstep(.35, .0, abs(ng))); // relief must not tear the edge of the shadow
  float d = max((nl + s.wrap) / (1. + s.wrap), 0.); d = mix(d, d * d, s.wrap * .5);
  // round forms shade themselves softly: no hard cut where the surface turns away from the light
  float soft = mix(lit, aF, smoothstep(.3, .0, ng));
  vec3 c = s.col * uKeyCol * d * soft;
  c += s.trans * uKeyCol * smoothstep(.0, .9, -nl) * lit;
  vec3 amb = sky(N) + uFillCol * max(dot(N, uFill) * .8 + .2, 0.);
  c += s.col * amb * bounce(aF, s.col);
  c += s.trans * (sky(-N) + uFillCol * max(-dot(N, uFill), 0.)) * aB * .8;
  // gloss: one soft highlight from the key light, one broad one from the room
  vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.), r2 = sq(sq(s.rough));
  float D = r2 / (PI * sq(nh * nh * (r2 - 1.) + 1.));
  float F = .04 + .96 * pow(1. - max(dot(V, H), 0.), 5.);
  c += uKeyCol * min(D * F * .8, 6.) * s.spec * max(nl, 0.) * lit;
  vec3 R = reflect(-V, N); float fr = .04 + .5 * pow(1. - nv, 4.);
  float box = smoothstep(.55, .98, dot(R, normalize(L + vec3(0., .25, .35)))) ;
  c += (sky(R) + uKeyCol * box * mix(.25, 1.2, sq(1. - s.rough))) * fr * s.spec * (1. - s.rough * .7) * aF * mix(.5, 1., lit);
  c += s.col * s.sheen * pow(1. - nv, 3.) * (amb * aF + uKeyCol * lit * .3);
  float rm = pow(1. - nv, 3.) * clamp(dot(N, uRim) * .7 + .4, 0., 1.);
  c += uRimCol * rm * s.rim * aF * mix(s.col, vec3(1.), .35);
  c += s.glow;
  o = vec4(max(c, 0.), 1. - s.alpha); // alpha = how much of the picture behind stays visible
}`;

const FULL = HEAD + `out vec2 vUV; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2. - 1., .99999, 1.); }`;
export const VS_FULL = FULL;

export const FS_BACK = (code) => HEAD + COMMON + /* glsl */ `
in vec2 vUV; out vec4 o; uniform vec4 uFrame; uniform float uTime, uT, uDrift, uPanel;
${code}
void main(){
  // p: origin in the middle of the flower, y up, 1 = half the flower's height
  vec2 p = (vUV - uFrame.xy) * uFrame.zw;
  vec3 c = backdrop(p, vUV);
  c *= 1. - .82 * smoothstep(uPanel - .16, uPanel + .1, vUV.x);
  o = vec4(max(c, 0.), 1.);
}`;
// things far behind the flower: drawn small, blurred, laid over the backdrop
export const FS_FAR = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFog; void main(){ vec4 c = vec4(0.); float n = 0.;
  for (int i = 0; i < 28; i++) { float f = float(i) + .5, a = f * 2.39996; c += texture(uA, vUV + vec2(cos(a), sin(a)) * sqrt(f / 28.) * uPx); n++; } c /= n; o = vec4(c.rgb * uFog, mix(1., c.a, mix(uFog, 1., .4))); }`;
export const FS_COPY = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uA; void main(){ o = texture(uA, vUV); }`;

// soft round motes, stars and four-pointed glints
export const VS_SPRITE = HEAD + `
layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; uniform vec2 uRes; out vec2 q; out vec4 c;
void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; c = i1; gl_Position = vec4(i0.xy + q * i0.z / uRes * 2., i0.w < 0. ? .9999 : .0, 1.); }`;
export const FS_SPRITE = HEAD + `
in vec2 q; in vec4 c; out vec4 o; void main(){ float r = length(q), v;
  if (c.a > .5) { vec2 a = abs(q); v = exp(-r * r * 90.) * 1.4 + (exp(-a.x * 26.) * .9) * sqrt(max(0., 1. - a.y)) * exp(-a.y * 2.6) + (exp(-a.y * 26.) * .9) * sqrt(max(0., 1. - a.x)) * exp(-a.x * 2.6) + .1 * exp(-r * 5.); v *= smoothstep(1., .7, r); }
  else v = smoothstep(1., c.a, r) * (c.a > 0. ? 1. : exp(-r * r * 2.));
  o = vec4(c.rgb * v, 0.); }`;

// fine points of light that lie between the cells: drawn last, at full resolution, only where nothing stands in front
export const VS_POINT = HEAD + `
layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; uniform vec2 uRes; uniform float uGain; uniform sampler2D uA; out vec2 q; out vec4 c;
void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; c = i1;
  vec2 e = vec2(i0.z) / uRes, m = i0.xy * .5 + .5; float free = step(.9, min(textureLod(uA, m, 0.).a, min(textureLod(uA, m + e * .5, 0.).a, textureLod(uA, m - e * .5, 0.).a)));
  c.rgb *= uGain * free; gl_Position = vec4(i0.xy + q * i0.z / uRes * 2., 0., 1.); }`;

// words: panes that always face the viewer, so they are never mirrored
export const VS_WORD = HEAD + `
layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; layout(location=4) in vec4 i3; // place + height, spot on the sheet, colour, tilt + shadow
uniform mat4 uVP; uniform vec3 uRight, uUp; uniform float uPanel; out vec2 vUV; out vec4 vC; out float vShadow;
void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vUV = i1.xy + vec2(q.x, 1. - q.y) * i1.zw; vC = i2; vShadow = i3.y;
  vec2 d = (q - .5) * vec2(i3.z, 1.) * i0.w; float c = cos(i3.x), s = sin(i3.x); d = mat2(c, s, -s, c) * d;
  vec4 m = uVP * vec4(i0.xyz, 1.); vC.a *= 1. - smoothstep(uPanel - .1, uPanel - .02, m.x / m.w * .5 + .5);
  gl_Position = uVP * vec4(i0.xyz + uRight * d.x + uUp * d.y, 1.); gl_Position.z = 0.; }`;
export const FS_WORD = HEAD + `
in vec2 vUV; in vec4 vC; in float vShadow; out vec4 o; uniform sampler2D uA; uniform float uCrisp, uCell;
void main(){ vec2 t = texture(uA, vUV, -.6).rg; vec3 c = vC.rgb;
  if (uCrisp > 0.) { c = pow(min(c, vec3(1.)), vec3(.4545)); t.r = clamp(t.r * 1.15, 0., 1.);
    vec2 g = abs(fract(gl_FragCoord.xy / uCell) - .5); c *= 1. - .1 * smoothstep(.5 - 1.1 / uCell, .5 - .4 / uCell, max(g.x, g.y)); }
  o = vec4(c * t.r, max(t.r, t.g * vShadow)) * vC.a; }`;

export const FS_DOWN = HEAD + `
in vec2 vUV; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 d){ vec3 c = texture(uA, vUV + d * uPx).rgb; if (uFirst > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uFirst, uFirst * 2.2, l) / (1. + l * .15); } return min(c, 12.); }
void main(){ o = vec4((s(vec2(0)) * 4. + s(vec2(-1)) + s(vec2(1)) + s(vec2(1,-1)) + s(vec2(-1,1))) / 8., 1.); }`;
export const FS_UP = HEAD + `
in vec2 vUV; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uGain;
void main(){ vec3 c = vec3(0.); c += texture(uA, vUV + vec2(-2,0)*uPx).rgb + texture(uA, vUV + vec2(2,0)*uPx).rgb + texture(uA, vUV + vec2(0,-2)*uPx).rgb + texture(uA, vUV + vec2(0,2)*uPx).rgb;
  c += 2. * (texture(uA, vUV + vec2(-1,-1)*uPx).rgb + texture(uA, vUV + vec2(1,-1)*uPx).rgb + texture(uA, vUV + vec2(-1,1)*uPx).rgb + texture(uA, vUV + vec2(1,1)*uPx).rgb); o = vec4(c / 12. * uGain, 1.); }`;

export const FS_GRADE = HEAD + COMMON + /* glsl */ `
in vec2 vUV; out vec4 o; uniform sampler2D uA, uB; uniform float uExp, uBloom, uTime, uSat; uniform vec4 uFrame; uniform float uPanel;
vec3 film(vec3 x){ return clamp((x * (2.43 * x + .03)) / (x * (2.18 * x + .59) + .14), 0., 1.); }
void main(){
  vec3 c = texture(uA, vUV).rgb + texture(uB, vUV).rgb * uBloom;
  vec2 v = (vUV - uFrame.xy) * uFrame.zw; c *= uExp * mix(1., .55, smoothstep(.9, 2.6, length(v)));
  // filmic curve, half per channel and half on brightness: whites roll off, reds stay red
  float l = max(dot(c, vec3(.25, .6, .15)), 1e-5); vec3 a = film(c), b = c * (film(vec3(l)).x / l);
  c = mix(a, min(b, vec3(1.)), .35);
  c *= 1. - .97 * smoothstep(uPanel - .1, uPanel - .012, vUV.x); // nothing bright runs under the code
  float g = dot(c, vec3(.25, .6, .15)); c = max(mix(vec3(g), c, uSat), 0.);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031)), vec3(1. / 2.4)) - .055, step(.0031, c));
  o = vec4(c + (h21(gl_FragCoord.xy + fract(uTime) * 91.) - .5) / 128., 1.);
}`;

// the signature look, step 1: one texel per cell = average colour + direction of the strongest edge
export const FS_CELL = HEAD + COMMON + /* glsl */ `
in vec2 vUV; layout(location=0) out vec4 o; layout(location=1) out vec4 e;
uniform sampler2D uA, uPrev; uniform vec2 uGrid; uniform float uMix;
void main(){
  vec2 cell = floor(gl_FragCoord.xy); vec3 m = vec3(0.); vec2 g = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = texture(uA, (cell + .5 + vec2(x, y) * .333) / uGrid).rgb; m += c; g += vec2(x, y) * dot(c, vec3(.35, .5, .15)); }
  m /= 9.; g /= 6.;
  float r = h21(cell * 1.37 + 5.), k = smoothstep(r * .75, r * .75 + .25, uMix);
  vec3 p = texelFetch(uPrev, ivec2(cell), 0).rgb;
  o = vec4(mix(p, m, k), 1.); e = vec4(g * .5 + .5, k, 1.);
}`;
// step 2: every cell is a dim tile of its own colour with a brighter mark on it
export const FS_MARK = HEAD + COMMON + /* glsl */ `
in vec2 vUV; out vec4 o; uniform sampler2D uA, uCells, uEdges; uniform vec2 uGrid; uniform float uCell, uTime, uStrength, uScan, uPrint, uFine; uniform vec4 uPaper;
// a poster: one ink on crimson paper. The light of the scene becomes the size of the dots
vec3 poster(vec2 at, vec2 full){
  float pitch = max(uCell * .92, 3.); mat2 T = mat2(.7071, .7071, -.7071, .7071); vec2 g = T * at / pitch, ink = vec2(0.); float dotty = 0.;
  for (int y = 0; y <= 1; y++) for (int x = 0; x <= 1; x++) { vec2 c = floor(g - .5) + .5 + vec2(x, y);
    vec3 s = textureLod(uA, (c * T) * pitch / full, 0.).rgb; float l = clamp(dot(s, vec3(.66, .5, .1)), 0., 1.);
    float r = .74 * pow(smoothstep(.06, .8, l), .8), d = length(g - c); dotty = max(dotty, smoothstep(r + .5 / pitch, r - .5 / pitch, d) * step(.05, r)); }
  vec2 p = at / uCell; float grain = noise(p * 1.7) * .6 + h21(floor(at)) * .4, worn = fbm(p * .035), k = 0.;
  for (int i = 0; i < 14; i++) { float f = float(i); vec2 o = vec2(h11(f), h11(f + 20.)) * full, d = vec2(cos(h11(f + 40.) * 1.2 + .9), sin(h11(f + 40.) * 1.2 + .9)), q = at - o; // hairline scratches
    float t = dot(q, d) / full.y, across = dot(q, vec2(-d.y, d.x)); if (abs(across) > 3. * uCell || abs(t) > .37) continue; // far from this one
    float w = abs(across + 3. * uCell * (noise(vec2(t * 9., f)) - .5)); k = max(k, smoothstep(.55 * uCell * .5, .0, w) * smoothstep(.16 + .2 * h11(f + 60.), .0, abs(t)) * step(.45, noise(vec2(t * 90., f * 7.)))); }
  vec3 red = ${rgb('#c4122c')}, paper = red * (.42 + .55 * grain) * (.72 + .5 * worn), black = ${rgb('#0c090a')} * (.5 + 1.3 * grain) * (.7 + .6 * worn);
  paper = pow(paper, vec3(.4545)); black = pow(black, vec3(.4545)); red = pow(red * (.86 + .26 * grain), vec3(.4545));
  vec3 c = mix(black, red * 1.04, dotty);
  c = mix(c, vec3(.55, .47, .46), k * .5);
  vec2 b = abs(at / full - uPaper.xy) - uPaper.zw; b *= full / uCell; float edge = max(b.x, b.y) + .7 * (noise(p * .5) - .5) + .8 * (grain - .5);
  return mix(c, mix(paper, vec3(.86, .5, .5), k * .55), smoothstep(-.4, .4, edge)); }
void main(){
  if (uPrint > 0. && texelFetch(uEdges, ivec2(gl_FragCoord.xy / uCell), 0).z > .5) { vec2 full = uGrid * uCell; float u = gl_FragCoord.x / full.x;
    o = vec4(poster(gl_FragCoord.xy, full) * (1. - .93 * smoothstep(uPrint - .035, uPrint + .012, u)), 1.); return; }
  if (uFine > 0. && texelFetch(uEdges, ivec2(gl_FragCoord.xy / uCell), 0).z > .5) { o = texture(uA, gl_FragCoord.xy / (uGrid * uCell)); return; } // writing stays sharp
  vec2 px = gl_FragCoord.xy / uCell; ivec2 id = ivec2(px); vec2 q = fract(px) - .5;
  vec3 c = texelFetch(uCells, id, 0).rgb; vec3 ed = texelFetch(uEdges, id, 0).xyz; vec2 g = (ed.xy - .5) * 2.;
  float s = length(g), edge = smoothstep(.05, .22, s) * ed.z;
  // along strong edges the tile splits exactly where the outline runs
  c = mix(c, texture(uA, px / uGrid).rgb, edge * .85);
  float soft = .75 / uCell; vec2 half_ = vec2(.5 - .5 / uCell, .5 - .62 / uCell);
  if (edge > .5) { vec2 d = g / s; q = vec2(dot(q, vec2(-d.y, d.x)), dot(q, d)) * .92; }
  vec2 b = smoothstep(half_ + soft * .5, half_ - soft * .5, abs(q)); float mark = b.x * b.y;
  float cover = 4. * half_.x * half_.y, lo = mix(1., .64, uStrength * (1. - edge * .45)), hi = (1. - lo * (1. - cover)) / cover;
  hi = min(hi, 1.75); c *= mix(vec3(lo), hi / (1. + c * (hi - 1.) * .7), mark); // bright cells never clip
  c *= 1.05 - .05 * uStrength * float(id.y & 1);
  c *= 1. - uScan * smoothstep(.1, .5, abs(q.y)); // tube scenes: every row is a beam
  c += (h21(gl_FragCoord.xy + fract(uTime * .37) * 317.) - .5) * .022;
  o = vec4(c, 1.);
}`;
