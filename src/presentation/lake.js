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
    // 줄마다 그 줄이 놓인 수면의 거리를 구해, 그 자리의 물결 기울기만큼 비친 그림을 민다
    for (let y = 0, step; y < H - line; y += step) {
      step = 1 + Math.floor(y / (H * .2));
      const d = cam.y * fo / (y + step * .5), z = cam.z + d, near = 1 / (1 + d * .05), slope = Math.sin(z * 2.3 - state.t * 1.6) * .5 + Math.sin(z * 1.1 + state.t * 1.05) * .55 + Math.sin(z * 5.1 - state.t * 2.6) * .26 * near;
      const far = Math.sin(y * .62 + state.t * 1.7) * .9, sway = slope * near * fo * .026 + far * k, lift = slope * near * fo * .03, from = Math.max(0, air.line - (y + step + lift) / air.zoom * 1.02);
      g.drawImage(air.image, 0, from, air.image.width, Math.max(1, step / air.zoom), air.x + sway, line + y, air.image.width * air.zoom, step + 1);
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
  function drawPad(p, l) {
    const wide = p.r * P(p.x, 0, p.z)[2], n = wide > 40 ? 24 : wide > 10 ? 14 : 8, notch = .34, bob = Math.sin(state.t * 1.2 + p.p) * .012, r = p.r * (p.grow ?? 1); if (r < .02) return;
    const edge = (q, y, scale = 1) => { const a = p.turn + notch + (TAU - notch * 2) * q; return P(p.x + Math.cos(a) * r * scale, y, p.z + Math.sin(a) * r * scale); };
    const shape = (y, fill, scale = 1) => { const [cx, cy] = P(p.x + Math.cos(p.turn) * r * .12, y, p.z + Math.sin(p.turn) * r * .12); g.fillStyle = fill; g.beginPath(); g.moveTo(cx, cy); for (let i = 0; i <= n; i++) { const [x, z] = edge(i / n, y, scale); g.lineTo(x, z); } g.closePath(); g.fill(); };
    if (Math.abs(P(p.x, 0, p.z)[0] - W / 2) > W / 2 + wide * 1.2) return;
    if (wide > 5) shape(-.03, css(lit("#0d2f3a", l, .8), .55), 1.09); shape(bob, css(lit("#1f6a4d", l))); shape(.022 + bob, css(lit("#3f9e5e", l)), .97); if (wide > 10) shape(.026 + bob, css(lit("#5cbd6c", l), .55), .74);
    const [cx, cy, s] = P(p.x + Math.cos(p.turn) * r * .12, .028 + bob, p.z + Math.sin(p.turn) * r * .12);
    if (s * r > 14) { g.strokeStyle = css(lit("#8fdc8c", l), .6); g.lineWidth = Math.max(.6, .014 * s); g.beginPath(); for (let i = 1; i < 9; i++) { const [x, y] = edge(i / 9, .028 + bob, .86); g.moveTo(cx, cy); g.lineTo(x, y); } g.stroke(); }
    if (p.bloom) drawLotus(p.x + r * .15, p.z - r * .1, .19 + p.r * .12, l);
  }
  function drawLotus(x, z, r, l) {
    const [px, py, s] = P(x, .04, z), R = r * s; if (R < 1.5) return;
    for (const [n, long, wide, c, up] of [[7, 1.25, .34, "#e28bb4", .3], [6, 1.08, .32, "#f6b3cc", .55], [4, .82, .3, "#ffdce6", .8]]) for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - .5) * 2.5, dx = Math.sin(a) * R * long, dy = -Math.cos(a) * R * long * up - R * .12, qx = Math.cos(a) * R * wide, qy = Math.sin(a) * R * wide * .6;
      g.fillStyle = css(lit(c, l, i % 2 ? 1.08 : .95)); g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + dx * .5 - qx, py + dy * .5 - qy, px + dx, py + dy); g.quadraticCurveTo(px + dx * .5 + qx, py + dy * .5 + qy, px, py); g.fill();
    }
    g.fillStyle = css(lit("#ffd15e", l)); g.beginPath(); g.ellipse(px, py - R * .34, R * .2, R * .13, 0, 0, TAU); g.fill();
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
      for (const i of order) { const j = (i + 1) % 7, a = (i + .5) / 7 * TAU + b.s; face([base[i], base[j], high[j], high[i]], "#6d7bb0", .62 + .42 * Math.cos(a - .9)); }
      face(high, "#a7b6e6", 1.05);
    }
  }
  const ROWS = [-1.1, -.25, .55, 1.2, 1.82, 2.32], COLS = 7;
  function drawLedge(l) {   // 던지는 자리의 너럭바위. 산처럼 면이 나뉘고 카메라 발밑까지 이어진다
    const near = cam.z + .34; if (near > 2.2) return;
    const at = (i, j) => { const u = i / COLS * 2 - 1, flat = Math.exp(-((u * 1.6) ** 2) - ((ROWS[j] - 1.75) * 1.6) ** 2), wide = [2.05, 1.95, 1.8, 1.66, 1.42, 1.02][j]; return [u * wide + (hash(i, j + 50) - .5) * .2, .3 + (hash(i + 9, j) - .5) * .15 * (1 - flat) - Math.abs(u) ** 5 * .1, Math.max(near, ROWS[j] + (hash(j, i + 3) - .5) * .26 - (j === 5 ? u * u * .3 : 0))]; };
    const face = (pts, c, a = 1) => { g.fillStyle = g.strokeStyle = css(c, a); g.lineWidth = .7; g.lineJoin = "round"; g.beginPath(); pts.forEach(q => { const [x, y] = P(...q); g.lineTo(x, y); }); g.closePath(); g.fill(); g.stroke(); };
    const rim = [...ROWS.keys()].map(j => at(0, j)).concat(Array.from({ length: COLS - 1 }, (_, i) => at(i + 1, 5)), [...ROWS.keys()].reverse().map(j => at(COLS, j))), foot = ([x, , z], q = .16, y = -.02) => [x + Math.sign(x) * q * Math.min(1, Math.abs(x)), y, z + (z > 1.7 ? q * .7 : 0)];
    face(rim.map(q => foot(q, .3)), mix(bytes(air.light.sky[0]), "#081a44", .72), .5);   // 물에 잠긴 발치
    for (let i = 0; i < rim.length - 1; i++) face([rim[i], rim[i + 1], foot(rim[i + 1]), foot(rim[i])], lit("#46528c", l, .75 + hash(i, 61) * .3));
    for (let j = ROWS.length - 2; j >= 0; j--) for (let i = 0; i < COLS; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      for (const [q, w, e, id] of (i + j) % 2 ? [[a, b, c, 0], [a, c, d, 1]] : [[a, b, d, 0], [b, c, d, 1]]) {
        const ux = w[0] - q[0], uy = w[1] - q[1], uz = w[2] - q[2], vx = e[0] - q[0], vy = e[1] - q[1], vz = e[2] - q[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1, up = Math.sign(ny) || 1;
        const shade = .9 + (nx * up / n) * -1.25 + (nz * up / n) * .8, moss = Math.abs(i + .5 - COLS / 2) > 1.6 && hash(i * 3 + id, j + 70) > .52;
        face([q, w, e], lit(moss ? "#5f9d6a" : "#8f9dd2", l, clamp(shade, .7, 1.16)));
      }
    }
    g.strokeStyle = css(lit("#d5deff", l), .75); g.lineWidth = 1.3 * k; g.beginPath(); for (let i = 0; i <= COLS; i++) { const [x, y] = P(...at(i, 5)); g.lineTo(x, y); } g.stroke();
    g.lineCap = "round";
    for (let i = 0; i < 46; i++) {   // 바위틈의 풀. 바람에 기운다
      const side = i % 2 ? 1 : -1, j = 1 + Math.floor(hash(i, 80) * 4), u = side > 0 ? COLS : 0, [bx, by, bz] = at(u, j), x = bx - side * hash(i, 81) * .24, h = .12 + hash(i, 82) * .2, lean = (hash(i, 83) - .5) * .5 + Math.sin(state.t * 1.4 + bx * 2 + i * .2) * .12; if (bz <= near + .1) continue;
      const [x0, y0, s] = P(x, by - .02, bz + hash(i, 84) * .3); g.strokeStyle = css(lit(i % 3 ? "#4f9a5c" : "#9fd977", l)); g.lineWidth = Math.max(1, .016 * s); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + lean * h * s * .2, y0 - h * s * .7, x0 + lean * h * s, y0 - h * s); g.stroke();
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
  /** 납작한 조약돌. 도는 줄무늬와 층마다 달라지는 빛 */
  function drawStone(s, l) {
    if (s.gone || !seen(s.z)) return;
    const R = s.r ?? .17, tilt = -.13 + (s.lean || 0), tone = s.tone, a = s.glow;
    for (const flip of [-1, 1]) {
      const [x, y, z] = P(s.x, s.y * flip, s.z), rx = R * z, ry = R * z * (.3 + clamp((cam.y - s.y) / Math.max(1, s.z - cam.z) * .5, 0, .3)); if (flip < 0 && (s.y < .02 || s.dry)) continue;
      g.save(); g.globalAlpha = flip < 0 ? .38 : 1; g.translate(x, y); g.rotate(tilt * flip); if (flip < 0) g.scale(1, -1);
      if (a > .01) screen(() => glowAt(0, 0, rx * 3.4, tone, .75 * a));
      g.fillStyle = css(lit("#2a3466", l, .8)); g.beginPath(); g.ellipse(0, ry * .34, rx, ry, 0, 0, TAU); g.fill();
      g.fillStyle = css(mix(lit("#7686c2", l), tone, a * .5)); g.beginPath(); g.ellipse(0, 0, rx, ry * .9, 0, 0, TAU); g.fill();
      g.save(); g.clip(); g.fillStyle = css(mix(lit("#a4b3e8", l), tone, a * .45)); g.beginPath(); g.ellipse(-rx * .2, -ry * .3, rx * .76, ry * .56, 0, 0, TAU); g.fill();
      g.strokeStyle = css(mix(lit("#dfe7ff", l), mix(tone, "#ffffff", .5), a), .55 + .45 * a); g.lineWidth = Math.max(1, rx * .085); g.beginPath();
      for (let i = 0; i < 3; i++) { const q = s.spin + i * TAU / 3; for (let j = 0; j <= 7; j++) { const u = j / 7, t = q + u * 1.5; g[j ? "lineTo" : "moveTo"](Math.cos(t) * rx * u * .92, Math.sin(t) * ry * u * .86); } } g.stroke(); g.restore();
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
      g.fillStyle = css(b.tone, a * (b.alpha ?? .95)); g.beginPath(); g.ellipse(x, y, r * long, r, turn, 0, TAU); g.fill();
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
