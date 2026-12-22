// behaviour checks: node tools/check.mjs
import { chromium } from 'playwright-core';
const args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'], url = `http://localhost:${process.env.PORT || 5173}/`;
const b = await chromium.launch({ channel: 'chrome', args });
const errs = [];
const open = async (q, ctx = {}, init) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...ctx }), p = await c.newPage(); if (init) await p.addInitScript(init); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(q + ' ' + m.text().slice(0, 300))); p.on('pageerror', (e) => { console.log(q, 'HATA', e.stack.slice(0, 500)); process.exit(1); }); await p.goto(url + q); return p; };
const ready = (p) => p.waitForFunction(() => window.__show?.index >= 0, null, { timeout: 6000 });
// 1. switching between flowers: longest frame, and how long until the next one shows
let p = await open('?f=tulips&hold&debug'); const t0 = Date.now(); await ready(p); console.log('ilk çiçek', Date.now() - t0, 'ms');
await p.waitForTimeout(1500);
console.log('geçiş', JSON.stringify(await p.evaluate(async () => {
  const s = window.__show, out = [];
  for (const i of [2, 8, 0, 2]) { // until the flower is really on screen, plus half a second
    const a = performance.now(); let l = a, worst = 0, shown = null; s.select(i);
    while (performance.now() - a < 5000 && (shown === null || performance.now() - a < shown + 500)) { await new Promise(requestAnimationFrame); const n = performance.now(); worst = Math.max(worst, n - l); l = n; if (shown === null && s.index === i) shown = Math.round(n - a); }
    out.push({ i, gosterme: shown, enUzunKare: Math.round(worst) });
  }
  return out;
})));
// 2. context loss and recovery
await p.evaluate(() => { const s = window.__show; s.select(8); });
await p.waitForFunction(() => window.__show.index === 8);
console.log('bağlam kaybı', JSON.stringify(await p.evaluate(async () => {
  const s = window.__show, x = s.r.gl.getExtension('WEBGL_lose_context'), w = (ms) => new Promise((r) => setTimeout(r, ms));
  s.elapsed = 12; x.loseContext(); await w(300); const lost = s.lost; x.restoreContext(); for (let i = 0; i < 30 && !(s.U && !s.lost); i++) await w(100); return { lost, geri: !s.lost && !!s.U, hata: s.r.gl.getError() };
})));
await p.screenshot({ path: 'shots/tmp4/k-baglam.png' });
// 3. tap pauses, keyboard works
await p.keyboard.press('Space'); console.log('duraklat', await p.locator('.paused').isVisible()); await p.keyboard.press('Space');
// 4. reduced motion, 5. no WebGL2
const [q, n] = await Promise.all([open('?f=daisies&debug', { reducedMotion: 'reduce' }).then(async (p) => { await ready(p); await p.waitForTimeout(800); await p.screenshot({ path: 'shots/tmp4/k-hareketsiz.png' }); return p.evaluate(() => window.__show.still); }),
  open('?f=opal', {}, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === 'webgl2' ? null : g.call(this, t, ...a); }; }).then(async (p) => { await p.waitForTimeout(900); await p.screenshot({ path: 'shots/tmp4/k-webglsiz.png' }); return p.evaluate(() => document.querySelector('.still')?.naturalWidth); })]);
console.log('hareketsiz', q, 'webglsiz resim', n);
console.log('konsol hataları:', errs.length ? errs.join('\n') : 'yok');
await b.close();
