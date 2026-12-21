import { buildFlower, frameCamera } from '../src/engine/stage.js';
import { Raster } from '../src/engine/raster.js';
const [cols = 288, rows = 190] = process.argv.slice(2).map(Number);
for (const id of ['tulips','lilies','daisies','chrysanthemums','sakura','lycoris','redlily','lotus','opal','winter']) {
  const mod = await import(`../src/flowers/${id}.js`);
  const cam = frameCamera(mod.meta, cols, rows, 0, 0.6);
  let t = performance.now();
  const cloud = buildFlower(mod, cam.S);
  const build = performance.now() - t;
  const ras = new Raster(); ras.resize(cols, rows);
  t = performance.now();
  for (let i = 0; i < 60; i++) ras.draw(cloud, cam, { T: 2.3, time: i / 60, fade: 1, light: [-0.5, 0.7, 0.6], pulse: 0 });
  console.log(id.padEnd(15), 'points', cloud.count, 'build ms', build.toFixed(0), 'raster ms', ((performance.now() - t) / 60).toFixed(2));
}
