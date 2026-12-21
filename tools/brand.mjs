// Generates every brand image from the same dot-flower mark (src/ui/mark.js):
//   public/icon.svg, favicon.ico, icon-192/512.png, icon-maskable.png,
//   apple-touch-icon.png and the 1200x630 share image og.png.
// The share image needs the dev server (npm run dev) for the flower render.
// usage: node tools/brand.mjs [flower-id]
import { chromium } from 'playwright-core';
import { writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { flowerMark } from '../src/ui/mark.js';

const flower = process.argv[2] || 'lycoris';
const BG = '#0b0710';

// 1) vector icon: rounded dark tile with the glowing mark
const svg = flowerMark({ n: 19, size: 256, bg: BG, glow: true });
writeFileSync('public/icon.svg', svg);

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function png(markSvg, size, out, { full = false } = {}) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const bg = full ? `background:${BG};` : 'background:transparent;';
  await page.setContent(`<style>html,body{margin:0;${bg}}img{display:block}</style>
    <img src="data:image/svg+xml;base64,${Buffer.from(markSvg).toString('base64')}" width="${size}" height="${size}">`);
  await page.waitForTimeout(150);
  const buf = await page.screenshot({ path: out, omitBackground: !full });
  await page.close();
  return buf;
}
await png(svg, 192, 'public/icon-192.png');
await png(svg, 512, 'public/icon-512.png');
// maskable / Apple: full-bleed square background, mark inside the safe zone
const square = flowerMark({ n: 19, size: 256, glow: true });
const padded = (s) => s.replace('<g transform="', '<rect width="256" height="256" fill="' + BG + '"/><g transform="translate(46 46) scale(0.64) ');
await png(padded(square), 512, 'public/icon-maskable.png', { full: true });
await png(padded(square).replace('scale(0.64)', 'scale(0.74)').replace('translate(46 46)', 'translate(33 33)'), 180, 'public/apple-touch-icon.png', { full: true });

// favicon.ico: one 32px PNG wrapped in an ICO header
const small = await png(flowerMark({ n: 15, size: 64, bg: BG }), 32, 'shots/tmp/fav32.png');
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
head.writeUInt8(32, 6); head.writeUInt8(32, 7); head.writeUInt8(0, 8); head.writeUInt8(0, 9);
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);
head.writeUInt32LE(small.length, 14); head.writeUInt32LE(22, 18);
writeFileSync('public/favicon.ico', Buffer.concat([head, small]));

// 2) share image: a real render of the showcase + the wordmark
const shot = await browser.newPage({ viewport: { width: 1100, height: 900 } });
await shot.goto(`http://localhost:5173/?f=${flower}&t=12&hold`);
await shot.addStyleTag({ content: '.brand,.caption,.hint,.picker,.paused,.code{display:none!important}' });
await shot.waitForTimeout(3500);
// the flowers fill the left 60% of the hero on wide screens
const art = await shot.screenshot({ clip: { x: 0, y: 0, width: 660, height: 900 } });
await shot.close();

const font = (f) => pathToFileURL(`node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-${f}.woff2`).href;
const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:C;font-style:italic;font-weight:500;src:url(${font('latin-500-italic')})}
@font-face{font-family:C;font-style:italic;font-weight:500;src:url(${font('latin-ext-500-italic')});unicode-range:U+0100-024F}
@font-face{font-family:C;font-weight:600;src:url(${font('latin-600-normal')})}
@font-face{font-family:C;font-weight:600;src:url(${font('latin-ext-600-normal')});unicode-range:U+0100-024F}
html,body{margin:0;width:1200px;height:630px;background:${BG};overflow:hidden}
.art{position:absolute;right:0;top:-110px;width:600px;height:auto;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30%);mask-image:linear-gradient(90deg,transparent 0,#000 30%)}
.lock{position:absolute;left:84px;top:200px;display:flex;align-items:center;gap:26px;color:#fff6f8}
.mark{width:132px;height:132px;filter:drop-shadow(0 0 18px rgba(243,155,176,.6))}
.w1{font:italic 500 112px/0.9 C;text-shadow:0 0 40px rgba(243,155,176,.55),0 0 6px rgba(255,255,255,.4)}
.w2{font:600 34px/1 C;letter-spacing:.52em;color:#e8b866;margin-top:16px;padding-left:6px;text-shadow:0 0 24px rgba(232,184,102,.45)}
.sub{position:absolute;left:88px;top:430px;font:15px ui-monospace,Consolas,monospace;letter-spacing:.12em;color:#cdbfc7}
</style>
<img class="art" src="data:image/png;base64,${art.toString('base64')}">
<div class="lock"><div class="mark">${flowerMark({ n: 19, size: 132 })}</div>
<div><div class="w1">Çiçekçi</div><div class="w2">DÜKKANI</div></div></div>
<div class="sub">kodla açan çiçekler · el bağlaması buketler</div>`;
writeFileSync('shots/tmp/og.html', html);
await og.goto(pathToFileURL('shots/tmp/og.html').href);
await og.evaluate(() => document.fonts.ready);
await og.waitForTimeout(300);
await og.screenshot({ path: 'public/og.png' });
await browser.close();
console.log('brand images written; icon.svg', readFileSync('public/icon.svg').length, 'bytes');
