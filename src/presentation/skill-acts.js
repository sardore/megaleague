// 기술마다 하나뿐인 연출. 타일에 그려진 문양이 그대로 나와서 휘두르고, 내려찍고, 물어뜯는다.
// 원소(색·입자)와 타격 시각은 skill-catalog.js 가 정하고, 여기서는 "무엇이 어떻게 움직이는가"만 정한다.
import { loadSkillSprite } from './skill-sprite.js';
import { remake } from './redraw.js';
import { vfx, rnd, crescent, shockwave, lightning, beam, crack, fault, erupt, meteor } from './vfx-canvas.js';

const PI = Math.PI, SIZE = 168;
const paths = new Map(), painted = new Map();
remake(painted);
/** 문양 그림을 한 번만 받아 둔다. 못 받으면 문양 없이 입자만 나온다. */
export const loadShapes = () => loadSkillSprite().then(svg => {
  for (const [, id, d] of svg.matchAll(/<symbol id="([^"]+)"[^>]*><path d="([^"]+)"/g)) paths.set(id, d);
});
/* 흙색은 경기장 바닥에 묻혀서 문양만 더 밝게, 쇠는 불꽃색 대신 은빛으로 칠한다 */
const EARTH = ['#a85f2a', '#f4b566', '#fff3d6'], METAL = ['#56637f', '#c3cfe3', '#ffffff'];
function paint(name, el) {
  const key = name + el.c[1];
  if (painted.has(key)) return painted.get(key);
  const d = paths.get(name);
  if (!d) return null;
  const image = document.createElement('canvas'), g = image.getContext('2d'), path = new Path2D(d);
  image.width = image.height = SIZE * 2;
  g.scale(SIZE * 2 / 580, SIZE * 2 / 580); g.translate(34, 34);
  g.lineJoin = 'round'; g.lineWidth = 24; g.strokeStyle = el.ink;
  g.shadowColor = el.c[1]; g.shadowBlur = 34; g.stroke(path); g.shadowBlur = 0; g.stroke(path);
  const tones = el.c[1] === '#c08a55' ? EARTH : el.c[1] === '#ffcf7a' ? METAL : el.c, tone = g.createLinearGradient(80, 0, 200, 512);
  [tones[2], tones[1], tones[0]].forEach((c, i) => tone.addColorStop([0, .4, 1][i], c));
  g.fillStyle = tone; g.fill(path);
  g.save(); g.clip(path);   // 왼쪽 위에서 빛이 든 것처럼 가장자리를 깎는다
  const bevel = (dx, dy, color, width, alpha) => { g.save(); g.translate(dx, dy); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.stroke(path); g.restore(); };
  bevel(-7, -9, el.ink, 26, .5); bevel(7, 9, '#ffffff', 11, .75);
  const shine = g.createRadialGradient(150, 90, 0, 150, 90, 330); shine.addColorStop(0, '#ffffffa0'); shine.addColorStop(1, '#ffffff00'); g.fillStyle = shine; g.fillRect(0, 0, 512, 512);
  g.restore();
  if (painted.size > 27) painted.delete(painted.keys().next().value);
  painted.set(key, image);
  return image;
}
const ease = { in: k => k * k * k, out: k => 1 - (1 - k) ** 3, io: k => k * k * (3 - 2 * k), lin: k => k };
/** 자리표 [진행, x, y, 회전, 크기, 투명도, 가속] 사이를 잇는다 */
function between(frames, k) {
  let i = 1;
  while (i < frames.length - 1 && frames[i][0] < k) i++;
  const a = frames[i - 1], b = frames[i], q = ease[b[6] || 'io'](Math.min(1, Math.max(0, (k - a[0]) / (b[0] - a[0] || 1))));
  return [1, 2, 3, 4, 5].map(n => (a[n] ?? 1) + ((b[n] ?? 1) - (a[n] ?? 1)) * q);
}

/** 기술 한 번에 쓰는 도구. c는 skill-fx.js 의 strike 가 만든 맥락 */
export function toolkit(c, E, styles) {
  const { from, to, at } = c, floor = to.y + 42, home = from.y + 42, side = to.x < from.x - 8 ? -1 : 1, down = to.y > from.y ? 1 : -1;
  const t = {
    ...c, E, floor, home, side, down,
    base: style => styles[style](c),
    /** 문양 하나를 자리표대로 움직인다. 자리는 o.on(기본 대상) 기준. ghost = 잔상 수 */
    prop(name, life, frames, { delay = 0, el = c.el, on = to, ghost = 3, flip = 1, pivot = [.5, .5], size = 1, tall = 1 } = {}) {
      const s = SIZE * size * Math.min(1.1, c.p);
      vfx.draw(life, (g, k) => {
        const image = paint(name, el);
        if (!image) return;
        for (let j = ghost; j >= 0; j--) {
          const [x, y, r, z, a] = between(frames, Math.max(0, k - j * 16 / life));
          if (a <= .01 || z <= .01) continue;
          g.save(); g.translate(on.x + x, on.y + y); g.rotate(r); g.scale(flip * z, z * tall);
          g.globalAlpha = Math.min(1, a) * (j ? .3 / j : 1);
          g.drawImage(image, -s * pivot[0], -s * pivot[1], s, s); g.restore();
        }
      }, { delay: Math.max(0, delay), add: false });
      const [x, y, , z] = between(frames, .82);
      c.later(delay + life * .8, () => { for (let i = 0; i < 4; i++) el.trail(on.x + x + rnd(-.3, .3) * s * z, on.y + y + rnd(-.3, .3) * s * z, 4, 1.1); });
    },
    /** 시전자에게서 대상으로 날아간다. nat = 그림이 원래 향한 각도 */
    fly(name, { nat = PI / 4, arc = 0, spin = 0, size = .62, when = at, life = 230, past = 0, dx = 0, dy = 0, el = c.el, a = from, b = to } = {}) {
      let px = a.x, py = a.y;
      const s = SIZE * size;
      vfx.draw(life, (g, k) => {
        const image = paint(name, el), q = (k * .6 + k * k * .4) * (1 + past), x = a.x + (b.x + dx - a.x) * q, y = a.y - 8 + (b.y + dy - a.y + 8) * q - Math.sin(Math.min(1, q) * PI) * arc;
        const r = spin ? k * spin : Math.atan2(y - py, x - px) - nat;
        px = x; py = y; el.trail(x, y, 2, .9);
        if (!image) return;
        g.translate(x, y); g.rotate(r); g.drawImage(image, -s / 2, -s / 2, s, s);
      }, { delay: Math.max(0, when - life), add: false });
    },
    /** 위에서 떨어져 찍힌다 */
    drop(name, { when = at, size = 1, tilt = 0, dx = 0, stay = 260, el = c.el, quiet } = {}) {
      const fall = 190, life = fall + stay, h = fall / life;
      t.prop(name, life, [[0, dx, -300, tilt * 2.4, 1.15, 0], [.06, dx, -270, tilt * 2, 1.15, 1], [h, dx, -8, tilt, 1, 1, 'in'], [h + .06, dx, 4, tilt, .93, 1, 'out'], [h + .16, dx, -6, tilt, 1.02, 1], [.72, dx, -4, tilt, 1, 1], [1, dx, -4, tilt, 1.05, 0]], { delay: when - fall, size, el, ghost: 4 });
      if (!quiet) { crack(to.x + dx, floor, 80 * size, el.ink, when); shockwave(to.x + dx, floor, 130 * size, el.c[2], { delay: when }); }
    },
    /** 손잡이를 축으로 크게 휘두른다 */
    swing(name, a0, a1, { when = at, size = 1.15, pivot = [.1, .9], x = -70, y = 62, flip = side, el = c.el, arc = true } = {}) {
      t.prop(name, 480, [[0, x * flip, y, a0 * flip, .9, 0], [.2, x * flip, y, (a0 - .35) * flip, 1, 1, 'out'], [.46, x * flip, y, a1 * flip, 1.06, 1, 'in'], [.7, x * flip, y, (a1 + .12) * flip, 1.04, 1, 'out'], [1, x * flip, y, (a1 + .14) * flip, 1, 0]], { delay: when - 210, size, pivot, flip, el, ghost: 5 });
      if (arc) crescent(to.x, to.y, .5 * flip + (flip < 0 ? PI : 0), 200, 28, [el.c[0], el.c[1], '#ffffff'], when - 40);
    },
    /** 커다란 머리·턱이 나타나 덥석 문다 */
    chomp(name, { when = at, size = 1.1, el = c.el, turn = .16, flip = side } = {}) {
      t.prop(name, 520, [[0, -46 * flip, -26 * -down, -turn * flip, .7, 0], [.22, -52 * flip, 34 * -down, -turn * 1.6 * flip, 1.3, 1, 'out'], [.4, 6 * flip, 0, turn * flip, 1, 1, 'in'], [.5, 10 * flip, 5, turn * 1.7 * flip, 1.05, 1], [.6, 2 * flip, -3, 0, 1, 1], [.72, 8 * flip, 3, turn * flip, 1.02, 1], [1, 12 * flip, 0, turn * flip, 1.12, 0]], { delay: when - 208, size, flip, el });
    },
    /** 시전자 쪽에서 대상을 뚫고 지나간다(돌진) */
    lunge(name, { when = at, size = 1, el = c.el, tilt = -.5, flip = side } = {}) {
      const bx = (from.x - to.x) * .62, by = (from.y - to.y) * .62, r = tilt * -down * flip;
      t.prop(name, 430, [[0, bx, by, r, .55, 0], [.14, bx * .95, by * .95, r, .7, 1], [.42, 0, 0, r, 1.1, 1, 'in'], [.6, -bx * .07, -by * .07, r, 1.16, 1, 'out'], [1, -bx * .2, -by * .2, r, 1.25, 0]], { delay: when - 180, size, flip, el, ghost: 6 });
      for (let i = 0; i < 5; i++) c.later(when - 150 + i * 30, () => el.trail(to.x + bx * (1 - i / 5), to.y + by * (1 - i / 5), 5, 1.2));
    },
    /** 바닥에서 솟아 떠 있다 사라진다 */
    rise(name, { on = to, delay = 0, life = 900, size = 1, el = c.el, y = -6, sway = 0, end = -26 } = {}) {
      t.prop(name, life, [[0, 0, 60 + y, -sway, .25, 0], [.2, 0, y - 12, sway, 1.12, 1, 'out'], [.3, 0, y, 0, 1, 1], [.5, 0, y - 4, -sway, 1.02, 1], [.72, 0, y, sway, 1, 1], [1, 0, y + end, 0, 1.08, 0]], { on, delay, size, el, ghost: 0 });
    },
    /** 양쪽으로 펼쳐 한 번 크게 치는 날개 */
    wings(name, { on = to, delay = 0, size = 1, el = c.el, nat = 1 } = {}) {
      for (const f of [-1, 1]) t.prop(name, 620, [[0, 26 * f, 12, .9 * f, .4, 0], [.24, 74 * f, -26, -.5 * f, 1.05, 1, 'out'], [.44, 66 * f, 10, .55 * f, 1, 1, 'in'], [.62, 76 * f, -12, -.15 * f, 1, 1, 'out'], [1, 82 * f, -30, -.3 * f, 1.05, 0]], { on, delay, size, el, flip: f * nat, ghost: 3 });
    },
    /** 바닥에 눕힌 문양이 돌며 퍼진다 */
    seal(name, { on = to, delay = 0, size = 1.4, el = c.el, spin = 1.6, life = 820 } = {}) {
      vfx.draw(life, (g, k) => {
        const image = paint(name, el), s = SIZE * size * ease.out(Math.min(1, k / .3));
        if (!image) return;
        g.translate(on.x, on.y + 42); g.scale(1, .42); g.rotate(k * spin); g.globalAlpha = k > .65 ? (1 - k) / .35 : .95; g.drawImage(image, -s / 2, -s / 2, s, s);
      }, { delay, add: false, ground: true });
    },
    /** 앞을 가로막고 버티는 것 */
    wall(name, { on = to, delay = 0, size = 1, el = c.el, life = 760 } = {}) {
      t.prop(name, life, [[0, 0, 70, 0, .7, 0], [.16, 0, -8, 0, 1.12, 1, 'out'], [.25, 0, 2, 0, .97, 1], [.7, 0, 0, 0, 1, 1], [1, 0, 0, 0, 1.12, 0]], { on, delay, size, el, ghost: 0 });
      vfx.emit(9, { x: on.x, y: on.y, spread: 50, shape: 'star', add: true, colors: ['#ffffff', el.c[1]], size: [10, 20], life: [240, 480], delay: [delay + 90, delay + 340] });
    },
    /** 한쪽에서 다른 쪽으로 흘러가는 것(흡수·전달·회복) */
    stream(a, b, n, colors, { delay = at, shape = 'glow', size = [12, 22], add = true, gap = 26, bend = 70 } = {}) {
      for (let i = 0; i < n; i++) { const w = rnd(-bend, bend), s = rnd(...size), color = colors[i % colors.length]; vfx.draw(440, (g, k) => { const q = ease.io(k), x = a.x + (b.x - a.x) * q + Math.sin(q * PI) * w, y = a.y + (b.y - a.y) * q - Math.sin(q * PI) * 34; vfx.emit(1, { x, y, shape, add, colors: [color], size: s, rot: 0, grow: .2, life: 210 }); }, { delay: delay + i * gap }); }
    },
    /** 땅이 시전자에서 대상까지 갈라진다 */
    fissure(hot, when = at) {
      const pts = fault({ x: from.x, y: home }, { x: to.x, y: floor }, { delay: when - 216, hot });
      for (let i = 1; i < pts.length; i += 2) { const [x, y] = pts[i], wait = when - 210 + i / 26 * 200; vfx.emit(2, { x, y, delay: wait, shape: 'rock', colors: ['#f0c48e', '#b5794f', '#6a4036'], size: [6, 17], grow: .8, angle: [-2.3, -.84], speed: [110, 320], gravity: 1000, spin: [-8, 8], life: [400, 700], hold: .85 }); vfx.emit(1, { x, y, delay: wait, shape: 'puff', colors: ['#ecca98', '#a97a55'], size: [24, 44], grow: 1.7, vy: [-50, -10], life: [420, 760], alpha: .55, hold: .15, ground: true }); if (hot) vfx.emit(3, { x, y, delay: [wait, wait + 620], spread: 5, shape: ['glow', 'flame'], add: true, colors: ['#fff0b0', '#ff9a2e', '#c22a08'], size: [6, 17], vy: [-150, -40], life: [320, 640], rot: 0 }); }
    },
    /** 대상 위에 뜬 구름 */
    cloud(colors, { y = -82, life = 900, delay = 0 } = {}) {
      const puff = (n, dy, spread, color, size) => vfx.emit(n, { x: to.x, y: to.y + y + dy, spread, spreadY: 5, delay: [delay, delay + 90], shape: 'puff', colors: [color], size, grow: 1.08, vx: [-8, 8], life: [life * .85, life], hold: .72, fadeIn: .14 });
      puff(9, 6, 54, colors[colors.length - 1], [40, 60]); puff(9, -5, 42, colors[0], [38, 58]); puff(5, -17, 26, '#8d8bb0', [24, 40]);
    },
    /** 철퍽: 들러붙었다 흘러내리는 얼룩 */
    splat(color, dark, { when = at, r = 46 } = {}) {
      const blobs = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.283 + rnd(.4), d = r * rnd(.55, 1.15); return [Math.cos(a) * d, Math.sin(a) * d * .85, r * rnd(.16, .36), rnd(8, 46)]; });
      const blob = (g, z, run, m, dx, dy) => { g.beginPath(); g.ellipse(dx, dy, Math.max(0, r * .66 * z + m), Math.max(0, r * .56 * z + m), 0, 0, 7); for (const [x, y, q, fall] of blobs) { const w = Math.max(0, q + m), Y = y * z + fall * run; g.moveTo(x * z + dx + w, Y + dy); g.ellipse(x * z + dx, Y + dy, w, w + fall * run * .4, 0, 0, 7); g.moveTo(x * z + dx + w * .6, Y + dy); g.ellipse(x * z + dx, y * z + dy + fall * run * .45, w * .6, w * .6 + fall * run * .55, 0, 0, 7); } g.fill(); };
      vfx.draw(1050, (g, k) => {
        const z = ease.out(Math.min(1, k / .09)), run = ease.io(Math.max(0, (k - .15) / .85)), wet = g.createLinearGradient(-r * .5, -r, r * .4, r * 1.1);
        wet.addColorStop(0, '#ffffff'); wet.addColorStop(.16, color); wet.addColorStop(.62, color); wet.addColorStop(1, dark);
        g.translate(to.x, to.y); g.globalAlpha = (k > .7 ? (1 - k) / .3 : 1) * .94;
        g.fillStyle = dark; blob(g, z, run, 3, 0, 2); g.fillStyle = wet; blob(g, z, run, 0, 0, 0);
        g.globalAlpha *= .55; g.fillStyle = '#ffffff'; for (const [x, y, q, fall] of blobs) { g.beginPath(); g.ellipse(x * z - q * .3, y * z + fall * run - q * .35, q * .32, q * .2, -.6, 0, 7); g.fill(); } g.beginPath(); g.ellipse(-r * .24, -r * .28, r * .26 * z, r * .1 * z, -.5, 0, 7); g.fill();
      }, { delay: when, add: false });
    },
    /** 나란한 발톱 자국 n줄 */
    claws(n = 3, { when = at, lean = .95, len = 190, el = c.el } = {}) { for (let i = 0; i < n; i++) crescent(to.x + (i - (n - 1) / 2) * 36 * side, to.y, lean * side + (side < 0 ? PI : 0), len - Math.abs(i - (n - 1) / 2) * 26, 19, [el.c[0], el.c[1], '#ffffff'], when - 45 + i * 24); },
    /** 옆에서 몰아치는 바람 */
    gust(colors, { on = to, delay = at - 220, n = 44, shape = 'streak' } = {}) { vfx.emit(n, { x: on.x - 190 * side, y: on.y, spread: 24, spreadY: 74, delay: [delay, delay + 420], shape, face: shape === 'streak', colors, size: [9, 20], stretch: shape === 'streak' ? 4 : 1, vx: [560 * side, 900 * side], vy: [-40, 40], angle: 0, speed: 0, life: [360, 560], alpha: .9, grow: .7 }); },
    /** 위에서 내리꽂는 빛·물 기둥 */
    pillar(colors, { when = at, width = 74, life = 560 } = {}) { beam({ x: to.x, y: floor - 420 }, { x: to.x, y: floor }, colors, { delay: when - 90, life, width }); shockwave(to.x, floor, 118, colors[1], { delay: when }); },
    /** n번 나눠 때린다 */
    hits(n, gap, run, first = at) { for (let i = 0; i < n; i++) run(first + i * gap, i); }
  };
  return t;
}

const GOLD = ['#fff3c4', '#ffc23a', '#e08a10'], RED = ['#ff8f94', '#f0283f'], WARM = ['#ffffff', '#ffe27a'];
const heal = (t, on = t.to, delay = 120) => vfx.emit(16, { x: on.x, y: on.y + 42, spread: 48, spreadY: 14, shape: 'plus', colors: ['#f0fff2', '#6ff0a2', '#2fc977'], rot: 0, size: [11, 23], grow: .7, vy: [-160, -70], life: [560, 1000], delay: [delay, delay + 320] });
/* 색만 다른 물감·재질 */
const tone = (base, c, ink) => ({ ...base, c, ink });

export const acts = {
  rollAway(t) {
    t.fly('rollAway', { size: .93, spin: 9 * t.side, arc: 27, life: 360, past: .22 });
    t.gust(['#fff1cf', '#d59a4b'], { shape: 'puff', n: 12 });
    t.hit(t.at, .85);
  },
  waterCannon(t) {
    t.stream(t.from, t.to, 14, t.el.c, { delay: 135, gap: 10, bend: 18 });
    t.fly('fx-drop', { size: .78, nat: -PI / 2 });
    t.hit(t.at);
  },
  waterSupply(t) {
    t.rise('waterSupply', { on: t.from, size: .8 });
    heal(t, t.from);
    shockwave(t.from.x, t.home, 150, '#80eaff', { delay: t.at, flat: .5 });
  },
  glassSting(t) {
    t.lunge('glassSting', { size: 1, tilt: -.28 });
    t.later(t.at - 70, () => t.el.burst(t.to.x, t.to.y, 1));
    t.hit(t.at);
  },
  glassBurst(t) { t.fly('glassBurst', { spin: 4, arc: 45, size: .85 }); acts.shatter(t); },
  sandFlick(t) {
    t.fly('sandFlick', { spin: 4, arc: 93, size: .62 });
    t.gust(['#ffeaba', '#f6ae4d'], { n: 24 });
    t.hit(t.at);
  },
  antlionQuake(t) { t.fissure('#ffbe51'); erupt(t.to.x, t.floor, { delay: t.at - 35, n: 7, high: 80 }); t.hit(t.at, 1.05); },
  snapJab(t) {
    t.lunge('snapJab', { size: .7, tilt: -.22, el: tone(t.el, ['#c32642', '#ff6455', '#fff1d4'], '#401832') });
    t.hit(t.at, .75);
  },
  rightCross(t) {
    t.lunge('rightCross', { size: 1.13, tilt: -.35, flip: -t.side, el: tone(t.el, ['#ba1740', '#ff5c36', '#ffe78b'], '#401832') });
    shockwave(t.to.x, t.to.y, 100, '#ffc861', { delay: t.at, flat: .83 });
    t.hit(t.at, 1.2);
  },
  paperCut(t) {
    t.fly('paperCut', { size: .54, life: 180, spin: 5, past: .35 });
    t.claws(1, { lean: .68, el: tone(t.el, ['#cd2861', '#ff769f', '#fff8d7'], '#321846') });
    t.hit(t.at, .8);
  },
  paperFlurry(t) {
    const colors = ['#ff7498', '#64e4ff', '#ffdf62'];
    t.hits(3, 95, (when, i) => {
      t.fly('paperFlurry', { when, dx: (i - 1) * 21, arc: 65 - 45 * i, size: .53, spin: 10, el: tone(t.el, ['#8f61ce', colors[i], '#fff'], '#252048') });
      t.hit(when, .68);
    });
  },
  breakwater(t) {
    t.wall('breakwater', { size: 1.12 });
    t.rise('fx-round-shield', { on: t.from, delay: 180, size: .5, el: t.E.steel });
  },
  anchorCast(t) {
    t.fly('anchorCast', { arc: 100, size: .94, spin: 6, life: 330, el: t.E.steel });
    shockwave(t.to.x, t.floor, 104, '#84edff', { delay: t.at });
    t.hit(t.at, 1.16);
  },
  lightRelay(t) {
    t.rise('lightRelay', { on: t.from, size: .58 });
    t.stream(t.from, t.to, 10, WARM, { delay: 0, gap: 16 });
    heal(t, t.to, 380);
  },
  emberShot(t) {
    t.fly('emberShot', { arc: 40, life: 275, size: .65 });
    t.hit(t.at);
    t.rise('fx-flame', { delay: t.at, size: .52, life: 500 });
  },
  /* 땅 */
  sandstorm(t) { t.gust(['#fff1cf', '#ecc48c', '#c08a55']); t.base('storm'); t.gust(['#e2c08c', '#b28c5c'], { shape: 'puff', n: 16 }); },
  hide(t) { t.wall('fx-shell', { on: t.from, size: 1.05, life: 1000 }); vfx.emit(40, { x: t.from.x, y: t.from.y - 90, spread: 50, delay: [0, 500], shape: 'puff', colors: ['#f0d29a', '#c99a5c'], size: [12, 26], vy: [60, 160], gravity: 260, life: [420, 700] }); },
  shot(t) { t.fly('shot', { size: .6 }); t.hit(t.at); t.prop('shot', 620, [[0, -16 * t.side, 24, 0, .6, 1], [.1, 0, 0, .1, .6, 1], [.2, 0, 0, -.1, .6, 1], [.3, 0, 0, .05, .6, 1], [.7, 0, 0, 0, .6, 1], [1, 0, 10, 0, .6, 0]].map(f => (f[3] += t.angle - PI / 4, f)), { delay: t.at, ghost: 0 }); },
  pierce(t) { t.fly('shot', { size: .82, past: .55, life: 300, when: t.at + 90 }); for (const [q, d] of [[.35, -90], [.7, -40], [1, 0]]) shockwave(t.from.x + (t.to.x - t.from.x) * q, t.from.y + (t.to.y - t.from.y) * q, 62 + q * 34, '#fff1cf', { delay: t.at + d, flat: .7, width: 8 }); t.hit(t.at, 1.1); },
  ram(t) { t.lunge('fx-boar', { size: 1.1, tilt: -.25 }); t.hit(t.at); shockwave(t.to.x, t.floor, 110, '#ecc48c', { delay: t.at }); },
  quake(t) { t.drop('fx-fist', { size: 1.05 }); t.fissure(); t.hit(t.at, 1.15); },
  earthquake(t) { t.fissure('#ff6a14'); crack(t.to.x, t.floor, 150, t.el.ink, t.at - 20, '#ff6a14'); erupt(t.to.x, t.floor, { delay: t.at - 30, n: 9, high: 112, spread: 86, life: 1050 }); t.hit(t.at, 1.3); for (let i = 1; i < 4; i++) shockwave(t.to.x, t.floor, 130 + i * 60, i % 2 ? '#ecc48c' : '#ff9a4a', { delay: t.at + i * 90, width: 15 }); },
  huveEarthquake(t) { t.fissure(); erupt(t.to.x, t.floor, { delay: t.at - 40, n: 11, high: 126, spread: 100, life: 1300 }); crack(t.to.x, t.floor, 160, t.el.ink, t.at); t.hit(t.at, 1.2); },
  smackdown(t) { meteor(t.to.x, t.floor - 40, { delay: t.at, lean: -120 * t.side }); crack(t.to.x, t.floor, 120, t.el.ink, t.at, '#ff6a14'); shockwave(t.to.x, t.floor, 170, '#ffb02e', { delay: t.at, width: 16 }); t.hit(t.at, 1.2); t.later(t.at, () => t.E.fire.burst(t.to.x, t.to.y, 1.2)); },
  catapult(t) { t.prop('catapult', 640, [[0, 0, -6, 0, .5, 0], [.12, 0, -10, 0, .75, 1, 'out'], [.3, 0, -10, -.22 * t.side, .75, 1], [.4, 0, -14, .2 * t.side, .8, 1, 'in'], [.7, 0, -10, 0, .75, 1], [1, 0, -10, 0, .7, 0]], { on: t.from, flip: -t.side, ghost: 0 }); t.base('lob'); },
  mud(t) { t.base('lob'); t.splat('#8f6236', '#3d2510', { r: 58 }); },
  sandWind(t) { t.gust(['#ffffff', '#fff1cf', '#ecc48c'], { n: 60 }); t.gust(['#fff7e6', '#e2c08c'], { shape: 'puff', n: 26 }); t.hit(t.at, .8); },
  dustWave(t) { t.base('wave'); for (let i = 0; i < 3; i++) shockwave(t.to.x, t.floor, 100 + i * 46, '#c9a26a', { delay: t.at + i * 80, width: 20 }); vfx.emit(20, { x: t.to.x, y: t.to.y, spread: 54, delay: [t.at, t.at + 260], shape: 'puff', colors: ['#b9955f', '#6d5238', '#3c2f2a'], size: [60, 104], grow: 1.5, vy: [-70, -10], life: [620, 1100], alpha: .8, hold: .3 }); },
  sandWall(t) { t.wall('sandWall', { size: 1.05, life: 980 }); vfx.emit(16, { x: t.to.x, y: t.floor, spread: 60, spreadY: 6, shape: 'puff', colors: ['#e2c08c', '#b28c5c'], size: [30, 56], grow: 1.7, vy: [-70, -10], life: [500, 900] }); },
  sandQuake(t) { t.rise('sandQuake', { delay: t.at - 200, size: 1.2, y: -10, end: 90, life: 900 }); t.fissure(); t.hit(t.at, 1.15); vfx.emit(40, { x: t.to.x, y: t.to.y - 30, spread: 60, delay: [t.at + 160, t.at + 520], shape: 'puff', colors: ['#f0d29a', '#c99a5c'], size: [12, 30], gravity: 420, life: [420, 760] }); },
  dig(t) { t.hits(4, 55, d => t.later(d - 200, () => vfx.emit(6, { x: t.from.x + (t.to.x - t.from.x) * rnd(.1, .8), y: t.home + (t.floor - t.home) * rnd(.1, .8), spread: 10, shape: 'rock', colors: ['#c08a55', '#7a5030'], size: [10, 24], angle: [-2.4, -.7], speed: [120, 300], gravity: 900, life: [380, 620] }))); t.prop('dig', 460, [[0, -20 * t.side, 90, 0, .7, 0], [.2, -10 * t.side, 40, -.2, .9, 1], [.42, 0, -20, .25, 1.1, 1, 'out'], [.7, 0, -26, .1, 1.1, 1], [1, 0, 30, 0, 1, 0]], { delay: t.at - 190, flip: t.side }); crack(t.to.x, t.floor, 92, t.el.ink, t.at); t.hit(t.at, 1.1); },
  zigzagExcavate(t) { t.prop('zigzagExcavate', 560, [[0, -90, 70, 0, .7, 0], [.14, -60, 40, .2, .9, 1], [.28, 54, 12, -1.1, .95, 1, 'in'], [.42, -46, -14, .5, 1, 1, 'in'], [.58, 34, -34, -.9, 1.05, 1, 'in'], [.8, 0, -10, 0, 1.1, 1], [1, 0, 0, 0, 1.2, 0]], { delay: t.at - 230, ghost: 6 }); t.hits(3, 70, (d, i) => t.hit(d, .7 + i * .15)); },
  pressDown(t) { t.drop('fx-weight', { size: 1.1, el: tone(t.E.leaf, ['#8e1230', '#e8324f', '#ffc2c8'], '#3a0512') }); t.hit(t.at); },
  stakeDrive(t) { const on = t.from; t.prop('fx-stake', 860, [[0, 0, -120, -.785, 1, 0], [.12, 0, -40, -.785, 1, 1, 'in'], [.36, 0, -40, -.785, 1, 1], [.4, 0, -14, -.785, 1, 1], [.58, 0, -14, -.785, 1, 1], [.62, 0, 14, -.785, 1, 1], [.8, 0, 14, -.785, 1, 1], [1, 0, 20, -.785, 1, 0]], { on, ghost: 0, size: .7 }); t.prop('fx-hammer', 860, [[0, 60, -80, .9, .8, 0], [.16, 74, -92, 1.1, .85, 1], [.36, 44, -56, -.5, .85, 1, 'in'], [.46, 74, -92, 1.2, .85, 1, 'out'], [.6, 44, -30, -.5, .9, 1, 'in'], [.8, 56, -50, 0, .85, 1], [1, 60, -60, 0, .8, 0]], { on, flip: 1 }); for (const d of [310, 520]) { shockwave(on.x, t.home, 96, '#ecc48c', { delay: d }); crack(on.x, t.home, 60, t.el.ink, d); } heal(t, on, 460); },

  /* 맨몸·쇠 */
  twin(t) { t.swing('fx-scythe', -1.5, .5, { when: t.at, flip: 1, size: 1 }); t.swing('fx-scythe', -1.5, .5, { when: t.at + 130, flip: -1, size: 1 }); t.hit(t.at); t.hit(t.at + 130); },
  bash(t) { t.fly('bash', { spin: 15, size: .72, life: 210 }); t.hit(t.at); t.prop('bash', 380, [[0, 0, 0, 0, .72, 1], [1, 90 * t.side, -130, 7, .6, 0, 'out']], { delay: t.at }); },
  brace(t) { t.lunge('bash', { size: .95, tilt: 0 }); t.hit(t.at, .9); t.wall('bash', { on: t.from, delay: t.at + 180, size: .9 }); },
  bump(t) { t.lunge('fx-round-shield', { size: .95, tilt: 0 }); t.hit(t.at, .85); shockwave(t.to.x, t.to.y, 84, '#ffffff', { delay: t.at, flat: .95 }); },
  bodyTackle(t) { t.hit(t.at, 1.1); vfx.emit(18, { x: t.to.x, y: t.to.y, delay: t.at, shape: 'star', add: true, colors: WARM, size: [14, 30], speed: [120, 340], drag: 3, life: [300, 620] }); for (let i = 0; i < 2; i++) shockwave(t.to.x, t.to.y, 84 + i * 40, '#ffcf7a', { delay: t.at + i * 60, flat: .9 }); },
  rampage(t) { t.hits(3, 105, (d, i) => { t.lunge('rampage', { when: d, size: .85 + i * .15, flip: i % 2 ? -t.side : t.side, tilt: -.2 }); t.hit(d, .8 + i * .2); }); crack(t.to.x, t.floor, 90, t.el.ink, t.at + 210); },
  charge(t) { t.lunge('charge', { size: .95, tilt: -.35, el: tone(t.el, ['#b3261a', '#ff6b4a', '#ffd8c2'], '#3d0a06') }); t.hit(t.at, 1.25); vfx.emit(12, { x: t.to.x, y: t.to.y, delay: t.at, shape: 'drop', face: true, colors: ['#f2ffff', '#7edcff'], size: [9, 18], speed: [160, 420], gravity: 700, life: [380, 640] }); },
  axeChop(t) { t.prop('axeChop', 560, [[0, 40 * t.side, 40, 1.4 * t.side, .8, 0], [.24, 60 * t.side, -70, 1.7 * t.side, 1.2, 1, 'out'], [.4, 0, -10, -.75 * t.side, 1.2, 1, 'in'], [.7, 0, -6, -.8 * t.side, 1.2, 1], [1, 0, 0, -.8 * t.side, 1.2, 0]], { delay: t.at - 224, size: 1.1, flip: t.side, ghost: 6 }); crescent(t.to.x, t.to.y, 1.35, 260, 34, ['#8a4a1c', '#ffcf7a', '#ffffff'], t.at - 40); crack(t.to.x, t.floor, 96, t.el.ink, t.at); t.hit(t.at, 1.2); },
  pincerSlam(t) { for (const f of [-1, 1]) t.prop('fx-claw', 520, [[0, 120 * f, -30, .6 * f, .8, 0], [.2, 112 * f, -20, .7 * f, .95, 1], [.4, 34 * f, 0, -.1 * f, .95, 1, 'in'], [.7, 30 * f, 0, -.15 * f, .95, 1], [1, 60 * f, 0, .3 * f, .95, 0]], { delay: t.at - 208, flip: -f, size: .85 }); t.hit(t.at); },
  roundKick(t) { for (let i = 0; i < 5; i++) crescent(t.from.x, t.from.y - 8, i * 1.3 - .6, 210, 24, ['#5a4bff', '#69e4ff', '#ffffff'], i * 45, 260); },
  guard(t) { t.wall('guard', { size: 1.05, el: t.E.leaf, life: 900 }); t.later(120, () => t.E.leaf.trail(t.to.x, t.to.y, 16, 1.6)); },

  /* 이빨·발톱 */
  bite(t) { t.chomp('bite', { size: 1.15, el: t.E.ice }); t.hit(t.at); vfx.emit(22, { x: t.to.x, y: t.to.y, delay: t.at + 90, shape: 'shard', colors: ['#ffffff', '#c6f1ff'], size: [10, 24], speed: [140, 400], gravity: 760, spin: [-9, 9], life: [420, 760], hold: .8 }); },
  shatter(t) { erupt(t.to.x, t.floor, { kind: 'ice', n: 9, high: 118, delay: t.at - 40 }); t.hit(t.at, 1.1); t.later(t.at + 230, () => { t.E.ice.burst(t.to.x, t.to.y, 1.5); shockwave(t.to.x, t.floor, 160, '#dff7ff', { width: 16 }); }); },
  cinder(t) { t.chomp('cinder', { size: 1.05 }); t.hits(3, 90, d => t.later(d, () => t.el.trail(t.to.x + rnd(-30, 30), t.to.y + 20, 8, 1.4))); t.hit(t.at); },
  maul(t) { t.chomp('fx-sea-dragon', { size: 1.3, el: tone(t.E.blood, ['#0f4a78', '#2f9fd8', '#d8fbff'], '#06203a') }); t.chomp('maul', { size: .95, el: tone(t.E.blood, ['#b9c6cf', '#f2f7fa', '#ffffff'], '#30030a') }); t.hit(t.at, 1.1); t.later(t.at + 130, () => t.E.poison.burst(t.to.x, t.to.y, .9)); },
  waterBite(t) { t.chomp('fx-shark', { size: 1.35, turn: .1 }); t.hit(t.at, 1.1); t.claws(2, { when: t.at + 60 }); },
  bloodSuck(t) { t.chomp('bite', { size: .95 }); t.hit(t.at, .9); t.stream(t.to, t.from, 12, RED, { delay: t.at + 90 }); heal(t, t.from, t.at + 420); },
  mark(t) { t.claws(4, { el: t.E.blood }); t.hit(t.at + 20, .9); t.seal('fx-target', { delay: t.at + 60, size: 1.05, el: t.E.blood }); },
  slashClaw(t) { t.claws(3); t.claws(3, { when: t.at + 140, lean: 2.2 }); t.hit(t.at); },
  dragonRush(t) { t.lunge('dragonRush', { size: 1.4, tilt: -.45 }); t.hit(t.at, 1.3); t.hits(9, 20, (d, i) => t.later(d, () => t.E.fire.trail(t.from.x + (t.to.x - t.from.x) * i / 8 + rnd(-24, 24), t.from.y + (t.to.y - t.from.y) * i / 8, 6, 1.6)), t.at - 180); },

  /* 불 */
  spark(t) { const mid = { x: (t.from.x + t.to.x) / 2 + 60 * t.side, y: (t.from.y + t.to.y) / 2 }, pt = q => [(1 - q) ** 2 * t.from.x + 2 * q * (1 - q) * mid.x + q * q * t.to.x, (1 - q) ** 2 * t.home + 2 * q * (1 - q) * mid.y + q * q * t.floor]; vfx.draw(t.at, (g, k) => { g.strokeStyle = '#3b2416'; g.lineWidth = 6; g.beginPath(); for (let i = Math.floor(k * 24); i <= 24; i++) g.lineTo(...pt(i / 24)); g.stroke(); const [x, y] = pt(k); vfx.emit(3, { x, y, shape: ['streak', 'star'], face: true, add: true, colors: ['#ffffff', '#ffe08a', '#ff7a1c'], size: [8, 18], speed: [60, 260], life: [120, 260] }); }, { add: false }); t.hit(t.at); },
  blast(t) { t.prop('spark', 330, [[0, (t.from.x - t.to.x) * .8, (t.from.y - t.to.y) * .8, 0, .4, 1], [.62, 0, -10, 5, .8, 1, 'out'], [.8, 0, -10, 6.283, .95, 1], [1, 0, -10, 6.283, 1.25, 1]], { delay: t.at - 330, el: tone(t.el, ['#1c1a26', '#4a4660', '#b9b3cf'], '#0c0a12') }); t.hit(t.at, 1.6); vfx.emit(26, { x: t.to.x, y: t.to.y - 6, spread: 26, delay: [t.at, t.at + 190], shape: ['flame', 'puff'], add: true, colors: ['#fffbe0', '#ffc23a', '#ff6a14', '#8f1c06'], size: [54, 104], grow: 1.25, speed: [40, 210], drag: 3, vy: [-90, -10], life: [380, 700], hold: .4 }); t.later(t.at + 80, () => t.el.burst(t.to.x, t.to.y - 30, 1.5)); shockwave(t.to.x, t.floor, 190, '#ffe08a', { delay: t.at, width: 20 }); crack(t.to.x, t.floor, 100, t.el.ink, t.at); vfx.emit(16, { x: t.to.x, y: t.to.y, spread: 40, delay: [t.at + 60, t.at + 300], shape: 'puff', colors: ['#6b4038', '#2d2528'], size: [60, 110], grow: 1.6, vy: [-120, -30], life: [700, 1200], alpha: .8, hold: .25 }); },
  steamHeater(t) { t.hits(5, 60, (d, i) => vfx.emit(9, { x: t.to.x + (i - 2) * 26, y: t.floor, delay: d - 90, spread: 9, shape: 'puff', colors: ['#ffffff', '#ffe6d2', '#d9d2d8'], size: [34, 60], grow: 2, vy: [-460, -220], drag: 1.6, life: [520, 900], alpha: .9, hold: .25 })); t.hit(t.at, 1.1); },
  firestorm(t) { t.seal('firestorm', { delay: t.at - 260, size: 1.7, spin: 3, life: 1000 }); t.base('storm'); },
  flameMoth(t) { t.prop('fx-torch', 700, [[0, 30 * t.side, 10, -.6 * t.side, .6, 0], [.18, 36 * t.side, -16, .1, .85, 1, 'out'], [.8, 36 * t.side, -16, .2 * t.side, .85, 1], [1, 36 * t.side, 0, 0, .8, 0]], { on: t.from, flip: t.side, ghost: 0 }); t.hits(12, 22, d => t.later(d - 240, () => { const a = t.angle; vfx.emit(5, { x: t.from.x + Math.cos(a) * 46, y: t.from.y + Math.sin(a) * 46, spread: 8, shape: 'flame', add: true, colors: ['#e8f4ff', '#7fc4ff', '#ffb02e', '#d8420c'], size: [22, 40], grow: 1.6, angle: [a - .12, a + .12], speed: [620, 860], life: [240, 360] }); })); t.hit(t.at); t.splat('#c9741f', '#6b3208', { when: t.at + 120, r: 40 }); },
  wingDust(t) { const cake = tone(t.E.candy, ['#e0559a', '#ffd0e6', '#ffffff'], '#5c1240'); for (const [i, x] of [-52, 0, 52].entries()) { t.prop('wingDust', 820, [[0, x, -220, 0, .6, 0], [.2, x, -24, 0, .7, 1, 'in'], [.26, x, -14, 0, .66, 1], [.8, x, -16, 0, .7, 1], [1, x, -16, 0, .7, 0]], { delay: t.at - 170 + i * 80, el: cake, ghost: 2, size: .8 }); t.hits(6, 90, d => t.later(d, () => t.E.fire.trail(t.to.x + x, t.to.y - 58, 4, 1.1)), t.at + i * 80); } t.hit(t.at, .6); },
  flameWing(t) { t.wings('flameWing', { delay: t.at - 290, size: 1.15, nat: -1 }); t.base('wave'); },
  holyFlame(t) { vfx.emit(46, { x: t.to.x, y: t.floor, spread: 34, spreadY: 6, delay: [0, 620], shape: 'flame', add: true, colors: ['#ffffff', '#fff0b4', '#ffc23a', '#e07a10'], size: [46, 92], grow: .3, vy: [-300, -130], vx: [-20, 20], rot: [-.2, .2], life: [380, 680] }); t.hits(6, 70, d => t.later(d, () => t.E.holy.trail(t.to.x + rnd(-40, 40), t.to.y + rnd(-30, 40), 6, 1.2)), 60); heal(t, t.to, 340); },

  /* 물 */
  waterbarrage(t) { t.hits(5, 62, (d, i) => { t.fly('fx-drop', { when: d, life: 170, size: .34, nat: -PI / 2, dx: rnd(-34, 34), dy: rnd(-34, 34) }); t.later(d, () => t.el.burst(t.to.x + rnd(-34, 34), t.to.y + rnd(-34, 34), i ? .45 : .8)); }); t.hit(t.at, .8); },
  waterSplash(t) { t.fly('fx-drop', { size: .75, nat: -PI / 2, arc: 60 }); t.prop('waterSplash', 520, [[0, 0, 30, 0, .4, 1], [.22, 0, -12, 0, 1.15, 1, 'out'], [.6, 0, -6, 0, 1.1, 1], [1, 0, 26, 0, 1, 0]], { delay: t.at, ghost: 0 }); t.hit(t.at); },
  wash(t) { t.prop('wash', 640, [[0, -110 * t.side, -70, -.4 * t.side, .9, 0], [.12, -100 * t.side, -60, -.4 * t.side, 1, 1], [.36, 60 * t.side, -40, .3 * t.side, 1, 1], [.58, -70 * t.side, -4, -.3 * t.side, 1, 1], [.82, 70 * t.side, 34, .3 * t.side, 1, 1], [1, 100 * t.side, 40, .4 * t.side, 1, 0]], { delay: t.at - 230, size: .9, flip: t.side, ghost: 2 }); t.hits(26, 18, (d, i) => { const q = i / 25, x = Math.cos(q * PI * 3) * -78 * t.side, y = -34 + q * 88; vfx.emit(3, { x: t.to.x + x, y: t.to.y + y, delay: d, spread: 13, shape: ['puff', 'bubble'], colors: ['#ffffff', '#dcfaff', '#8fd8ff'], size: [22, 46], grow: 1.15, vy: [6, 40], life: [420, 760], hold: .6 }); vfx.emit(1, { x: t.to.x + x, y: t.to.y + y, delay: d, shape: 'drop', face: true, colors: ['#eafcff', '#5cc8f8'], size: [9, 17], speed: [50, 170], gravity: 520, life: [320, 560] }); }, t.at - 150); t.hit(t.at, .8); },
  drizzle(t) { const ink = ['#4b4a63', '#2f2e45', '#23223a']; t.cloud(ink, { delay: t.at - 330 }); for (let i = 0; i < 18; i++) { const x = t.to.x + rnd(-62, 62); vfx.emit(1, { x, y: t.to.y - 66, delay: t.at - 130 + i * 24, shape: 'drop', face: true, colors: ['#5a5880', '#2a2942'], size: [12, 20], vy: 640, angle: PI / 2, speed: 1, grow: 1, life: 190, hold: 1 }); } t.hit(t.at, .8); },
  drain(t) { t.cloud(['#3a2a5c', '#241a3d', '#171029'], { delay: t.at - 330, life: 1100, y: -88 }); t.hits(3, 90, (d, i) => lightning(t.to.x + rnd(-30, 30), t.to.y - 74, t.to.x + (i - 1) * 26, t.floor, i % 2 ? '#c76bff' : '#f3d1ff', { delay: d - 40, width: 8, life: 230 })); t.hit(t.at, 1.1); t.stream(t.to, { x: t.to.x, y: t.to.y - 112 }, 9, ['#f0b8ff', '#a03cff'], { delay: t.at + 200, bend: 40 }); },
  jetskiBoost(t) { t.hits(3, 50, (d, i) => t.fly('jetskiBoost', { when: d, nat: 0, size: .75 - i * .12, past: .3, life: 260 })); t.hit(t.at); },
  jetskiDive(t) { t.prop('fx-jet', 420, [[0, 0, -320, 1.1, .8, 1], [.44, 0, 10, 1.3, 1, 1, 'in'], [.5, 0, 30, 1.3, .9, 0], [1, 0, 30, 1.3, .9, 0]], { delay: t.at - 185, ghost: 6 }); t.hit(t.at, 1.3); t.hits(5, 20, (d, i) => vfx.emit(9, { x: t.to.x + (i - 2) * 22, y: t.floor, delay: d, shape: 'drop', face: true, colors: ['#f2ffff', '#7edcff', '#2f9fe8'], size: [12, 26], vy: [-720 + Math.abs(i - 2) * 130, -420], angle: -PI / 2, speed: 1, vx: [-50, 50], gravity: 1200, life: [560, 860] })); shockwave(t.to.x, t.floor, 160, '#dcfaff', { delay: t.at, width: 17 }); },
  bubbleBeam(t) { for (let i = 0; i < 26; i++) { const q = t.at - 250 + i * 13, a = t.angle + rnd(-.16, .16), v = Math.hypot(t.to.x - t.from.x, t.to.y - t.from.y) / .27; vfx.emit(1, { x: t.from.x, y: t.from.y, delay: q, shape: 'bubble', colors: ['#f2ffff', '#8fe4ff', '#ffd1f4'], size: [18, 46], grow: 1.25, angle: a, speed: v, drag: .4, life: 330, hold: .95 }); } t.hits(6, 48, d => shockwave(t.to.x + rnd(-44, 44), t.to.y + rnd(-44, 44), 30, '#dcfaff', { delay: d, flat: 1, width: 5, life: 240 })); t.hit(t.at, .9); },
  wave(t) { t.base('wave'); t.fly('wave', { spin: 11, size: .62, life: 300, el: tone(t.el, ['#c8272f', '#ff7a70', '#ffffff'], '#4a0a10') }); },
  waveRideAqua(t) { t.lunge('waveRideAqua', { size: 1.6, tilt: 0 }); t.base('wave'); },
  captainSurf(t) { t.lunge('captainSurf', { size: 1.5, tilt: 0 }); t.hit(t.at, 1.2); t.gust(['#ffffff', '#7edcff'], { n: 20 }); },
  whirl(t) { vfx.draw(720, (g, k) => { const a = k * 13 - 1, r = 92 - k * 62, x = t.to.x + Math.cos(a) * r, y = t.floor + Math.sin(a) * r * .36; vfx.emit(2, { x, y, shape: 'drop', face: true, colors: ['#f2ffff', '#5cc8f8'], size: [8, 18], angle: [-2.4, -.7], speed: [70, 210], gravity: 620, life: [260, 480] }); const image = paint('whirl', t.el); if (!image) return; g.globalAlpha = k > .85 ? (1 - k) / .15 : 1; g.translate(x, y - 22); g.scale(Math.sin(a) > 0 ? -1 : 1, 1); g.drawImage(image, -46, -46, 92, 92); }, { delay: t.at - 380, add: false }); for (let i = 0; i < 3; i++) shockwave(t.to.x, t.floor, 104 - i * 22, i % 2 ? '#ffffff' : '#37b4f4', { delay: t.at - 330 + i * 110, life: 520 }); t.hit(t.at); },
  whirlpool(t) { t.seal('abyssVortex', { delay: t.at - 330, size: 1.55, spin: 9, life: 900 }); vfx.emit(40, { x: t.to.x, y: t.floor, delay: [t.at - 300, t.at + 160], orbit: [90, 120], turn: [7, 11], widen: [-190, -130], shape: 'drop', colors: ['#f2ffff', '#5cc8f8'], size: [10, 20], life: [420, 620] }); t.hit(t.at); },
  aquaTornado(t) { t.base('storm'); t.seal('fx-shuriken', { delay: t.at - 260, size: 1.35, spin: 14 }); },
  deepTornado(t) { t.cloud(['#123a66', '#0a2342'], { delay: t.at - 330 }); t.base('storm'); t.rise('fx-sea-dragon', { delay: t.at - 60, size: .95, sway: .2, y: -50 }); },
  hurricaneDive(t) { t.base('storm'); t.prop('dive', 420, [[0, 10, -330, .5, .8, 0], [.1, 10, -300, .5, .9, 1], [.44, 0, 0, .9, 1.15, 1, 'in'], [.7, 0, 10, .9, 1.1, 1], [1, 0, 20, .9, 1.1, 0]], { delay: t.at - 185, ghost: 6 }); },
  tornadoSplash(t) { t.base('storm'); t.hits(5, 70, (d, i) => t.later(d, () => t.el.burst(t.to.x + (i % 2 ? 40 : -40), t.floor - i * 26, .55))); },
  toweringSplash(t) { t.pillar(['#0f62b8', '#37b4f4', '#f2ffff'], { width: 78, life: 700 }); t.prop('toweringSplash', 700, [[0, 0, -60, 0, .9, 0], [.15, 0, -30, 0, 1.2, 1], [.7, 0, -20, 0, 1.2, 1], [1, 0, 10, 0, 1.2, 0]], { delay: t.at - 60, ghost: 0 }); t.hit(t.at, 1.2); },

  /* 얼음 */
  iceShot(t) { t.hits(3, 95, (d, i) => { t.fly('shot', { when: d, life: 190, size: .5, dx: (i - 1) * 24, el: t.E.ice }); t.later(d, () => t.el.burst(t.to.x + (i - 1) * 24, t.to.y, .7)); }); t.hit(t.at, .8); },
  iceWing(t) { t.wings('iceWing', { delay: t.at - 290, size: 1.1, nat: -1 }); t.claws(2); t.hit(t.at); t.wings('iceWing', { on: t.from, delay: t.at + 260, size: .8, nat: -1 }); },
  iceRoar(t) { t.rise('fx-bear', { on: t.from, size: 1.15, el: t.E.ice, life: 1000, sway: .05 }); for (let i = 0; i < 5; i++) shockwave(t.from.x, t.from.y, 120 + i * 56, i % 2 ? '#9fe6ff' : '#ffffff', { delay: 160 + i * 80, width: 15, life: 620 }); t.later(180, () => t.E.ice.burst(t.from.x, t.from.y, 1.2)); },
  freezeBeam(t) { t.base('beam'); t.wall('fx-cube', { delay: t.at + 90, size: 1.05 }); },
  frostbind(t) { erupt(t.to.x, t.floor, { kind: 'ice', n: 7, high: 80, delay: t.at - 40 - 40 }); t.wall('frostbind', { delay: t.at - 60, size: 1.25, life: 1150 }); t.hit(t.at); },
  snowBreath(t) { const a = t.angle; t.hits(14, 22, d => vfx.emit(4, { x: t.from.x, y: t.from.y, delay: d - 260, spread: 10, shape: ['star', 'puff'], colors: ['#ffffff', '#d9f5ff'], size: [14, 36], grow: 1.3, angle: [a - .24, a + .24], speed: [560, 820], spin: [-4, 4], life: [280, 460], alpha: .9 })); t.hit(t.at, .8); },
  shatterLance(t) { t.fly('shatterLance', { size: 1.25, life: 200, nat: PI / 4, past: .12 }); t.hit(t.at, 1.1); erupt(t.to.x, t.floor, { kind: 'ice', n: 5, high: 100, delay: t.at + 40 - 40 }); t.later(t.at + 260, () => t.E.ice.burst(t.to.x, t.to.y, 1.3)); },

  /* 번개 */
  tackle(t) { t.rise('tackle', { delay: 0, size: 1.05, sway: .12, y: -20 }); for (let i = 0; i < 8; i++) { const a = i * .785; lightning(t.to.x, t.floor, t.to.x + Math.cos(a) * 92, t.floor + Math.sin(a) * 34, i % 2 ? '#ffd83a' : '#8f80ff', { delay: 120 + i * 50, width: 4, jitter: .4 }); } },
  whip(t) { t.base('whip'); t.hits(3, 70, d => lightning(t.from.x, t.from.y, t.to.x + rnd(-20, 20), t.to.y + rnd(-20, 20), '#ffd83a', { delay: d - 60, width: 5, jitter: .13 })); },
  boltWeb(t) { t.fly('boltWeb', { spin: 5, size: .5 }); t.prop('boltWeb', 860, [[0, 0, 0, .8, .35, 1], [.16, 0, 0, 0, 1.3, 1, 'out'], [.74, 0, 0, 0, 1.25, 1], [1, 0, 0, 0, 1.3, 0]], { delay: t.at, ghost: 0 }); t.hit(t.at); t.hits(5, 100, d => { const a = rnd(6.28); lightning(t.to.x, t.to.y, t.to.x + Math.cos(a) * 88, t.to.y + Math.sin(a) * 88, '#ffd83a', { delay: d, width: 4, jitter: .35 }); }); },
  armsBlade(t) { t.swing('armsBlade', -1.7, .35, { size: 1.2 }); t.swing('armsBlade', -1.7, .35, { when: t.at + 120, flip: -t.side, size: 1.2 }); t.hit(t.at, 1.1); },

  /* 바람 */
  dive(t) { t.prop('dive', 430, [[0, -50 * t.side, -320, .55 * t.side, .8, 0], [.08, -48 * t.side, -300, .55 * t.side, .85, 1], [.42, 0, -4, .75 * t.side, 1.15, 1, 'in'], [.6, 14 * t.side, 10, .6 * t.side, 1.1, 1], [1, 80 * t.side, -90, -.3 * t.side, 1, 0]], { delay: t.at - 180, flip: t.side, ghost: 6 }); t.hit(t.at); shockwave(t.to.x, t.floor, 104, '#ffffff', { delay: t.at }); },
  peck(t) { t.hits(3, 75, (d, i) => { crescent(t.to.x, t.to.y + (i - 1) * 18, t.angle + (i - 1) * .12, 170, 13, ['#e09a28', '#ffe27a', '#ffffff'], d - 60, 190); vfx.emit(5, { x: t.to.x + 14 * t.side, y: t.to.y + (i - 1) * 16, delay: d, shape: 'star', add: true, colors: ['#ffffff', '#ffe27a'], size: [14, 26], speed: [60, 220], drag: 3, life: [180, 340] }); }); t.hit(t.at, .75); },
  pass(t) { t.fly('pass', { life: 420, when: 460, arc: 80, spin: 4, size: .55 }); t.stream(t.from, t.to, 8, ['#ffffff', '#a9f2dc'], { delay: 60 }); t.later(460, () => t.el.trail(t.to.x, t.to.y, 14, 1.4)); },
  shift(t) { t.seal('shift', { size: 1.1, spin: 0 }); t.stream(t.from, t.to, 14, ['#6ff0a2', '#d8ffe4'], { delay: 60, shape: 'plus' }); t.stream(t.to, t.from, 10, RED, { delay: 200 }); heal(t, t.to, 420); },
  tailwind(t) { t.wings('galeGlide', { on: t.from, size: .85 }); vfx.emit(34, { x: t.from.x, y: t.home, spread: 60, spreadY: 8, delay: [0, 380], shape: 'streak', rot: -PI / 2, colors: ['#ffffff', '#a9f2dc'], size: [9, 16], stretch: 4, vy: [-520, -280], life: [320, 560] }); ['#ff3b46', '#ffffff', '#4b5570'].forEach((c, i) => vfx.emit(1, { x: t.from.x, y: t.from.y, delay: 160 + i * 110, orbit: 62, turn: 7, widen: -70, shape: 'glow', colors: [c], size: 46, grow: .6, life: 620 })); },
  galeSlash(t) { crescent(t.to.x, t.to.y, -.5 * t.side + (t.side < 0 ? PI : 0), 430, 46, ['#3aa98f', '#a9f2dc', '#ffffff'], t.at - 60, 420); vfx.draw(260, (g, k) => { g.translate(t.to.x, t.to.y); g.rotate(-.5 * t.side); g.globalAlpha = 1 - k; g.fillStyle = '#ffffff'; g.fillRect(-600, -3 * (1 - k), 1200, 6 * (1 - k)); }, { delay: t.at }); t.hit(t.at + 30, 1.1); },
  galeGlide(t) { t.wings('galeGlide', { on: t.from, size: 1.05, nat: 1 }); t.hits(3, 80, d => t.later(d, () => t.el.trail(t.from.x, t.home, 10, 1.7)), 60); },
  shuviGlide(t) { t.rise('shuviGlide', { on: t.from, size: 1.25, el: t.E.dark, end: -190, life: 760 }); t.later(120, () => t.E.dark.trail(t.from.x, t.from.y, 12, 1.4)); },
  megaGlide(t) { t.wings('megaGlide', { delay: t.at - 260, size: 1.15, nat: 1, el: t.E.steel }); t.hit(t.at, 1.1); t.stream(t.to, t.from, 7, WARM, { delay: t.at + 120 }); },
  knightWingCutter(t) { t.prop('knightWingCutter', 480, [[0, 0, -230, 0, .8, 0], [.12, 0, -200, 0, 1, 1], [.4, 0, 0, 0, 1.15, 1, 'in'], [.74, 0, 4, 0, 1.15, 1], [1, 0, 10, 0, 1.2, 0]], { delay: t.at - 192, el: t.E.steel, ghost: 5 }); t.claws(2, { when: t.at + 40 }); t.hit(t.at); },
  wingCutter(t) { t.wings('fx-bat-wing', { delay: t.at - 280, size: 1.1, el: t.E.dark, nat: -1 }); t.claws(2); t.hit(t.at); },
  reversalSword(t) { t.swing('fx-sword', -1.9, .5, { size: 1.5, x: -80, y: 74, el: tone(t.E.steel, ['#c8501a', '#ffcf5a', '#ffffff'], '#3a1406') }); t.gust(['#ffffff', '#ffe27a'], { n: 18 }); t.hit(t.at, 1.25); },
  birdStrike(t) { t.lunge('fx-raven', { size: 1.4, tilt: 0 }); t.hit(t.at, 1.3); vfx.emit(20, { x: t.to.x, y: t.to.y, delay: t.at, shape: 'leaf', colors: ['#ffffff', '#a9f2dc', '#3aa98f'], size: [16, 32], speed: [120, 400], drag: 3, gravity: 120, spin: [-8, 8], life: [600, 1100] }); },
  shiningWind(t) { t.gust(['#ffffff', '#fff3c4', '#a9f2dc'], { on: t.from, delay: 0, n: 50 }); t.later(140, () => t.E.holy.trail(t.from.x, t.from.y, 18, 1.8)); heal(t, t.from); },

  /* 풀·벌 */
  needle(t) { t.fly('fx-needle', { size: .7, life: 180, past: .1 }); t.base('stab'); },
  honey(t) { t.prop('honey', 760, [[0, 0, -150, 0, .5, 0], [.14, 0, -122, 0, .75, 1, 'out'], [.34, 0, -122, 2.2, .75, 1], [.8, 0, -122, 2.3, .75, 1], [1, 0, -140, 2.3, .7, 0]], { el: tone(t.E.holy, ['#c86a08', '#ffb52e', '#fff3c4'], '#5a2c02'), ghost: 0, size: .85 }); vfx.emit(26, { x: t.to.x, y: t.to.y - 86, spread: 9, delay: [230, 560], shape: 'drop', face: true, colors: GOLD, size: [14, 28], vy: [90, 180], gravity: 460, angle: PI / 2, speed: 1, life: [420, 560], hold: .9 }); t.splat('#ffb52e', '#a55a06', { when: 480, r: 36 }); heal(t, t.to, 420); },
  spores(t) { t.wall('spores', { size: 1.1, el: tone(t.E.leaf, ['#b3443a', '#ff9a7a', '#fff1dc'], '#4a1410') }); vfx.emit(34, { x: t.to.x, y: t.to.y, delay: [0, 420], orbit: [40, 84], turn: [1.6, 3.4], vy: [-34, 10], shape: 'glow', add: true, colors: ['#f1ffc4', '#ffb08a'], size: [9, 20], life: [600, 1000] }); },
  vineWhip(t) { t.prop('vineWhip', 520, [[0, -60 * t.side, 40, -.9 * t.side, .8, 0], [.2, -60 * t.side, 0, -1.1 * t.side, 1, 1, 'out'], [.44, 0, 0, .5 * t.side, 1.1, 1, 'in'], [.7, 6, 4, .55 * t.side, 1.1, 1], [1, 10, 10, .5 * t.side, 1.1, 0]], { delay: t.at - 228, flip: t.side, ghost: 5 }); t.base('whip'); },
  summonToucan(t) { t.rise('summonToucan', { on: t.from, size: 1.3, end: -120, el: tone(t.el, ['#d8420c', '#ffb52e', '#fff3c4'], '#3a1406') }); t.later(80, () => t.el.trail(t.from.x, t.from.y, 26, 2.2)); },
  summonAnaconda(t) { t.rise('summonAnaconda', { on: t.from, size: 1.45, sway: .16 }); t.later(80, () => t.el.trail(t.from.x, t.home, 26, 2.2)); },
  summonJaguar(t) { t.rise('summonJaguar', { on: t.from, size: 1.4, el: tone(t.el, ['#a8560c', '#ffb52e', '#fff3c4'], '#3a1c04') }); t.later(80, () => t.el.trail(t.from.x, t.from.y, 26, 2.2)); for (let i = 0; i < 3; i++) shockwave(t.from.x, t.from.y, 90 + i * 40, '#ffe08a', { delay: 240 + i * 70, flat: .85 }); },
  parasiteBloom(t) { t.prop('fx-roots', 700, [[0, 0, 70, 0, .5, 0], [.3, 0, 16, 0, 1.15, 1, 'out'], [.7, 0, 16, .05, 1.15, 1], [1, 0, 40, 0, 1, 0]], { delay: t.at - 220, ghost: 0 }); t.rise('parasiteBloom', { delay: t.at - 40, size: .95, y: -40, el: tone(t.E.leaf, ['#d8860c', '#ffd040', '#fff3c4'], '#5a2c02') }); t.hit(t.at); t.stream(t.to, t.from, 11, ['#d9ff9a', '#7bd049'], { delay: t.at + 120 }); heal(t, t.from, t.at + 440); },
  parasiteBerry(t) { t.base('lob'); t.rise('berryShield', { delay: t.at, size: .8, y: -20, el: t.E.blood }); t.stream(t.to, t.from, 9, ['#ff8f94', '#7bd049'], { delay: t.at + 120 }); },
  berryShield(t) { for (const [i, x] of [-54, 54, 0].entries()) t.wall('berryShield', { on: { x: t.from.x + x, y: t.from.y + (i < 2 ? 14 : -26) }, delay: i * 100, size: .72, el: t.E.blood, life: 860 }); t.base('guard'); },
  bloomingLife(t) { t.seal('bloomingLife', { on: t.from, size: 1.75, spin: 1.1, life: 1200, el: t.E.candy }); t.rise('bloomingLife', { on: t.from, delay: 180, size: .9, y: -30, el: t.E.candy }); vfx.emit(30, { x: t.from.x, y: t.home, spread: 70, spreadY: 14, delay: [100, 700], shape: 'glow', add: true, colors: ['#ffffff', '#ffb4dc', '#d9ff9a'], size: [10, 24], vy: [-190, -60], life: [560, 1000] }); },
  aromaField(t) { for (const [i, x] of [-96, -32, 32, 96].entries()) t.rise('aromaField', { on: { x: t.from.x + x, y: t.from.y + (i % 2 ? 26 : 8) }, delay: i * 80, size: .6, el: i % 2 ? t.E.candy : t.E.leaf, life: 1100 }); t.base('field'); },
  grandField(t) { t.seal('grandField', { on: t.from, size: 1.7, spin: 0, life: 1100, el: t.E.earth }); t.base('field'); },
  multiArrow(t) { t.hits(3, 90, (d, i) => { t.fly('shot', { when: d, life: 220, size: .52, arc: 110 - i * 30, dx: (i - 1) * 26 }); t.later(d, () => t.el.burst(t.to.x + (i - 1) * 26, t.to.y, .5)); }); t.hit(t.at, .8); },

  /* 독 */
  poisonTail(t) { t.prop('poisonTail', 540, [[0, -40 * t.side, 40, -.8 * t.side, .7, 0], [.22, -56 * t.side, -30, -1 * t.side, 1.15, 1, 'out'], [.4, -10 * t.side, -14, .35 * t.side, 1.15, 1, 'in'], [.7, -8 * t.side, -12, .3 * t.side, 1.15, 1], [1, -30 * t.side, 20, -.2 * t.side, 1, 0]], { delay: t.at - 216, flip: t.side, ghost: 5 }); t.hit(t.at, 1.1); t.splat('#8be04a', '#33105e', { when: t.at + 20, r: 34 }); },
  paint(t) { t.base('whip'); t.splat('#f0283f', '#6f0716', { r: 50 }); },
  tongueWhip(t) { const a = t.angle, d = Math.hypot(t.to.x - t.from.x, t.to.y - t.from.y); vfx.draw(420, (g, k) => { const s = k < .4 ? ease.in(k / .4) : k > .56 ? 1 - ease.in((k - .56) / .44) : 1, L = Math.max(1, d * s); g.translate(t.from.x, t.from.y); g.rotate(a); for (const [w, col] of [[32, '#5c1024'], [22, '#f05f7c'], [7, '#ffc2cc']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .5, Math.sin(k * 9) * 34, L, 0); g.stroke(); } g.fillStyle = '#5c1024'; g.beginPath(); g.arc(L, 0, 27, 0, 7); g.fill(); g.fillStyle = '#ff7d96'; g.beginPath(); g.arc(L, 0, 22, 0, 7); g.fill(); }, { delay: t.at - 168, add: false }); t.hit(t.at); t.splat('#ffb0c0', '#b03a58', { when: t.at, r: 34 }); },

  /* 빛 */
  firstGuard(t) { t.drop('firstGuard', { size: 1.1 }); t.hit(t.at); t.wall('firstGuard', { on: t.from, delay: t.at + 160, size: 1 }); },
  silverSmash(t) { const silver = tone(t.E.steel, ['#6d7c99', '#cfd9ea', '#ffffff'], '#1b2233'); t.lunge('silverSmash', { size: 1.3, tilt: -.9, el: silver }); t.hit(t.at, 1.25); for (let i = 0; i < 3; i++) shockwave(t.to.x, t.to.y, 90 + i * 40, i % 2 ? '#cfd9ea' : '#ffffff', { delay: t.at + i * 50, flat: .9 }); },
  dragonMemory(t) { t.rise('dragonMemory', { on: t.from, size: 1.5, sway: .1, life: 1100 }); vfx.emit(30, { x: t.from.x, y: t.from.y, orbit: [90, 130], turn: [4, 7], widen: -120, delay: [0, 400], shape: ['star', 'glow'], add: true, colors: WARM, size: [10, 22], life: [500, 800] }); },
  holyLight(t) { for (let i = 0; i < 7; i++) beam({ x: t.to.x + (i - 3) * 46, y: t.floor - 420 }, { x: t.to.x + (i - 3) * 15, y: t.floor }, ['#ffb43a', '#ffe9a0'], { delay: t.at - 260 + Math.abs(i - 3) * 40, life: 820, width: 9 }); t.later(t.at - 60, () => t.E.holy.trail(t.to.x, t.to.y, 22, 1.8)); t.pillar(['#ffb43a', '#fff0b4', '#ffffff'], { width: 90 }); t.hit(t.at); },
  lightCandelabra(t) { for (const [i, x] of [-58, 58, 0].entries()) { t.rise('fx-flame', { on: { x: t.to.x + x, y: t.to.y - (i === 2 ? 62 : 30) }, delay: t.at - 300 + i * 90, size: .62, life: 900 }); } t.pillar(['#e09a28', '#ffe27a', '#ffffff'], { when: t.at + 40, width: 58 }); t.hit(t.at, 1.1); },
  lifeBurst(t) { t.prop('fx-heart', 620, [[0, 0, 0, 0, .3, 0], [.2, 0, -10, 0, 1.1, 1, 'out'], [.34, 0, -10, 0, .92, 1], [.42, 0, -10, 0, 1.2, 1], [.5, 0, -10, 0, 1, 1], [.62, 0, -10, 0, 1.4, 1, 'in'], [.7, 0, -10, 0, 1.8, 0], [1, 0, -10, 0, 1.8, 0]], { delay: t.at - 260, el: t.E.leaf, ghost: 0 }); t.hit(t.at, 1.2); t.later(t.at + 120, () => { t.E.leaf.burst(t.to.x, t.to.y, 1.4); vfx.emit(16, { x: t.to.x, y: t.to.y, shape: 'heart', colors: ['#f1ffc4', '#85d94e'], size: [16, 32], speed: [120, 360], drag: 3, life: [500, 900] }); }); },
  firstBurst(t) { t.rise('firstBurst', { delay: t.at - 260, size: 1.55, y: -26, el: tone(t.E.leaf, ['#7a5a12', '#8edb4f', '#fff8c4'], '#1c3208'), life: 1150 }); t.hit(t.at, 1.3); t.stream(t.to, t.from, 14, ['#ffe27a', '#d9ff9a'], { delay: t.at + 160 }); heal(t, t.from, t.at + 460); },
  unseal(t) { t.prop('fx-padlock', 620, [[0, 0, 0, 0, .5, 0], [.16, 0, -8, 0, 1.05, 1, 'out'], [.3, 0, -8, .14, 1.05, 1], [.38, 0, -8, -.14, 1.05, 1], [.46, 0, -8, .14, 1.05, 1], [.56, 0, -8, 0, 1.3, 1], [.64, 0, -8, 0, 1.6, 0], [1, 0, 0, 0, 1.6, 0]], { on: t.from, el: t.E.steel, ghost: 0 }); t.later(350, () => { t.E.steel.burst(t.from.x, t.from.y, 1.3); vfx.emit(18, { x: t.from.x, y: t.from.y, shape: 'shard', colors: ['#ffffff', '#ffcf7a'], size: [14, 30], speed: [140, 420], gravity: 700, spin: [-9, 9], life: [460, 800] }); }); vfx.emit(24, { x: t.from.x, y: t.home, spread: 44, spreadY: 8, delay: [380, 760], shape: 'glow', add: true, colors: RED, size: [14, 28], vy: [-260, -110], life: [420, 760] }); },

  /* 어둠·흡수 */
  plunderAmbush(t) { t.prop('fx-grab', 600, [[0, 0, -170, 1.6, 1, 0], [.18, 0, -120, 1.6, 1.15, 1, 'out'], [.36, 0, -6, 1.6, 1.15, 1, 'in'], [.52, 0, -2, 1.6, .98, 1], [1, (t.from.x - t.to.x) * .7, (t.from.y - t.to.y) * .7, 1.2, .5, 0]], { delay: t.at - 216, ghost: 5 }); t.hit(t.at, 1.1); t.stream(t.to, t.from, 6, ['#f3d1ff', '#ffe27a'], { delay: t.at + 110 }); },
  seize(t) { t.fly('seize', { nat: -PI / 4, size: .85, life: 210, el: t.E.steel }); t.prop('seize', 480, [[0, 0, 0, 0, .85, 1], [.2, 0, 0, 0, .75, 1], [1, t.from.x - t.to.x, t.from.y - t.to.y, 0, .7, 0, 'in']].map(f => (f[3] = t.angle + PI / 4, f)), { delay: t.at, el: t.E.steel }); t.hit(t.at, .8); t.stream(t.to, t.from, 5, WARM, { delay: t.at + 80, bend: 14 }); },
  mysticBurst(t) { t.seal('mysticBurst', { delay: t.at - 340, size: 1.7, spin: 4, life: 1100 }); t.base('storm'); },
  suctionPad(t) { t.prop('suctionPad', 620, [[0, -20 * t.side, 110, .4, .7, 0], [.26, -30 * t.side, -10, -.4 * t.side, 1.25, 1, 'out'], [.42, 6, 6, .5 * t.side, 1.2, 1, 'in'], [.7, 6, 8, .45 * t.side, 1.2, 1], [1, 0, 110, 0, 1, 0]], { delay: t.at - 260, flip: t.side, el: tone(t.E.blood, ['#8a1f5c', '#ff6fae', '#ffe0ee'], '#3a0a26'), ghost: 4 }); t.hit(t.at, .7); },
  eternaHeal(t) { for (const f of [-1, 1]) t.prop('suctionPad', 760, [[0, 60 * f, 110, 0, .7, 0], [.24, 50 * f, 0, -.2 * f, 1.05, 1, 'out'], [.7, 38 * f, 4, .1 * f, 1.05, 1], [1, 60 * f, 110, 0, 1, 0]], { delay: t.at - 240, flip: -f, el: t.E.blood, ghost: 0 }); t.hit(t.at, 1.1); t.stream(t.to, t.from, 14, RED, { delay: t.at + 60 }); },
  groundZero(t) { t.pillar(['#6f0716', '#ff7a1c', '#fff0b0'], { width: 66 }); t.hit(t.at, 1.2); },
  displosion(t) { t.seal('displosion', { delay: 0, size: 1.6, el: t.E.dark, spin: 2 }); t.base('smash'); },
  abyssVortex(t) { t.seal('abyssVortex', { on: t.from, size: 1.8, spin: 10, life: 1000 }); vfx.emit(36, { x: t.from.x, y: t.home, delay: [0, 420], orbit: [100, 130], turn: [6, 10], widen: -170, shape: ['drop', 'glow'], colors: ['#dcfaff', '#a24bf0'], size: [11, 22], life: [460, 700] }); },
  abyssCannon(t) { t.base('beam'); t.hits(5, 60, (d, i) => { const q = i / 4; shockwave(t.from.x + (t.to.x - t.from.x) * q, t.from.y + (t.to.y - t.from.y) * q, 44 + q * 62, '#dffaff', { delay: d, flat: .95, width: 8 }); }, t.at - 150); },
  shockwave(t) { t.prop('shockwave', 420, [[0, 0, 0, 0, .5, 0], [.2, 0, 0, 0, 1.2, 1, 'out'], [1, 0, 0, 0, 1.6, 0]], { delay: t.at, el: t.el, ghost: 0 }); for (let i = 0; i < 6; i++) shockwave(t.from.x + (t.to.x - t.from.x) * i / 5, t.from.y + (t.to.y - t.from.y) * i / 5, 40 + i * 20, i % 2 ? '#69e4ff' : '#ffffff', { delay: t.at - 250 + i * 50, flat: .95, width: 12 }); t.hit(t.at, 1.15); },

  /* 솜사탕 */
  cottonHeal(t) { t.fly('cottonHeal', { spin: 4, size: .7, arc: 40, el: t.E.candy }); vfx.emit(22, { x: t.to.x, y: t.to.y, spread: 30, delay: [t.at, t.at + 160], shape: 'puff', colors: ['#ffffff', '#ffd6ec', '#d6ecff'], size: [44, 78], grow: 1.3, speed: [20, 90], drag: 2, life: [600, 1050], hold: .4 }); t.hit(t.at, .7); heal(t, t.from, t.at); },
  lastGift(t) { t.prop('lastGift', 640, [[0, 0, -190, 0, .8, 0], [.24, 0, -10, 0, .9, 1, 'in'], [.32, 0, 0, 0, .8, 1], [.42, 0, -14, .1, .92, 1], [.52, 0, -6, -.1, .9, 1], [.6, 0, -6, 0, 1.25, 1], [.68, 0, -10, 0, 1.6, 0], [1, 0, 0, 0, 1.6, 0]], { el: t.E.candy, ghost: 3 }); t.later(390, () => { t.E.candy.burst(t.to.x, t.to.y, 1.5); t.E.holy.burst(t.to.x, t.to.y, 1); }); heal(t, t.to, 420); }
};
