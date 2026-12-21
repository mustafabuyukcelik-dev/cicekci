import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:5173/?f=sakura');
await page.waitForTimeout(12000); // card snapshots render one by one when idle
await page.evaluate(() => document.getElementById('buketler').scrollIntoView());
await page.waitForTimeout(500);
await page.screenshot({ path: process.argv[2] || 'shots/tmp/shop.png', fullPage: process.argv[3] === 'full' });
await browser.close();
