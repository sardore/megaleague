import { TONES } from "./actor-art.js";
import { createVista } from "./vista.js";

/* 물수제비 장면. 수면은 y=0 인 평면이고 z 가 멀어지는 쪽이다. 물결·반짝임·연잎·물보라가 모두 수면 위의 실제 자리에 있어
   카메라가 돌을 뒤쫓으면 저마다의 거리만큼 다가온다. 하늘과 산은 시작 화면의 풍경(vista)이고, 물에는 그것을 뒤집어 물결만큼 흔들어 비춘다. */
const TAU = Math.PI * 2;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => { const x = typeof a === "string" ? hex(a) : a, y = typeof b === "string" ? hex(b) : b; return x.map((v, i) => v + (y[i] - v) * clamp(t)); };
const css = (c, a = 1) => { const v = typeof c === "string" ? hex(c) : c; return `rgba(${v.map(n => Math.round(clamp(n, 0, 255))).join()},${a})`; };
const bytes = c => c.map(v => v * 255);   // vista 의 빛은 0..1 로 적혀 있다
const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

const PEBBLES = ["#6a76ac", "#b8a7b4", "#5f7fa3", "#d3c8c6", "#8580b4", "#8ba59d", "#c4cbe2"];

/** 돌이 물에 닿는 자리(m) */
export const LANDS = [8, 18, 29.5, 42.5, 58];

export function createLake(canvas) {
  const g = canvas.getContext("2d"), vista = createVista(document.createElement("canvas"));
  let W = 0, H = 0, k = 1, F = 620, dpr = 1, VW = 0;
  const cam = { x: 0, y: 1.5, z: 0, hy: .43, cx: .5, wide: 1 };
  const state = { t: 0, day: .42, stones: [], actors: [], rings: [], bits: [], deeps: [], flash: 0, tint: 0, tone: 0, shake: 0, ledge: true };
  let air = null, age = 0, cost = 8, fine = 1, crisp = 1, slow = 0;

  /* ── 연못가: 연잎과 바위는 길 양옆에 뿌려져 있다 ── */
  const pads = [], rocks = [], koi = Array.from({ length: 16 }, (_, i) => ({ x: (hash(i, 31) - .5) * 3.4, z: 3.3 + i * 3.9 + hash(i, 32) * 2, r: .4 + hash(i, 33) * .7, v: (.3 + hash(i, 34) * .3) * (i % 2 ? 1 : -1), p: hash(i, 35) * TAU, s: .3 + hash(i, 36) * .14, c: i % 3 }));
  for (let i = 0; i < 170; i++) { const side = i % 2 ? 1 : -1, z = 3.4 + i * .46 + hash(i, 1) * 1.2, busy = LANDS.some(q => z > q - 2.4 && z < q + 6.2), x = side * ((busy ? 2.5 : .78) + hash(i, 2) ** 1.7 * 6.5); pads.push({ x, z, r: .2 + hash(i, 3) ** 1.5 * .5, turn: hash(i, 4) * TAU, bloom: hash(i, 5) > .8, p: hash(i, 6) * TAU }); }
  for (let i = 0; i < 16; i++) rocks.push({ x: (i % 2 ? 1 : -1) * (4.2 + hash(i, 7) * 6), z: 6 + i * 5.4 + hash(i, 8) * 3, r: .5 + hash(i, 9) * .8, s: i });

  const focal = () => F * cam.wide;
  const P = (x, y, z) => { const s = focal() / Math.max(.25, z - cam.z); return [cam.cx * W + (x - cam.x) * s, cam.hy * H + (cam.y - y) * s, s]; };
  const seen = z => z - cam.z > .45;
  /** 수면에 누운 원. 가까운 쪽이 더 불룩한 진짜 원근 타원이다 */
  function disc(x, z, r, y = 0) { const [, a] = P(x, y, z + r), [, b] = P(x, y, Math.max(cam.z + .3, z - r)), [cx, , s] = P(x, y, z); return [cx, (a + b) / 2, r * s, Math.max(.5, (b - a) / 2)]; }
  const glowAt = (x, y, R, color, a) => { if (a <= .004 || R <= 0) return; const f = g.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, css(color, a)); f.addColorStop(.35, css(color, a * .42)); f.addColorStop(1, css(color, 0)); g.fillStyle = f; g.fillRect(x - R, y - R, R * 2, R * 2); };
  const screen = fn => { g.save(); g.globalCompositeOperation = "screen"; fn(); g.restore(); };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, sharp = Math.min(2, devicePixelRatio || 1) * crisp; if (!w || !h || w === W && h === H && sharp === dpr) return;
    W = w; H = h; dpr = sharp; canvas.width = W * dpr; canvas.height = H * dpr;
    k = Math.min(W, H) / 390; F = W > H ? Math.min(H * 1.12, W * .8) : Math.min(W * 1.6, H * .86);
    view(fine);
  }

  const view = q => { fine = q; VW = Math.round(W > H ? W * 1.3 : Math.max(W * 1.12, H * .5)); vista.resize(q * Math.min(1, 1.5 / dpr), VW, H); air = null; };
  function drawAir() {
    // 물은 매번 그리고, 천천히 바뀌는 하늘과 산은 기기가 버거워하는 만큼 걸러 그린다
    if (!air || ++age >= Math.min(5, cost / 5)) {
      const from = performance.now(); age = 0; air = vista.draw(state.day % 1, 20 + state.t, 1, true); cost = lerp(cost, performance.now() - from, .2);
      if (cost > 26 && fine === 1) { cost = 12; view(.7); air = vista.draw(state.day % 1, 20 + state.t, 1, true); }
    }
    const line = cam.hy * H, zoom = Math.max(W / air.image.width, line / air.line) * (1.02 + clamp(cam.z / 60) * .16), w = air.image.width * zoom, x = clamp(W * cam.cx - w / 2 - cam.x * 5, W - w, 0);
    air.x = x; air.zoom = zoom; air.sun = x + air.glowX * zoom;
    g.drawImage(air.image, 0, 0, air.image.width, air.line, x, line - air.line * zoom, w, air.line * zoom);
  }
  function drawWater() {
    const line = Math.round(cam.hy * H), L = air.light, sky0 = bytes(L.sky[0]), deep = mix(mix(sky0, bytes(L.sky[1]), .35), [6, 34, 66], .5), fo = focal(), mist = mix(bytes(L.haze), "#ffffff", .3), abyss = mix(deep, [2, 10, 36], .5);
    air.deep = deep;
    g.fillStyle = css(mix(sky0, deep, .4)); g.fillRect(0, line - 1, W, H - line + 1);
    // 줄마다 그 줄이 놓인 수면의 거리를 구해, 그 자리의 물결 기울기만큼 비친 그림을 민다. 줄과 줄 사이는 기울여 이어 가장자리가 계단지지 않는다
    const wave = y => {
      const d = cam.y * fo / Math.max(1, y), z = cam.z + d, near = 1 / (1 + d * .05), slope = Math.sin(z * 2.3 - state.t * 1.6) * .5 + Math.sin(z * 1.1 + state.t * 1.05) * .55 + Math.sin(z * 5.1 - state.t * 2.6) * .26 * near;
      return [slope * near * fo * .026 + (Math.sin(y * .57 + state.t * 1.7) * .5 + Math.sin(y * .21 - state.t * 1.1) * .8) * k, slope * near * fo * .03, z, near];
    };
    const still = g.getTransform(), wide = air.image.width;
    for (let y = 0, step, now = wave(0), next; y < H - line; y += step, now = next) {
      step = 2 + Math.floor(y / (H * .13)); next = wave(y + step);
      const [sway, lift, z, near] = now, up = v => Math.max(0, air.line - v / air.zoom * 1.02), top = up(y + step + .7 + next[1]);
      const grow = 1 + .3 * y / (H - line);   // 가까울수록 조금 넓혀, 출렁여도 양 끝이 비지 않는다
      g.transform(grow, 0, (sway - next[0]) / step, -1, W / 2 - grow * (W / 2 - air.x) + next[0], line + y + step);   // 줄 하나하나도 위아래로 뒤집힌 그림이다
      g.drawImage(air.image, 0, top, wide, Math.max(.4, up(y + lift) - top), 0, -.7, wide * air.zoom, step + .7);
      g.setTransform(still);
      const swell = Math.sin(z * 1.7 + Math.sin(z * .6) * 2 - state.t * .7) * near * clamp(y / (H * .16)); if (Math.abs(swell) > .15) { g.fillStyle = swell > 0 ? css(mist, swell * .085) : css(abyss, -swell * .12); g.fillRect(0, line + y, W, step); }
    }
    const veil = g.createLinearGradient(0, line, 0, H); veil.addColorStop(0, css(deep, .04)); veil.addColorStop(.3, css(deep, .2)); veil.addColorStop(1, css(abyss, .7)); g.fillStyle = veil; g.fillRect(0, line, W, H - line);
    g.fillStyle = css(mix(bytes(L.haze), "#ffffff", .4), .55); g.fillRect(0, line - .7 * k, W, 1.4 * k);
    // 물마루: 수면의 격자마다 하나씩. 멀수록 납작하고 촘촘하다
    const calm = new Path2D(), gold = new Path2D(), pitch = .34, first = Math.ceil((cam.z + .85) / pitch);
    for (let j = first, row = 0; row < 110; j++, row++) {
      const z = j * pitch + row * row * .006, d = z - cam.z, s = fo / d, half = W / s / 2 + 1, gap = .62 + d * .1, i0 = Math.floor((cam.x - half) / gap), i1 = Math.ceil((cam.x + half) / gap);
      for (let i = i0; i <= i1; i++) {
        const p = hash(i, j), life = Math.sin(state.t * (1 + p) + p * 40); if (life < .2) continue;
        const [x, y] = P((i + hash(j, i)) * gap, 0, z + p * .2), w = Math.min(34 * k, (.12 + .22 * p) * life * s * Math.min(1, .4 + d * .06)), h = clamp(.03 * s * cam.y / d * life, .5, 2.1 * k), path = Math.abs(x - air.sun) < (.05 + .32 * p) * W * (.35 + 1.1 * (y - line) / (H - line)) ? gold : calm;
        path.moveTo(x - w, y); path.quadraticCurveTo(x, y - h * 1.6, x + w, y); path.quadraticCurveTo(x, y - h * .1, x - w, y);
      }
    }
    g.fillStyle = css(mix(bytes(L.haze), "#ffffff", .35), .2); g.fill(calm); g.fillStyle = css(mix(bytes(air.glow), "#ffffff", .35), .22 + .55 * air.glowPower); g.fill(gold);
  }

  /* ── 수면 위의 것들 ── */
  const lightOf = () => { const L = air.light; return mix(bytes(L.amb), bytes(L.sun), .5).map(v => clamp(v / 200, .2, 1.15)); };
  const lit = (c, l, n = 1) => mix("#0b1238", hex(c).map((v, i) => v * l[i] * n), .94);
  /** 점들을 매끄러운 곡선으로 잇는다 */
  const curve = (pts, from = true) => { if (from) g.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); g.lineTo(...pts.at(-1)); };
  const loop = pts => { const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.beginPath(); g.moveTo(...m(pts.at(-1), pts[0])); pts.forEach((q, i) => g.quadraticCurveTo(...q, ...m(q, pts[(i + 1) % pts.length]))); g.closePath(); };
  function drawPad(p, l) {   // 물결진 테두리가 살짝 들리고, 휘어진 잎맥이 가장자리에서 갈라진다
    const [mx, my, ms] = P(p.x, 0, p.z), wide = p.r * ms, r = p.r * (p.grow ?? 1); if (r < .02 || Math.abs(mx - W / 2) > W / 2 + wide * 1.2) return;
    const n = wide > 60 ? 34 : wide > 24 ? 20 : wide > 10 ? 12 : 8, bob = Math.sin(state.t * 1.2 + p.p) * .012, notch = .13, hx = p.x + Math.cos(p.turn) * r * .1, hz = p.z + Math.sin(p.turn) * r * .1;
    const reach = q => (1 + .028 * Math.sin(q * 25 + p.p) + .016 * Math.sin(q * 57 + p.p * 2)) * (.5 + .5 * Math.sqrt(1 - Math.max(0, 1 - Math.min(q, 1 - q) * 9) ** 2)), curl = q => .012 + .02 * (1 + Math.sin(q * 19 + p.p * 3)) * r;
    const spot = (q, m, y) => { const a = p.turn + notch + (TAU - notch * 2) * q, e = r * reach(q); return P(lerp(hx, p.x + Math.cos(a) * e, m), y + curl(q) * m ** 6, lerp(hz, p.z + Math.sin(a) * e, m)).slice(0, 2); };
    const soft = i => .5 - .5 * Math.cos(i / n * Math.PI);   // 갈라진 쪽일수록 점을 촘촘히 놓아 둥글린다
    const leaf = (m, y, fill) => { const c = P(hx, y, hz).slice(0, 2); g.fillStyle = fill; g.beginPath(); curve([c, spot(.004, m * .5, y), ...Array.from({ length: n + 1 }, (_, i) => spot(soft(i), m, y)), spot(.996, m * .5, y), c]); g.closePath(); g.fill(); };
    if (wide > 5) leaf(1.07, -.05, css(lit("#0d2f3a", l, .8), .5));
    leaf(1, bob - .012, css(lit("#1b5a49", l)));
    if (wide < 22) { leaf(.97, bob + .008, css(lit("#46a563", l))); if (p.bloom) drawLotus(p.x + r * .15, p.z - r * .1, .19 + p.r * .12, l); return; }
    const tall = wide * cam.y / Math.max(.6, p.z - cam.z), sheen = g.createLinearGradient(mx - wide * .7, my - tall, mx + wide * .6, my + tall), y = bob + .01;
    sheen.addColorStop(0, css(lit("#84d47a", l))); sheen.addColorStop(.45, css(lit("#4bab65", l))); sheen.addColorStop(1, css(lit("#2a8058", l))); leaf(.975, y, sheen);
    // 잎맥 사이의 골: 맥마다 한쪽이 그늘진다
    const veins = wide > 40 ? 11 : 7, vein = (i, off, m) => { const q = (i + .5) / veins, bend = (.5 - q) * .16 + .012 * Math.sin(i * 2.3 + p.p); return spot(clamp(q + (bend + off) * m * m, .01, .99), m * .93, y + .002); }, steps = [0, .15, .3, .45, .6, .75, .9, 1];
    g.fillStyle = css(lit("#1d6a4d", l), .3); g.beginPath();
    for (let i = 0; i < veins; i++) { curve(steps.map(m => vein(i, 0, m))); curve([...steps].reverse().map(m => vein(i, .5 / veins * Math.sin(m * Math.PI) ** .8, m)), false); }
    g.fill();
    if (wide > 26) {
      g.strokeStyle = css(lit("#86cd84", l)); g.lineCap = "round";
      for (const [part, size] of [[[0, .14, .28, .42, .56], .013], [[.52, .6, .68, .76, .84, .92, 1], .008]]) {
        g.lineWidth = Math.max(.6, size * ms * Math.min(1, r)); g.beginPath();
        for (let i = 0; i < veins; i++) for (const fork of part[0] ? [-1, 1] : [0]) curve(part.map(m => vein(i, fork * .27 / veins * Math.max(0, (m - .52) / .48) ** 1.35, m)));
        g.stroke();
      }
      // 들린 테두리가 받는 빛
      const brim = (t, d) => spot(.07 + t * .86, .985 - d * Math.sin(t * Math.PI) ** .6, y), along = Array.from({ length: n + 1 }, (_, i) => i / n);
      g.fillStyle = css(lit("#c4efa4", l), .8); g.beginPath(); curve(along.map(t => brim(t, 0))); curve(along.reverse().map(t => brim(t, .03)), false); g.fill();
    }
    if (wide > 46) for (let i = 0; i < 3; i++) {   // 잎 위에 구르는 물방울
      const [dx, dy] = spot(.2 + hash(p.p, i) * .6, .35 + hash(i, p.p) * .4, y), w = ms * (.02 + hash(i, p.p + 3) * .022);
      g.fillStyle = css(lit("#17604a", l), .45); g.beginPath(); g.ellipse(dx + w * .15, dy + w * .3, w * 1.1, w * .62, 0, 0, TAU); g.fill();
      g.fillStyle = css(mix(bytes(air.light.sky[0]), "#ffffff", .55), .8); g.beginPath(); g.ellipse(dx, dy, w, w * .62, 0, 0, TAU); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(dx - w * .35, dy - w * .2, w * .28, w * .18, 0, 0, TAU); g.fill();
    }
    if (p.bloom) drawLotus(p.x + r * .15, p.z - r * .1, .19 + p.r * .12, l);
  }
  function drawLotus(x, z, r, l) {   // 바깥 잎은 눕고 안쪽 잎은 술을 감싼다
    const [px, py, s] = P(x, .04, z), R = r * s; if (R < 1.5) return;
    const petal = (a, long, wide, up, tip, base) => {
      const dx = Math.sin(a) * R * long, dy = -Math.cos(a) * R * long * up - R * .1, len = Math.hypot(dx, dy) || 1, nx = -dy / len * R * wide, ny = dx / len * R * wide, bow = Math.sin(a) * R * .09;
      const side = d => [px + dx * .12 + nx * d * .9, py + dy * .12 + ny * d * .9, px + dx * .74 + nx * d * 1.15, py + dy * .74 + ny * d * 1.15 - bow * .4, px + dx, py + dy];
      const back = d => { const [a1, b1, a2, b2] = side(d); return [a2, b2, a1, b1, px, py]; };
      let fill = css(lit(tip, l));
      if (R > 15) { fill = g.createLinearGradient(px, py, px + dx, py + dy); fill.addColorStop(0, css(lit(base, l))); fill.addColorStop(.5, css(lit(base, l))); fill.addColorStop(1, css(lit(tip, l))); }
      g.fillStyle = fill; g.beginPath(); g.moveTo(px, py); g.bezierCurveTo(...side(1)); g.bezierCurveTo(...back(-1)); g.fill();
      if (R > 15) { g.fillStyle = css(lit("#b8467f", l), .2); g.beginPath(); g.moveTo(px, py); g.bezierCurveTo(...side(a < 0 ? -1 : 1)); g.quadraticCurveTo(px + dx * .5 + bow, py + dy * .5 - Math.abs(bow), px, py); g.fill(); }
    };
    const row = (n, spread, ...rest) => { const order = Array.from({ length: n }, (_, i) => (i / (n - 1) - .5) * spread).sort((a, b) => Math.abs(b) - Math.abs(a)); for (const a of order) petal(a, ...rest); };
    row(8, 3.5, 1.32, .27, .36, "#e383b2", "#f7bcd2"); row(7, 2.9, 1.12, .27, .62, "#ec96bd", "#fbd0de"); row(5, 1.9, .98, .26, .88, "#f4aecb", "#ffe3ea");
    g.fillStyle = css(lit("#e9a83a", l)); g.beginPath(); g.ellipse(px, py - R * .36, R * .25, R * .13, 0, 0, TAU); g.fill();
    g.fillStyle = css(lit("#ffe07a", l)); g.beginPath(); g.ellipse(px, py - R * .4, R * .2, R * .09, 0, 0, TAU); g.fill();
    row(4, 2.7, .66, .27, .5, "#f6b4cf", "#fff0f3");
  }
  function drawKoi(f, l) {
    const a = f.p + state.t * f.v, x = f.x + Math.cos(a) * f.r, z = f.z + Math.sin(a) * f.r, turn = a + Math.PI / 2 * Math.sign(f.v); if (!seen(z - f.s * 2) || z - cam.z > 16) return;
    const at = (u, v) => { const bend = Math.sin(state.t * 5 * Math.abs(f.v) * 2 + u * 3 + f.p) * .16 * (1 - u) * f.s, q = v * f.s + bend, e = u * f.s; return P(x + Math.cos(turn) * e - Math.sin(turn) * q, -.05, z + Math.sin(turn) * e + Math.cos(turn) * q); };
    const near = clamp((z - cam.z - 1.7) / 1.1); if (near <= 0) return;
    const shape = (pts, c, al) => { g.fillStyle = css(lit(c, l), al * near); g.beginPath(); const m = pts.map(([u, v]) => at(u, v)); m.forEach(([px, py], i) => { const [nx, ny] = m[(i + 1) % m.length]; g[i ? "quadraticCurveTo" : "moveTo"](...(i ? [px, py, (px + nx) / 2, (py + ny) / 2] : [(px + nx) / 2, (py + ny) / 2])); }); g.closePath(); g.fill(); };
    const body = [[1, 0], [.8, .2], [.3, .27], [-.4, .16], [-.8, .05], [-.8, -.05], [-.4, -.16], [.3, -.27], [.8, -.2]], c = ["#ff7a45", "#fff3ea", "#ffb13d"][f.c];
    shape([[-.7, 0], [-1.35, .3], [-1.12, 0], [-1.35, -.3]], c, .5); shape([[.42, .2], [.1, .56], [.02, .2]], c, .45); shape([[.42, -.2], [.1, -.56], [.02, -.2]], c, .45); shape(body, c, .72);
    if (f.c === 1) { shape([[.8, .1], [.5, .22], [.3, 0], [.5, -.2], [.8, -.1]], "#ff5a3c", .8); shape([[0, .2], [-.3, .16], [-.4, -.1], [0, -.12]], "#ff5a3c", .75); }
  }
  function drawRock(b, l) {   // 위·앞·옆 면이 나뉜 바위와 물에 비친 그림자
    const pt = (i, y, q) => { const a = i / 7 * TAU + b.s, r = b.r * q * (.82 + hash(b.s, i) * .36); return P(b.x + Math.cos(a) * r, y, b.z + Math.sin(a) * r * .8); }, top = b.r * .62;
    for (const [flip, alpha] of [[-1, .34], [1, 1]]) {
      const base = Array.from({ length: 7 }, (_, i) => pt(i, 0, 1)), high = Array.from({ length: 7 }, (_, i) => pt(i, top * flip * (.75 + hash(i, b.s) * .4), .56));
      const face = (pts, c, n) => { g.fillStyle = css(lit(c, l, n), alpha); g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); };
      const order = [...Array(7).keys()].sort((a, c) => base[a][2] + base[(a + 1) % 7][2] - base[c][2] - base[(c + 1) % 7][2]);
      for (const i of order) { const j = (i + 1) % 7, a = (i + .5) / 7 * TAU + b.s; face([base[i], base[j], high[j], high[i]], "#6d7bb0", .74 + .3 * Math.cos(a - .9)); }
      face(high, "#a7b6e6", 1.05);
    }
  }
  const ROWS = [-1.1, -.25, .55, 1.2, 1.82, 2.32], COLS = 7, CHIPS = 6;
  function drawLedge(l) {   // 던지는 자리의 너럭바위. 산처럼 면이 나뉘고 카메라 발밑까지 이어진다
    const near = cam.z + .34; if (near > 2.2) return;
    const at = (i, j) => { const u = i / COLS * 2 - 1, flat = Math.exp(-((u * 1.6) ** 2) - ((ROWS[j] - 1.75) * 1.6) ** 2), wide = [2.05, 1.95, 1.8, 1.66, 1.42, 1.02][j]; return [u * wide + (hash(i, j + 50) - .5) * .2, .3 + (hash(i + 9, j) - .5) * .15 * (1 - flat) - Math.abs(u) ** 5 * .1, Math.max(near, ROWS[j] + (hash(j, i + 3) - .5) * .26 - (j === 5 ? u * u * .3 : 0))]; };
    const face = (pts, c, a = 1) => { g.fillStyle = g.strokeStyle = css(c, a); g.lineWidth = .7; g.lineJoin = "round"; g.beginPath(); pts.forEach(q => { const [x, y] = P(...q); g.lineTo(x, y); }); g.closePath(); g.fill(); g.stroke(); };
    const rim = [...ROWS.keys()].map(j => at(0, j)).concat(Array.from({ length: COLS - 1 }, (_, i) => at(i + 1, 5)), [...ROWS.keys()].reverse().map(j => at(COLS, j))), foot = ([x, , z], q = .16, y = -.02) => [x + Math.sign(x) * q * Math.min(1, Math.abs(x)), y, z + (z > 1.7 ? q * .7 : 0)];
    face(rim.map(q => foot(q, .3)), mix(bytes(air.light.sky[0]), "#081a44", .72), .5);   // 물에 잠긴 발치
    // 옆면은 켜켜이 쌓인 층이다
    for (const [y0, y1, q0, q1, n] of [[-.02, .1, .16, .12, .6], [.1, .19, .12, .05, .82], [.19, .4, .05, 0, .7]]) for (let i = 0; i < rim.length - 1; i++) {
      const ring = (q, y, out) => y > .3 ? q : foot(q, out + (hash(i, y0 * 50) - .5) * .02, y); face([ring(rim[i], y1, q1), ring(rim[i + 1], y1, q1), ring(rim[i + 1], y0, q0), ring(rim[i], y0, q0)], lit("#5a67a6", l, n + hash(i, 61) * .16));
    }
    // 윗면: 면의 경계는 은은하게만 남기고, 해를 받는 쪽에서 발밑으로 갈수록 가라앉는다
    for (let j = ROWS.length - 2; j >= 0; j--) for (let i = 0; i < COLS; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      for (const [q, w, e] of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
        const ux = w[0] - q[0], uy = w[1] - q[1], uz = w[2] - q[2], vx = e[0] - q[0], vy = e[1] - q[1], vz = e[2] - q[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1, up = Math.sign(ny) || 1;
        face([q, w, e], lit("#8c9ad0", l, .93 + clamp((nx * up / n) * -1.25 + (nz * up / n) * .8, -.3, .3) * .2 + (q[2] + w[2] + e[2]) / 3 * .035));
      }
    }
    // 물가 모서리는 곧은 선이 아니라 자잘하게 떨어져 나간 자리가 이어진다
    const lip = []; for (let i = 0; i < COLS; i++) for (let c = 0; c < CHIPS; c++) { const a = at(i, 5), b = at(i + 1, 5), t = c / CHIPS, q = Math.sin(t * Math.PI); lip.push([lerp(a[0], b[0], t + (c ? (hash(i, c + 30) - .5) * .1 : 0)), lerp(a[1], b[1], t), lerp(a[2], b[2], t) + q * .05 + (c ? (hash(c, i + 40) - .5) * .07 : 0)]); }
    lip.push(at(COLS, 5)); face([...lip, ...[...lip].reverse().map(([x, y, z]) => [x * .985, y, z - .12])], lit("#93a1d8", l, 1.05));
    const flat = (x, z, y = .305) => P(x, y, Math.max(near, z)), speck = (x, z, r, c, al) => { const [sx, sy, q] = flat(x, z), w = r * q; g.fillStyle = css(c, al); g.beginPath(); g.ellipse(sx, sy, w, w * clamp((cam.y - .3) / Math.max(.6, z - cam.z), .2, .8), 0, 0, TAU); g.fill(); };
    for (let i = 0; i < 70; i++) { const z = near + .1 + hash(i, 90) * (2.1 - near), x = (hash(i, 91) - .5) * 2.9; speck(x, z, .006 + hash(i, 92) * .016, lit(i % 3 ? "#6572b0" : "#c9d3fb", l), .34); }   // 돌결
    for (let i = 0; i < 5; i++) {   // 갈라진 틈: 어두운 골 옆에 빛 받는 모서리
      const side = i % 2 ? 1 : -1, x0 = side * (1.5 - i * .1), z0 = .35 + i * .36, path = d => Array.from({ length: 8 }, (_, q) => { const u = q / 7; return flat(x0 - side * u * (.55 + hash(i, 95) * .5), z0 + (hash(i, q + 96) - .5) * .13 + u * (hash(i, 97) - .5) * .5 + d); });
      for (const [d, c, w, al] of [[-.012, "#d3dcff", .008, .55], [0, "#3c4785", .011, .8]]) { const pts = path(d); for (let q = 0; q < 7; q++) { g.strokeStyle = css(lit(c, l), al); g.lineCap = "round"; g.lineWidth = Math.max(.6, w * P(x0, .3, z0)[2] * (1 - q / 8)); g.beginPath(); g.moveTo(...pts[q]); g.lineTo(...pts[q + 1]); g.stroke(); } }
    }
    g.strokeStyle = css(lit("#d5deff", l), .75); g.lineWidth = 1.3 * k; g.lineJoin = "round"; g.beginPath(); lip.forEach(q => g.lineTo(...P(...q).slice(0, 2))); g.stroke();
    g.lineCap = "round";
    for (let i = 0; i < 26; i++) {   // 가장자리를 덮은 이끼. 낮은 덩이가 겹겹이 부풀어 있다
      const side = i % 2 ? 1 : -1, j = hash(i, 71) * 4.6, [ex, , ez] = at(side > 0 ? COLS : 0, Math.floor(j)), [fx, , fz] = at(side > 0 ? COLS : 0, Math.min(5, Math.floor(j) + 1)), t = j % 1, z = lerp(ez, fz, t), x = lerp(ex, fx, t) - side * hash(i, 72) * .26, r = .06 + hash(i, 73) * .1; if (z < near + .4) continue;
      const [sx, sy, q] = P(x, .31, z), lump = (dx, dy, m, high, c) => { loop(Array.from({ length: 11 }, (_, n) => { const t = n / 11 * TAU, e = r * q * m * (.84 + hash(i * 7 + n, m * 10) * .32); return [sx + dx * r * q + Math.cos(t) * e, sy + dy * r * q + Math.sin(t) * e * high]; })); g.fillStyle = css(lit(c, l)); g.fill(); };
      lump(.06, .1, 1.12, .4, "#33695c"); lump(0, 0, 1, .4, "#457f5b"); lump(-.12, -.08, .72, .36, "#5d9e66");
      for (let n = 0; n < 6; n++) lump((hash(i, n + 74) - .6) * 1.2, (hash(n, i + 74) - .75) * .42, .13 + hash(n, i) * .1, .6, n % 2 ? "#8cc678" : "#74b26d");
    }
    for (let i = 0; i < 46; i++) {   // 바위틈의 풀. 바람에 기운다
      const side = i % 2 ? 1 : -1, j = 1 + Math.floor(hash(i, 80) * 4), u = side > 0 ? COLS : 0, [bx, by, bz] = at(u, j), x = bx - side * hash(i, 81) * .24, h = .12 + hash(i, 82) * .2, lean = (hash(i, 83) - .5) * .5 + Math.sin(state.t * 1.4 + bx * 2 + i * .2) * .12; if (bz <= near + .4) continue;
      const [x0, y0, q] = P(x, by - .02, bz + hash(i, 84) * .3), w = Math.max(.7, .011 * q), tx = x0 + lean * h * q, ty = y0 - h * q, mx = x0 + lean * h * q * .2, my = y0 - h * q * .7; g.fillStyle = css(lit(i % 3 ? "#4f9a5c" : "#9fd977", l)); g.beginPath(); g.moveTo(x0, y0 + w); g.quadraticCurveTo(mx - w * 1.7, my, tx, ty); g.quadraticCurveTo(mx + w * 1.7, my, x0, y0 + w); g.fill();
    }
    for (const s of state.stones) if (s.dry) { const [x, y, z] = P(s.x, .315, s.z), a = clamp(1 - (s.y - .3) * 1.4); g.fillStyle = `rgba(20,24,70,${.34 * a})`; g.beginPath(); g.ellipse(x, y, s.r * z * 1.12, s.r * z * .34, 0, 0, TAU); g.fill(); }
  }
  /** 돌이 지나온 길에 남는 빛의 띠와, 돌 바로 아래 수면의 그림자 */
  function drawTrail(s) {
    const [sx, sy, sz] = P(s.x, 0, s.z), r = s.r * sz; g.fillStyle = `rgba(6,16,58,${.34 - clamp(s.y * .16, 0, .2)})`; g.beginPath(); g.ellipse(sx, sy, r * 1.05, Math.max(1, r * cam.y / Math.max(.5, s.z - cam.z)), 0, 0, TAU); g.fill();
    const life = .4, pts = s.trail = (s.trail || []).filter(q => state.t - q[3] < life && q[2] - cam.z > .6); if (pts.length < 3) return;
    const at = pts.map(q => P(q[0], q[1], q[2])), a = at[0], b = at.at(-1), far = Math.hypot(b[0] - a[0], b[1] - a[1]); if (far < 2) return;
    const band = (w, c, al) => {
      const up = [], low = [];
      at.forEach(([x, y, z], i) => { const p = at[Math.max(0, i - 1)], n = at[Math.min(at.length - 1, i + 1)], dx = n[0] - p[0], dy = n[1] - p[1], len = Math.hypot(dx, dy) || 1, q = Math.min(13 * k, w * z) * (1 - (state.t - pts[i][3]) / life) ** 1.1; up.push([x - dy / len * q, y + dx / len * q]); low.unshift([x + dy / len * q, y - dx / len * q]); });
      const f = g.createLinearGradient(a[0], a[1], b[0], b[1]); f.addColorStop(0, css(c, 0)); f.addColorStop(1, css(c, al)); g.fillStyle = f; g.beginPath(); [...up, ...low].forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
    };
    screen(() => { band(.13, s.tone, .45 + .35 * s.glow); band(.045, "#ffffff", .8); });
  }
  function drawRings(dt) {
    state.rings = state.rings.filter(r => (r.t += dt) < r.life);
    for (const r of state.rings) if (r.t > 0) {
      const p = r.t / r.life, R = r.r * (1 - (1 - p) ** 2.2); if (!seen(r.z - R * .5)) continue;
      const [x, y, rx, ry] = disc(r.x, r.z, R), a = (1 - p) ** 1.3, w = clamp((.04 * (1 - p) + .008) * P(r.x, 0, r.z)[2], .7, 7 * k);
      g.strokeStyle = css("#06103a", .34 * a); g.lineWidth = w; g.beginPath(); g.ellipse(x, y + w * .7, rx, ry, 0, 0, TAU); g.stroke();
      g.strokeStyle = css(mix(r.tone, "#ffffff", .45), .92 * a); g.lineWidth = w * .8; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke();
      g.strokeStyle = css(r.tone, .3 * a); g.lineWidth = w * 2.6; g.beginPath(); g.ellipse(x, y - w, rx * .95, ry * .95, 0, 0, TAU); g.stroke();
    }
  }
  function drawDeeps() {   // 가라앉은 자리에서 차오르는 빛
    for (const d of state.deeps) {
      if (d.a <= .01 || !seen(d.z)) continue; const [x, y, rx, ry] = disc(d.x, d.z, d.r);
      g.save(); g.translate(x, y); g.scale(1, ry / rx); glowAt(0, 0, rx, d.tone, .9 * d.a); screen(() => { glowAt(0, 0, rx * 1.1, d.tone, .8 * d.a); glowAt(0, 0, rx * .6, "#ffffff", .75 * d.a); }); g.restore();
    }
  }
  /** 물살에 닳은 조약돌. 저마다 빛깔과 모양이 다르고, 흰 석영 줄이 돌과 함께 돈다 */
  function drawStone(s, l) {
    if (s.gone || !seen(s.z)) return;
    const R = s.r ?? .17, tilt = -.13 + (s.lean || 0), tone = s.tone, a = s.glow, id = s.seed || 0, dark = "#121742";
    const base = mix(lit(PEBBLES[id % PEBBLES.length], l), tone, a * .5), bump = t => 1 + .06 * Math.cos(2 * t + id * 1.7) + .035 * Math.cos(3 * t + id * 2.9);
    for (const flip of [-1, 1]) {
      const [x, y, z] = P(s.x, s.y * flip, s.z), rx = R * z, ry = R * z * (.3 + clamp((cam.y - s.y) / Math.max(1, s.z - cam.z) * .5, 0, .3)), thick = rx * .36; if (flip < 0 && (s.y < .02 || s.dry)) continue;
      // 돌 표면의 한 점(돌에 붙은 극좌표). 가운데가 볼록하고 가장자리는 아래로 말린다
      const skin = (t, m) => { const q = m * bump(t), c = Math.cos(t + s.spin) * q, v = Math.sin(t + s.spin) * q; return [c * rx, v * ry - thick * .5 * (1 - m * m) + thick * (.12 + .5 * v) * m ** 4]; };
      const body = Array.from({ length: 20 }, (_, i) => skin(i / 20 * TAU, 1));
      g.save(); g.globalAlpha = flip < 0 ? .38 : 1; g.translate(x, y); g.rotate(tilt * flip); if (flip < 0) g.scale(1, -1);
      if (a > .01) screen(() => glowAt(0, 0, rx * 3.4, tone, .75 * a));
      if (s.dry) { g.save(); g.translate(0, thick * .75); g.scale(1, ry / rx); glowAt(0, 0, rx * 1.35, dark, .62); g.restore(); }   // 아래 돌에 지는 그늘
      const side = g.createLinearGradient(0, -ry, 0, ry + thick * .6); side.addColorStop(0, css(mix(base, "#ffffff", .16))); side.addColorStop(.5, css(base)); side.addColorStop(.82, css(mix(base, dark, .55))); side.addColorStop(1, css(mix(base, dark, .66)));
      loop(body); g.fillStyle = side; g.fill(); g.save(); g.clip();
      g.save(); g.translate(-rx * .1, -thick * .42 - ry * .1); g.scale(1, ry / rx); const top = g.createRadialGradient(-rx * .3, -rx * .35, 0, 0, 0, rx * .98), pale = mix(base, "#ffffff", .36);
      top.addColorStop(0, css(pale)); top.addColorStop(.5, css(mix(base, pale, .5), .9)); top.addColorStop(.8, css(base, .6)); top.addColorStop(1, css(base, 0)); g.fillStyle = top; g.fillRect(-rx * 1.3, -rx * 1.3, rx * 2.6, rx * 2.6); g.restore();
      const band = (off, w, al) => {   // 돌을 가로지르는 줄. 굵기가 자리마다 다르다
        const line = d => Array.from({ length: 9 }, (_, i) => { const u = (i / 8 * 2 - 1) * Math.sqrt(1 - off * off), c = off + .1 * Math.sin(u * 2.6 + id) + d * w * (.55 + .45 * Math.sin(u * 5 + id * 2)); return skin(Math.atan2(c, u) + id, Math.min(1, Math.hypot(u, c))); });
        g.fillStyle = css(mix(lit("#eef2ff", l), mix(tone, "#ffffff", .5), a), al); g.beginPath(); curve(line(1)); g.lineTo(...line(-1).at(-1)); curve(line(-1).reverse(), false); g.closePath(); g.fill();
      };
      if (id % 5 !== 3) band(.18 + (id % 3) * .14, .06, .72 + .28 * a); if (id % 2 === 0) band(-.4 + (id % 4) * .07, .026, .5 + .5 * a);
      if (rx > 9) for (let i = 0; i < 9; i++) { const [sx, sy] = skin(hash(id, i) * TAU, .15 + hash(i, id) * .7), w = rx * (.014 + hash(i, id + 5) * .022); g.fillStyle = css(i % 3 ? mix(base, dark, .5) : "#ffffff", .38); g.beginPath(); g.ellipse(sx, sy, w, w * ry / rx, 0, 0, TAU); g.fill(); }
      g.restore();
      g.save(); g.translate(-rx * .36, -ry * .46 - thick * .4); g.rotate(-.2); g.scale(1, .42); glowAt(0, 0, rx * .42, "#ffffff", .42); g.restore();   // 젖은 윤기
      g.restore();
    }
  }
  function drawActor(a) {
    if (!a.art || a.hidden || !seen(a.z)) return;
    const [x, y, s] = P(a.x, a.y, a.z), [, sea] = P(a.x, .03, a.z), size = a.size * s, w = size * (1 + a.squash * .2), h = size * (1 - a.squash * .24), foot = a.art.foot;
    g.save(); g.imageSmoothingQuality = "high"; g.beginPath(); g.rect(0, 0, W, a.y < .02 ? sea : H); g.clip();   // 물 밑의 몸은 보이지 않는다
    if (a.y < .3) { g.fillStyle = "rgba(4,16,40,.36)"; g.beginPath(); g.ellipse(x, sea, w * .38, w * .07, 0, 0, TAU); g.fill(); }
    if (a.halo > .01) screen(() => glowAt(x, y - h * .5, size * 1.15, mix(a.tone, "#ffffff", .2), .55 * a.halo));
    const put = (img, al, op = "source-over") => { if (al <= .003) return; g.save(); g.globalAlpha = Math.min(1, al); g.globalCompositeOperation = op; g.drawImage(img, x - w / 2, y - h * foot, w, h); g.restore(); };
    put(a.art.color, 1); put(a.art.rim, .3, "screen"); put(a.art.light, a.white); g.restore();
    g.save(); g.globalAlpha = .3; g.beginPath(); g.rect(0, sea, W, H); g.clip(); g.translate(x, sea + (sea - y)); g.scale(1, -1); g.drawImage(a.art.color, -w / 2, -h * foot, w, h); g.restore();   // 물에 비친 모습
  }
  function drawBits(dt) {
    state.bits = state.bits.filter(b => (b.t += dt) < b.life && (b.t < 0 || b.y > -.05 || b.vy > 0));
    for (const b of state.bits) {
      if (b.t < 0) continue; b.vy -= (b.fall ?? 9.8) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (!seen(b.z)) continue;
      const [x, y, s] = P(b.x, b.y, b.z), r = clamp(b.size * s, .6, 5.5 * k), a = clamp((b.life - b.t) / (b.life * .3)), turn = Math.atan2(-b.vy, b.vx), long = 1 + Math.min(1.8, Math.hypot(b.vx, b.vy) * .16);
      // 날아가는 쪽이 둥글고 뒤가 가는 물방울
      g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = css(b.tone, a * (b.alpha ?? .95) * (r > 2 ? .62 : 1)); g.beginPath(); g.moveTo(-r * long * 1.5, 0); g.bezierCurveTo(-r * .5, -r * .35, -r * .3, -r, r * .35, -r); g.bezierCurveTo(r * 1.3, -r, r * 1.3, r, r * .35, r); g.bezierCurveTo(-r * .3, r, -r * .5, r * .35, -r * long * 1.5, 0); g.fill();
      if (r > 2) { g.fillStyle = css("#ffffff", a * .95); g.beginPath(); g.ellipse(r * .4, -r * .3, r * .42, r * .3, 0, 0, TAU); g.fill(); } g.restore();
    }
  }

  function draw(dt) {
    slow = Math.max(0, slow + (dt > .03 ? 1 : -1)); if (slow > 40 && dpr > 1.2) { crisp *= .78; slow = 0; resize(); }   // 버거운 기기에서는 해상도를 낮춘다
    state.t += dt; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const q = state.shake * 8 * k; g.translate(Math.sin(state.t * 71) * q, Math.cos(state.t * 83) * q);
    drawAir(); drawWater(); const l = lightOf(); for (const f of koi) drawKoi(f, l); drawDeeps(); drawRings(dt);
    for (const s of state.stones) if (s.fly && !s.gone) { (s.trail ||= []).push([s.x, s.y, s.z, state.t]); drawTrail(s); }
    const things = [...pads.filter(p => seen(p.z - p.r) && p.z - cam.z < 60 && p.z < 74).map(p => [p.z, () => drawPad(p, l)]), ...rocks.filter(p => seen(p.z - p.r) && p.z - cam.z < 90).map(p => [p.z, () => drawRock(p, l)]),
      ...state.actors.map(a => [a.z, () => { if (a.pad) drawPad(a.pad, l); drawActor(a); }]), ...state.stones.filter(s => !s.dry).map(s => [s.z, () => drawStone(s, l)])].sort((a, b) => b[0] - a[0]);
    for (const [, paint] of things) paint();
    if (state.ledge) { drawLedge(l); [...state.stones].filter(s => s.dry).sort((a, b) => b.z - a.z || a.y - b.y).forEach(s => drawStone(s, l)); }
    drawBits(dt);
    if (air.night > .1) for (let i = 0; i < 26; i++) { const z = cam.z + 3 + hash(i, 20) * 22, [x, y, s] = P((hash(i, 21) - .5) * 14 + Math.sin(state.t * .5 + i) * .5, .3 + hash(i, 22) * 1.8 + Math.sin(state.t * .8 + i * 2) * .2, z), a = air.night * clamp(Math.sin(state.t * 1.5 + i * 2.7) * 1.4); if (a > 0) screen(() => { glowAt(x, y, .3 * s, "#d8ff80", .5 * a); g.fillStyle = css("#f6ffd2", a); g.beginPath(); g.arc(x, y, Math.max(.8, .022 * s), 0, TAU); g.fill(); }); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state.tint > .003) screen(() => { const f = g.createRadialGradient(W / 2, cam.hy * H, 0, W / 2, cam.hy * H, Math.max(W, H) * .7); f.addColorStop(0, css(TONES[state.tone], .34 * state.tint)); f.addColorStop(1, css(TONES[state.tone], 0)); g.fillStyle = f; g.fillRect(0, 0, W, H); });
    if (state.flash > .003) { g.fillStyle = css(mix("#fffdf4", TONES[state.tone], .2), state.flash); g.fillRect(0, 0, W, H); }
  }
  return { cam, state, resize, draw, project: P, get size() { return { W, H, k, F }; }, get deep() { return air.deep; } };
}
