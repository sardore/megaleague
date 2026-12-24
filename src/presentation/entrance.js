import { TONES } from "./actor-art.js";
import { createVista } from "./vista.js";

/* 경기장 입장 장면. 미터 단위의 공간을 카메라 하나로 비춰 그리므로 계단·문·관중석의 원근이 모두 같다.
   이 파일은 상태(state)를 그리기만 하고, 언제 무엇이 바뀌는지는 ui/draw.js 가 정한다.
   x 오른쪽, y 위, z 앞(보는 쪽). 문은 z=0 벽에 있고 계단이 앞으로 내려온다. */
const TAU = Math.PI * 2, HALF = 3.5, RUG = 1.45, GATE = { w: 2.5, h: 4, y: 2.6 }, DROP = .55, RUN = .84;
export const FLOORS = Array.from({ length: 5 }, (_, i) => ({ y: GATE.y - i * DROP, back: i ? 2.4 + (i - 1) * 2.5 + RUN : 0, front: 2.4 + i * 2.5 }));
export const spotZ = i => (FLOORS[i].back + FLOORS[i].front) / 2 + .1;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => { const x = typeof a === "string" ? hex(a) : a, y = typeof b === "string" ? hex(b) : b; return x.map((v, i) => v + (y[i] - v) * clamp(t)); };
const css = (c, a = 1) => { const v = typeof c === "string" ? hex(c) : c; return `rgba(${v.map(n => Math.round(clamp(n, 0, 255))).join()},${a})`; };
const seeded = n => () => (n = n * 16807 % 2147483647) / 2147483647;

export function createEntrance(canvas) {
  const g = canvas.getContext("2d"), r = seeded(41), backdrop = document.createElement("canvas"), door = document.createElement("canvas");
  let W = 0, H = 0, k = 1, F = 874, dpr = 1;
  const cam = { x: 0, y: 5.9, z: 17.5, hy: .36, cx: .5 };
  const state = { t: 0, lift: 0, glow: 0, lamps: 0, lit: 0, edge: [0, 0, 0, 0, 0], tone: 0, tint: 0, flash: 0, shake: 0, cheer: .12, spot: 0, spotX: 0, spotY: GATE.y, spotZ: 1, spotFloor: 0, rattle: 0, actors: [], bits: [] };

  /* ── 관중 ── */
  const ROWS = 6, crowd = [];
  const COATS = ["#5b6fd6", "#d95f7a", "#e6a13d", "#4fae9b", "#8d64d0", "#d8dcf2"];
  for (let row = 0; row < ROWS; row++) for (let x = -24 + (row % 2) * .3; x < 24; x += .62) if (r() > .1) crowd.push({ row, x: x + (r() - .5) * .16, size: .9 + r() * .2, coat: Math.floor(r() * COATS.length), p: r() * TAU, v: .8 + r() * .5, phone: r() > .8, wall: 0 });
  for (const side of [-1, 1]) for (let row = 0; row < ROWS; row++) for (let z = 0; z < 15; z += .72) if (r() > .12) crowd.push({ row, x: z + (r() - .5) * .16, size: .9 + r() * .2, coat: Math.floor(r() * COATS.length), p: r() * TAU, v: .8 + r() * .5, phone: r() > .84, wall: side });
  const seatBack = (row, x) => [x, 7.35 + row * .5, -1.2 - row * .95], seatSide = (row, z, side) => [side * (9.4 + row * .95), 1.6 + row * .5, z];

  const P = (x, y, z) => { const s = F / Math.max(.4, cam.z - z); return [cam.cx * W + (x - cam.x) * s, cam.hy * H + (cam.y - y) * s, s]; };
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); for (const p of pts) { const [x, y] = P(...p); g.lineTo(x, y); } g.closePath(); g.fill(); };
  const span = (y0, y1, ...stops) => { const f = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => f.addColorStop(o, c)); return f; };
  const glowAt = (x, y, R, color, a) => { if (a <= .004 || R <= 0) return; const f = g.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, css(color, a)); f.addColorStop(.35, css(color, a * .42)); f.addColorStop(1, css(color, 0)); g.fillStyle = f; g.fillRect(x - R, y - R, R * 2, R * 2); };

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
    dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr;
    k = W > H ? Math.min(W / 700, H / 560) : Math.min(W / 390, H / 720); F = 874 * k;
    // 산과 하늘: 시작 화면의 풍경을 해가 막 진 시각으로 한 번 그려 관중석 뒤에 세운다
    const vista = createVista(backdrop); vista.resize(1, Math.round(Math.max(W * 1.5, 620)), Math.round(H * 1.1)); vista.draw(.795, 20);
    paintDoor();
  }
  /** 셔터 한 장. 벽과 나란한 평면이라 한 번 구워 두고 잘라 올린다 */
  function paintDoor() {
    const m = 120, w = GATE.w * 2 * m, h = GATE.h * m, q = door.getContext("2d"), n = 16, s = h / n;
    door.width = w; door.height = h;
    const base = q.createLinearGradient(0, 0, w, 0); base.addColorStop(0, "#232a63"); base.addColorStop(.5, "#3b468f"); base.addColorStop(1, "#1f2559"); q.fillStyle = base; q.fillRect(0, 0, w, h);
    // 문양: 방패 속 별. 면을 나눠 빛을 받는 쪽과 그늘진 쪽을 칠한다
    const cx = w / 2, cy = h * .47, R = h * .3, shape = (pts, fill) => { q.fillStyle = fill; q.beginPath(); pts.forEach(([a, b]) => q.lineTo(cx + a * R, cy + b * R)); q.closePath(); q.fill(); };
    const shield = [[0, -1.12], [.94, -.84], [.9, .22], [0, 1.16], [-.9, .22], [-.94, -.84]];
    shape(shield.map(([a, b]) => [a * 1.1, b * 1.08]), "#141a48"); shape(shield, "#e0a63c"); shape([[0, -1.12], [.94, -.84], [.9, .22], [0, 1.16]], "#b97b28");
    shape(shield.map(([a, b]) => [a * .84, b * .85]), "#2d3a8c"); shape([[0, -.95], [.79, -.71], [.76, .19], [0, .99]], "#232d72");
    for (let i = 0; i < 10; i++) { const at = j => { const l = j % 2 ? .26 : .62, a = -Math.PI / 2 + j * Math.PI / 5; return [Math.cos(a) * l, Math.sin(a) * l - .03]; }; shape([[0, -.03], at(i), at(i + 1)], i % 2 ? "#f0b545" : "#ffe08a"); }
    for (let i = 0; i < n; i++) {   // 가로로 불룩한 판: 위는 빛, 아래는 이음새 그늘
      const f = q.createLinearGradient(0, i * s, 0, (i + 1) * s); f.addColorStop(0, "rgba(190,205,255,.34)"); f.addColorStop(.22, "rgba(150,170,255,.1)"); f.addColorStop(.62, "rgba(10,10,50,.1)"); f.addColorStop(.93, "rgba(6,5,34,.62)"); f.addColorStop(1, "rgba(4,3,24,.9)");
      q.fillStyle = f; q.fillRect(0, i * s, w, s);
    }
  }

  /* ── 하늘·관중석 ── */
  function drawSky() {
    const [, base] = P(0, 9.75, -5.95), h = backdrop.height, w = backdrop.width, shore = .62 * h, s = Math.max(W / w * 1.02, base / (shore * .93)), par = cam.x * F / 90;
    g.drawImage(backdrop, cam.cx * W - w * s / 2 - par, base + 14 * k - shore * s, w * s, h * s);
    if (state.lit < 1) { g.fillStyle = css("#0b0a2c", .34 * (1 - state.lit)); g.fillRect(0, 0, W, base + 20 * k); }
    if (state.tint > 0) { g.save(); g.globalCompositeOperation = "screen"; g.fillStyle = span(0, base, [0, css(TONES[state.tone], 0)], [1, css(TONES[state.tone], .5 * state.tint)]); g.fillRect(0, 0, W, base + 20 * k); g.restore(); }
  }
  /** 조명탑. 켜진 줄 수가 곧 지금까지 내려온 칸 수다 */
  const TOWERS = [-4.1, 4.1, -13, 13];
  function drawTowers() {
    for (const x of TOWERS) {
      const z = -9, y = 11.9, [px, py, s] = P(x, y, z), w = 1.7 * s, h = 1.15 * s, [, foot] = P(x, 9, z), tilt = -Math.sign(x) * .16 * s;
      g.fillStyle = "#1d1f52"; g.beginPath(); g.moveTo(px - .13 * s, py); g.lineTo(px + .13 * s, py); g.lineTo(px + .2 * s, foot); g.lineTo(px - .2 * s, foot); g.fill();
      const at = (u, v) => [px + (u - .5) * w, py + (v - .5) * h + (u - .5) * tilt];
      const face = (u0, v0, u1, v1, fill) => { g.fillStyle = fill; g.beginPath(); for (const p of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) g.lineTo(...at(...p)); g.closePath(); g.fill(); };
      face(-.05, -.08, 1.05, 1.08, "#15163f"); face(0, 0, 1, 1, "#262a63");
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        const on = clamp(state.lamps - i), u = (i + .5) / 5, v = (j + .5) / 3, [lx, ly] = at(u, v), R = .13 * s;
        g.fillStyle = css(mix("#3a3f80", "#fffbe8", on)); g.beginPath(); g.ellipse(lx, ly, R, R * .94, 0, 0, TAU); g.fill();
      }
      if (state.lamps > .02) { g.save(); g.globalCompositeOperation = "screen"; glowAt(px, py, s * (1.6 + state.lamps * .55), mix("#fff3cf", TONES[state.tone], .35 * state.tint), .16 + .09 * state.lamps); g.restore(); }
    }
  }
  function drawStands() {
    const lit = .16 + .84 * state.lit, t = state.t;
    const strip = (a, b, c, d, tone) => poly([a, b, c, d], css(tone));
    for (let row = ROWS - 1; row >= 0; row--) {   // 뒷줄부터
      const y = 7.35 + row * .5, z = -1.2 - row * .95;
      strip([-26, y - .02, z], [26, y - .02, z], [26, y - .7, z + .02], [-26, y - .7, z + .02], mix("#12123a", mix("#4a57ad", TONES[state.tone], .22 * state.tint), lit * (1 - row * .05)));
    }
    if (W / F * 7 > 8) for (const side of [-1, 1]) for (let row = ROWS - 1; row >= 0; row--) { const [x, y] = seatSide(row, 0, side), end = Math.min(16, cam.z - 1); strip([x, y, 0], [x, y, end], [x - side * .02, y - .72, end], [x - side * .02, y - .72, 0], mix("#101037", "#414c9c", lit * (1 - row * .05))); }
    const paths = COATS.map(() => new Path2D()), heads = new Path2D(), phones = [];
    for (const c of crowd) {
      const [x, y, z] = c.wall ? seatSide(c.row, c.x, c.wall) : seatBack(c.row, c.x);
      if (cam.z - z < 1.5) continue;
      const jump = state.cheer > .2 ? Math.abs(Math.sin(t * 7 * c.v + c.p)) * .3 * clamp(state.cheer) : Math.sin(t * 1.3 * c.v + c.p) * .03, [px, py, s] = P(x, y + jump, z);
      if (px < -20 || px > W + 20 || py < -20 || py > H) continue;
      const R = .135 * s * c.size, q = paths[c.coat];
      q.moveTo(px + R * 1.9, py + R * 3.6); q.quadraticCurveTo(px + R * 1.95, py + R * .55, px + R * .5, py + R * .3); q.lineTo(px - R * .5, py + R * .3); q.quadraticCurveTo(px - R * 1.95, py + R * .55, px - R * 1.9, py + R * 3.6);
      if (state.cheer > .55 && c.p > 3) { for (const e of [-1, 1]) { q.moveTo(px + e * R * 1.7, py + R * 1.6); q.lineTo(px + e * R * 2.5, py - R * 1.9); q.lineTo(px + e * R * 1.8, py - R * 2.1); q.lineTo(px + e * R * .8, py + R * .8); } }
      heads.moveTo(px + R, py - R * .75); heads.arc(px, py - R * .75, R, 0, TAU);
      if (c.phone) phones.push([px + R * 1.4, py - R * .3, s, c.p]);
    }
    COATS.forEach((c, i) => { g.fillStyle = css(mix("#191848", mix(mix(c, "#3b3f9a", .35), TONES[state.tone], .3 * state.tint), lit * .72)); g.fill(paths[i]); });
    g.fillStyle = css(mix("#262560", mix("#e8b79f", TONES[state.tone], .2 * state.tint), lit * .78)); g.fill(heads);
    { const [, a] = P(0, 9.9, -5.95), [, b] = P(0, 7.3, -1); g.fillStyle = span(a, b, [0, css("#14123f", .5)], [.6, css("#14123f", .1)], [1, css("#0e0c30", .45)]); g.fillRect(0, a - 4 * k, W, b - a + 4 * k); }
    g.save(); g.globalCompositeOperation = "screen";
    for (const [x, y, s, p] of phones) { const a = (.5 + .5 * Math.sin(t * 1.7 + p * 5)) * (1 - state.lit * .7); g.fillStyle = `rgba(220,232,255,${.9 * a})`; g.beginPath(); g.arc(x, y, .055 * s, 0, TAU); g.fill(); glowAt(x, y, .3 * s, "#aebfff", .3 * a); }
    g.restore();
  }

  /* ── 벽과 문 ── */
  function drawWall() {
    const lit = .2 + .8 * state.lit, y0 = 0, y1 = 7.1, [, top] = P(0, y1, 0), [, low] = P(0, GATE.y - 1, 0);
    const c = (a, b = 1) => css(mix("#0f0e33", a, lit * b));
    poly([[-26, y1, 0], [26, y1, 0], [26, y0, 0], [-26, y0, 0]], span(top, low, [0, c("#5563c0")], [.12, c("#3f4aa0")], [1, c("#252b6e")]));
    for (let x = -12.6; x < 12.7; x += 1.4) if (Math.abs(x) > 3.6) { poly([[x, 6.6, 0], [x + .7, 6.6, 0], [x + .7, 0, 0], [x, 0, 0]], c("#2c3380", .8)); poly([[x, 6.6, 0], [x + .07, 6.6, 0], [x + .07, 0, 0], [x, 0, 0]], c("#6b79d6", .8)); }
    poly([[-26, y1 + .28, .25], [26, y1 + .28, .25], [26, y1 - .1, .25], [-26, y1 - .1, .25]], c("#7a88e2")); poly([[-26, y1 - .1, .25], [26, y1 - .1, .25], [26, y1 - .28, 0], [-26, y1 - .28, 0]], c("#1f2460"));
    for (const x of [-9.8, -5.6, 5.6, 9.8]) drawBanner(x, lit);
  }
  /** 벽에 걸린 깃발. 천의 윗변은 봉을, 주름은 천을 따라간다 */
  function drawBanner(x, lit) {
    const w = .62, top = 6.3, len = 3.1, tone = state.tint > .3 ? TONES[state.tone] : "#e0a63c", wave = (u, v) => .09 * v * Math.sin(state.t * 1.5 + u * 3 + v * 4 + x);
    const at = (u, v) => [x + (u - .5) * 2 * w + wave(u, v), top - v * len, .1];
    for (let i = 0; i < 6; i++) { const u0 = i / 6, u1 = (i + 1) / 6, tail = u => 1 - .14 * (1 - Math.abs(u - .5) * 2), pts = []; for (let j = 0; j <= 8; j++) pts.push(at(u0, tail(u0) * j / 8)); for (let j = 8; j >= 0; j--) pts.push(at(u1, tail(u1) * j / 8)); poly(pts, css(mix("#120f38", mix(tone, "#3a1550", [.1, .3, .5, .18, .38, .56][i]), lit))); }
    poly([[x - w - .12, top + .1, .14], [x + w + .12, top + .1, .14], [x + w + .12, top - .03, .14], [x - w - .12, top - .03, .14]], css(mix("#17153f", "#f4d58a", lit)));
  }
  function drawInside() {   // 문 안쪽 통로: 끝에서 빛이 쏟아진다
    const { w, h, y } = GATE, a = state.glow, z = -8.5, [cx, cy, s] = P(0, y + 1.7, z), warm = mix("#ffdf9e", TONES[state.tone], state.tint * .22);
    const shade = (from, to, n, m) => { const [ax, ay] = P(...from), [bx, by] = P(...to), f = g.createLinearGradient(ax, ay, bx, by); f.addColorStop(0, css(mix("#17123c", mix(warm, "#5a2a2c", .55), a * n))); f.addColorStop(1, css(mix("#17123c", warm, a * m))); return f; };
    poly([[-w, y, 0], [w, y, 0], [w, y, z], [-w, y, z]], shade([0, y, 0], [0, y, z], .8, .95)); poly([[-w, y + h, 0], [w, y + h, 0], [w, y + h, z], [-w, y + h, z]], shade([0, y + h, 0], [0, y + h, z], .4, .8));
    for (const q of [-1, 1]) poly([[q * w, y, 0], [q * w, y + h, 0], [q * w, y + h, z], [q * w, y, z]], shade([q * w, y, 0], [q * w, y, z], .55, .9));
    for (let i = 0; i < 6; i++) { const z0 = -.7 - i * 1.35; for (const q of [-1, 1]) poly([[q * w, y + h * .74, z0], [q * w, y + h * .74, z0 - .8], [q * w, y + h * .66, z0 - .8], [q * w, y + h * .66, z0]], css(mix("#2a2358", "#fffbe9", a))); poly([[-.9, y + h, z0], [.9, y + h, z0], [.9, y + h, z0 - .6], [-.9, y + h, z0 - .6]], css(mix("#2a2358", "#fff6da", a))); }
    poly([[-w, y, z], [w, y, z], [w, y + h, z], [-w, y + h, z]], css(mix("#221a52", mix("#ffeec4", TONES[state.tone], state.tint * .25), a)));
    g.save(); const [x0, y0] = P(-w, y + h, 0), [x1, y1] = P(w, y, 0); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.globalCompositeOperation = "screen"; glowAt(cx, cy, s * 7, "#ffcf86", .5 * a); glowAt(cx, cy, s * 3, "#ffffff", .62 * a); g.restore();
  }
  function drawDoor() {
    const { w, h, y } = GATE, lift = state.lift * h, z = -.32, [x0, y0, s] = P(-w, y + h, z), [x1, y1] = P(w, y + lift, z), jitter = state.rattle ? Math.sin(state.t * 90) * state.rattle * 1.6 * k : 0;
    if (lift < h - .02) {
      const src = door.height * (1 - state.lift);
      g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
      g.drawImage(door, 0, door.height - src, door.width, src, x0, y0 + jitter, x1 - x0, y1 - y0);
      g.fillStyle = css("#0a0830", .46 * (1 - state.lit)); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.fillStyle = span(y0, y0 + .8 * s, [0, "rgba(4,3,26,.8)"], [1, "rgba(4,3,26,0)"]); g.fillRect(x0, y0, x1 - x0, .8 * s);
      g.restore();
      const b = .3 * s, by = y1 - b + jitter;   // 밑단 막대와 손잡이
      g.fillStyle = span(by, y1, [0, "#8f9ff0"], [.2, "#5563c0"], [1, "#1c2058"]); g.fillRect(x0, by, x1 - x0, b);
      for (const q of [-1, 1]) { const [hx] = P(q * 1.05, y, z), hw = .42 * s; g.fillStyle = "#14153f"; g.beginPath(); g.roundRect(hx - hw, by - .07 * s, hw * 2, b * .86, .1 * s); g.fill(); g.fillStyle = span(by, y1, [0, "#ffe9ad"], [1, "#d08a2c"]); g.beginPath(); g.roundRect(hx - hw + .06 * s, by, hw * 2 - .12 * s, b * .4, .07 * s); g.fill(); }
      const seam = clamp(state.glow * (state.lift * 3 + .16));
      g.save(); g.globalCompositeOperation = "screen"; g.fillStyle = css("#ffe6ac", seam); g.fillRect(x0, y1 - 1.5 * k, x1 - x0, 2.5 * k); g.restore();
    }
    drawFrame();
  }
  function drawFrame() {   // 문틀: 앞으로 튀어나온 두 기둥과 들보, 가운데 별
    const { w, h, y } = GATE, lit = .24 + .76 * state.lit, c = a => css(mix("#13113c", a, lit)), z1 = .75, inner = mix("#1a1748", "#ffd88f", state.glow * (.15 + .85 * state.lift));
    for (const q of [-1, 1]) {
      const a = q * w, b = q * (w + .95);
      poly([[a, y, 0], [a, y + h, 0], [a, y + h, z1], [a, y, z1]], css(inner));   // 안쪽 면은 통로의 빛을 받는다
      const [, t] = P(0, y + h + .5, z1), [, m] = P(0, y - .6, z1);
      poly([[a, y + h + .5, z1], [b, y + h + .5, z1], [b, y - 2.6, z1], [a, y - 2.6, z1]], span(t, m, [0, c("#8b9af2")], [.5, c("#5866c6")], [1, c("#333b8c")]));
      poly([[a, y + h, z1], [a + q * .14, y + h, z1], [a + q * .14, y - 2.6, z1], [a, y - 2.6, z1]], css(mix(mix("#13113c", "#c4cfff", lit), "#ffe2a4", state.glow * state.lift * .8)));
      poly([[b, y + h + .5, z1], [b, y + h + .5, 0], [b, y - 2.6, 0], [b, y - 2.6, z1]], c("#262c74"));
      for (let i = 0; i < 5; i++) {   // 기둥의 등 다섯 개: 내려온 칸만큼 켜진다
        const yy = y + .5 + i * .72, on = clamp(state.lamps - i), mid = q * (w + .52); poly([[mid - .2, yy + .4, z1], [mid + .2, yy + .4, z1], [mid + .2, yy, z1], [mid - .2, yy, z1]], css(mix(mix("#1c1b52", "#3c469c", lit), TONES[i], on)));
        if (on > .02) { const [lx, ly, s] = P(mid, yy + .2, z1); g.save(); g.globalCompositeOperation = "screen"; glowAt(lx, ly, .8 * s, TONES[i], .4 * on); g.restore(); }
      }
    }
    poly([[-w, y + h, 0], [w, y + h, 0], [w, y + h, z1], [-w, y + h, z1]], css(mix("#0e0c30", "#ffcf80", state.glow * state.lift * .7)));
    const [, t] = P(0, y + h + .85, z1), [, m] = P(0, y + h, z1);
    poly([[-w - 1.1, y + h + .5, z1], [-w - .5, y + h + .85, z1], [w + .5, y + h + .85, z1], [w + 1.1, y + h + .5, z1], [w + 1.1, y + h, z1], [-w - 1.1, y + h, z1]], span(t, m, [0, c("#9fadfb")], [.22, c("#6a78da")], [1, c("#39429a")]));
    const [sx, sy, s] = P(0, y + h + .46, z1 + .1);
    for (let i = 0; i < 10; i++) { const at = j => { const l = (j % 2 ? .24 : .56) * s, a = -Math.PI / 2 + j * Math.PI / 5; return [sx + Math.cos(a) * l, sy + Math.sin(a) * l]; }; g.fillStyle = css(mix("#3a2a5c", i % 2 ? "#e39a2e" : "#ffe08a", lit)); g.beginPath(); g.moveTo(sx, sy); g.lineTo(...at(i)); g.lineTo(...at(i + 1)); g.closePath(); g.fill(); }
  }

  /* ── 계단 ── */
  const gateLight = z => state.glow * state.lift * Math.exp(-Math.max(0, z) / (2.2 + state.lift * 5));
  function drawGround() {
    const far = -.1, near = cam.z - 1, [, a] = P(0, 0, far), lit = .16 + .84 * state.lit;
    g.fillStyle = span(a, H, [0, css(mix("#0d0c30", "#2a6f63", lit))], [1, css(mix("#0b0a28", "#1f8a62", lit))]); g.fillRect(0, a, W, H - a);
    for (let i = -6; i < 6; i++) if (i % 2) poly([[i * 2.6, 0, far], [i * 2.6 + 2.6, 0, far], [i * 2.6 + 2.6, 0, near], [i * 2.6, 0, near]], css(mix("#0f0e36", "#37a878", lit), .55));
    for (const q of [-1, 1]) poly([[q * 7.4, 0, far], [q * 7.52, 0, far], [q * 7.52, 0, near], [q * 7.4, 0, near]], css(mix("#1c1a4a", "#e9fff4", lit), .8));
  }
  function tread(y, z0, z1, i, main) {
    if (cam.y > y) {
      const [, a] = P(0, y, z0), [, b] = P(0, y, z1), warm = gateLight((z0 + z1) / 2), lit = .1 + .9 * state.lit, stone = mix("#17153f", mix("#5a66b8", TONES[state.tone], .16 * state.tint), lit);
      poly([[-HALF, y, z0], [HALF, y, z0], [HALF, y, z1], [-HALF, y, z1]], span(a, b, [0, css(mix(stone, "#0b0a2a", .3))], [1, css(mix(stone, "#aab6ff", .12 + .1 * lit))]));
      if (main) for (let x = -HALF + 1; x < HALF; x += 1) poly([[x - .015, y, z0], [x + .015, y, z0], [x + .015, y, z1], [x - .015, y, z1]], css("#0a0926", .3));
      const wool = mix("#1f0f38", mix("#c22d4d", TONES[state.tone], .12 * state.tint), .22 + .78 * state.lit), trim = mix("#2f2350", "#f2b54a", .25 + .75 * state.lit);
      poly([[-RUG, y, z0], [RUG, y, z0], [RUG, y, z1], [-RUG, y, z1]], span(a, b, [0, css(mix(wool, "#0b0a2a", .28))], [1, css(mix(wool, "#ff9a8a", .1))]));
      for (const q of [-1, 1]) poly([[q * RUG, y, z0], [q * (RUG - .13), y, z0], [q * (RUG - .13), y, z1], [q * RUG, y, z1]], css(trim));
      if (warm > .01) { const reach = z => GATE.w * .98 + z * .1; poly([[-reach(z0), y, z0], [reach(z0), y, z0], [reach(z1), y, z1], [-reach(z1), y, z1]], css(mix("#ffbe6a", TONES[state.tone], state.tint * .5), Math.min(.5, warm * .62))); }
      const e = state.edge[i] * (main ? 1 : .25); if (e > .01) { g.save(); g.globalCompositeOperation = "screen"; poly([[-HALF, y, z0], [HALF, y, z0], [HALF, y, z1], [-HALF, y, z1]], span(a, b, [0, css(TONES[i], 0)], [1, css(TONES[i], .34 * e)])); g.restore(); }
    }
  }
  function riser(y, h, z, i, main) {
    const [, a] = P(0, y, z), [, b] = P(0, y - h, z), lit = .1 + .9 * state.lit, warm = gateLight(z) * .1;
    poly([[-HALF, y, z], [HALF, y, z], [HALF, y - h, z], [-HALF, y - h, z]], span(a, b, [0, css(mix(mix("#131138", "#3f4a9c", lit), "#ffd98f", warm))], [1, css(mix("#0a0926", "#262d70", lit))]));
    const wool = mix("#150a2b", mix("#8a1c3c", "#ffb070", warm), .2 + .8 * state.lit);
    poly([[-RUG, y, z], [RUG, y, z], [RUG, y - h, z], [-RUG, y - h, z]], span(a, b, [0, css(wool)], [1, css(mix(wool, "#0a0626", .5))]));
    for (const q of [-1, 1]) poly([[q * RUG, y, z], [q * (RUG - .13), y, z], [q * (RUG - .13), y - h, z], [q * RUG, y - h, z]], css(mix("#1f163e", "#a8742c", .25 + .75 * state.lit)));
    if (!main) return;
    const e = state.edge[i], line = mix(mix("#2e3278", "#7f8ce6", lit), TONES[i], e);   // 층 끝을 따라 박힌 빛줄
    poly([[-HALF, y, z], [HALF, y, z], [HALF, y - .075, z], [-HALF, y - .075, z]], css(mix(line, "#ffffff", e * .45)));
    if (e > .01) { const [x0] = P(-HALF, y, z), [x1] = P(HALF, y, z), R = .5 * P(0, y, z)[2]; g.save(); g.globalCompositeOperation = "screen"; g.fillStyle = span(a - R, a + R, [0, css(TONES[i], 0)], [.5, css(TONES[i], .5 * e)], [1, css(TONES[i], 0)]); g.fillRect(x0, a - R, x1 - x0, R * 2); g.restore(); }
  }
  function drawFloor(i) {
    const f = FLOORS[i], steps = 3, dz = RUN / (steps - 1), dy = DROP / steps;
    tread(f.y, f.back, f.front, i, true); riser(f.y, dy, f.front, i, true);
    for (let j = 1; j < steps; j++) { const y = f.y - dy * j, z = f.front + dz * (j - 1); tread(y, z, z + dz, Math.min(4, i + 1), false); riser(y, dy, z + dz, i, false); }
    if (i === 4) tread(f.y - dy * 2, f.front + dz, cam.z - .9, 4, true);
    for (const q of [-1, 1]) {   // 난간: 층마다 낮은 벽 하나
      const lit = .16 + .84 * state.lit, a = q * HALF, b = q * (HALF + .42), h = .5, z0 = f.back - (i ? RUN : 0), z1 = f.front, top = css(mix("#1b1a4c", "#8d9cf4", lit)), c = (n, m = 1) => css(mix("#100f36", n, lit * m));
      poly([[a, f.y - .9, z0], [a, f.y + h, z0], [a, f.y + h, z1], [a, f.y - .9, z1]], css(mix(mix("#100f36", "#3a4496", lit), "#ffd488", gateLight(z0) * .6))); poly([[a, f.y + h, z1], [b, f.y + h, z1], [b, f.y - 1.2, z1], [a, f.y - 1.2, z1]], c("#2f3888"));
      poly([[b, f.y + h, z0], [b, f.y + h, z1], [b, 0, z1], [b, 0, z0]], c("#20276a")); if (cam.y > f.y + h) poly([[a, f.y + h, z0], [b, f.y + h, z0], [b, f.y + h, z1], [a, f.y + h, z1]], top);
      const e = state.edge[i], m = (a + b) / 2, [lx, ly, s] = P(m, f.y + h + .13, z1 - .22); g.fillStyle = css(mix(mix("#25255e", "#aab6ff", lit), TONES[i], e)); g.beginPath(); g.ellipse(lx, ly, .15 * s, .16 * s, 0, 0, TAU); g.fill();
      if (e > .01) { g.save(); g.globalCompositeOperation = "screen"; glowAt(lx, ly, .9 * s, TONES[i], .5 * e); g.restore(); }
    }
  }

  /* ── 캐릭터 ── */
  function drawActor(a) {
    if (!a.art || a.alpha === 0) return;
    const [x, y, s] = P(a.x, a.y + a.hop, a.z), [, ground] = P(a.x, a.y, a.z), size = a.size * s, sx = 1 + a.squash * .22, sy = 1 - a.squash * .26, w = size * sx, h = size * sy, top = y - h * a.art.foot, back = gateLight(a.z);
    g.save(); g.translate(x, ground);   // 등 뒤의 빛이 만드는 그림자는 앞으로 길게 눕는다
    if (back > .06 && a.z > .1) { g.globalAlpha = Math.min(.62, back) * (1 - a.lit * .5); g.transform(1, 0, (a.x - cam.x) * .1, -.62, 0, 0); g.drawImage(a.art.dark, -w * .56, -size * a.art.foot, w * 1.12, size); }
    g.restore();
    g.save(); g.globalAlpha = .5 * (1 - clamp(a.hop) * .6); g.fillStyle = "#070620"; g.beginPath(); g.ellipse(x, ground, w * .38 * (1 - a.hop * .3), w * .085, 0, 0, TAU); g.fill(); g.restore();
    if (a.halo > .01) { g.save(); g.globalCompositeOperation = "screen"; glowAt(x, y - h * .5, size * 1.15, mix(a.tone, "#ffffff", .2), .62 * a.halo); g.restore(); }
    const put = (img, alpha, op = "source-over") => { if (alpha <= .003) return; g.save(); g.globalAlpha = Math.min(1, alpha); g.globalCompositeOperation = op; g.drawImage(img, x - w / 2, top, w, h); g.restore(); };
    if (a.lit < 1) { g.save(); g.globalAlpha = (.16 + .5 * state.glow * state.lift) * (1 - a.lit); const e = Math.max(1, size * .018); for (const [dx, dy] of [[-e, 0], [e, 0], [0, -e]]) g.drawImage(a.art.backlight, x - w / 2 + dx, top + dy, w, h); g.restore(); put(a.art.dark, 1); }
    if (a.lit < 1 && a.z < -.3) put(a.art.haze, clamp(-a.z / 5.5) * state.glow);
    put(a.art.color, a.lit); put(a.art.rim, a.rim * (a.lit < 1 ? .35 + .65 * state.glow * state.lift : 1), "screen"); put(a.art.light, a.white);
  }
  function drawSpot(pool) {   // 앞선 캐릭터를 따라가는 두 줄기 조명. 줄기는 걷는 캐릭터 뒤에, 바닥의 빛은 내려설 층에 그린다
    if (state.spot < .01) return;
    const [x, y, s] = P(state.spotX, state.spotY, state.spotZ), R = 1.25 * s, tone = mix("#fff4d6", TONES[state.tone], .25 + state.tint * .6);
    g.save(); g.globalCompositeOperation = "screen";
    if (!pool) for (const q of [-1, 1]) for (const [m, a] of [[1, .1], [.8, .1], [.58, .1]]) { const sx = x + q * (W * .55 + 60 * k), sy = -30 * k, f = g.createLinearGradient(sx, sy, x, y); f.addColorStop(0, css(tone, a * 1.5 * state.spot)); f.addColorStop(1, css(tone, a * .35 * state.spot)); g.fillStyle = f; g.beginPath(); g.moveTo(sx - 8 * k, sy); g.lineTo(sx + 8 * k, sy); g.lineTo(x + R * m, y); g.lineTo(x - R * m, y); g.closePath(); g.fill(); }
    if (pool) { const flat = clamp((cam.y - state.spotY) / (cam.z - state.spotZ), .05, .5); g.fillStyle = css(tone, .3 * state.spot); g.beginPath(); g.ellipse(x, y, R, R * flat, 0, 0, TAU); g.fill(); g.strokeStyle = css(tone, .55 * state.spot); g.lineWidth = 1.6 * k; g.stroke(); }
    g.restore();
  }
  /** 꽃가루·불꽃. 자리와 빠르기는 미터 단위라 카메라가 움직여도 공간에 떠 있다 */
  function drawBits(dt) {
    state.bits = state.bits.filter(b => (b.t += dt) < b.life);
    for (const b of state.bits) {
      if (b.t < 0) continue;
      b.vy -= b.fall * dt; b.vx *= 1 - b.drag * dt; b.vy *= 1 - b.drag * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (cam.z - b.z < 1) continue;
      const [x, y, s] = P(b.x, b.y, b.z), a = clamp((b.life - b.t) / (b.life * .35));
      if (b.spark) { g.save(); g.globalCompositeOperation = "screen"; g.strokeStyle = css(b.t < b.life * .3 ? "#fff8df" : b.tone, a); g.lineWidth = b.size * s; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.lineTo(x - b.vx * .035 * s, y + b.vy * .035 * s); g.stroke(); g.restore(); }
      else { const turn = b.p + b.t * b.spin, w = b.size * s, h = w * .62 * Math.cos(b.t * b.spin * 1.7 + b.p); g.save(); g.translate(x + Math.sin(b.t * 3 + b.p) * .16 * s, y); g.rotate(turn * .5); g.globalAlpha = a; g.fillStyle = css(mix(b.tone, h > 0 ? "#ffffff" : "#1c1244", .22)); g.fillRect(-w / 2, -Math.abs(h) / 2, w, Math.max(1, Math.abs(h))); g.restore(); }
    }
  }

  function draw(dt) {
    state.t += dt;
    const shake = state.shake * 9 * k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#0c0b2c"; g.fillRect(0, 0, W, H);
    g.translate(Math.sin(state.t * 71) * shake, Math.cos(state.t * 83) * shake);
    drawSky(); drawTowers(); drawStands(); drawGround(); drawWall(); drawInside();
    const order = [...state.actors].sort((a, b) => a.z - b.z);
    for (const a of order) if (a.z < -.32) drawActor(a);
    drawDoor();
    const floorOf = a => { let i = 0; while (i < 4 && a.z > FLOORS[i].front + .02) i++; return i; };
    const lead = Math.min(state.spotFloor, ...state.actors.filter(a => a.lit < 1 && a.z >= -.32).map(floorOf));
    for (let i = 0; i < 5; i++) { drawFloor(i); if (lead === i) drawSpot(false); if (state.spotFloor === i) drawSpot(true); for (const a of order) if (a.z >= -.32 && floorOf(a) === i) drawActor(a); }
    drawBits(dt);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const v = g.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .4, W / 2, H * .5, Math.max(W, H) * .78); v.addColorStop(0, "rgba(6,5,30,0)"); v.addColorStop(1, `rgba(6,5,30,${.62 - .3 * state.lit})`); g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (state.flash > .003) { g.fillStyle = css(mix("#fffaf0", TONES[state.tone], .25 * state.tint), state.flash); g.fillRect(0, 0, W, H); }
  }
  return { cam, state, resize, draw, project: P, get size() { return { W, H, k, F }; } };
}
