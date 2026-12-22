import './style.css';
import { Stage, GROW, BLOOM, IDLE } from './engine/stage.js';
import { Show } from './render/show.js';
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

const ORDER = ['tulips', 'lilies', 'daisies', 'chrysanthemums', 'sakura', 'lycoris', 'redlily', 'lotus', 'glasslotus', 'opal', 'winter', 'heart'];
const flowers = ORDER.map((id) => {
  const key = `./flowers/${id}.js`;
  return modules[key] && { ...modules[key], file: `${id}.js`, source: sources[key] };
}).filter(Boolean);

const PHASES = { grow: 'saplar büyüyor…', bloom: 'çiçekler açıyor…', idle: 'nefes alıyor', fade: 'sıradaki…' };

const hero = document.getElementById('hero');
const stageEl = hero.querySelector('.stage');
const code = new CodePanel(hero.querySelector('.code'));
const capTitle = hero.querySelector('.caption-title');
const capSub = hero.querySelector('.caption-sub');
const picker = hero.querySelector('.picker');
let paused = false; // tap on the hero toggles this

// ?raw shows the scene without the character cells, ?still (or the system setting) stops all motion
const params = new URLSearchParams(location.search);
const coarse = window.matchMedia('(pointer: coarse)').matches;
const still = params.has('still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const base = import.meta.env.BASE_URL;

function onChange(i, mod, soon) {
  if (!soon) code.setSource(mod.file, mod.source); // the code follows when the flower itself changes
  capTitle.textContent = mod.meta.title;
  capSub.textContent = mod.meta.caption;
  picker.querySelectorAll('.pick').forEach((p, j) => p.classList.toggle('on', j === i));
  // keep the active thumbnail in view
  const on = picker.children[i];
  if (on) picker.scrollTo({ left: on.offsetLeft - (picker.clientWidth - on.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
}

// flowers that are not on the new renderer yet still use the first one
const oldCanvases = [document.getElementById('gl'), document.getElementById('fx')];
let old = null, oldSize = null;
const legacy = {
  show(on) { oldCanvases.forEach((c) => (c.style.visibility = on ? '' : 'hidden')); },
  load(i) {
    if (!old) { old = new Stage(...oldCanvases, flowers); old.auto = false; }
    old.mod = flowers[i];
    old.resize(...oldSize);
    old.load(i);
    old.time = 3;
  },
  frame(dt, elapsed, total) {
    const end = GROW + BLOOM + IDLE, out = elapsed - (total - 1.1);
    old.elapsed = still ? GROW + BLOOM + 2 : (out > 0 ? end + Math.min(out, 1.05) : Math.min(elapsed, end - 0.1)) - dt;
    old.frame(still ? 0 : dt);
  },
};

const small = () => Math.min(window.innerWidth, window.innerHeight) < 560;
let stage;
try {
  stage = new Show(document.getElementById('flower'), flowers, { onChange, legacy, lite: coarse || small(), still, raw: params.has('raw') });
} catch (err) {
  // no WebGL2: a finished picture of every flower instead of the live one
  console.info('WebGL2 yok, resim gösteriliyor');
  const img = Object.assign(document.createElement('img'), { className: 'still', alt: '' });
  stageEl.prepend(img);
  stage = {
    index: 0, elapsed: 0, T: 3, phase: 'idle', progress: 0, resize() {}, draw() {}, frame() {},
    select(i) { this.index = (i + flowers.length) % flowers.length; img.src = `${base}stills/${flowers[this.index].meta.id}.webp`; img.alt = flowers[this.index].meta.title; onChange(this.index, flowers[this.index]); },
  };
}

// picker thumbnails
flowers.forEach((f, i) => {
  const b = document.createElement('button');
  b.className = 'pick';
  b.title = f.meta.title;
  b.setAttribute('aria-label', f.meta.title);
  b.innerHTML = `<img src="${base}thumbs/${f.meta.id}.webp" width="54" height="64" alt="" draggable="false" decoding="async"><span class="bar"></span>`;
  b.onclick = () => {
    stage.select(i);
    setPaused(false);
  };
  picker.appendChild(b);
});

// side-by-side (code panel over the right side) on desktops and on phones held sideways
const sideBySide = window.matchMedia('(orientation: landscape) and (min-width: 900px), (orientation: landscape) and (max-height: 500px)');
let lastSize = '';

function layout(force) {
  const r = stageEl.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
  const key = `${w}x${h}@${window.devicePixelRatio}`;
  if (!w || !h || (!force && key === lastSize)) return;
  lastSize = key;
  const wide = sideBySide.matches, panel = wide ? 1 - code.root.offsetWidth / w : 2;
  // the flower gets everything between the wordmark and the thumbnails
  const under = wide ? hero.clientHeight - picker.offsetTop + 10 : 6;
  const over = wide ? 14 : hero.querySelector('.logo').getBoundingClientRect().bottom + 8;
  const rect = [wide ? 0.015 : 0.02, over / h, wide ? panel - 0.015 : 0.98, 1 - under / h];
  oldSize = [w, h, wide ? [0, panel] : [0, 1], wide ? Math.max(3, Math.min(5, h / 215)) : Math.max(2.4, Math.min(4, h / 165)), small() || coarse ? 1.5 : 2];
  stage.resize(w, h, rect, panel);
  if (old) old.resize(...oldSize);
  if (paused && stage.U) stage.draw();
}

const startAt = Math.max(0, flowers.findIndex((f) => f.meta.id === params.get('f')));
layout(true);
stage.select(startAt);
if (params.has('hold')) stage.auto = false;
window.addEventListener('resize', () => layout());
window.addEventListener('orientationchange', () => setTimeout(() => layout(true), 250));
if (params.has('debug')) window.__show = stage;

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
// once per visitor, for three seconds, on the title bar of the code panel
let seen = true;
try { seen = !!localStorage.getItem('ipucu'); localStorage.setItem('ipucu', '1'); } catch { /* private mode */ }
if (seen) hintEl.remove(); else setTimeout(hideHint, 3600);

let touch = null;
// gestures work anywhere on the hero except the thumbnail strip
hero.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.picker')) return;
  touch = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
});
hero.addEventListener('pointerup', (e) => {
  if (!touch || touch.id !== e.pointerId) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y, dt = performance.now() - touch.t;
  touch = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    // swipe left = next flower, swipe right = previous
    stage.select((stage.waiting ?? stage.index) + (dx < 0 ? 1 : -1));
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
  if (e.key === 'ArrowRight') stage.select((stage.waiting ?? stage.index) + 1);
  else if (e.key === 'ArrowLeft') stage.select((stage.waiting ?? stage.index) - 1);
  else if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); setPaused(!paused); }
});

// ---------------- render loop ----------------
let last = performance.now();
document.addEventListener('visibilitychange', () => (last = performance.now()));

function loop(now) {
  const dt = (now - last) / 1000;
  last = now;
  // nothing is drawn while the tab is hidden or the user paused
  if (!document.hidden && !paused) {
    stage.frame(dt);
    code.update(still ? 3 : stage.T, PHASES[stage.phase]);
    const bar = picker.children[stage.index]?.querySelector('.bar');
    if (bar) bar.style.width = `${stage.progress * 100}%`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
