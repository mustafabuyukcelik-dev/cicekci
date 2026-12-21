// Phone checks: screenshots + overflow/overlap tests + swipe/tap/menu interactions.
import { chromium } from 'playwright-core';
const SIZES = [[360, 780], [390, 844], [430, 932], [844, 390]];
const OUT = 'shots/mobil';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [w, h] of SIZES) {
  const tag = `${w}x${h}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('http://localhost:5173/?f=sakura&t=7');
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
    const logo = box('.logo'), cap = box('.caption-title'), menu = box('.menu-btn').width ? box('.menu-btn') : box('#site-nav');
    return {
      scrollW: document.scrollingElement.scrollWidth, vw, overflowing: over,
      logoCaption: hit(logo, cap), logoMenu: hit(logo, menu),
      stage: [Math.round(box('.stage').width), Math.round(box('.stage').height)],
      code: Math.round(box('.code').height), codeFont: getComputedStyle(document.querySelector('.code-body')).fontSize,
      pickH: Math.round(box('.pick').height), hero: Math.round(box('#hero').height),
      canvas: [document.getElementById('gl').width, document.getElementById('gl').height],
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
  // hamburger menu
  let menuOk = 'n/a';
  if (await page.$eval('.menu-btn', (e) => getComputedStyle(e).display !== 'none')) {
    await page.tap('.menu-btn');
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${OUT}/${tag}-3-menu.png` });
    menuOk = await page.$eval('#site-nav', (e) => e.classList.contains('open'));
    await page.tap('#site-nav a[href="#buketler"]');
    await page.waitForTimeout(900);
  } else {
    await page.evaluate(() => document.getElementById('buketler').scrollIntoView());
    await page.waitForTimeout(600);
  }
  await page.waitForTimeout(2500); // let card snapshots finish
  await page.screenshot({ path: `${OUT}/${tag}-4-urunler.png` });
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('iletisim').scrollIntoView(); });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${tag}-5-iletisim.png` });
  const cols = await page.$eval('#products', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  const inputFont = await page.$eval('.form input', (e) => getComputedStyle(e).fontSize);
  const scrollW2 = await page.evaluate(() => document.scrollingElement.scrollWidth);
  console.log(tag, JSON.stringify({ ...report, scrollW2, swiped: `${before} -> ${after}`, pausedShown, resumed, menuOk, cardCols: cols, inputFont, errors }));
  await ctx.close();
}
await browser.close();
