import { chromium } from 'playwright-core';
import { readFileSync } from 'fs';
const svg = readFileSync('public/icon.svg', 'utf8');
const browser = await chromium.launch({ channel: 'chrome' });
for (const [name, s] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const page = await browser.newPage({ viewport: { width: s, height: s } });
  await page.setContent(`<style>body{margin:0}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${s}" height="${s}">`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `public/${name}` });
  await page.close();
}
await browser.close();
