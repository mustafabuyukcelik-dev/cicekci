// true cost of a frame (GPU made to finish each one): node tools/fps.mjs intel|nvidia WxH@dpr[@m] ...
import { chromium } from 'playwright-core';
const [gpu = 'intel', ...sizes] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', gpu === 'nvidia' ? '--force_high_performance_gpu' : '--force_low_power_gpu'] });
for (const size of sizes.length ? sizes : ['1440x900@1']) {
  const [wh, dpr, m] = size.split('@'), [w, h] = wh.split('x').map(Number);
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +dpr, isMobile: !!m, hasTouch: !!m }), p = await c.newPage();
  for (const f of (process.env.F || 'tulips,daisies,opal').split(',')) {
    await p.goto(`http://localhost:${process.env.PORT || 5173}/?f=${f}&hold&debug`);
    await p.waitForFunction(() => window.__show?.index >= 0, null, { timeout: 6000 });
    console.log(gpu, size, f, JSON.stringify(await p.evaluate(async () => {
      const s = window.__show, g = s.r.gl, px = new Uint8Array(4); s.fixed = true; const real = s.frame.bind(s); s.frame = () => {};
      while (s.jobs.size) { s.work(20); await new Promise((r) => setTimeout(r)); }
      const run = (e, n) => { s.mix = 1; s.elapsed = e; let cpu = 0, t0 = 0; for (let i = 0; i < n + 5; i++) { if (i === 5) { cpu = 0; t0 = performance.now(); } const a = performance.now(); s.time += 0.016; s.draw(); cpu += performance.now() - a; g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } const t = (performance.now() - t0) / n; return `${t.toFixed(1)} ms (${Math.round(1000 / t)} fps), JS ${(cpu / n).toFixed(1)} ms`; };
      return { acilirken: run(6.5, 40), acik: run(12, 40), kademe: s.level, ucgen: s.U.scene.tris, gpu: g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL).slice(7, 40) };
    })));
  }
  await c.close();
}
await b.close();
