// Selector thumbnails and no-WebGL pictures (needs the dev server): node tools/stills.mjs [flower ...]
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const all = ['tulips', 'lilies', 'daisies', 'chrysanthemums', 'sakura', 'lycoris', 'redlily', 'lotus', 'glasslotus', 'opal', 'winter', 'heart'];
const ids = process.argv.length > 2 ? process.argv.slice(2) : all;
mkdirSync('public/thumbs', { recursive: true }); mkdirSync('public/stills', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function one(id) {
  const p = await b.newPage({ viewport: { width: 1080, height: 1280 } });
  await p.goto(`http://localhost:5173/lab.html?f=${id}${id === 'redlily' ? '' : '&raw'}`);
  await p.waitForFunction(() => window.isReady, null, { timeout: 20000 });
  const png = await p.evaluate(() => { window.shot(2.5, 0.1); return document.getElementById('c').toDataURL('image/png'); });
  const save = async (w, h, q, file) => {
    const url = await p.evaluate(async ([src, w, h, q]) => {
      const im = new Image(); im.src = src; await im.decode();
      let c = document.createElement('canvas'), s = im, sw = im.width, sh = im.height; // halve step by step: clean small pictures
      while (sw > w * 2) { const d = document.createElement('canvas'); d.width = sw >> 1; d.height = sh >> 1; d.getContext('2d').drawImage(s, 0, 0, d.width, d.height); s = d; sw = d.width; sh = d.height; }
      c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); return c.toDataURL('image/webp', q);
    }, [png, w, h, q]);
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  };
  await save(162, 192, 0.82, `public/thumbs/${id}.webp`);
  await save(720, 853, 0.8, `public/stills/${id}.webp`);
  await p.close();
}
for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(one));
await b.close();
