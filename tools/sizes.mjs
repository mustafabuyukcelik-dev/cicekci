// All twelve flowers at every screen size: node tools/sizes.mjs [WxH ...]
// Reports console errors, page overflow, overlapping labels and how far the flower stays from the edges of its area.
import { chromium } from 'playwright-core';
const all = ['1440x900', '1920x1080', '820x1180@m', '360x780@m', '390x844@m', '430x932@m', '844x390@m'];
const sizes = process.argv.length > 2 ? process.argv.slice(2) : all, base = process.env.SITE || 'http://localhost:5173/';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function one(size) {
  const [wh, m] = size.split('@'), [width, height] = wh.split('x').map(Number), errors = [];
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: !!m, hasTouch: !!m }), p = await c.newPage();
  p.on('console', (x) => ['error', 'warning'].includes(x.type()) && errors.push(x.text().slice(0, 200)));
  p.on('pageerror', (e) => errors.push(e.message)); p.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
  await p.goto(`${base}?f=tulips&hold&debug`);
  await p.waitForFunction(() => window.__show?.index >= 0, null, { timeout: 15000 });
  const n = await p.evaluate(() => { window.__show.fixed = true; return window.__show.flowers.length; }), bad = []; let least = 9;
  for (let i = 0; i < n; i++) {
    await p.evaluate((i) => window.__show.select(i), i);
    await p.waitForFunction((i) => window.__show.index === i && window.__show.U, i, { timeout: 15000 });
    const r = await p.evaluate(async () => {
      const s = window.__show; s.elapsed = 12; s.draw(); await new Promise((r) => setTimeout(r, 60));
      const box = (q) => { const e = document.querySelector(q); return e && getComputedStyle(e).display !== 'none' ? e.getBoundingClientRect() : null; };
      const hit = (a, b) => a && b && a.width && b.width && !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
      const logo = box('.logo'), title = box('.caption-title'), sub = box('.caption-sub'), picker = box('.picker'), code = box('.code'), wrong = [];
      for (const [k, x, y] of [['logo/başlık', logo, title], ['başlık/seçici', title, picker], ['alt yazı/seçici', sub, picker], ['alt yazı/kod', sub, code], ['başlık/kod', title, code], ['logo/kod', logo, code], ['seçici/kod', picker, code]]) if (hit(x, y)) wrong.push(k);
      const d = document.scrollingElement; if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) wrong.push('taşma');
      for (const x of [logo, title, sub]) if (x && (x.left < 0 || x.right > innerWidth + 1 || x.bottom > innerHeight || x.top < 0)) wrong.push('ekran dışı yazı');
      // the flower at both ends and in the middle of the camera drift
      let l = 9, t = 9, r = -9, u = -9; const [w, h] = s.css, [x0, y0, x1, y1] = s.rect;
      for (const yaw of [-0.31, 0, 0.31]) { const cam = s.r.camera(s.U.view, yaw, s.U.mod.meta.pitch ?? 0.1); for (const q of s.U.points) { const [x, y] = s.r.project(cam.vp, q), X = x * 0.5 + 0.5, Y = 0.5 - y * 0.5; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); u = Math.max(u, Y); } }
      const gap = [(l - x0) * w, (t - y0) * h, (x1 - r) * w, (y1 - u) * h].map(Math.round);
      return { id: s.U.mod.meta.id, wrong, gap };
    });
    least = Math.min(least, ...r.gap); if (r.wrong.length || Math.min(...r.gap) < -2) bad.push(JSON.stringify(r));
  }
  console.log(size.padEnd(11), `${n} çiçek`, 'en az pay', least, 'px', bad.length ? 'SORUN ' + bad.join(' ') : 'sorun yok', 'konsol:', errors.length ? [...new Set(errors)].join(' | ') : 'temiz');
  await c.close();
}
for (let i = 0; i < sizes.length; i += 2) await Promise.all(sizes.slice(i, i + 2).map((s) => one(s).catch((e) => console.log(s, 'HATA', e.message.slice(0, 300)))));
await b.close();
