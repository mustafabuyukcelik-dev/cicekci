// The shop's little flower mark, drawn the same way as the showcase:
// a grid of dots, each dot sized by how "inside" a five-petal rose curve it is.
// Used for the header logo, and (via tools/brand.mjs) for the favicon,
// app icons and the share image.

const PETAL = [243, 155, 176];
const BLUSH = [255, 220, 230];
const GOLD = [232, 184, 102];

const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

// how strongly a point (x, y in -1..1) belongs to the blossom: 0..1
// five round petals (discs) around a gold heart, each with a little notch
function ink(x, y) {
  const r = Math.hypot(x, y);
  if (r < 0.19) return { k: 1, c: mix(GOLD, [255, 236, 190], 1 - r / 0.19) };
  let best = 0;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2; // first petal points up
    const ca = Math.cos(a), sa = Math.sin(a);
    const dx = x - ca * 0.55, dy = y - sa * 0.55;
    // an oval petal: longer along the radius than across it
    const along = (dx * ca + dy * sa) / 0.4, across = (-dx * sa + dy * ca) / 0.27;
    const d = Math.hypot(along, across);
    const notch = Math.hypot(x - ca * 0.98, y - sa * 0.98) < 0.1;
    if (d < 1 && !notch) best = Math.max(best, 1 - d * d);
  }
  if (!best) return { k: 0 };
  return { k: 0.5 + 0.5 * best, c: mix(PETAL, BLUSH, best * 0.8 * (1 - Math.min(1, r) * 0.6)) };
}

// SVG string; n = dots per side, bg = optional rounded square behind it
export function flowerMark({ n = 15, size = 64, bg = null, glow = false } = {}) {
  const step = size / n;
  let dots = '';
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * 2 - 1, y = ((j + 0.5) / n) * 2 - 1;
      const p = ink(x * 1.02, y * 1.02);
      if (!p.k) continue;
      const r = (step / 2) * (0.35 + 0.6 * p.k);
      dots += `<circle cx="${((i + 0.5) * step).toFixed(2)}" cy="${((j + 0.5) * step).toFixed(2)}" r="${r.toFixed(2)}" fill="${rgb(p.c)}"/>`;
    }
  }
  const back = bg ? `<rect width="${size}" height="${size}" rx="${size * 0.22}" fill="${bg}"/>` : '';
  const filter = glow
    ? `<defs><filter id="g" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${(size / 60).toFixed(2)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`
    : '';
  const pad = bg ? size * 0.14 : 0;
  const inner = `<g transform="translate(${pad} ${pad}) scale(${(size - 2 * pad) / size})"${glow ? ' filter="url(#g)"' : ''}>${dots}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">${filter}${back}${inner}</svg>`;
}
