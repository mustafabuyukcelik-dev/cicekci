// Simulated slow phone: 4x CPU throttle, check frame rate and adaptive quality
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
for (const f of process.argv.slice(2).length ? process.argv.slice(2) : ['winter', 'chrysanthemums', 'heart', 'lycoris', 'redlily', 'lotus']) {
  await page.goto(`http://localhost:5173/?f=${f}&t=12&hold`);
  await page.waitForTimeout(6000);
  const r = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const k = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(k) : res({ fps: n / 2, ms: window.__perf.toFixed(1), canvas: document.getElementById('gl').width }); }; requestAnimationFrame(k); }));
  console.log(f, JSON.stringify(r));
}
await browser.close();
