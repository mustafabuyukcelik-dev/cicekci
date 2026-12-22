// Site screenshots, several at once in one browser (needs the dev server):
//   node tools/shoot.mjs outdir flower@T[,yaw]@WxH@dpr[@m] ...     m = phone (touch); T 0..1 stems, 1..2 bloom, 2..3 idle
import { chromium } from 'playwright-core';
const [out, ...jobs] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const base = process.env.SITE || 'http://localhost:5173/';
// jobs that differ only in the moment share one page
const sets = new Map();
for (const j of jobs) { const [f, when, ...rest] = j.split('@'), k = [f, ...rest].join('@'); sets.set(k, [...(sets.get(k) || []), when]); }
const one = async ([j, moments]) => {
  const [f, size, dpr, m] = j.split('@'), [w, h] = size.split('x').map(Number);
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +dpr, isMobile: !!m, hasTouch: !!m });
  const p = await c.newPage();
  p.on('console', (x) => ['error', 'warning'].includes(x.type()) && console.log(j, x.type(), x.text().slice(0, 400)));
  p.on('pageerror', (e) => console.log(j, 'HATA', e.message.slice(0, 800)));
  await p.goto(`${base}?f=${f}&hold&debug${process.env.Q || ''}`);
  await p.waitForFunction(() => window.__show?.index >= 0, null, { timeout: 6000 });
  for (const when of moments) {
  const [T, yaw] = when.split(',').map(Number);
  await p.evaluate(([T, yaw]) => { // jump to the moment, let the code panel catch up, then freeze
    const s = window.__show, G = 4.2, B = 5.4, I = 13; s.fixed = true; s.mix = 1; s.elapsed = T < 1 ? T * G : T < 2 ? G + (T - 1) * B : G + B + (T - 2) * I;
    s.draw0 ??= s.draw.bind(s); s.draw = () => s.draw0(yaw === undefined ? {} : { yaw });
  }, [T, yaw]);
  await p.waitForTimeout(450);
  await p.screenshot({ path: `${out}/${f}-${m ? 'telefon' : w + 'x' + h + '@' + dpr}-${when.replace(',', '_')}.png` });
  }
  await c.close();
};
const all = [...sets];
for (let i = 0; i < all.length; i += 3) await Promise.all(all.slice(i, i + 3).map((s) => one(s).catch((e) => console.log(s[0], e.message.slice(0, 300)))));
await b.close();
