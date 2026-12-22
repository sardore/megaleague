import { visualNode, positionFx, state_presentation_coordinates } from './coordinates.js';
import { act } from './actor-motion.js';
import { skillFxFor, CONTACT_MS } from './skill-catalog.js';
import { vfx, rnd, crescent, shockwave, lightning, beam, crack, surge } from './vfx-canvas.js';

// 기술별 연출은 첫 화면을 막지 않게 뒤에서 받는다. 받기 전이거나 못 받으면 아래 공용 동작으로 그린다.
let own = null;
import('./skill-acts.js').then(m => m.loadShapes().then(() => { own = m; })).catch(() => {});

/* 원소: 색 3단(어두움→밝음)과 "흩날리는 것"을 정한다.
   trail: 날아가는 동안 흘리는 입자, burst: 맞는 순간 튀는 입자 */
export const ELEMENTS = {
  fire: { c: ['#c22a08', '#ff7a1c', '#ffe08a'], ink: '#3b0d04',
    trail: (x, y, n, s = 1) => vfx.emit(n, { x, y, spread: 7 * s, shape: 'flame', colors: ['#fff0b0', '#ffb02e', '#ff6312', '#a8200a'], add: true, size: [16 * s, 34 * s], grow: .3, life: [240, 520], vy: [-70, -20], speed: [0, 30], rot: [-.4, .4], spin: [-2, 2] }),
    burst: (x, y, p) => { ELEMENTS.fire.trail(x, y, 16 * p, 1.5); vfx.emit(16 * p, { x, y, shape: 'streak', face: true, colors: ['#fff3c0', '#ffa030', '#e0420c'], add: true, size: [6, 13], stretch: 2.4, speed: [120, 420], drag: 3, gravity: 260, life: [300, 700], grow: .2 }); vfx.emit(7 * p, { x, y, spread: 18, shape: 'puff', colors: ['#5a3a32', '#372a2c'], size: [34, 58], grow: 1.9, life: [600, 1100], vy: [-60, -25], alpha: .5, delay: 120, hold: .2 }); } },
  water: { c: ['#0f62b8', '#37b4f4', '#dcfaff'], ink: '#06234a',
    trail: (x, y, n, s = 1) => { vfx.emit(n, { x, y, spread: 8 * s, shape: 'drop', face: true, colors: ['#d8f8ff', '#5cc8f8'], size: [7 * s, 15 * s], grow: .5, speed: [20, 90], gravity: 420, life: [260, 520] }); vfx.emit(n / 3, { x, y, spread: 6, shape: 'puff', colors: ['#dffaff', '#7ed4fb'], size: [18 * s, 30 * s], grow: 1.3, life: [220, 420], alpha: .75, hold: .2 }); },
    burst: (x, y, p) => { vfx.emit(26 * p, { x, y, shape: 'drop', face: true, colors: ['#f2ffff', '#7edcff', '#2f9fe8'], size: [8, 20], grow: .45, angle: [-2.9, -.24], speed: [130, 430], gravity: 900, life: [420, 760] }); vfx.emit(9 * p, { x, y, spread: 14, shape: 'puff', colors: ['#ffffff', '#a9e8ff'], size: [30, 56], grow: 1.6, speed: [20, 90], drag: 3, life: [260, 520], alpha: .8, hold: .15 }); } },
  ice: { c: ['#3f8fd6', '#9fe6ff', '#ffffff'], ink: '#123a66',
    chunk: { shape: [[34, 0], [4, -12], [-30, -6], [-38, 0], [-30, 6], [4, 12]], facets: [[[[34, 0], [4, -12], [-30, -6], [-10, -1]], 2], [[[34, 0], [4, 12], [-30, 6], [-10, 3]], 0]] },
    trail: (x, y, n, s = 1) => { vfx.emit(n, { x, y, spread: 7 * s, shape: 'shard', colors: ['#ffffff', '#b5ecff'], size: [8 * s, 18 * s], grow: .3, speed: [10, 60], spin: [-5, 5], life: [260, 520] }); vfx.emit(n / 2, { x, y, spread: 8, shape: 'puff', colors: ['#d9f5ff'], size: [20, 38], grow: 1.5, life: [300, 600], alpha: .4, hold: .1 }); },
    burst: (x, y, p) => { vfx.emit(20 * p, { x, y, shape: 'shard', face: true, rot: 0, colors: ['#ffffff', '#c6f1ff', '#7cc8f0'], size: [12, 30], grow: .5, speed: [90, 380], drag: 2.4, gravity: 420, life: [380, 760], hold: .7 }); vfx.emit(9 * p, { x, y, spread: 16, shape: 'puff', colors: ['#f1fcff', '#b4e4f8'], size: [36, 64], grow: 1.8, speed: [10, 50], life: [500, 900], alpha: .5, hold: .15 }); vfx.emit(7, { x, y, spread: 34, shape: 'star', colors: ['#ffffff'], add: true, size: [12, 26], grow: 0, spin: [-1, 1], life: [300, 620], delay: [60, 260] }); } },
  bolt: { c: ['#5a4bff', '#ffd83a', '#ffffff'], ink: '#241a66',
    trail: (x, y, n, s = 1) => vfx.emit(n, { x, y, spread: 9 * s, shape: 'streak', face: true, colors: ['#ffffff', '#ffe768', '#8a7bff'], add: true, size: [5, 10], stretch: 2.6, speed: [40, 220], life: [120, 300] }),
    burst: (x, y, p) => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(.6), r = rnd(38, 74) * Math.min(1.4, p); lightning(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, i % 2 ? '#ffd83a' : '#8f80ff', { delay: rnd(120), life: rnd(140, 280), width: 3.6, jitter: .4 }); } vfx.emit(22 * p, { x, y, shape: 'streak', face: true, colors: ['#ffffff', '#ffe25a', '#8a7bff'], add: true, size: [5, 11], stretch: 3, speed: [160, 520], drag: 4, life: [180, 460] }); } },
  wind: { c: ['#3aa98f', '#a9f2dc', '#ffffff'], ink: '#0d3d38',
    trail: (x, y, n, s = 1) => vfx.emit(n, { x, y, spread: 11 * s, shape: 'streak', rot: 0, face: true, colors: ['#f2fffb', '#a5efdc'], size: [6, 12], stretch: 4, speed: [30, 120], life: [180, 380], alpha: .8 }),
    burst: (x, y, p) => { vfx.emit(26 * p, { x, y, orbit: [8, 26], turn: [7, 13], widen: [40, 130], vy: [-60, 12], shape: 'streak', colors: ['#ffffff', '#bdf6e6', '#6fd8bd'], size: [6, 13], stretch: 3.4, life: [320, 660] }); vfx.emit(7 * p, { x, y, shape: 'leaf', colors: ['#d5ffb8', '#8fd873'], size: [10, 17], speed: [60, 230], drag: 2, gravity: 120, spin: [-8, 8], life: [500, 900], grow: .6 }); } },
  leaf: { c: ['#2c7d32', '#85d94e', '#f1ffc4'], ink: '#143d1c',
    trail: (x, y, n, s = 1) => vfx.emit(n, { x, y, spread: 9 * s, shape: 'leaf', colors: ['#d9ff9a', '#7bd049', '#3d9640'], size: [10 * s, 20 * s], grow: .5, speed: [10, 90], spin: [-9, 9], gravity: 60, life: [340, 680] }),
    burst: (x, y, p) => { vfx.emit(26 * p, { x, y, shape: 'leaf', colors: ['#eaffb0', '#8edb4f', '#3f9a41'], size: [12, 25], grow: .5, speed: [90, 360], drag: 3, gravity: 170, spin: [-10, 10], life: [520, 1050] }); vfx.emit(12, { x, y, shape: 'glow', add: true, colors: ['#eaff9a', '#74d63c'], size: [8, 18], speed: [30, 160], drag: 2, vy: -40, life: [400, 800] }); } },
  earth: { c: ['#8a5a35', '#c08a55', '#ecc48c'], ink: '#38210f',
    chunk: { spin: true, shape: [[-25, 5], [-17, -18], [5, -25], [23, -12], [25, 10], [8, 24], [-13, 20]], facets: [[[[-17, -18], [5, -25], [9, -8], [-7, -3]], 2], [[[-13, 20], [-7, -3], [9, -8], [25, 10], [8, 24]], 0]] },
    trail: (x, y, n, s = 1) => { vfx.emit(n / 2, { x, y, spread: 7 * s, shape: 'rock', colors: ['#c08a55', '#8c5f38'], size: [6 * s, 14 * s], grow: .7, speed: [10, 90], gravity: 500, spin: [-7, 7], life: [300, 560] }); vfx.emit(n / 2, { x, y, spread: 9 * s, shape: 'puff', colors: ['#d8b27c', '#a98455'], size: [22 * s, 40 * s], grow: 1.6, life: [320, 640], alpha: .6, hold: .15 }); },
    burst: (x, y, p) => { vfx.emit(20 * p, { x, y, spread: 12, shape: 'rock', colors: ['#e0ad72', '#a87345', '#7a5030'], size: [9, 27], grow: .8, angle: [-2.8, -.34], speed: [150, 480], gravity: 1150, spin: [-9, 9], life: [520, 900], hold: .8 }); vfx.emit(14 * p, { x, y: y + 12, spread: 22, spreadY: 6, shape: 'puff', colors: ['#e2c08c', '#b28c5c'], size: [36, 68], grow: 1.9, angle: [-3.1, 0], speed: [30, 150], drag: 3, life: [460, 980], alpha: .7, hold: .15 }); } },
  poison: { c: ['#4a1a86', '#8be04a', '#eaffb0'], ink: '#1d0b3a',
    trail: (x, y, n, s = 1) => { vfx.emit(n / 2, { x, y, spread: 8 * s, shape: 'bubble', colors: ['#c4ff7a', '#8cdb4e'], size: [7, 17], grow: 1.2, vy: [-60, -20], speed: [0, 40], life: [360, 700] }); vfx.emit(n / 2, { x, y, spread: 8, shape: 'puff', colors: ['#7ec242', '#5a2f94'], size: [22, 40], grow: 1.5, life: [340, 640], alpha: .55, hold: .15 }); },
    burst: (x, y, p) => { vfx.emit(18 * p, { x, y, spread: 14, shape: 'bubble', colors: ['#e3ffa0', '#93e04e', '#8c55d0'], size: [8, 25], grow: 1.25, speed: [40, 190], drag: 2.4, vy: [-90, -20], life: [480, 1000], hold: .8 }); vfx.emit(12 * p, { x, y, spread: 18, shape: 'puff', colors: ['#86cc45', '#6d3bae', '#3f1c70'], size: [40, 72], grow: 1.6, speed: [20, 100], drag: 2, life: [620, 1100], alpha: .6, hold: .2 }); } },
  holy: { c: ['#e09a28', '#ffe27a', '#ffffff'], ink: '#6b3a05',
    trail: (x, y, n, s = 1) => vfx.emit(n, { x, y, spread: 9 * s, shape: ['star', 'glow'], add: true, colors: ['#ffffff', '#ffe88c', '#ffb43a'], size: [8 * s, 20 * s], grow: 0, speed: [5, 50], spin: [-2, 2], life: [280, 620] }),
    burst: (x, y, p) => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + rnd(.3), L = rnd(60, 125) * Math.min(1.4, p); vfx.draw(420, (g, k) => { g.translate(x, y); g.rotate(a + k * .25); g.globalAlpha = (1 - k) * .75; g.fillStyle = i % 2 ? '#ffe98e' : '#fff8dc'; const l = L * Math.min(1, k / .25); g.beginPath(); g.moveTo(10, 0); g.lineTo(l, -7 * (1 - k)); g.lineTo(l, 7 * (1 - k)); g.fill(); }); } vfx.emit(20 * p, { x, y, shape: 'star', add: true, colors: ['#ffffff', '#ffe27a'], size: [10, 27], grow: 0, speed: [50, 260], drag: 3, spin: [-3, 3], life: [420, 900] }); } },
  dark: { c: ['#33104e', '#a24bf0', '#f3d1ff'], ink: '#14051f',
    trail: (x, y, n, s = 1) => { vfx.emit(n / 2, { x, y, spread: 8 * s, shape: 'puff', colors: ['#6f2cae', '#2a1040'], size: [24 * s, 44 * s], grow: .5, life: [280, 560], alpha: .85 }); vfx.emit(n / 2, { x, y, spread: 8, shape: 'glow', add: true, colors: ['#f0b8ff', '#a03cff'], size: [8, 20], speed: [10, 60], life: [240, 480] }); },
    burst: (x, y, p) => { vfx.emit(13 * p, { x, y, spread: 14, shape: 'puff', colors: ['#8638d0', '#401763', '#1b0a2a'], size: [44, 78], grow: 1.3, speed: [20, 120], drag: 3, life: [460, 900], alpha: .85, hold: .3 }); vfx.emit(24 * p, { x, y, shape: 'streak', face: true, add: true, colors: ['#fbe0ff', '#c76bff', '#6a24d0'], size: [6, 13], stretch: 2.6, speed: [120, 420], drag: 3.4, life: [280, 640] }); } },
  blood: { c: ['#6f0716', '#f0283f', '#ffc2c2'], ink: '#30030a',
    trail: (x, y, n, s = 1) => vfx.emit(n, { x, y, spread: 6 * s, shape: 'drop', face: true, colors: ['#ff6b78', '#d1142c'], size: [7, 15], speed: [20, 90], gravity: 460, life: [280, 520], grow: .5 }),
    burst: (x, y, p) => { vfx.emit(26 * p, { x, y, shape: 'drop', face: true, colors: ['#ff7f86', '#e01f38', '#8d0a1e'], size: [8, 21], grow: .5, speed: [110, 420], gravity: 780, life: [400, 760] }); } },
  candy: { c: ['#d33f8d', '#ff9fd2', '#ffffff'], ink: '#5c1240',
    trail: (x, y, n, s = 1) => vfx.emit(n, { x, y, spread: 9 * s, shape: ['heart', 'star', 'bubble'], colors: ['#ffffff', '#ffb4dc', '#ff6fb5'], size: [9, 18], grow: .6, speed: [10, 70], spin: [-3, 3], life: [360, 700] }),
    burst: (x, y, p) => vfx.emit(28 * p, { x, y, shape: ['heart', 'star', 'bubble'], colors: ['#fff0fa', '#ffa4d6', '#ff5fae'], size: [12, 25], grow: .5, speed: [90, 330], drag: 2.6, gravity: 190, spin: [-5, 5], life: [520, 1000] }) },
  sonic: { c: ['#1d5f8f', '#69e4ff', '#ffffff'], ink: '#08283f',
    trail: (x, y, n) => vfx.emit(n / 2, { x, y, shape: 'note', face: true, rot: 0, colors: ['#e2fbff', '#69d9f5'], size: [18, 30], grow: 1.8, speed: [40, 80], life: [240, 420], alpha: .8 }),
    burst: (x, y, p) => { for (let i = 0; i < 4; i++) shockwave(x, y, 58 + i * 22, i % 2 ? '#69e4ff' : '#eafcff', { delay: i * 70, flat: .9, width: 7, life: 420 }); vfx.emit(16 * p, { x, y, shape: 'streak', face: true, add: true, colors: ['#ffffff', '#69e4ff'], size: [5, 11], stretch: 3, speed: [160, 420], drag: 4, life: [200, 460] }); } },
  steel: { c: ['#8a4a1c', '#ffcf7a', '#ffffff'], ink: '#2a1a12',
    trail: (x, y, n) => vfx.emit(n, { x, y, spread: 6, shape: 'streak', face: true, add: true, colors: ['#ffffff', '#ffd27a'], size: [4, 9], stretch: 2.6, speed: [30, 160], gravity: 300, life: [160, 340] }),
    burst: (x, y, p) => { vfx.emit(28 * p, { x, y, shape: 'streak', face: true, add: true, colors: ['#ffffff', '#ffe08a', '#ff8d2e'], size: [5, 13], stretch: 3, speed: [170, 560], drag: 3.6, gravity: 420, life: [240, 620] }); vfx.emit(6 * p, { x, y, spread: 10, shape: 'puff', colors: ['#d9d2c8', '#8f8a86'], size: [30, 50], grow: 1.7, speed: [20, 80], drag: 3, life: [300, 600], alpha: .5, hold: .15 }); } }
};

/** 맞는 순간의 섬광: 하얗게 타는 중심에서 길이가 제각각인 빛줄기가 뻗는다 */
export function flash(x, y, r, el) {
  const rays = Array.from({ length: 15 }, (_, i) => [i / 15 * Math.PI * 2 + rnd(-.17, .17), rnd(.62, 1.7), rnd(.05, .13)]);
  vfx.draw(230, (g, k) => {
    const open = 1 - (1 - Math.min(1, k / .3)) ** 3, fade = k > .3 ? (1 - (k - .3) / .7) ** 1.6 : 1;
    g.translate(x, y);
    const core = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.25);
    core.addColorStop(0, '#ffffff'); core.addColorStop(.28, el.c[2]); core.addColorStop(.55, el.c[1] + '88'); core.addColorStop(1, el.c[1] + '00');
    g.globalAlpha = fade; g.fillStyle = core; g.beginPath(); g.arc(0, 0, r * 1.25, 0, 7); g.fill();
    for (const [a, len, w] of rays) {
      const L = r * len * open, tip = g.createLinearGradient(0, 0, L, 0);
      tip.addColorStop(0, '#ffffff'); tip.addColorStop(.5, el.c[2] + 'cc'); tip.addColorStop(1, el.c[1] + '00');
      g.save(); g.rotate(a); g.fillStyle = tip; g.beginPath(); g.moveTo(0, -r * w * fade); g.lineTo(L, 0); g.lineTo(0, r * w * fade); g.fill(); g.restore();
    }
  });
}

/* ---------- 동작별 연출. at = 타격 순간(ms), p = 세기 ---------- */
const feet = to => to.y + 42;
const styles = {
  slash(c) { const { to, el, at, p } = c; [[-.62, 0], [.7, 95]].forEach(([a, d], i) => crescent(to.x, to.y, c.angle + a + (i ? Math.PI : 0), 210 * p, 30, [el.c[0], el.c[1], '#ffffff'], at - 45 + d)); c.hit(at + 20); },
  bite(c) {
    const { to, el, at } = c;
    vfx.draw(330, (g, k) => {
      const shut = k < .36 ? (k / .36) ** 3 : 1, gap = 74 * (1 - shut) + 3, fade = k > .55 ? 1 - (k - .55) / .45 : 1;
      g.translate(to.x, to.y); g.globalAlpha = fade;
      for (const side of [-1, 1]) for (let i = -3; i <= 3; i++) { const L = 42 - Math.abs(i) * 6, x = i * 17 + (side > 0 ? 8 : 0), y0 = side * (gap + 34); g.fillStyle = el.ink; g.beginPath(); g.moveTo(x - 11, y0); g.lineTo(x, y0 - side * (L + 7)); g.lineTo(x + 11, y0); g.fill(); g.fillStyle = Math.abs(i) % 2 ? el.c[2] : '#ffffff'; g.beginPath(); g.moveTo(x - 8, y0); g.lineTo(x, y0 - side * L); g.lineTo(x + 8, y0); g.fill(); }
    }, { delay: at - 118, add: false });
    c.hit(at);
  },
  smash(c) { const { to, el, at, p } = c; crack(to.x, feet(to), 78 * p, el.ink, at); shockwave(to.x, feet(to), 118 * p, el.c[2], { delay: at }); shockwave(to.x, feet(to), 82 * p, el.c[1], { delay: at + 60, width: 16 }); vfx.emit(12, { x: to.x, y: feet(to), delay: at, shape: 'puff', colors: ['#cdb08a', '#8f7355'], spread: 26, spreadY: 5, angle: [-3.1, 0], speed: [60, 190], drag: 4, size: [28, 48], grow: 1.9, life: [420, 820], alpha: .6, hold: .1 }); c.hit(at, 1.15); },
  stab(c) {
    const { to, el, at, angle } = c;
    vfx.draw(260, (g, k) => { g.translate(to.x, to.y); g.rotate(angle); const L = 150, s = 1 - (1 - Math.min(1, k / .3)) ** 3, w = 15 * (1 - k); g.globalAlpha = 1; for (const [q, col] of [[1.9, el.c[0]], [1.2, el.c[1]], [.5, '#ffffff']]) { g.fillStyle = col; g.beginPath(); g.moveTo(-L + 60 * k, 0); g.lineTo(L * s - 26, -w * q); g.lineTo(L * s, 0); g.lineTo(L * s - 26, w * q); g.fill(); } }, { delay: at - 40 });
    vfx.emit(14, { x: to.x, y: to.y, delay: at, shape: 'streak', face: true, add: true, colors: ['#ffffff', el.c[1]], size: [5, 11], stretch: 3.4, angle: [angle - .35, angle + .35], speed: [240, 640], drag: 4, life: [180, 420] });
    c.hit(at, .85);
  },
  whip(c) {
    const { to, el, at } = c;
    vfx.draw(360, (g, k) => { const s = Math.min(1, k / .36), fade = k > .5 ? 2 - k * 2 : 1; g.translate(to.x, to.y); g.rotate(c.angle); g.globalAlpha = fade; const line = (w, col) => { g.strokeStyle = col; g.beginPath(); for (let i = 0; i <= 22 * s; i++) { const q = i / 22, x = -120 + q * 200, y = Math.sin(q * 7 - k * 13) * 40 * (1 - q * .7) * (1 - s * .55); g.lineWidth = w * (1.25 - q); g[i ? 'lineTo' : 'moveTo'](x, y); if (i) { g.stroke(); g.beginPath(); g.moveTo(x, y); } } }; line(19, el.ink); line(12, el.c[1]); line(4, '#ffffff'); }, { delay: at - 130, add: false });
    c.hit(at);
  },
  shot(c) { projectile(c, 0); },
  lob(c) { projectile(c, 95); },
  beam(c) {
    const { from, to, el, at } = c;
    vfx.emit(20, { x: from.x, y: from.y, delay: [0, at - 170], orbit: [46, 78], turn: [4, 8], widen: -190, shape: 'glow', add: true, colors: [el.c[1], el.c[2]], size: [8, 17], life: [200, 340] });
    beam(from, to, [el.c[0], el.c[1], '#ffffff'], { delay: at - 80, life: 480, width: 44 });
    for (let i = 0; i < 4; i++) c.later(at + i * 80, () => el.trail(to.x, to.y, 7, 1.3));
    c.hit(at);
  },
  wave(c) {
    const { from, to, el, at } = c, n = 9, start = at - 250;
    for (let i = 0; i < n; i++) c.later(start + i * 32, () => { const q = i / (n - 1), x = from.x + (to.x - from.x) * q, y = from.y + (to.y - from.y) * q, w = 26 + q * 46; for (let j = -2; j <= 2; j++) el.trail(x + c.nx * w * j * .5, y + c.ny * w * j * .5, 3, 1.15 + q * .5); });
    surge(from, to, el.c, { delay: start });
    c.hit(at, 1.1);
  },
  storm(c) {
    const { to, el, at } = c;
    vfx.draw(780, (g, k) => {   // 아래가 좁고 위가 벌어진 소용돌이 띠
      const rise = Math.min(1, k / .3), fade = k > .68 ? 1 - (k - .68) / .32 : 1;
      g.translate(to.x, feet(to));
      for (let i = 0; i < 13; i++) {
        const q = i / 12; if (q > rise) break;
        const r = 15 + q ** 1.4 * 62, y = -q * 148, a = k * 30 + i * .85, sway = Math.sin(k * 16 + q * 4) * 9 * q;
        for (const [w, col, o] of [[13, el.c[0], 0], [9, el.c[1], .5], [3.5, el.c[2], 1]]) { g.globalAlpha = fade * .85; g.strokeStyle = col; g.lineWidth = w * (.55 + q * .6); g.beginPath(); g.ellipse(sway, y, r, r * .3, -.08, a + o * .4, a + 3.7); g.stroke(); }
      }
    }, { delay: at - 280, add: false });
    for (let i = 0; i < 8; i++) c.later(at - 260 + i * 62, () => vfx.emit(9, { x: to.x, y: feet(to), orbit: [12, 34], turn: [9, 15], widen: [30, 95], vy: [-250, -90], shape: ['streak', 'puff'], colors: [el.c[2], el.c[1], el.c[0]], size: [12, 28], stretch: 1.7, life: [380, 700], alpha: .85 }));
    for (let i = 0; i < 5; i++) c.later(at - 180 + i * 90, () => el.trail(to.x + rnd(-34, 34), feet(to) - i * 24, 6, 1.2));
    shockwave(to.x, feet(to), 84, el.c[1], { delay: at - 200, life: 520 });
    c.hit(at);
  },
  rain(c) {
    const { to, el, at } = c;
    if (el === ELEMENTS.bolt) { for (let i = 0; i < 5; i++) { const x = to.x + (i ? rnd(-58, 58) : 0); lightning(x + rnd(-40, 40), to.y - 330, x, feet(to), i % 2 ? '#8f80ff' : '#ffd83a', { delay: at - 60 + i * 65, life: 230, width: i ? 6 : 10, jitter: .14 }); c.later(at - 40 + i * 65, () => el.trail(x, feet(to), 9, 1.2)); } c.hit(at, 1.15); return; }
    for (let i = 0; i < 13; i++) { const x = to.x + rnd(-62, 62), y = feet(to) + rnd(-14, 14), t = at - 170 + i * 34; vfx.draw(170, (g, k) => { const y1 = y - 280 * (1 - k); g.fillStyle = i % 3 ? el.c[1] : '#ffffff'; g.globalAlpha = .95; g.beginPath(); g.moveTo(x - 5, y1); g.lineTo(x + 5, y1); g.lineTo(x + 16, y1 - 105); g.fill(); }, { delay: t }); c.later(t + 165, () => el.trail(x, y, 4)); }
    c.hit(at, .9);
  },
  buff(c) { const { from, el } = c; vfx.emit(30, { x: from.x, y: feet(from), spread: 46, spreadY: 8, shape: ['streak', 'glow'], rot: -Math.PI / 2, add: true, colors: [el.c[2], el.c[1]], size: [9, 19], stretch: 2.2, vy: [-240, -90], life: [380, 760], delay: [0, 280] }); shockwave(from.x, feet(from), 74, el.c[1], { life: 460 }); c.later(60, () => el.trail(from.x, from.y, 10, 1.3)); },
  guard(c) {
    const { to, el } = c, hex = [];
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) hex.push([q * 33, (r + q / 2) * 38, rnd(.2)]);
    vfx.draw(720, (g, k) => { g.translate(to.x, to.y); for (const [x, y, d] of hex) { const dist = Math.hypot(x, y) / 90, t = k * 1.5 - dist * .35 - d; if (t <= 0 || t >= 1) continue; g.globalAlpha = Math.sin(t * Math.PI) * .95; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 20, y + Math.sin(a) * 20); } g.closePath(); g.fillStyle = el.c[1] + '44'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = el.c[2]; g.stroke(); } });
    vfx.emit(12, { x: to.x, y: to.y, spread: 52, shape: 'star', add: true, colors: ['#ffffff', el.c[1]], size: [10, 22], grow: 0, life: [260, 520], delay: [140, 420] });
  },
  heal(c) { const { to } = c; vfx.emit(16, { x: to.x, y: feet(to), spread: 48, spreadY: 16, shape: 'plus', colors: ['#f0fff2', '#6ff0a2', '#2fc977'], rot: 0, size: [10, 23], grow: .7, vy: [-150, -60], drag: .6, life: [560, 1000], delay: [0, 340] }); vfx.emit(22, { x: to.x, y: feet(to), spread: 52, spreadY: 12, shape: 'glow', add: true, colors: ['#d8ffe4', '#4fe08c'], size: [8, 20], vy: [-190, -60], life: [460, 900], delay: [0, 360] }); shockwave(to.x, feet(to), 80, '#7dffb0', { life: 600 }); },
  field(c) { const { el, from } = c; for (let i = 0; i < 3; i++) shockwave(from.x, feet(from), 210 + i * 70, i % 2 ? el.c[2] : el.c[1], { delay: i * 110, life: 760, width: 15 }); for (let i = 0; i < 6; i++) c.later(i * 60, () => el.trail(from.x + rnd(-130, 130), from.y + rnd(-50, 60), 7, 1.3)); }
};
/** 덩어리로 날아가는 원소(바위·얼음): 외곽선, 면, 밝은 면 */
function chunk(g, el) {
  const { shape, facets } = el.chunk, poly = (pts, m = 1) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * m, y * m)); g.closePath(); };
  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = el.ink; poly(shape); g.stroke(); g.fillStyle = el.c[1]; g.fill();
  facets.forEach(([pts, tone]) => { poly(pts); g.fillStyle = el.c[tone]; g.fill(); });
}
function projectile(c, arc) {
  const { from, to, el, at } = c, start = at - 230, x = from.x, y = from.y - 6;
  vfx.emit(12, { x, y, delay: [0, start - 60], orbit: [34, 56], turn: [5, 9], widen: -170, shape: 'glow', add: true, colors: [el.c[1], el.c[2]], size: [7, 14], life: [130, 210] });
  let px = x, py = y;
  vfx.draw(230, (g, k) => {
    const q = k * k * .45 + k * .55, cx = x + (to.x - x) * q, cy = y + (to.y - y) * q - Math.sin(q * Math.PI) * arc, a = Math.atan2(cy - py, cx - px) || c.angle;
    el.trail(cx, cy, 4, 1); px = cx; py = cy;
    g.translate(cx, cy);
    if (el.chunk) { g.rotate(el.chunk.spin ? k * 9 : a); return chunk(g, el); }
    g.rotate(a);
    for (const [s, col] of [[1.5, el.c[0]], [1, el.c[1]], [.5, '#ffffff']]) { g.fillStyle = col; g.beginPath(); g.moveTo(15 * s, 0); g.bezierCurveTo(12 * s, -14 * s, -8 * s, -12 * s, -46 * s, 0); g.bezierCurveTo(-8 * s, 12 * s, 12 * s, 14 * s, 15 * s, 0); g.fill(); }
  }, { delay: start, add: !el.chunk });
  c.hit(at);
}

/** 카드가 아니라 캐릭터 몸의 중심. 그 카드가 필드에 없으면 null */
export function bodyPoint(arena, uid) {
  const card = uid && state_presentation_coordinates.battleEntityElement(uid), stage = card?.querySelector('.unit-stage') || card,
    p = stage && state_presentation_coordinates.VfxCoordinateOwner.point(arena, stage);
  return p ? { x: p.x, y: p.y + p.height * .1, width: p.width, height: 140 } : null;
}
export function caption(arena, text, from, el) {
  const label = visualNode(arena, 'skill-title', text, 1000);
  positionFx(label, { x: from.x, y: from.y - 58 });
  label.style.setProperty('--ink', el.ink); label.style.setProperty('--tone', el.c[1]);
  label.setAttribute('aria-hidden', 'true');
}

/** 기술 한 번. still이면 시전자가 움직이지 않는다(연타의 둘째 발부터) */
export function strike(arena, event, { element, style, range = event.targetUid && event.targetUid !== event.uid ? 'ranged' : 'self', power = 1, still = false, solo = false }) {
  const from = bodyPoint(arena, event.uid), to = bodyPoint(arena, event.targetUid) || from, el = ELEMENTS[element] || ELEMENTS.steel;
  if (!from || !vfx.ready) return;
  const at = CONTACT_MS[range] - 34; // 캔버스가 두 프레임 늦게 뜨는 만큼 당긴다
  if (event.phase === 'impact') { vfx.draw(1, () => {}, { delay: at, end: () => el.burst(to.x, to.y, power) }); return; }
  if (!still) act(event.uid, from, to, range, style);
  const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const context = {
    from, to, el, at, p: Math.min(1.25, Math.max(.85, to.width / 190)) * power,
    angle: Math.atan2(to.y - from.y, to.x - from.x), nx: -(to.y - from.y) / d, ny: (to.x - from.x) / d,
    later: (delay, run) => vfx.draw(1, () => {}, { delay: Math.max(0, delay), end: run }),
    hit(delay, scale = 1) { context.later(delay, () => { flash(to.x, to.y, 74 * scale * power, el); el.burst(to.x, to.y, scale * power); }); }
  };
  const play = solo && own?.acts[event.skillId];
  if (play) play(own.toolkit(context, ELEMENTS, styles)); else styles[style](context);
}
export function playSkill(arena, event) {
  const from = arena && bodyPoint(arena, event.uid), fx = skillFxFor(event);
  if (!from) return;
  if (event.skillName && event.phase !== 'impact') caption(arena, event.skillName, from, ELEMENTS[fx.element]);
  strike(arena, event, { ...fx, solo: true });
}
