// Runs the automatic loop twice (time sped up) and counts what lives on the GPU: node tools/memory.mjs [phone]
import { chromium } from 'playwright-core';
const phone = process.argv[2] === 'phone', b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const c = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }), p = await c.newPage(), errors = [];
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text().slice(0, 200))); p.on('pageerror', (e) => errors.push(e.message));
await p.addInitScript(() => { // count every object that is created and deleted
  const n = (window.__gpu = {}), P = WebGL2RenderingContext.prototype;
  for (const k of ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'VertexArray', 'Program']) { n[k] = 0; const a = P['create' + k], d = P['delete' + k]; P['create' + k] = function () { n[k]++; return a.call(this); }; P['delete' + k] = function (o) { if (o) n[k]--; return d.call(this, o); }; }
  const size = new WeakMap(), buf = P.bufferData, bind = P.bindBuffer, del = P.deleteBuffer; let at = {}; n.bufferMB = 0;
  P.bindBuffer = function (t, o) { at[t] = o; return bind.call(this, t, o); };
  P.bufferData = function (t, d, ...r) { const o = at[t], s = typeof d === 'number' ? d : d.byteLength; if (o) { n.bufferMB += (s - (size.get(o) || 0)) / 1e6; size.set(o, s); } return buf.call(this, t, d, ...r); };
  P.deleteBuffer = function (o) { if (o) { n.bufferMB -= (size.get(o) || 0) / 1e6; } return del.call(this, o); };
});
await p.goto('http://localhost:5173/?debug');
await p.waitForFunction(() => window.__show?.index >= 0, null, { timeout: 15000 });
const seen = [];
await p.evaluate(() => { const s = window.__show; s.fixed = true; const f = s.frame.bind(s); s.frame = (dt) => { if (s.waiting === undefined && s.elapsed > 1.2 && s.elapsed < 21) s.elapsed += 0.22; f(dt); }; });
for (let i = 1; i <= 24; i++) {
  await p.waitForFunction((k) => window.__show.index === k && window.__show.mix > 0.5, i % 12, { timeout: 30000 });
  if (i % 12 === 0 || i % 12 === 6) seen.push(await p.evaluate((i) => { gc(); return { geçiş: i, ...window.__gpu, bufferMB: +window.__gpu.bufferMB.toFixed(1), heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6), hazır: window.__show.built.size }; }, i));
}
seen.forEach((s) => console.log(JSON.stringify(s))); console.log('konsol:', errors.length ? [...new Set(errors)].join(' | ') : 'temiz');
await b.close();
