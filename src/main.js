import './style.css';
import { Stage, GROW, BLOOM, IDLE, snapshot } from './engine/stage.js';
import { GPU } from './engine/gpu.js';
import { Raster } from './engine/raster.js';
import { CodePanel } from './ui/codepanel.js';

// every flower module + its own source text (shown in the code panel)
const modules = import.meta.glob('./flowers/*.js', { eager: true });
const sources = import.meta.glob('./flowers/*.js', { eager: true, query: '?raw', import: 'default' });

const ORDER = ['tulips', 'lilies', 'daisies', 'chrysanthemums', 'sakura', 'opal', 'winter', 'heart'];
const flowers = ORDER.map((id) => {
  const key = `./flowers/${id}.js`;
  return modules[key] && { ...modules[key], file: `${id}.js`, source: sources[key] };
}).filter(Boolean);

const PRODUCTS = {
  tulips: { name: 'Pembe Lale Buketi', price: 890, text: '13 pembe lale, kraft kâğıt ve saten kurdele ile.' },
  lilies: { name: 'Işıltılı Lilyumlar', price: 1150, text: 'Mis kokulu pembe lilyumlar; odayı tek başına aydınlatır.' },
  daisies: { name: 'Papatya Buketi', price: 650, text: 'Beyaz papatyalar, krem kurdele. Sade ve neşeli.' },
  chrysanthemums: { name: 'Altın Kasımpatı', price: 780, text: 'Sıcak altın tonlarında kasımpatılar, turuncu fiyonk.' },
  sakura: { name: 'Sakura Buketi', price: 1290, text: 'Pembe kiraz çiçekleri, mor kurdele — dolunay hediyemiz.' },
  opal: { name: 'Opal Laleler', price: 1390, text: 'Sedef parıltılı, pastel tonlarda özel seri laleler.' },
  winter: { name: 'Kış Buketi', price: 1190, text: 'Beyaz güller, kırmızı kuşburnu ve okaliptüs. Sıcacık bir kış.' },
  heart: { name: '"Seni Seviyorum" Kutusu', price: 1490, text: 'Kırmızı güllerden kalp kutu ve 40 dilde sevgi notu.' },
};

const PHASES = { grow: 'saplar büyüyor…', bloom: 'çiçekler açıyor…', idle: 'nefes alıyor', fade: 'sıradaki…' };

const hero = document.getElementById('hero');
const stageEl = hero.querySelector('.stage');
const code = new CodePanel(hero.querySelector('.code'));
const capTitle = hero.querySelector('.caption-title');
const capSub = hero.querySelector('.caption-sub');
const picker = hero.querySelector('.picker');

const stage = new Stage(document.getElementById('gl'), document.getElementById('fx'), flowers, {
  onChange(i, mod) {
    code.setSource(mod.file, mod.source);
    capTitle.textContent = mod.meta.title;
    capSub.textContent = mod.meta.caption;
    picker.querySelectorAll('.pick').forEach((p, j) => p.classList.toggle('on', j === i));
  },
});

// picker thumbnails
flowers.forEach((f, i) => {
  const b = document.createElement('button');
  b.className = 'pick';
  b.title = f.meta.title;
  b.setAttribute('aria-label', f.meta.title);
  b.innerHTML = '<canvas width="96" height="112"></canvas><span class="bar"></span>';
  b.onclick = () => stage.select(i);
  picker.appendChild(b);
});

function layout() {
  const r = stageEl.getBoundingClientRect();
  const wide = window.matchMedia('(min-width: 900px) and (orientation: landscape)').matches;
  const cell = wide ? Math.max(3.6, Math.min(5.5, r.height / 190)) : Math.max(3.2, Math.min(5, r.height / 150));
  stage.resize(r.width, r.height, wide ? [0, 0.6] : [0, 1], cell);
  stage.checkDensity();
}

const params = new URLSearchParams(location.search);
const startAt = Math.max(0, ORDER.indexOf(params.get('f')));
stage.mod = flowers[startAt];
layout();
stage.load(startAt);
if (params.has('t')) stage.elapsed = parseFloat(params.get('t'));
if (params.has('hold')) stage.auto = false;
window.addEventListener('resize', layout);

let last = performance.now();
let visible = true;
new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);

function loop(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (visible && !document.hidden) {
    const t0 = performance.now();
    stage.frame(dt);
    const ms = performance.now() - t0;
    window.__perf = (window.__perf || ms) * 0.95 + ms * 0.05;
    const e = stage.elapsed;
    const phase = e < GROW ? 'grow' : e < GROW + BLOOM ? 'bloom' : e < GROW + BLOOM + IDLE ? 'idle' : 'fade';
    code.update(stage.T, PHASES[phase]);
    const bar = picker.children[stage.index]?.querySelector('.bar');
    if (bar) bar.style.width = `${Math.min(100, (e / (GROW + BLOOM + IDLE)) * 100)}%`;
  }
  if (params.has('freeze')) return;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
if (params.has('freeze')) {
  // debug: render a single frame at ?t=
  stage.time = stage.elapsed;
  stage.frame(0);
}

// ---------------- shop cards ----------------
const grid = document.getElementById('products');
const cardCanvases = [];
flowers.forEach((f, i) => {
  const p = PRODUCTS[f.meta.id] || { name: f.meta.title, price: 900, text: '' };
  const el = document.createElement('article');
  el.className = 'card';
  el.innerHTML = `
    <div class="img" title="Vitrinde izle"><canvas width="480" height="600"></canvas><span class="watch">▶ kodla izle</span></div>
    <div class="body">
      <h3>${p.name}</h3>
      <p>${p.text}</p>
      <div class="row"><span class="price">${p.price.toLocaleString('tr-TR')} ₺</span>
      <a class="btn" href="#iletisim">Sipariş ver</a></div>
    </div>`;
  el.querySelector('.img').onclick = () => {
    stage.select(i);
    hero.scrollIntoView({ behavior: 'smooth' });
  };
  grid.appendChild(el);
  cardCanvases.push(el.querySelector('canvas'));
});

// render still snapshots one by one when the browser is idle
const snapCanvas = document.createElement('canvas');
snapCanvas.width = 480;
snapCanvas.height = 600;
let snapGPU = null;
const snapRas = new Raster();
const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 120));
function renderSnap(i) {
  if (i >= flowers.length) return;
  try {
    snapGPU = snapGPU || new GPU(snapCanvas, { preserve: true });
    snapshot(flowers[i], snapGPU, snapRas, 120, 150, 4);
    cardCanvases[i].getContext('2d').drawImage(snapCanvas, 0, 0);
    const t = picker.children[i]?.querySelector('canvas');
    t?.getContext('2d').drawImage(snapCanvas, 40, 20, 400, 467, 0, 0, 96, 112);
  } catch (err) {
    console.warn('snapshot failed', err);
  }
  idle(() => renderSnap(i + 1));
}
setTimeout(() => idle(() => renderSnap(0)), 1500);
