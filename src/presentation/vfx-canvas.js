// 전투 이펙트 전용 캔버스. 입자·궤적·번개·베기 자국을 한 장에 그리고, 살아 있는 것이 없으면 멈춘다.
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
let canvas, ctx, host, items = [], fresh = [], running = false, last = 0, frozenUntil = 0, dpr = 1, frozenFrom = 0, calm;

function mount() {
  const arena = document.querySelector('.arena');
  if (!arena) return false;
  if (!canvas) { canvas = canvasOf(1); canvas.className = 'vfx-canvas'; canvas.setAttribute('aria-hidden', 'true'); ctx = canvas.getContext('2d'); }
  if (canvas.parentNode !== arena) { arena.appendChild(canvas); host = arena; items = []; fresh = []; }
  const w = host.clientWidth, h = host.clientHeight;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  }
  return w > 0 && h > 0;
}
function start() { if (!running) { running = true; last = performance.now(); native.raf(tick); } }
function tick(now) {
  let dt = Math.min(400, now - last);
  last = now;
  if (now > frozenFrom && now < frozenUntil) dt *= .06;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!canvas.isConnected) items = [];
  const next = [];
  for (const it of items) {
    it.age += dt;
    if (it.age < 0) { next.push(it); continue; }
    if (it.age >= it.life) { it.end?.(it); continue; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = it.add ? 'lighter' : 'source-over';
    it.step(it, dt / 1000, it.age / it.life);
    next.push(it);
  }
  items = next.concat(fresh);   // 그리는 도중 새로 생긴 것
  fresh = [];
  if (items.length) native.raf(tick); else running = false;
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
        step: drawParticle, age: -(v(o.delay, 0) + (o.stagger || 0) * i), life: v(o.life, 500), add: o.add,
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
  draw(life, draw, { delay = 0, add = true, end } = {}) {
    push({ age: -delay, life, add, end, step: (it, dt, k) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; draw(ctx, k, dt); } });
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
/** 충격파: 바닥에 눕힌 고리. 두께가 고르지 않게 깨지며 퍼진다. */
export function shockwave(x, y, radius, color, { delay = 0, life = 380, flat = .36, width = 11 } = {}) {
  const jag = Array.from({ length: 28 }, () => rnd(.35, 1.25));
  vfx.draw(life, (g, k) => {
    const r = radius * outCubic(k), w = width * (1 - k) ** 1.3;
    g.translate(x, y); g.scale(1, flat); g.fillStyle = color; g.globalAlpha = 1 - k * .6;
    g.beginPath();
    jag.forEach((j, i) => { const a = i / 28 * TAU, q = r + w * j; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); });
    g.closePath();
    for (let i = 27; i >= 0; i--) { const a = i / 28 * TAU, q = Math.max(0, r - w * jag[(i + 9) % 28]); g[i < 27 ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    g.fill('evenodd');
  }, { delay });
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
/** 굵은 광선 */
export function beam(from, to, colors, { delay = 0, life = 420, width = 26 } = {}) {
  const len = Math.hypot(to.x - from.x, to.y - from.y), a = Math.atan2(to.y - from.y, to.x - from.x);
  let time = 0;
  vfx.draw(life, (g, k, dt) => {
    time += dt;
    const reach = len * Math.min(1, k / .2), swell = k < .2 ? k / .2 : k > .62 ? 1 - (k - .62) / .38 : 1;
    g.translate(from.x, from.y); g.rotate(a);
    colors.forEach((c, i) => {
      const w = width * (1 - i * .34) * swell;
      g.globalAlpha = i ? 1 : .5; g.fillStyle = c; g.beginPath(); g.moveTo(0, 0);
      for (let x = 0; x <= reach; x += 14) g.lineTo(x, -w / 2 * Math.min(1, .35 + x / 60) - Math.sin(x * .09 - time * 34 + i) * w * .13);
      for (let x = reach; x >= 0; x -= 14) g.lineTo(x, w / 2 * Math.min(1, .35 + x / 60) + Math.sin(x * .11 - time * 29 + i) * w * .13);
      g.fill();
    });
  }, { delay });
}
/** 땅이 갈라진 자국 */
export function crack(x, y, size, color, delay = 0) {
  const arms = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * TAU + rnd(-.3, .3), L = size * rnd(.6, 1.1); let px = 0, py = 0; return Array.from({ length: 4 }, (_, j) => { px += Math.cos(a + rnd(-.5, .5)) * L / 4; py += Math.sin(a + rnd(-.5, .5)) * L / 4; return [px, py, 4 - j]; }); });
  vfx.draw(1100, (g, k) => {
    g.translate(x, y); g.scale(1, .38); g.strokeStyle = color; g.globalAlpha = k > .5 ? 1 - (k - .5) * 2 : 1;
    const grow = Math.min(1, k / .09);
    for (const arm of arms) { let px = 0, py = 0; for (const [ax, ay, w] of arm) { g.lineWidth = w * 1.5; g.beginPath(); g.moveTo(px * grow, py * grow); g.lineTo(ax * grow, ay * grow); g.stroke(); px = ax; py = ay; } }
  }, { delay, add: false });
}
