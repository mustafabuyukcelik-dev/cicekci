// crop / place pictures side by side: node tools/crop.mjs out.png|jpg height img[:x,y,w,h] img2[:x,y,w,h] ...
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
const [out, H, ...items] = process.argv.slice(2);
const list = items.map((s) => {
  const m = s.match(/^(.*?)(?::(\d+),(\d+),(\d+),(\d+))?$/);
  const type = m[1].endsWith('.jpg') ? 'jpeg' : 'png';
  return { src: `data:image/${type};base64,${readFileSync(m[1]).toString('base64')}`, r: m[2] && m.slice(2).map(Number) };
});
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
const url = await p.evaluate(async ([list, H, jpg]) => {
  const ims = await Promise.all(list.map(async (i) => { const im = new Image(); im.src = i.src; await im.decode(); const r = i.r || [0, 0, im.width, im.height]; return { im, r, w: Math.round((r[2] / r[3]) * H) }; }));
  const c = document.createElement('canvas'); c.height = H; c.width = ims.reduce((s, i) => s + i.w, 0) + 12 * (ims.length - 1);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#222'; g.fillRect(0, 0, c.width, H);
  let x = 0; for (const { im, r, w } of ims) { g.drawImage(im, ...r, x, 0, w, H); x += w + 12; }
  return c.toDataURL(jpg ? 'image/jpeg' : 'image/png', 0.92);
}, [list, +H, out.endsWith('.jpg')]);
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
