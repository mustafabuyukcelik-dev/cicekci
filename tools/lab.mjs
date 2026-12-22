// node tools/lab.mjs flower "T:yaw,T:yaw" out-prefix [w h dpr] [query]    renders one flower in the workshop page
import { chromium } from 'playwright-core';
const [f = 'tulips', shots = '2.5:0', out = 'shots/tmp4/a', w = '900', h = '1100', dpr = '1', extra = 'raw'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
p.on('console', (m) => m.type() !== 'debug' && console.log(m.type(), m.text().slice(0, 1500)));
p.on('pageerror', (e) => { console.log('HATA', e.message.slice(0, 2500)); process.exit(1); });
await p.goto(`http://localhost:5173/lab.html?f=${f}&${extra}`);
await p.waitForFunction(() => window.isReady, null, { timeout: 15000 });
let i = 0;
for (const s of shots.split(',')) {
  const [T, yaw] = s.split(':').map(Number);
  const url = await p.evaluate(([T, yaw]) => { window.shot(T, yaw); return document.getElementById('c').toDataURL('image/png'); }, [T, yaw || 0]);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(`${out}${i++ || ''}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
console.log(await p.evaluate(() => { const g = show.r.gl, e = g.getExtension('WEBGL_debug_renderer_info'); return { gpu: g.getParameter(e.UNMASKED_RENDERER_WEBGL), prepMs: Math.round(prep), tris: Math.round(show.U.scene.tris), err: g.getError(), radius: show.U.radius, D: show.U.view.D }; }));
await b.close();
