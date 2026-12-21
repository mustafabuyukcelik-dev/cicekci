import './style.css';
import { Stage, GROW, BLOOM, IDLE, snapshot } from './engine/stage.js';
import { GPU } from './engine/gpu.js';
import { Raster } from './engine/raster.js';
import { CodePanel } from './ui/codepanel.js';
import { flowerMark } from './ui/mark.js';
import './fonts.css';

// the dot-flower mark next to the wordmark
document.querySelectorAll('[data-mark]').forEach((el) => {
  el.innerHTML = flowerMark({ n: +el.dataset.mark, size: 64 });
});

// every flower module + its own source text (shown in the code panel)
const modules = import.meta.glob('./flowers/*.js', { eager: true });
const sources = import.meta.glob('./flowers/*.js', { eager: true, query: '?raw', import: 'default' });

const ORDER = ['tulips', 'lilies', 'daisies', 'chrysanthemums', 'sakura', 'lycoris', 'redlily', 'lotus', 'opal', 'winter', 'heart'];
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
  lycoris: { name: 'Mor Likoris', price: 1350, text: 'Mor örümcek zambakları; uzun, kıvrık ercikleriyle gece gibi bir buket.' },
  redlily: { name: 'Kırmızı Örümcek Zambağı', price: 1250, text: 'Tek uzun saplı kırmızı likoris ve tarladan bir avuç kardeşi.' },
  lotus: { name: 'Neon Lotus', price: 1450, text: 'Mavi ışıklı lotus, nilüfer yapraklarıyla bir kâse suyun üstünde.' },
  opal: { name: 'Opal Laleler', price: 1390, text: 'Sedef parıltılı, pastel tonlarda özel seri laleler.' },
  winter: { name: 'Kış Buketi', price: 1190, text: 'Beyaz güller, kırmızı kuşburnu ve okaliptüs. Sıcacık bir kış.' },
  heart: { name: '"I Love You" Kalbi', price: 1490, text: 'Pembe güllerden kalp aranjman; "I love you" yazılı kurdelelerle sarılı.' },
};

const PHASES = { grow: 'saplar büyüyor…', bloom: 'çiçekler açıyor…', idle: 'nefes alıyor', fade: 'sıradaki…' };

const hero = document.getElementById('hero');
const stageEl = hero.querySelector('.stage');
const code = new CodePanel(hero.querySelector('.code'));
const capTitle = hero.querySelector('.caption-title');
const capSub = hero.querySelector('.caption-sub');
const picker = hero.querySelector('.picker');
let paused = false; // tap on the hero toggles this

const stage = new Stage(document.getElementById('gl'), document.getElementById('fx'), flowers, {
  onChange(i, mod) {
    code.setSource(mod.file, mod.source);
    capTitle.textContent = mod.meta.title;
    capSub.textContent = mod.meta.caption;
    picker.querySelectorAll('.pick').forEach((p, j) => p.classList.toggle('on', j === i));
    // keep the active thumbnail in view without scrolling the page
    const on = picker.children[i];
    if (on) picker.scrollTo({ left: on.offsetLeft - (picker.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  },
});

// picker thumbnails
flowers.forEach((f, i) => {
  const b = document.createElement('button');
  b.className = 'pick';
  b.title = f.meta.title;
  b.setAttribute('aria-label', f.meta.title);
  b.innerHTML = '<canvas width="96" height="112"></canvas><span class="bar"></span>';
  b.onclick = () => {
    stage.select(i);
    setPaused(false);
  };
  picker.appendChild(b);
});

// side-by-side (code panel over the right side) on desktops and on phones held sideways
const sideBySide = window.matchMedia('(orientation: landscape) and (min-width: 900px), (orientation: landscape) and (max-height: 500px)');
const coarse = window.matchMedia('(pointer: coarse)').matches;
let quality = 1; // grows (coarser cells) if a phone can't keep up
let lastSize = '';

function layout(force) {
  const r = stageEl.getBoundingClientRect();
  // mobile browsers fire resize when the URL bar slides; ignore small height changes
  const key = `${Math.round(r.width)}x${Math.round(r.height / 60)}`;
  if (!force && key === lastSize) return;
  lastSize = key;
  const wide = sideBySide.matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 560;
  // finer cells than before: more detail, still cheap (the raster cost follows the points)
  let cell = wide ? Math.max(3, Math.min(5, r.height / 215)) : Math.max(2.4, Math.min(4, r.height / 165));
  cell *= quality;
  // phones: cap the backing-store pixel ratio, the glyph texture still reads crisply
  const maxDpr = small || coarse ? 1.5 : 2;
  stage.resize(r.width, r.height, wide ? [0, small ? 0.58 : 0.6] : [0, 1], cell, maxDpr);
  stage.checkDensity();
  if (paused) stage.frame(0);
}

const params = new URLSearchParams(location.search);
const startAt = Math.max(0, ORDER.indexOf(params.get('f')));
stage.mod = flowers[startAt];
layout(true);
stage.load(startAt);
if (params.has('t')) stage.elapsed = parseFloat(params.get('t'));
if (params.has('hold')) stage.auto = false;
window.addEventListener('resize', () => layout());
window.addEventListener('orientationchange', () => setTimeout(() => layout(true), 250));

// ---------------- pause / swipe / tap ----------------
const pausedEl = hero.querySelector('.paused');
const hintEl = hero.querySelector('.hint');
function setPaused(p) {
  paused = p;
  pausedEl.hidden = !p;
}
function hideHint() {
  hintEl.classList.add('gone');
}
setTimeout(hideHint, 7000);

let touch = null;
// gestures work anywhere on the hero except the thumbnail strip and links
hero.addEventListener('pointerdown', (e) => {
  if (e.target.closest('a, button, nav, .picker')) return;
  touch = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
});
hero.addEventListener('pointerup', (e) => {
  if (!touch || touch.id !== e.pointerId) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y, dt = performance.now() - touch.t;
  touch = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    // swipe left = next flower, swipe right = previous
    stage.select(stage.index + (dx < 0 ? 1 : -1));
    setPaused(false);
    hideHint();
  } else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && dt < 400) {
    setPaused(!paused);
    hideHint();
  }
});
hero.addEventListener('pointercancel', () => (touch = null));
// keyboard: arrows change flower, space pauses
window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  if (hero.getBoundingClientRect().bottom < 0) return;
  if (e.key === 'ArrowRight') stage.select(stage.index + 1);
  else if (e.key === 'ArrowLeft') stage.select(stage.index - 1);
  else if (e.key === ' ' && window.scrollY < hero.offsetHeight / 2) { e.preventDefault(); setPaused(!paused); }
});

// ---------------- hamburger menu ----------------
const menuBtn = hero.querySelector('.menu-btn');
const nav = hero.querySelector('#site-nav');
function setMenu(open) {
  nav.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
}
menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', (e) => e.target.closest('a') && setMenu(false));
document.addEventListener('pointerdown', (e) => {
  if (nav.classList.contains('open') && !e.target.closest('.brand')) setMenu(false);
});

// ---------------- render loop ----------------
let last = performance.now();
let visible = true;
new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);
document.addEventListener('visibilitychange', () => (last = performance.now()));
let slowFrames = 0;

function loop(now) {
  const dt = (now - last) / 1000;
  last = now;
  // nothing is drawn while the hero is off-screen, the tab is hidden or the user paused
  if (visible && !document.hidden && !paused) {
    const t0 = performance.now();
    stage.frame(dt);
    const ms = performance.now() - t0;
    window.__perf = (window.__perf || ms) * 0.95 + ms * 0.05;
    // adaptive quality: if frames stay slow, use fewer (larger) cells
    slowFrames = dt > 0.024 || ms > 14 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 90 && quality < 1.7) {
      quality *= 1.2;
      slowFrames = 0;
      layout(true);
    }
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
