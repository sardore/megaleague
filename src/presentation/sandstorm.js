// 모험 사막의 날씨. 모래벽 그림(tools/build-sandstorm.mjs)은 전투가 시작될 때 받아 두고, 불어닥칠 때는 층을 옮기기만 한다.
import { random, TAU } from './stage-brush.js';
import { playGameSfx } from './audio.js';
import { onReturn } from './redraw.js';
import { STORM_HIT_MS } from './visual-plan.js';
import { TimerManager } from '../runtime/timers.js';

const STORM_MS = 1600;
let storm, painted = '', clearAt = 0;

/** 끝이 뾰족한 바람결 하나 */
function wisp(g, x, y, L, thick, bend, color) {
  g.fillStyle = color; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L * .5, y + bend - thick, x + L, y); g.quadraticCurveTo(x + L * .5, y + bend + thick, x, y); g.fill();
}
/** 벽보다 빠르게 스치는 바람결과 모래알 */
function paintGust(g, W, H) {
  const r = random(31);
  for (let i = 0; i < 46; i++) { const L = H * (.25 + r() * .6); wisp(g, r() * (W - L), r() * H, L, 1 + r() * 3.2, (r() - .5) * 18, `rgb(255 236 200 / ${.3 + r() * .5})`); }
  g.lineCap = 'round';
  for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, L = 2 + r() * 8; g.strokeStyle = `rgb(255 232 190 / ${.35 + r() * .6})`; g.lineWidth = .8 + r() * 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + L * .12); g.stroke(); }
}
function surface(canvas, W, H, paint) {
  const k = Math.min(1.5, devicePixelRatio || 1);
  canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const g = canvas.getContext('2d'); g.scale(k, k); paint(g, W, H);
}
/** 모래벽을 전장 크기에 맞춰 준비한다 */
function ready(arena) {
  const scene = arena.querySelector('.stage-scene'), w = scene?.clientWidth, h = scene?.clientHeight;
  if (!w || !h) return null;
  if (!storm) {
    storm = document.createElement('div');
    storm.className = 'sandstorm'; storm.hidden = true; storm.setAttribute('aria-hidden', 'true');
    storm.innerHTML = '<i></i><img src="./assets/media/sandstorm.webp" alt=""><canvas></canvas>';
  }
  if (storm.parentNode !== arena) { arena.append(storm); storm.children[1].decode().catch(() => {}); }
  const key = [w, h].join();
  if (key !== painted) {
    painted = key;
    Object.assign(storm.children[1].style, { width: Math.round(Math.max(h * 2.25, w * 2)) + 'px', height: h + 'px' });
    surface(storm.children[2], Math.round(w * 1.2 + h * .5), h, paintGust);
  }
  Object.assign(storm.style, { top: scene.style.top, width: w + 'px', height: h + 'px' });
  return { w, wall: storm.children[1], gust: storm.children[2], haze: storm.children[0] };
}
onReturn(() => { painted = ''; });

/** delay 뒤에 바람이 불기로 했다 */
export const stormComing = delay => { clearAt = performance.now() + delay + STORM_MS; };
/** 바람이 지나간 뒤에 한다. 바람에 다 쓰러져도 결과창은 바람이 지난 뒤에 뜬다 */
export function afterStorm(run) {
  const left = clearAt - performance.now();
  if (left > 0) TimerManager.setTimeout(run, left); else run();
}
/** 모래바람이 전장을 쓸고 지나간다 */
export function playStorm(arena) {
  const s = arena && ready(arena);
  if (!s) return;
  playGameSfx('storm');
  storm.hidden = false;
  const sweep = (el, duration, delay, easing = 'linear') => el.animate([{ transform: `translateX(${-el.offsetWidth}px)` }, { transform: `translateX(${s.w}px)` }], { duration, delay, easing, fill: 'both' });
  const haze = s.haze.animate([{ opacity: 0 }, { opacity: 1, offset: .22 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: STORM_MS, fill: 'both' });
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
    sweep(s.wall, STORM_MS * .94, 0, 'cubic-bezier(.3,.2,.6,1)');
    sweep(s.gust, STORM_MS * .62, STORM_MS * .3);
    TimerManager.setTimeout(() => arena.classList.add('ml-quake-2'), STORM_HIT_MS);
    TimerManager.setTimeout(() => arena.classList.remove('ml-quake-2'), STORM_HIT_MS + 460);
  }
  haze.finished.then(() => { storm.hidden = true; }, () => {});
}

/** 필드 위에 다음 바람까지 몇 번의 행동이 남았는지 적고, 마지막 라운드에는 바람을 세게 한다 */
export function syncWeather(game) {
  const w = game?.weather?.every && !game.winner ? game.weather : null, arena = document.querySelector('#game .arena'), head = document.querySelector('.player-side > .side-head');
  if (!arena || !head) return;
  let chip = document.getElementById('weatherChip');
  arena.classList.toggle('storm-near', w?.left === 1);
  if (!w) { chip?.remove(); if (!game?.weather) storm?.remove(); return; }
  if (!chip) head.querySelector('b').after(chip = Object.assign(document.createElement('em'), { id: 'weatherChip' }));
  const n = game.order.length, text = `${w.name}까지 ${w.left * n - game.turn}행동`;
  if (chip.textContent !== text) chip.textContent = text;
  requestAnimationFrame(() => requestAnimationFrame(() => ready(arena)));   // 처음 불 때 멈칫하지 않게 미리 그려 둔다
}
