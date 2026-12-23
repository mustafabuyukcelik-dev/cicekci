// Phone checks: screenshots + overflow/overlap tests + swipe/tap interactions.
// usage: node tools/mobile.mjs [WxH ...]   (URL=... to test another address)
import { chromium } from 'playwright-core';
const args = process.argv.slice(2).map((s) => s.split('x').map(Number));
const SIZES = args.length ? args : [[360, 780], [390, 844], [430, 932], [844, 390]];
const URL_ = process.env.URL || 'http://localhost:5173/';
const OUT = 'shots/mobil';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [w, h] of SIZES) {
  const tag = `${w}x${h}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${URL_}?f=sakura&t=7`);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/${tag}-1-vitrin.png` });

  const report = await page.evaluate(() => {
    const vw = innerWidth;
    const over = [...document.querySelectorAll('body *')].filter((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || el.closest('.picker') || el.closest('.code-body') || getComputedStyle(el).visibility === 'hidden') return false;
      return r.right > vw + 1 || r.left < -1;
    }).map((el) => el.className || el.tagName).slice(0, 6);
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    const hit = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    const logo = box('.logo'), cap = box('.caption-title');
    return {
      scrollW: document.scrollingElement.scrollWidth, vw, scrollH: document.scrollingElement.scrollHeight, vh: innerHeight, overflowing: over,
      logoCaption: hit(logo, cap),
      stage: [Math.round(box('.stage').width), Math.round(box('.stage').height)],
      code: Math.round(box('.code').height), codeFont: getComputedStyle(document.querySelector('.code-body')).fontSize,
      pickH: Math.round(box('.pick').height), hero: Math.round(box('#hero').height),
      canvas: [document.getElementById('flower').width, document.getElementById('flower').height],
    };
  });
  // swipe left on the hero -> next flower
  const st = await page.evaluate(() => { const r = document.querySelector('.stage').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const before = await page.$eval('.code-file', (e) => e.textContent);
  await page.mouse.move(st.x + 90, st.y); await page.mouse.down();
  await page.mouse.move(st.x - 10, st.y, { steps: 6 }); await page.mouse.move(st.x - 90, st.y, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(2600); // fade (1.1 s) + build of the next flower, while thumbnails are still rendering
  const after = await page.$eval('.code-file', (e) => e.textContent);
  // tap -> pause
  await page.touchscreen.tap(st.x, st.y + 30);
  await page.waitForTimeout(400);
  const pausedShown = await page.$eval('.paused', (e) => !e.hidden);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/${tag}-2-kaydir-durdur.png` });
  await page.touchscreen.tap(st.x, st.y + 30);
  await page.waitForTimeout(300);
  const resumed = await page.$eval('.paused', (e) => e.hidden);
  console.log(tag, JSON.stringify({ ...report, swiped: `${before} -> ${after}`, pausedShown, resumed, errors }));
  await ctx.close();
}
await browser.close();
