// Kırmızı Örümcek Zambağı — one great head above a field that runs to the horizon, printed in crimson dots
import { norm, hash, mix, rgb } from '../render/math.js';
import { meshes, spider } from './lycoris.js';

// ── grow: one tall stalk; the field behind it gets smaller and darker ──
export function build(b) {
  const near = meshes(b), back = meshes(b, true);
  const hero = b.stem({ from: [0.12, -2.7, 0], to: [-0.02, 0.32, 0],
    seen: 0.36,
    dir: norm([-0.03, 1, 0.42]), size: 1.34, r: 0.04, r1: 0.032,
    hold: 0.34, grow: [0, 0.85], sway: 0.7, color: '#6a8a34',
    tip: '#96a850', budSize: 0.4 });
  spider(b, near, hero, { count: 8, spin: 0.2, stalk: '#ff6a50',
    color: '#8a2028', tip: '#f08878' });
  // the field: rows that shrink with distance (they are blurred and dimmed as one layer)
  for (let row = 0, i = 0; row < 3; row++) for (let k = 0; k < 6 +
    row * 2; k++, i++) {
    const z = -0.7 - row * 1.5, wide = 1.5 + row * 0.9, n = 5 + row *
      2, x = mix(-wide, wide, (k + 0.3 * (row % 2) + 0.24 *
      hash(i, 1)) / n);
    const y = -1.5 - 0.1 * hash(i, 2) + row * 0.04 + 0.12 *
      Math.abs(x) / wide;
    const bone = b.stem({ from: [x, -3, z], to: [x, y, z],
      dir: norm([0.4 * hash(i, 3) - 0.2, 1, 0.35]), size: 0.44 *
      (0.9 + 0.2 * hash(i, 4)), r: 0.02,
      grow: [0.05 * hash(i, 5), 0.8], color: '#3a5020', far: true });
    spider(b, back, bone, { count: 5, start: 1 + 0.4 * hash(i, 6),
      spin: i, r: 0.009, color: '#a02028', tip: '#e07060' });
  }
}

// ── bloom: the same rolled ribbons, dyed scarlet; their light becomes the size of the dots ──
export const skins = {
  petal: /* glsl */ `
float relief(vec2 uv, float seed){ return .0022 *
  noise(vec2(uv.y * 7. + seed * 30., uv.x * 5.)) - .005 *
  exp(-uv.y * uv.y * 30.); }
void skin(inout Surf s){
  float u = s.uv.x, v = abs(s.uv.y),
    vein = noise(vec2(s.uv.y * 8. + s.seed * 30., u * 4.)),
    ao = clamp(s.side > 0. ? vAO.x : vAO.y, 0., 1.);
  float inside = step(0., -s.side), edge = smoothstep(.76, .94, v);
  s.col = mix(${rgb('#6e0c10')}, ${rgb('#e23a30')},
    inside * (.3 + .7 * vein)) * (.7 + .3 * s.tint);
  s.col = mix(s.col, ${rgb('#ffb09a')}, edge * .55 * ao);
  s.glow = ${rgb('#ff5040')} * edge * .28 * ao * ao;
  s.trans = ${rgb('#e02020')} * .35; s.rough = .4; s.spec = 1.;
  s.wrap = .22; s.rim = 1.2;
}`,
  stem: `void skin(inout Surf s){ float fine = step(vC.w, .012);
    s.col = s.base; // the big stalk is solid ink, all the way up
    s.glow = mix(${rgb('#ff5a40')} * 1.4, s.base * .5, fine);
    s.trans = s.base * .2; s.rough = .5; }`,
  anther: `void skin(inout Surf s){ s.col = ${rgb('#ffd0a8')};
    s.glow = s.col * .4; }`,
  ovary: `void skin(inout Surf s){ s.col = ${rgb('#c84a30')};
    s.glow = s.col * .5; }`,
};

export const backdrop = /* glsl */ `
// black ink with a red breath over the horizon
vec3 backdrop(vec2 p, vec2 uv){
  float d = length(p * vec2(.9, 1.) - vec2(uDrift * .2, .25));
  return ${rgb('#c01820')} *
    (.05 * exp(-d * d * 1.3) + .06 * exp(-sq((p.y + .62) * 3.4)));
}`;

// ── idle: the ink shivers, the stamens sway ──
export const meta = {
  id: 'redlily',
  title: 'Kırmızı Örümcek Zambağı',
  caption: 'tek uzun sap ve bir tarla likoris — eski bir afiş gibi',
  pitch: 0.12,
  room: 0.09,
  look: {
    key: [-0.55, 0.8, 0.45], keyColor: '#fff0e8', keyPower: 2.2,
      fill: [0.75, -0.45, 0.6], fillColor: '#ff7060', fillPower: 0.6,
    rim: [0.6, 0.4, -0.7], rimColor: '#ff9080', rimPower: 0.8,
      sky: '#a06a68', ground: '#7a2c24', skyPower: 0.32,
    exposure: 0.92, ao: 1.9, soft: 0.003, bloom: 0.04, glowFrom: 0.9,
      thin: 0.4, blur: 0.003, fog: 0.12, print: 1,
  },
  glints: 0,
};
