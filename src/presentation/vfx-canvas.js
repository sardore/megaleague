// 전투 이펙트 전용 캔버스. 입자·궤적·번개·베기 자국을 한 장에 그리고, 살아 있는 것이 없으면 멈춘다.
import { remake } from './redraw.js';
const TAU = Math.PI * 2;
const native = { raf: globalThis.requestAnimationFrame?.bind(globalThis) };
// 전투 난수를 건드리지 않는 연출 전용 난수.
let seed = 1;
export const rnd = (a = 1, b) => { seed = seed * 16807 % 2147483647; const v = seed / 2147483647; return b === undefined ? v * a : a + v * (b - a); };
export const pick = list => list[Math.floor(rnd(list.length))];

/* ---------- 입자 그림: 흰색으로 한 번 그려 두고 색마다 물들여 보관 ---------- */
const S = 64;
const canvasOf = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const shapes = {
  glow(g) { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#ffffffa0'); r.addColorStop(.6, '#ffffff28'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, S, S); },
  puff(g) { for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 4 + i * .95, x = 32 + Math.cos(a) * d, y = 32 + Math.sin(a) * d, q = 15 - i * .42; const r = g.createRadialGradient(x, y, 0, x, y, q); r.addColorStop(0, '#ffffff55'); r.addColorStop(.6, '#ffffff26'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, S, S); } },
  flame(g) { const r = g.createRadialGradient(32, 42, 2, 32, 34, 30); r.addColorStop(0, '#fff'); r.addColorStop(.45, '#ffffffb0'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.beginPath(); g.moveTo(32, 1); g.bezierCurveTo(38, 16, 56, 26, 52, 44); g.bezierCurveTo(48, 62, 16, 62, 12, 44); g.bezierCurveTo(9, 32, 24, 26, 32, 1); g.fill(); },
  streak(g) { const r = g.createLinearGradient(0, 0, S, 0); r.addColorStop(0, '#fff0'); r.addColorStop(.75, '#ffffffc0'); r.addColorStop(1, '#fff'); g.fillStyle = r; poly(g, [[0, 32], [52, 27], [64, 32], [52, 37]]); },
  drop(g) { g.beginPath(); g.moveTo(4, 32); g.bezierCurveTo(28, 24, 38, 14, 50, 18); g.bezierCurveTo(64, 24, 64, 40, 50, 46); g.bezierCurveTo(38, 50, 28, 40, 4, 32); g.fill(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .45; g.beginPath(); g.ellipse(47, 35, 9, 7, .4, 0, TAU); g.fill(); },
  shard(g) { poly(g, [[32, 1], [44, 26], [36, 63], [22, 34]]); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .4; poly(g, [[32, 1], [22, 34], [36, 63], [31, 30]]); },
  rock(g) { poly(g, [[14, 12], [38, 4], [58, 22], [54, 46], [30, 60], [8, 42]]); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .38; poly(g, [[8, 42], [30, 34], [54, 46], [30, 60]]); g.globalAlpha = .2; poly(g, [[38, 4], [58, 22], [54, 46], [30, 34]]); },
  leaf(g) { g.beginPath(); g.moveTo(3, 34); g.bezierCurveTo(16, 6, 46, 10, 62, 28); g.bezierCurveTo(46, 54, 18, 54, 3, 34); g.fill(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .5; g.lineWidth = 2.5; g.beginPath(); g.moveTo(3, 34); g.quadraticCurveTo(30, 26, 58, 29); g.stroke(); },
  star(g) { const p = []; for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = i % 2 ? 5 : 31; p.push([32 + Math.cos(a) * r, 32 + Math.sin(a) * r]); } poly(g, p); },
  bubble(g) { g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 26, 0, TAU); g.globalAlpha = .28; g.fill(); g.globalAlpha = 1; g.stroke(); g.beginPath(); g.arc(24, 23, 6, 0, TAU); g.fill(); },
  heart(g) { g.beginPath(); g.moveTo(32, 58); g.bezierCurveTo(-8, 28, 12, 0, 32, 20); g.bezierCurveTo(52, 0, 72, 28, 32, 58); g.fill(); },
  plus(g) { g.beginPath(); g.roundRect(24, 6, 16, 52, 5); g.roundRect(6, 24, 52, 16, 5); g.fill(); },
  note(g) { g.lineWidth = 6; g.beginPath(); g.arc(18, 32, 34, -.9, .9); g.stroke(); }
};
const white = new Map(), tinted = new Map();
remake(white, tinted);
function sprite(name, color) {
  const key = name + color;
  let c = tinted.get(key);
  if (c) return c;
  let base = white.get(name);
  if (!base) { base = canvasOf(S); const g = base.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff'; shapes[name](g); white.set(name, base); }
  c = canvasOf(S);
  const g = c.getContext('2d');
  g.drawImage(base, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, S, S);
  tinted.set(key, c);
  return c;
}

/* ---------- 엔진 ---------- */
const MAX = 520;
// 두 장: 위(top)는 캐릭터 앞, 바닥(ground)은 경기장 그림 바로 위·캐릭터와 HP바 아래.
const layers = [];
let canvas, ctx, host, items = [], fresh = [], running = 0, beat = 0, last = 0, frozenUntil = 0, dpr = 1, frozenFrom = 0, calm, runs = 0;

function mount() {
  const arena = document.querySelector('.arena');
  if (!arena) return false;
  if (layers.some(({ g }) => g.isContextLost?.())) { for (const { c } of layers) c.remove(); layers.length = 0; }   // 휴대폰이 그림 메모리를 거둬 갔다
  if (!layers.length) for (const cls of ['vfx-canvas', 'vfx-ground']) { const c = canvasOf(1); c.className = cls; c.setAttribute('aria-hidden', 'true'); layers.push({ c, g: c.getContext('2d') }); }
  canvas = layers[0].c;
  if (canvas.parentNode !== arena || layers[1].c.parentNode !== arena) { arena.append(layers[0].c, layers[1].c); host = arena; items = []; fresh = []; }
  const w = host.clientWidth, h = host.clientHeight;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) for (const { c } of layers) {
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    c.style.width = w + 'px'; c.style.height = h + 'px';
  }
  return w > 0 && h > 0;
}
/** 멈춰 있으면 돌린다. 돌고 있어야 하는데 한참 소식이 없으면(예약이 취소됐거나 오래 가려졌으면) 새로 돌린다 */
function start() {
  const now = performance.now();
  if (running && now - beat < 400) return;
  last = beat = now;
  schedule(++runs);
}
const schedule = run => { running = run; native.raf(now => run === running && tick(now)); };
function tick(now) {
  beat = performance.now();
  let dt = Math.min(400, now - last);
  last = now;
  if (now > frozenFrom && now < frozenUntil) dt *= .06;
  for (const { c, g } of layers) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); }
  if (!canvas.isConnected) items = [];
  const next = [];
  for (const it of items) {
    it.age += dt;
    if (it.age < 0) { next.push(it); continue; }
    try {   // 하나가 잘못돼도 나머지는 계속 그린다
      if (it.age >= it.life) { it.end?.(it); continue; }
      ctx = layers[it.ground ? 1 : 0].g;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = it.add ? 'lighter' : 'source-over';
      it.step(it, dt / 1000, it.age / it.life);
      next.push(it);
    } catch (error) { for (const { c } of layers) c.width = c.width; reportError(error); }   // 그리다 만 오려내기·변형까지 되돌린다
  }
  items = next.concat(fresh);   // 그리는 도중 새로 생긴 것
  fresh = [];
  if (items.length) schedule(running); else running = 0;
}
const push = it => { if (vfx.ready && items.length + fresh.length < MAX) fresh.push(it); };

function drawParticle(p, dt, k) {
  p.vx += p.ax * dt; p.vy += p.ay * dt;
  const drag = Math.max(0, 1 - p.drag * dt);
  p.vx *= drag; p.vy *= drag;
  if (p.orbit) {
    p.oa += p.ow * dt; p.or += p.ov * dt; p.oy += p.vy * dt;
    p.x = p.ox + Math.cos(p.oa) * p.or; p.y = p.oy + Math.sin(p.oa) * p.or * .34;
  } else { p.x += p.vx * dt; p.y += p.vy * dt; }
  p.rot += p.spin * dt;
  const size = p.size + (p.grow - p.size) * k;
  if (size <= .2) return;
  const fade = k < p.in ? k / p.in : k > p.hold ? 1 - (k - p.hold) / (1 - p.hold) : 1;
  ctx.globalAlpha = Math.max(0, fade * p.alpha);
  const angle = p.face ? Math.atan2(p.vy, p.vx) : p.rot;
  const c = Math.cos(angle) * dpr, s = Math.sin(angle) * dpr;
  ctx.setTransform(c, s, -s, c, p.x * dpr, p.y * dpr);
  const w = size * p.stretch;
  ctx.drawImage(sprite(p.shape, p.colors[Math.min(p.colors.length - 1, Math.floor(k * p.colors.length))]), -w / 2, -size / 2, w, size);
}

export const vfx = {
  get ready() { return !(calm ??= matchMedia('(prefers-reduced-motion: reduce)')).matches && mount(); },
  /** 타격 정지. 섬광이 뜬 다음 프레임부터 멈춘다. */
  freeze(ms) { frozenFrom = performance.now() + 80; frozenUntil = frozenFrom + ms; },
  /** 입자 n개. o의 숫자 칸은 [최소, 최대]도 받는다. */
  emit(n, o) {
    const v = (x, d) => x === undefined ? d : Array.isArray(x) ? rnd(x[0], x[1]) : x;
    for (let i = 0; i < n; i++) {
      const a = v(o.angle, rnd(TAU)), sp = v(o.speed, 0), size = v(o.size, 10);
      const x = v(o.x, 0) + rnd(-1, 1) * (o.spread || 0), y = v(o.y, 0) + rnd(-1, 1) * (o.spreadY ?? o.spread ?? 0);
      push({
        step: drawParticle, age: -(v(o.delay, 0) + (o.stagger || 0) * i), life: v(o.life, 500), add: o.add, ground: o.ground,
        shape: Array.isArray(o.shape) ? pick(o.shape) : o.shape || 'glow', colors: o.colors || ['#ffffff'],
        x, y, vx: Math.cos(a) * sp + v(o.vx, 0), vy: Math.sin(a) * sp + v(o.vy, 0), ax: v(o.ax, 0), ay: v(o.gravity, 0), drag: v(o.drag, 0),
        size, grow: size * v(o.grow, 0), rot: v(o.rot, rnd(TAU)), spin: v(o.spin, 0), stretch: v(o.stretch, 1), face: o.face,
        alpha: v(o.alpha, 1), in: o.fadeIn ?? .06, hold: o.hold ?? .55,
        orbit: !!o.orbit, ox: v(o.x, 0), oy: y, oa: rnd(TAU), or: v(o.orbit, 0), ow: v(o.turn, 0), ov: v(o.widen, 0)
      });
    }
    start();
  },
  /** 직접 그리는 물체. draw(ctx, k 0~1, 경과초) */
  draw(life, draw, { delay = 0, add = true, end, ground = false } = {}) {
    push({ age: -delay, life, add, end, ground, step: (it, dt, k) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; draw(ctx, k, dt); } });
    start();
  }
};
const outCubic = k => 1 - (1 - k) ** 3;
/** 끝이 뾰족한 초승달 베기 자국 */
export function crescent(x, y, angle, length, width, colors, delay = 0, life = 260) {
  vfx.draw(life, (g, k) => {
    const open = outCubic(Math.min(1, k / .38)), fade = k > .4 ? 1 - (k - .4) / .6 : 1;
    g.translate(x, y); g.rotate(angle);
    const L = length / 2, tip = -L + length * open, back = -L + length * Math.max(0, (k - .3) / .7) ** 1.6;
    colors.forEach((c, i) => {
      const w = width * (1 - i * .36) * fade;
      g.globalAlpha = fade; g.fillStyle = c; g.beginPath(); g.moveTo(back, 0);
      g.quadraticCurveTo((back + tip) / 2, -w * 1.7, tip, 0); g.quadraticCurveTo((back + tip) / 2, -w * .62, back, 0); g.fill();
    });
  }, { delay });
}
/** 충격파: 바깥 끝이 가장 밝고 안쪽으로 옅어지는 고리. 납작하면 바닥에, 둥글면 공중에 뜬다. */
export function shockwave(x, y, radius, color, { delay = 0, life = 380, flat = .36, width = 11 } = {}) {
  vfx.draw(life, (g, k) => {
    const r = Math.max(1, radius * outCubic(k)), w = Math.min(.96, width * 3.4 / r) * (1 - k * .55), ring = g.createRadialGradient(0, 0, 0, 0, 0, r);
    ring.addColorStop(Math.max(0, 1 - w), color + '00'); ring.addColorStop(1 - w * .3, color + 'b0'); ring.addColorStop(1 - w * .1, '#ffffff'); ring.addColorStop(1, color + '00');
    g.translate(x, y); g.scale(1, flat); g.globalAlpha = (1 - k) ** 1.2; g.fillStyle = ring; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  }, { delay, ground: flat < .6 });
}
/** 번개 한 줄기. 몇 프레임마다 모양이 바뀐다. */
export function lightning(x0, y0, x1, y1, color, { delay = 0, life = 220, width = 5, jitter = .16 } = {}) {
  let path, stamp = 1;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  vfx.draw(life, (g, k, dt) => {
    stamp += dt;
    if (stamp > .045) {
      stamp = 0;
      const n = Math.max(4, Math.round(len / 22));
      path = Array.from({ length: n + 1 }, (_, i) => { const q = i / n, d = i && i < n ? rnd(-1, 1) * len * jitter * .5 : 0; return [x0 + (x1 - x0) * q + nx * d, y0 + (y1 - y0) * q + ny * d]; });
    }
    const line = (w, c, a) => { g.globalAlpha = a * (1 - k * k); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); path.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
    line(width * 3.4, color, .28); line(width * 1.4, color, .9); line(width * .55, '#ffffff', 1);
  }, { delay });
}
/** 굵은 광선: 가운데가 하얗고 가장자리로 번지는 빛. 속에서 줄기가 흐른다 */
export function beam(from, to, colors, { delay = 0, life = 420, width = 26 } = {}) {
  const len = Math.hypot(to.x - from.x, to.y - from.y), a = Math.atan2(to.y - from.y, to.x - from.x), threads = Array.from({ length: 16 }, () => [rnd(-.42, .42), rnd(1), rnd(.1, .3), rnd(1.6, 3.4)]);
  vfx.draw(life, (g, k) => {
    const reach = len * Math.min(1, k / .2), swell = k < .2 ? k / .2 : k > .62 ? 1 - (k - .62) / .38 : 1 + Math.sin(k * 60) * .06, w = Math.max(.1, width * swell);
    g.translate(from.x, from.y); g.rotate(a);
    const across = (half, stops) => { const t = g.createLinearGradient(0, -half, 0, half); stops.forEach(([p, c]) => t.addColorStop(p, c)); return t; };
    const body = half => { g.beginPath(); g.moveTo(0, -half * .3); g.quadraticCurveTo(half, -half, half * 2, -half); g.lineTo(reach - half * .5, -half); g.quadraticCurveTo(reach + half * .25, 0, reach - half * .5, half); g.lineTo(half * 2, half); g.quadraticCurveTo(half, half, 0, half * .3); g.fill(); };
    g.globalAlpha = .75; g.fillStyle = across(w * 1.25, [[0, colors[0] + '00'], [.3, colors[0] + '90'], [.5, colors[1]], [.7, colors[0] + '90'], [1, colors[0] + '00']]); body(w * 1.25);
    g.globalAlpha = 1; g.fillStyle = across(w * .5, [[0, colors[1] + '00'], [.28, colors[1]], [.5, '#ffffff'], [.72, colors[1]], [1, colors[1] + '00']]); body(w * .5);
    for (const [off, at, size, speed] of threads) { const q = (at + k * speed) % 1, L = len * size, x = Math.min(reach, q * len), t = g.createLinearGradient(x - L, 0, x, 0); t.addColorStop(0, '#ffffff00'); t.addColorStop(1, '#ffffff'); g.globalAlpha = .55 * Math.min(1, swell); g.fillStyle = t; g.fillRect(Math.max(0, x - L), off * w * 1.5, Math.min(L, x), 2); }
  }, { delay });
}
/** 앞으로 밀려가는 물결 날: 앞날이 밝고 뒤로 풀어진다 */
export function surge(from, to, colors, { delay = 0, life = 400 } = {}) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  vfx.draw(life, (g, k) => {
    const q = Math.min(1, k / .64), r = 46 + q * 62, x = from.x + (to.x - from.x) * q, y = from.y + (to.y - from.y) * q;
    g.translate(x, y); g.rotate(angle); g.translate(-r * .8, 0);
    const t = g.createRadialGradient(0, 0, r * .45, 0, 0, r); t.addColorStop(0, colors[0] + '00'); t.addColorStop(.55, colors[0] + '88'); t.addColorStop(.86, colors[1]); t.addColorStop(.95, '#ffffff'); t.addColorStop(1, colors[1] + '00');
    g.globalAlpha = k > .64 ? 1 - (k - .64) / .36 : .95; g.fillStyle = t; g.beginPath(); g.arc(0, 0, r, -1.25, 1.25); g.quadraticCurveTo(r * .72, 0, Math.cos(1.25) * r, -Math.sin(1.25) * r); g.fill();
  }, { delay });
}
/* 끝이 뾰족하고 폭이 들쭉날쭉한 틈. pts를 따라 양쪽 가장자리를 만든다 */
function rift(pts, width) {
  const L = [], R = [], n = pts.length - 1;
  pts.forEach(([x, y], i) => {
    const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(n, i + 1)], d = Math.hypot(bx - ax, by - ay) || 1, w = width(i / n);
    L.push([x - (by - ay) / d * w * rnd(.55, 1.2), y + (bx - ax) / d * w * rnd(.55, 1.2)]); R.push([x + (by - ay) / d * w * rnd(.55, 1.2), y - (bx - ax) / d * w * rnd(.55, 1.2)]);
  });
  return { L, R };
}
function fillRift(g, { L, R }, upto, dx, dy, color, shrink = 0) {
  const n = Math.max(1, Math.min(L.length - 1, Math.ceil(upto * (L.length - 1))));
  const mix = (a, b) => [a[0] + (b[0] - a[0]) * shrink + dx, a[1] + (b[1] - a[1]) * shrink + dy];
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i <= n; i++) g.lineTo(...mix(L[i], R[i]));
  for (let i = n - 1; i >= 0; i--) g.lineTo(...mix(R[i], L[i]));
  g.fill();
}
/* 틈 하나: 햇빛 받은 아래 턱 → 어두운 속 → (뜨거우면) 속에서 새는 빛 */
function paintRift(g, r, upto, alpha, ink, hot) {
  g.globalAlpha = alpha * .3; fillRift(g, r, upto, 0, 3, '#2a1212', -.7);
  g.globalAlpha = alpha * .85; fillRift(g, r, upto, .8, 2.4, '#ffdfae', -.06);
  g.globalAlpha = alpha; fillRift(g, r, upto, 0, 0, ink); fillRift(g, r, upto, 0, -.6, '#12060a', .16);
  if (!hot) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const wide of [-1.5, -1, -.6, -.3]) { g.globalAlpha = alpha * .1; fillRift(g, r, upto, 0, 0, hot, wide); }
  g.globalAlpha = alpha * .95; fillRift(g, r, upto, 0, 1, hot, .2); fillRift(g, r, upto, 0, 1.4, '#ffe9a0', .36);
  g.restore();
}
/** 땅이 갈라진 자국: 맞은 자리에서 사방으로 뻗는 틈 */
export function crack(x, y, size, color, delay = 0, hot) {
  const arms = [];
  for (let i = 0; i < 7; i++) {
    let a = i / 7 * TAU + rnd(-.3, .3), px = 0, py = 0;
    const L = size * rnd(.6, 1.15), pts = [[0, 0]], n = 9;
    for (let j = 0; j < n; j++) { a += rnd(-.42, .42); px += Math.cos(a) * L / n; py += Math.sin(a) * L / n * .42; pts.push([px, py]); if (j === 4 && rnd() < .7) { let b = a + (rnd() < .5 ? -.8 : .8), qx = px, qy = py; const side = [[px, py]]; for (let m = 0; m < 4; m++) { b += rnd(-.3, .3); qx += Math.cos(b) * L * .09; qy += Math.sin(b) * L * .04; side.push([qx, qy]); } arms.push(rift(side, q => size * .028 * (1 - q))); } }
    arms.push(rift(pts, q => size * .055 * (1 - q) ** .8));
  }
  vfx.draw(1500, (g, k) => { g.translate(x, y); const alpha = k > .6 ? (1 - k) / .4 : 1; for (const r of arms) paintRift(g, r, Math.min(1, k / .07), alpha, color, hot); }, { delay, add: false, ground: true });
}
/** 두 점을 잇는 긴 지각 균열. 가까운(아래)쪽이 더 넓다. 지나는 자리 목록을 돌려준다 */
export function fault(from, to, { delay = 0, grow = 200, width = 11, ink = '#38210f', hot, life = 1700 } = {}) {
  const n = 26, d = Math.hypot(to.x - from.x, to.y - from.y) || 1, nx = -(to.y - from.y) / d, ny = (to.x - from.x) / d;
  let drift = 0;
  const pts = Array.from({ length: n + 1 }, (_, i) => { const q = i / n; drift = drift * .72 + rnd(-13, 13); const w = drift * Math.sin(q * Math.PI) ** .5; return [from.x + (to.x - from.x) * q + nx * w, from.y + (to.y - from.y) * q + ny * w * .6]; });
  const far = y => .62 + .5 * (y - Math.min(from.y, to.y)) / (Math.abs(to.y - from.y) || 1), main = rift(pts, q => width * far(from.y + (to.y - from.y) * q) * Math.min(1, q * 7, (1 - q) * 5 + .25)), sides = [];
  for (let i = 3; i < n - 1; i += 2) { const s = rnd() < .5 ? 1 : -1; let a = Math.atan2(to.y - from.y, to.x - from.x) + s * rnd(.6, 1.2), [x, y] = pts[i]; const arm = [[x, y]]; for (let j = 0; j < 5; j++) { a += rnd(-.45, .45); x += Math.cos(a) * rnd(5, 11); y += Math.sin(a) * rnd(3, 7); arm.push([x, y]); } sides.push([i / n, rift(arm, q => width * .42 * (1 - q))]); }
  vfx.draw(life, (g, k) => {
    const upto = Math.min(1, k * life / grow), alpha = k > .62 ? (1 - k) / .38 : 1, beat = hot && .82 + Math.sin(k * 46) * .18;
    for (const [q, r] of sides) if (upto > q) paintRift(g, r, Math.min(1, (upto - q) * 6), alpha, ink, hot);
    paintRift(g, main, upto, alpha * (beat || 1) ** .3, ink, hot);
  }, { delay, add: false, ground: true });
  return pts;
}
/* ---------- 솟는 덩어리: 흙바위·얼음. 면을 나눠 한 번 그려 두고 쓴다 ---------- */
const MATTER = {
  rock: { lit: ['#ffe2b0', '#d79a62'], dark: ['#9a6044', '#51302c'], edge: '#321a1c', speck: ['#fff0cf', '#4b2a26'] },
  ice: { lit: ['#ffffff', '#a8e4fb'], dark: ['#7cc8ee', '#2f74b8'], edge: '#1c4f86', speck: ['#ffffff', '#dff7ff'] }
};
const blocks = new Map();
remake(blocks);
function block(kind, index) {
  const key = kind + index;
  if (blocks.has(key)) return blocks.get(key);
  const c = canvasOf(150, 260), g = c.getContext('2d'), m = MATTER[kind], sharp = kind === 'ice', base = 244, top = rnd(10, 26), peak = 75 + rnd(-18, 18), n = sharp ? 3 : 5;
  const chain = dir => { const pts = []; for (let i = 1; i <= n; i++) { const q = i / n, flare = sharp ? q ** .9 : q ** .55; pts.push([peak + dir * (flare * 52 + (i < n ? rnd(-9, 8) : 6)), top + (base - top) * (sharp ? q : q ** 1.25) + (i < n ? rnd(-9, 9) : 0)]); } return pts; };
  const left = chain(-1), right = chain(1), ridge = [[peak, top]]; for (let i = 1; i <= 4; i++) ridge.push([peak + rnd(-4, 16) + i * 2, top + (base - top) * i / 4]);
  const face = (pts, colors) => { const t = g.createLinearGradient(0, top, 0, base); colors.forEach((col, i) => t.addColorStop(i, col)); g.fillStyle = t; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); };
  const outline = [[peak, top], ...right, ...left.slice().reverse()];
  g.lineJoin = 'round'; g.strokeStyle = m.edge; g.lineWidth = 7; g.beginPath(); outline.forEach(p => g.lineTo(...p)); g.closePath(); g.stroke();
  face(outline, m.dark); face([...ridge, ...left.slice().reverse()], m.lit);
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 5; i++) { const y = top + (base - top) * rnd(.2, .9), x = peak + rnd(-42, 36), w = rnd(14, 34), h = rnd(10, 30); g.globalAlpha = .22; g.fillStyle = i % 2 ? m.lit[0] : m.dark[1]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - h * .4); g.lineTo(x + w * .7, y + h); g.lineTo(x - 4, y + h * .7); g.fill(); }
  for (let i = 0; i < (sharp ? 24 : 170); i++) { g.globalAlpha = rnd(.1, .38); g.fillStyle = pick(m.speck); g.fillRect(rnd(150), rnd(top, base), rnd(1, 3.5), rnd(1, 2.5)); }
  g.globalAlpha = .9; g.strokeStyle = m.lit[0]; g.lineWidth = 3; g.beginPath(); ridge.slice(0, 4).forEach(p => g.lineTo(...p)); g.stroke();
  const foot = g.createLinearGradient(0, base - 70, 0, base); foot.addColorStop(0, m.dark[1] + '00'); foot.addColorStop(1, m.dark[1]); g.globalAlpha = .75; g.fillStyle = foot; g.fillRect(0, base - 70, 150, 90);
  blocks.set(key, c);
  return c;
}
/** 땅을 뚫고 솟는 덩어리들. 뒷줄부터 겹쳐 그린다 */
export function erupt(x, y, { kind = 'rock', delay = 0, n = 7, high = 96, spread = 74, life = 900 } = {}) {
  const list = Array.from({ length: n }, (_, i) => { const m = n > 1 ? i / (n - 1) * 2 - 1 : 0, back = i % 2; return { x: x + m * spread + rnd(-6, 6), y: y + (back ? -9 : 7) + rnd(-3, 3), h: high * (1 - Math.abs(m) * .42) * rnd(.8, 1.18), r: m * .26 + rnd(-.08, .08), art: Math.floor(rnd(6)), flip: rnd() < .5 && kind === 'ice' ? -1 : 1, wait: Math.abs(m) * 60 + rnd(24) }; }).sort((a, b) => a.y - b.y);
  vfx.draw(life + 90, (g, k) => {
    for (const b of list) {
      const t = k * (life + 90) - b.wait; if (t <= 0) continue;
      const up = t < 90 ? 1.1 * outCubic(t / 90) : t < 150 ? 1.1 - (t - 90) / 600 : t > life * .68 ? Math.max(0, 1 - ((t - life * .68) / (life * .32)) ** 2) : 1;
      if (up <= 0) continue;
      const image = block(kind, b.art), h = b.h * 1.08, w = h * .62;
      g.save(); g.beginPath(); g.rect(b.x - 140, b.y - 260, 280, 260 + 3); g.clip();
      g.translate(b.x, b.y + h * (1 - up)); g.rotate(b.r); g.scale(b.flip, 1); g.drawImage(image, -w / 2, -h, w, h * 1.06); g.restore();
    }
  }, { delay, add: false });
  const dust = kind === 'ice' ? ['#ffffff', '#c6ecfb'] : ['#ecca98', '#a97a55'];
  for (const wait of [delay, delay + life * .72]) vfx.emit(n * 2, { x, y: y + 4, spread: spread, spreadY: 6, delay: [wait, wait + 90], shape: 'puff', colors: dust, size: [26, 52], grow: 1.8, vy: [-60, -8], life: [420, 820], alpha: .75, hold: .2 });
}
/* 울퉁불퉁한 바윗덩이: 빛을 향한 면일수록 밝다 */
function boulder() {
  if (blocks.has('boulder')) return blocks.get('boulder');
  const c = canvasOf(200), g = c.getContext('2d'), n = 11, at = (a, r) => [100 + Math.cos(a) * r, 100 + Math.sin(a) * r], shade = ['#ffdca6', '#e0a468', '#b87a50', '#8a5340', '#5b342f'];
  const outer = Array.from({ length: n }, (_, i) => at(i / n * TAU + rnd(-.13, .13), rnd(76, 92))), inner = Array.from({ length: n }, (_, i) => at((i + .5) / n * TAU + rnd(-.2, .2), rnd(34, 52)));
  const face = (pts, light) => { g.fillStyle = g.strokeStyle = shade[Math.max(0, Math.min(4, Math.round(light)))]; g.lineWidth = 1; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); g.stroke(); };
  const light = (x, y) => 2 + ((x - 100) * .7 + (y - 100)) / 48 + rnd(-.5, .5);
  g.lineJoin = 'round'; g.strokeStyle = '#321a1c'; g.lineWidth = 9; g.beginPath(); outer.forEach(p => g.lineTo(...p)); g.closePath(); g.stroke();
  face(inner, 1);
  for (let i = 0; i < n; i++) { const o = outer[i], p = outer[(i + 1) % n], q = inner[i], prev = inner[(i + n - 1) % n]; face([o, p, q], light((o[0] + p[0]) / 2, (o[1] + p[1]) / 2)); face([o, q, prev], light(o[0], o[1]) - .5); face([q, prev, [92, 90]], light(q[0], q[1]) - .3); }
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 260; i++) { g.globalAlpha = rnd(.08, .35); g.fillStyle = i % 2 ? '#fff0cf' : '#4b2a26'; g.fillRect(rnd(200), rnd(200), rnd(1, 4), rnd(1, 3)); }
  blocks.set('boulder', c);
  return c;
}
/** 불붙은 바위가 비스듬히 떨어진다. delay = 땅에 닿는 순간 */
export function meteor(x, y, { delay = 0, size = 150, fall = 300, lean = 120 } = {}) {
  vfx.draw(fall, (g, k) => {
    const q = k * k, px = x + lean * (1 - q), py = y - 420 * (1 - q);
    vfx.emit(5, { x: px, y: py - size * .2, spread: size * .22, shape: 'flame', add: true, colors: ['#fff3c0', '#ffb02e', '#ff5a10', '#7c1a06'], size: [size * .24, size * .48], grow: .3, vx: [20, 80], vy: [-260, -90], life: [220, 460], rot: [0, .5] });
    vfx.emit(1, { x: px, y: py - size * .3, spread: 14, shape: 'puff', colors: ['#5a3a32', '#2d2226'], size: [40, 70], grow: 1.5, vy: [-90, -30], life: [420, 760], alpha: .6, hold: .2 });
    g.translate(px, py); g.rotate(k * 3.4);
    g.drawImage(boulder(), -size / 2, -size / 2, size, size);
  }, { delay: Math.max(0, delay - fall), add: false });
}
