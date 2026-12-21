// usage: node tools/shoot.mjs <url-query> <outfile> [w] [h] [waitMs]
import { chromium } from 'playwright-core';
const [q = '', out = 'shots/tmp/a.png', w = '1440', h = '900', wait = '4000'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const mobile = +w < 700;
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
const logs = [];
page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('http://localhost:5173/?' + q);
await page.waitForTimeout(+wait);
const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); }));
await page.screenshot({ path: out });
const perf = await page.evaluate(() => window.__perf);
console.log('fps~', fps, 'frame ms', perf && perf.toFixed(1), logs.slice(0, 8).join('\n'));
await browser.close();
