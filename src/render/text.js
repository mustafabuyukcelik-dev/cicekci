// Words for scenes made of writing: every phrase is set once on a hidden canvas,
// then drawn on small panes that always face the viewer.
// phrases: [{ text, font, weight, spacing }]   returns { canvas, words: [{ rect, long }] }; long = width / height
const FALLBACK = 'system-ui, "Segoe UI", "Noto Sans", "Nirmala UI", "Leelawadee UI", "Malgun Gothic", "Yu Gothic", sans-serif';

export function typeset(phrases, { width = 2048, size = 60 } = {}) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), line = Math.round(size * 1.65), pad = Math.round(size * 0.22);
  const style = ({ font = '', weight = 500, spacing = 0 }) => {
    g.font = `${weight} ${size}px ${font ? font + ', ' : ''}${FALLBACK}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
  };
  let x = 0, y = 0;
  const spots = phrases.map((p) => {
    style(p);
    const w = Math.min(width, Math.ceil(g.measureText(p.text).width) + 2 * pad);
    if (x + w > width) { x = 0; y += line; }
    const s = { x, y, w }; x += w;
    return s;
  });
  canvas.width = width; canvas.height = y + line;
  g.fillStyle = '#000'; g.fillRect(0, 0, width, canvas.height);
  phrases.forEach((p, i) => {
    const { x, y, w } = spots[i], cx = x + w / 2, cy = y + line * 0.5;
    style(p);
    g.save(); g.beginPath(); g.rect(x, y, w, line); g.clip();
    g.globalCompositeOperation = 'lighter';
    // green: a soft shadow around the letters, red: the letters themselves
    for (const wide of [0.34, 0.24, 0.15, 0.07]) { g.strokeStyle = 'rgba(0,255,0,.3)'; g.lineWidth = size * wide; g.strokeText(p.text, cx, cy, w); }
    g.fillStyle = '#f00'; g.fillText(p.text, cx, cy, w);
    if (p.stroke) { g.strokeStyle = '#f00'; g.lineWidth = p.stroke; g.strokeText(p.text, cx, cy, w); }
    g.restore();
  });
  return { canvas, words: spots.map(({ x, y, w }) => ({ rect: [x / width, y / canvas.height, w / width, line / canvas.height], long: w / line })) };
}
