// Selector thumbnails and no-WebGL pictures (needs the dev server): node tools/stills.mjs [flower ...]
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
const all = ['tulips', 'lilies', 'daisies', 'chrysanthemums', 'sakura', 'lycoris', 'redlily', 'lotus', 'glasslotus', 'opal', 'winter', 'heart'];
const ids = process.argv.length > 2 ? process.argv.slice(2) : all;
mkdirSync('public/thumbs', { recursive: true }); mkdirSync('public/stills', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const isNew = (id) => /export const skins/.test(readFileSync(`src/flowers/${id}.js`, 'utf8'));
async function one(id) {
  const p = await b.newPage({ viewport: isNew(id) ? { width: 1080, height: 1280 } : { width: 1440, height: 900 } });
  let png;
  if (isNew(id)) {
    await p.goto(`http://localhost:5173/lab.html?f=${id}&raw`);
    await p.waitForFunction(() => window.isReady, null, { timeout: 20000 });
    png = await p.evaluate(() => { window.shot(2.5, 0.1); return document.getElementById('c').toDataURL('image/png'); });
  } else {
    await p.goto(`http://localhost:5173/?f=${id}&hold&debug`);
    await p.waitForFunction(() => window.__show?.index >= 0);
    await p.addStyleTag({ content: '.caption,.brand{display:none!important}' }); await p.evaluate(() => { window.__show.elapsed = 13; });
    await p.waitForTimeout(900);
    png = 'data:image/png;base64,' + (await p.screenshot({ clip: { x: 82, y: 20, width: 664, height: 787 } })).toString('base64');
  }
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
