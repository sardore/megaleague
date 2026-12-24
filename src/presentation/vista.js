/* 시작 화면의 풍경. 해와 달이 실제로 하늘을 가로지르고, 산의 면마다 그 빛을 받아 색이 바뀌며, 호수가 그대로 비춘다.
   1600x1000 세계를 화면에 꽉 채우고 폰에서는 가운데 460칸만 보인다. 물가(수평선)는 SHORE 다. */
const TAU = Math.PI * 2, SHORE = 620, WIDE = 1600, TALL = 1000, MID = 800;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t), t * t * (3 - 2 * t));
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const css = (c, a = 1) => `rgba(${c.map(v => Math.round(clamp(v) * 255)).join()},${+a.toFixed(3)})`;
function dice(seed) { return (a = 1, b) => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); }; }

/* 하루의 빛. 0 = 자정, .25 = 해돋이, .5 = 정오, .75 = 해넘이.
   sky 는 위에서 아래로, sun 은 직접 받는 빛, amb 는 그늘까지 드는 빛, haze 는 먼 산이 잠기는 색, cloud 는 밝은 쪽·몸통·그늘 */
const DAY = [
  [0, ["#050a26", "#0e1c4e", "#1f3b7a", "#3f6a9e"], "#7f9ce0", "#26346e", "#355a92", ["#6f86c4", "#33467f", "#1c2856"]],
  [.17, ["#0a1036", "#23266a", "#514489", "#9a6a94"], "#7f8fd0", "#2f3472", "#5d5590", ["#8a7fb8", "#46407f", "#272659"]],
  [.225, ["#1c2560", "#5a4690", "#c0708f", "#ffb184"], "#ffa078", "#4d4688", "#c98a9c", ["#ffb59a", "#a2608f", "#553f7c"]],
  [.265, ["#3a5aa6", "#9b8cc6", "#f6b39e", "#ffe2a8"], "#ffc48a", "#6f6ca8", "#efb7a6", ["#ffe6c4", "#eba39c", "#9a78a8"]],
  [.35, ["#2f7cc8", "#74b6e6", "#bfe2ee", "#f6f0d8"], "#fff0cc", "#7f93c0", "#bfdcea", ["#ffffff", "#dbe8f4", "#9db6d6"]],
  [.5, ["#1b6cc4", "#4ea3e4", "#99d2f2", "#d8f0f4"], "#fffbea", "#869fcc", "#aed6ee", ["#ffffff", "#e2eef8", "#a3bfdd"]],
  [.64, ["#2f74bc", "#7db4da", "#d3ddcc", "#ffe6ae"], "#ffeab4", "#8490b8", "#dcd8c4", ["#fffaea", "#eddcc8", "#a9a6c0"]],
  [.72, ["#33459a", "#94609f", "#f2866a", "#ffcf7a"], "#ffb066", "#655a98", "#eb9c80", ["#ffd9a0", "#e88678", "#80528e"]],
  [.765, ["#231f68", "#6a3284", "#d2586c", "#ff9f62"], "#ff8a56", "#4a3c80", "#b9627e", ["#ffa878", "#b04c7c", "#51306f"]],
  [.82, ["#0f1444", "#33286f", "#7a4583", "#c9767c"], "#9f86c8", "#343270", "#6c5188", ["#a878a4", "#4f3c7c", "#2a2558"]],
  [.88, ["#070c2c", "#152258", "#2f3f7c", "#5a6796"], "#8299de", "#283572", "#40578e", ["#7886c0", "#38457e", "#1f2a58"]],
  [1, null]
].map(([t, sky, sun, amb, haze, cloud]) => sky && { t, sky: sky.map(rgb), sun: rgb(sun), amb: rgb(amb), haze: rgb(haze), cloud: cloud.map(rgb) });
DAY[DAY.length - 1] = { ...DAY[0], t: 1 };
function lightAt(day) {
  const i = DAY.findIndex((k, n) => n && day <= k.t), a = DAY[i - 1], b = DAY[i], t = ease((day - a.t) / (b.t - a.t));
  return { sky: a.sky.map((c, n) => mix(c, b.sky[n], t)), sun: mix(a.sun, b.sun, t), amb: mix(a.amb, b.amb, t), haze: mix(a.haze, b.haze, t), cloud: a.cloud.map((c, n) => mix(c, b.cloud[n], t)) };
}

/* 산: 봉우리마다 등뼈가, 골마다 골짜기가 바닥까지 내려오고 그 사이를 버팀벽처럼 갈라진 면이 채운다.
   면은 어느 쪽을 보는지(-6..6)와 눈·바위로만 나누어 담아 두고, 색은 그릴 때 해를 보고 정한다. */
const FACES = 6;
function massif(points, base, { seed, snow = 0, rows = 7, cols = 4, rough = 1 }) {
  const r = dice(seed), faces = new Map(), edge = [], n = points.length;
  const line = points.map(([x, y], i) => {
    const peak = i % 2 === 1, height = base - y, sway = r(-.1, .1) * height; let off = 0;
    return Array.from({ length: rows + 1 }, (_, j) => { const t = (j / rows) ** 1.15; if (j) off += r(-1, 1) * height * (peak ? .055 : .04) * rough; return [x + sway * t + off, lerp(y, base, t)]; });
  });
  for (let i = 0; i < n - 1; i++) {
    const toPeak = i % 2 === 0, side = toPeak ? -1 : 1, A = line[i], B = line[i + 1];   // 골 → 봉우리로 올라가면 왼쪽을 보는 면
    const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, c) => {
      const f = c / cols, [ax, ay] = A[j], [bx, by] = B[j], inner = c && c < cols, span = Math.abs(bx - ax);
      return [lerp(ax, bx, f) + (inner && j ? r(-.1, .1) * span : 0), lerp(ay, by, f) + (inner ? (j ? r(-.045, .045) : -r(0, .05)) * (base - Math.min(points[i][1], points[i + 1][1])) * rough : 0)];
    }));
    edge.push(...grid[0].slice(i ? 1 : 0));
    for (let j = 0; j < rows; j++) for (let c = 0; c < cols; c++) {
      const [p, q, s, t] = [grid[j][c], grid[j][c + 1], grid[j + 1][c + 1], grid[j + 1][c]], rib = (toPeak ? cols - 1 - c : c) % 2;
      for (const [k, tri] of (r() < .5 ? [[p, q, s], [p, s, t]] : [[p, q, t], [q, s, t]]).entries()) {
        const turn = clamp(side * (rib ? .28 : .86) + (k ? .12 : -.12) * side + r(-.16, .16), -1, 1), y = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const white = snow && y < snow + (rib ? 34 : -18) + r(-26, 26), key = `${Math.round(turn * FACES)}${white ? "s" : ""}`;
        if (!faces.has(key)) faces.set(key, new Path2D());
        const path = faces.get(key); path.moveTo(...tri[0]); path.lineTo(...tri[1]); path.lineTo(...tri[2]); path.closePath();
      }
    }
  }
  const shape = new Path2D(); edge.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y)); shape.lineTo(edge.at(-1)[0], base); shape.lineTo(edge[0][0], base); shape.closePath();
  return { shape, faces: [...faces].map(([key, path]) => ({ turn: parseInt(key) / FACES, snow: key.endsWith("s"), path })), top: Math.min(...edge.map(p => p[1])), base };
}
/* 침엽수: 왼쪽 반과 오른쪽 반을 따로 담아 해가 있는 쪽만 밝힌다 */
function pine([L, R], r, x, y, h, detail) {
  const w = h * r(.2, .25), n = detail ? 8 : 4;
  for (const [path, k] of [[L, -1], [R, 1]]) {
    path.moveTo(x - k * .5, y - h);
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / n, b = y - h + h * .94 * t, half = w * t ** .86 * r(.86, 1.1);
      if (detail) { path.lineTo(x + k * half * .62, b - h * .035); path.lineTo(x + k * half * .74, b + h * .004); path.lineTo(x + k * half, b + h * .022); path.lineTo(x + k * half * .7, b + h * .02); path.lineTo(x + k * half * .5, b + h * .03); path.lineTo(x + k * half * .3, b + h * .004); }
      else { path.lineTo(x + k * half, b); path.lineTo(x + k * half * .42, b - h * .02); }
    }
    path.lineTo(x + k * h * .016, y - h * .06); path.lineTo(x + k * h * .02, y); path.lineTo(x - k * .5, y); path.closePath();
  }
}
const pair = () => [new Path2D(), new Path2D()];
function slope(f, x0, x1, base) { const p = new Path2D(); p.moveTo(x0, base); for (let x = x0; x <= x1; x += 8) p.lineTo(x, f(x)); p.lineTo(x1, base); p.closePath(); return p; }

function world() {
  const r = dice(41);
  const far = massif([[-60, 560], [70, 470], [170, 540], [290, 440], [400, 530], [480, 486], [560, 560], [640, 512], [720, 570], [820, 520], [960, 560], [1080, 470], [1180, 540], [1300, 440], [1420, 530], [1530, 470], [1660, 560]], SHORE, { seed: 7, snow: 486, rows: 4, cols: 3 });
  const main = massif([[430, 600], [560, 470], [612, 498], [700, 388], [742, 424], [880, 226], [956, 330], [1010, 296], [1080, 420], [1170, 356], [1250, 462], [1330, 420], [1500, 604]], SHORE, { seed: 23, snow: 398, rows: 8, cols: 4 });
  const foot = massif([[250, 616], [380, 552], [450, 580], [540, 540], [640, 604], [700, 588], [790, 614], [900, 584], [990, 608], [1110, 548], [1190, 584], [1290, 530], [1460, 612]], SHORE + 4, { seed: 5, rows: 3, cols: 3 });
  // 물가 숲이 선 언덕
  const left = x => SHORE + 6 - 96 * Math.max(0, 1 - ((x - 180) / 480) ** 2) ** 1.4 * (1 + .1 * Math.sin(x * .031)), right = x => SHORE + 6 - 104 * Math.max(0, 1 - ((x - 1480) / 500) ** 2) ** 1.4 * (1 + .1 * Math.sin(x * .027 + 2));
  const woods = pair();
  for (const [f, x0, x1] of [[left, -20, 640], [right, 996, 1620]]) for (let row = 0; row < 3; row++) for (let x = x0; x < x1; x += r(9, 19)) { const top = f(x), y = lerp(top, SHORE + 4, row * .42 + r(.1)); if (SHORE - top > 3 || row === 2) pine(woods, r, x, y + 2, r(24, 44) * clamp((SHORE + 26 - top) / 60, .45, 1)); }
  for (let x = 640; x < 1010; x += r(6, 13)) if (x < 660 || x > 806) pine(woods, r, x, SHORE + 3, r(11, 24));
  // 물 건너 마을: 낮에는 지붕만, 어두워지면 창에 불이 든다
  const homes = { wall: new Path2D(), roof: new Path2D(), lamps: [] };
  for (const [x, w, h] of [[668, 17, 9], [688, 14, 11], [706, 20, 10], [730, 13, 9], [747, 18, 12], [769, 14, 9], [786, 16, 8]]) {
    const y = SHORE + 1; homes.wall.rect(x, y - h, w, h); homes.roof.moveTo(x - 3, y - h); homes.roof.lineTo(x + w * .5, y - h - w * .5); homes.roof.lineTo(x + w + 3, y - h); homes.roof.closePath();
    for (let q = 4; q < w - 3; q += 6) homes.lamps.push([x + q, y - h * .58, r(TAU)]);
  }
  homes.wall.rect(718, SHORE - 27, 9, 20); homes.roof.moveTo(715, SHORE - 27); homes.roof.lineTo(722.5, SHORE - 49); homes.roof.lineTo(730, SHORE - 27); homes.roof.closePath(); homes.lamps.push([722.5, SHORE - 21, 1]);
  // 앞쪽 기슭: 양쪽에서 화면을 감싸는 큰 나무와 풀
  const bank = (x, high, wide) => { const k = Math.max(0, 1 - (x / wide) ** 2); return 1006 - high * k - 10 * Math.min(1, k * 3) * Math.sin(x * .02); }, bankL = x => bank(x + 60, 128, 800), bankR = x => bank(1680 - x, 138, 760);
  const trees = [];
  for (const [x, h, f] of [[34, 520, bankL], [150, 400, bankL], [262, 470, bankL], [386, 330, bankL], [470, 420, bankL], [566, 300, bankL], [624, 178, bankL], [1010, 150, bankR], [1072, 268, bankR], [1160, 390, bankR], [1262, 300, bankR], [1356, 460, bankR], [1470, 380, bankR], [1562, 520, bankR]]) { const sides = pair(); pine(sides, r, 0, 0, h, true); trees.push({ x, y: f(x) + 12, h, sides, p: r(TAU) }); }
  const blades = [];
  for (let i = 0; i < 230; i++) { const x = i % 2 ? r(-20, 760) : r(900, 1620), f = i % 2 ? bankL : bankR; if (f(x) < 994) blades.push({ x, y: f(x) + 5, h: r(12, 34), lean: r(-.35, .35), p: x * .012, tone: r() }); }
  blades.sort((a, b) => a.tone - b.tone);
  const stars = Array.from({ length: 300 }, (_, i) => { const band = i > 130, t = r(), x = band ? lerp(300, 1320, t) + r(-70, 70) : r(WIDE); return { x, y: band ? lerp(470, 20, t) + r(-60, 60) : r(560), s: band ? r(.5, 1.2) : r(.7, 2), p: r(TAU), v: r(.8, 2.6) }; });
  // 구름: 여러 덩이의 윗윤곽을 이어 한 덩어리로 만든다
  const puff = (x, y, w, h, n) => {
    const lobes = Array.from({ length: n }, (_, i) => { const t = (i + .5) / n, k = Math.sin(Math.PI * (t * .86 + .07)); return [(t - .5) * w * .9 + r(-.03, .03) * w, -h * .34 * k * r(.3, 1.3), h * (.24 + .56 * k) * r(.66, 1.24)]; });
    const cut = (dx, dy, m, sink) => {
      const p = new Path2D(), top = [];
      for (let q = -w * .7; q <= w * .7; q += w / 110) { let y = 0; for (const [a, b, c] of lobes) { const d = q - a - dx * c, R = c * m; if (Math.abs(d) < R) y = Math.min(y, b + dy * c - Math.sqrt(R * R - d * d)); } if (y < 0) top.push([q, y]); }
      const [x0] = top[0], [x1] = top.at(-1);
      top.forEach(([a, b], i) => i ? p.lineTo(a, b) : p.moveTo(a, b));
      for (let i = 1; i < 24; i++) { const f = i / 24, q = lerp(x1, x0, f); p.lineTo(q, sink * h * Math.sin(Math.PI * f) ** .6 * (.7 + .3 * Math.sin(f * 17 + x))); }
      p.closePath(); return p;
    };
    return { x, y, w, h, body: cut(0, 0, 1, .2), lit: [cut(-.2, .1, .74, -.2), cut(.2, .1, .74, -.2)] };
  };
  const clouds = [[30, 214, 430, 104, 8, .5], [520, 292, 210, 40, 5, .42], [760, 190, 150, 30, 4, .55], [1060, 236, 330, 78, 7, .5], [1420, 172, 200, 40, 5, .55], [1700, 262, 380, 92, 7, .46], [200, 420, 380, 60, 8, .2], [610, 448, 330, 52, 7, .2], [1120, 430, 420, 66, 8, .2], [1560, 446, 300, 46, 7, .2], [1900, 424, 340, 56, 7, .2]].map(([x, y, w, h, n, v]) => ({ ...puff(x, y, w, h, n), v }));
  const birds = Array.from({ length: 7 }, (_, i) => ({ dx: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 26 + r(-5, 5), dy: Math.ceil(i / 2) * 13 + r(-4, 4), p: r(TAU) }));
  const flies = Array.from({ length: 26 }, (_, i) => ({ x: i % 2 ? r(380, 740) : r(900, 1240), y: r(800, 960), p: r(TAU), v: r(.5, 1.1) }));
  return { far, main, foot, left: slope(left, -20, 700, SHORE + 6), right: slope(right, 960, 1620, SHORE + 6), woods, homes, bankL: slope(bankL, -20, 740, 1010), bankR: slope(bankR, 920, 1620, 1010), trees, blades, stars, clouds, birds, flies };
}
const ROCK = [.5, .47, .62], SNOW = [1.02, 1.02, 1.06], FAR_WOOD = [.34, .52, .56], PINE = [.13, .26, .3], EARTH = [.2, .3, .3];

export function createVista(canvas) {
  const W0 = world(), ctx = canvas.getContext("2d", { alpha: false }), upper = document.createElement("canvas"), up = upper.getContext("2d", { alpha: false });
  let W = 0, H = 0, ratio = 1, unit = 1, left = 0, top = 0;
  function resize(quality = 1, width = canvas.clientWidth, height = canvas.clientHeight) {
    W = width; H = height;
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / Math.max(1, W * H))) * quality;
    unit = Math.max(W / WIDE, H / TALL); left = clamp(W / 2 - MID * unit, W - WIDE * unit, 0); top = clamp(H / 2 - 430 * unit, H - TALL * unit, 0);   // 납작한 화면에서는 봉우리와 하늘 쪽을 남긴다
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    upper.width = canvas.width; upper.height = Math.max(1, Math.round((top + SHORE * unit) * ratio));
  }
  /** day: 하루 중 어디인지(0..1) · t: 흐른 초 · zoom: 1 이면 제자리 · above: 물 위쪽 그림만 돌려준다 */
  function draw(day, t, zoom = 1, above = false) {
    const L = lightAt(day), turn = (day - .25) * TAU, sunUp = Math.sin(turn), seen = W / unit, reach = Math.min(seen * .43, 560), viewMid = clamp(MID, (W / 2 - left) / unit - 1, (W / 2 - left) / unit + 1);
    const arc = (angle, high) => [viewMid - Math.cos(angle) * reach, SHORE - 6 - Math.sin(angle) * high];
    const [sx, sy] = arc(turn, 420), [mx, my] = arc(turn + Math.PI, 440), night = ease((.06 - sunUp) / .3), dawn = Math.exp(-(((day - .255) / .05) ** 2)), dusk = Math.exp(-(((day - .748) / .05) ** 2)), low = Math.max(dawn, dusk);
    const moonlit = sunUp < -.02, lx = clamp((moonlit ? Math.cos(turn) : -Math.cos(turn)) * 1.05, -1, 1) - (1 - Math.abs(Math.cos(turn))) * .35, ly = Math.abs(sunUp), power = moonlit ? ease((-sunUp - .02) / .3) * .75 : .35 + .65 * ease((sunUp + .02) / .2);
    const u = unit * ratio * zoom, ox = (left + (W / 2 - left) * (1 - zoom)) * ratio, oy = (top + (top + SHORE * unit - top) * (1 - zoom)) * ratio;
    const place = c => c.setTransform(u, 0, 0, u, ox, oy);
    const shade = (albedo, n, fog) => { const lit = clamp(n * lx * .95 + (.62 - Math.abs(n) * .24) * (.35 + ly * .75)) * power; return mix(albedo.map((a, i) => a * (L.amb[i] * .8 + L.sun[i] * lit * .86)), L.haze, fog); };
    const X0 = -left / unit - 20, X1 = X0 + seen + 40;

    place(up);
    const sky = up.createLinearGradient(0, -top / unit * .4, 0, SHORE); [0, .38, .72, 1].forEach((k, i) => sky.addColorStop(k, css(L.sky[i])));
    up.fillStyle = sky; up.fillRect(X0 - 900, -900, X1 - X0 + 1800, SHORE + 910);
    if (night > .02) {
      for (let i = 0; i < 13; i++) {
        const f = i / 12, x = lerp(330, 1300, f), y = lerp(480, 0, f), R = 120 + 46 * Math.sin(i * 2.3), g = up.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, css(i % 3 ? [.56, .66, 1] : [.8, .6, .95], .17 * night)); g.addColorStop(1, "rgba(120,140,255,0)"); up.fillStyle = g; up.fillRect(x - R, y - R, R * 2, R * 2);
      }
      up.fillStyle = "#eef3ff";
      for (const s of W0.stars) { up.globalAlpha = night * (.45 + .55 * Math.sin(t * s.v + s.p) ** 2) * clamp((600 - s.y) / 160); const q = s.s; up.beginPath(); up.moveTo(s.x, s.y - q * 1.7); up.lineTo(s.x + q * .6, s.y - q * .6); up.lineTo(s.x + q * 1.7, s.y); up.lineTo(s.x + q * .6, s.y + q * .6); up.lineTo(s.x, s.y + q * 1.7); up.lineTo(s.x - q * .6, s.y + q * .6); up.lineTo(s.x - q * 1.7, s.y); up.lineTo(s.x - q * .6, s.y - q * .6); up.fill(); }
      const shot = (t % 9) / .8;   // 아홉 초에 한 번 별똥별
      if (shot < 1) { const n = Math.floor(t / 9), x = 620 + (n * 97) % 330 + shot * 170, y = 70 + (n * 53) % 120 + shot * 84, tail = up.createLinearGradient(x, y, x - 90, y - 44); tail.addColorStop(0, css([1, 1, 1], night * Math.sin(shot * Math.PI))); tail.addColorStop(1, "rgba(255,255,255,0)"); up.globalAlpha = 1; up.strokeStyle = tail; up.lineWidth = 2.4; up.beginPath(); up.moveTo(x, y); up.lineTo(x - 90, y - 44); up.stroke(); }
      up.globalAlpha = 1;
    }
    const halo = (x, y, R, c, a) => { const g = up.createRadialGradient(x, y, 0, x, y, R); [[0, 1], [.18, .55], [.45, .2], [1, 0]].forEach(([k, q]) => g.addColorStop(k, css(c, a * q))); up.fillStyle = g; up.fillRect(x - R, y - R, R * 2, R * 2); };
    if (sunUp > -.16) {
      const near = ease((sunUp + .16) / .2); halo(sx, sy, 330 + 190 * low, mix(L.sun, [1, .86, .6], .4), (.5 + .4 * low) * near);
      if (low > .05) for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + t * .012, w = .05 + .035 * Math.sin(i * 5.3), R = 760, g = i ? up.fillStyle : up.createRadialGradient(sx, sy, 40, sx, sy, R); if (!i) { g.addColorStop(0, css([1, .9, .68], .34 * low)); g.addColorStop(1, "rgba(255,210,150,0)"); up.fillStyle = g; } up.beginPath(); up.moveTo(sx, sy); up.lineTo(sx + R * Math.cos(a - w), sy + R * Math.sin(a - w)); up.lineTo(sx + R * Math.cos(a + w), sy + R * Math.sin(a + w)); up.fill(); }
      const R = 40 + 16 * low; up.fillStyle = css(mix([1, .93, .72], L.sun, .25), .5); up.beginPath(); up.arc(sx, sy, R * 1.22, 0, TAU); up.fill(); up.fillStyle = css(mix([1, .985, .9], [1, .9, .66], low)); up.beginPath(); up.arc(sx, sy, R, 0, TAU); up.fill();
    }
    if (sunUp < .1) {
      const a = ease((.1 - sunUp) / .22); halo(mx, my, 250, [.66, .77, 1], .42 * a); up.globalAlpha = a; up.fillStyle = "#f3f5ff"; up.beginPath(); up.arc(mx, my, 31, 0, TAU); up.fill();
      up.fillStyle = "#cfd8f4"; for (const [x, y, q] of [[-9, -8, 7], [8, 5, 9], [-7, 13, 4.5], [13, -12, 4]]) { up.beginPath(); up.arc(mx + x, my + y, q, 0, TAU); up.fill(); } up.globalAlpha = 1;
    }
    const bySun = clamp(.5 + lx * .62);
    for (const c of W0.clouds) {
      const x = ((c.x + 260 + t * 7 * c.v) % 2120) - 260; if (x + c.w < X0 || x - c.w > X1) continue;
      up.save(); up.translate(x, c.y); const g = up.createLinearGradient(0, -c.h, 0, c.h * .22);
      g.addColorStop(0, css(mix(L.cloud[0], L.cloud[1], .45))); g.addColorStop(.6, css(L.cloud[1])); g.addColorStop(1, css(L.cloud[2]));
      up.globalAlpha = .97 - night * .3; up.fillStyle = g; up.fill(c.body);
      const lit = up.createLinearGradient(0, -c.h, 0, 0); lit.addColorStop(.2, css(L.cloud[0])); lit.addColorStop(1, css(L.cloud[0], .1)); up.fillStyle = lit;
      for (const k of [0, 1]) { const a = (k ? bySun : 1 - bySun) * (.4 + .6 * power); if (a > .06) { up.globalAlpha = a * .95; up.fill(c.lit[k]); } } up.restore();
    }
    const range = (m, fog, albedo) => {
      up.lineWidth = 1; up.lineJoin = "round";
      for (const f of m.faces) { const c = css(shade(f.snow ? SNOW : albedo, f.turn, fog * (f.snow ? .8 : 1))); up.fillStyle = up.strokeStyle = c; up.fill(f.path); up.stroke(f.path); }
      const g = up.createLinearGradient(0, m.top, 0, m.base); g.addColorStop(.25, css(L.haze, 0)); g.addColorStop(1, css(L.haze, .3 + fog * .62)); up.fillStyle = g; up.fill(m.shape);
      if (snowfire > .03 && m === W0.main) { const a = up.createLinearGradient(0, m.top, 0, lerp(m.top, m.base, .6)); a.addColorStop(0, css([1, .52, .42], .5 * snowfire)); a.addColorStop(1, css([1, .4, .5], 0)); up.fillStyle = a; up.fill(m.shape); }
    };
    const snowfire = Math.max(Math.exp(-(((day - .238) / .022) ** 2)), Math.exp(-(((day - .772) / .022) ** 2)));
    const flock = ease((sunUp - .02) / .2);
    range(W0.far, .6, ROCK); range(W0.main, .14, ROCK);
    if (flock > .05) {
      up.strokeStyle = css(mix(L.amb, [.1, .1, .25], .6), flock * .85); up.lineWidth = 2; up.lineCap = up.lineJoin = "round"; const cx = ((t * 15 + 520) % 1900) - 150, cy = 430 + Math.sin(t * .23) * 26;
      for (const b of W0.birds) { const f = Math.sin(t * 6 + b.p) * (Math.sin(t * .9 + b.p) > -.3 ? 1 : .2), x = cx - Math.abs(b.dx) * .8, y = cy + b.dx * .42 + b.dy * .2; up.beginPath(); up.moveTo(x - 8, y - 2 - 4 * f); up.quadraticCurveTo(x - 4, y - 4 - 2 * f, x, y); up.quadraticCurveTo(x + 4, y - 4 - 2 * f, x + 8, y - 2 - 4 * f); up.stroke(); }
    }
    range(W0.foot, .24, FAR_WOOD);
    up.fillStyle = css(shade(FAR_WOOD, 0, .12)); up.fill(W0.left); up.fill(W0.right);
    W0.woods.forEach((p, i) => { up.fillStyle = css(shade([.24, .42, .44], i ? .8 : -.8, .1)); up.fill(p); });
    up.fillStyle = css(shade([.66, .6, .62], .1, .14)); up.fill(W0.homes.wall); up.fillStyle = css(shade([.4, .27, .36], -.2, .12)); up.fill(W0.homes.roof);
    const lamps = ease((.1 - sunUp) / .16);
    if (lamps > .02) for (const [x, y, p] of W0.homes.lamps) { const a = lamps * (.85 + .15 * Math.sin(t * 3 + p)); up.fillStyle = css([1, .72, .34], .16 * a); up.beginPath(); up.arc(x, y, 8, 0, TAU); up.fill(); up.fillStyle = css([1, .87, .52], a); up.fillRect(x - 1.5, y - 2, 3, 4.4); }
    const mist = .16 + .55 * dawn + .2 * night;   // 새벽에 짙어지는 물안개
    for (let i = 0; i < 7; i++) { const x = ((i * 290 + t * (5 + i % 3 * 2)) % 2100) - 250, y = SHORE - 6 - (i * 37 % 26), w = 260 + (i * 71 % 140), g = up.createRadialGradient(0, 0, 0, 0, 0, w); g.addColorStop(0, css(mix(L.haze, [1, 1, 1], .25), mist * .8)); g.addColorStop(1, css(L.haze, 0)); up.save(); up.translate(x, y); up.scale(1, .085); up.fillStyle = g; up.fillRect(-w, -w, w * 2, w * 2); up.restore(); }

    const glow = moonlit ? [mx, [.82, .89, 1], ease((-sunUp - .05) / .2) * .8] : [sx, mix(L.sun, [1, .96, .8], .5), ease((sunUp + .1) / .18) * (.5 + .5 * low)];
    if (above) return { image: upper, line: Math.round(oy + SHORE * u), light: L, night, low, glowX: ox + glow[0] * u, glow: glow[1], glowPower: glow[2] };   // 물을 따로 그리는 장면은 여기까지만 쓴다
    // 화면으로: 윗세상을 그대로 옮기고, 물은 그것을 뒤집어 가로로 잘게 흔들어 채운다
    const line = Math.round(oy + SHORE * u); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(upper, 0, 0);
    const deep = mix(mix(L.sky[0], L.sky[1], .35), [.03, .16, .3], .42), CW = canvas.width, CH = canvas.height;
    ctx.fillStyle = css(deep); ctx.fillRect(0, line - 1, CW, CH - line + 1);
    for (let y = 0, step; y < CH - line; y += step) {
      const d = y / (u * 380); step = Math.max(1, Math.round((1 + d * 1.2) * ratio)); const from = line - (y + step) * 1.32; if (from < 0) break;
      const phase = y / (u * (3 + 15 * d)), sway = (Math.sin(phase - t * 1.9) * (1 + d * 9) + Math.sin(phase * .43 + t * 1.1) * (.6 + d * 5)) * u * .8, grow = 1 + d * .04;
      ctx.drawImage(upper, 0, from, CW, step * 1.32, sway - CW * (grow - 1) / 2, line + y, CW * grow, step + 1);
    }
    const veil = ctx.createLinearGradient(0, line, 0, CH); veil.addColorStop(0, css(deep, .06)); veil.addColorStop(.35, css(deep, .3)); veil.addColorStop(1, css(mix(deep, [0, .02, .1], .35), .84)); ctx.fillStyle = veil; ctx.fillRect(0, line, CW, CH - line);
    place(ctx);
    // 물비늘: 해나 달이 있는 쪽으로 모여 반짝인다
    for (let i = 0; i < 74; i++) {
      const d = ((i * .618) % 1) ** 1.5, y = SHORE + 5 + 372 * d, spread = 16 + 150 * d, x = glow[0] + Math.sin(i * 12.9 + Math.floor(t * .5 + i * .37) * 2.4) * spread, w = (7 + 34 * d) * (.6 + .4 * Math.sin(i * 3.1)), a = Math.sin((t * .5 + i * .37) % 1 * Math.PI) * glow[2] * (1 - d * .45);
      if (a < .03) continue; ctx.fillStyle = css(glow[1], a); ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - 1 - 2.6 * d, x + w, y); ctx.quadraticCurveTo(x, y + 1 + 2.6 * d, x - w, y); ctx.fill();
    }
    ctx.fillStyle = css(mix(L.haze, [1, 1, 1], .35), .5); ctx.fillRect(X0, SHORE - .6, X1 - X0, 1.6);

    // 앞 기슭. 나무와 풀은 바람에 기운다
    const wind = x => Math.sin(t * .8 + x * .004) * .6 + Math.sin(t * 1.7 + x * .009) * .4, front = .02 + .05 * low;
    const tone = [shade(PINE, -.9, front), shade(PINE, .9, front)].map(c => css(c));
    for (const tree of W0.trees) { ctx.save(); ctx.translate(tree.x, tree.y); ctx.transform(1, 0, -wind(tree.x + tree.p * 60) * .009, 1, 0, 0); tree.sides.forEach((p, i) => { ctx.fillStyle = tone[i]; ctx.fill(p); }); ctx.restore(); }
    const soil = ctx.createLinearGradient(0, 870, 0, 1000); soil.addColorStop(0, css(shade(EARTH, .1, front))); soil.addColorStop(1, css(shade([.07, .12, .16], 0, 0))); ctx.fillStyle = soil; ctx.fill(W0.bankL); ctx.fill(W0.bankR);
    ctx.lineCap = "round";
    for (const [from, to, c] of [[0, .4, css(shade([.12, .24, .24], -.5, 0))], [.4, .78, css(shade([.24, .44, .34], .2, 0))], [.78, 1.01, css(shade([.5, .72, .42], .5, 0))]]) {
      ctx.strokeStyle = c; ctx.lineWidth = 2.6; ctx.beginPath();
      for (const b of W0.blades) if (b.tone >= from && b.tone < to) { const q = (b.lean + wind(b.x) * .16) * b.h; ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(b.x + q * .2, b.y - b.h * .6, b.x + q, b.y - b.h); } ctx.stroke();
    }
    if (night > .1) for (const f of W0.flies) { const x = f.x + Math.sin(t * .5 * f.v + f.p) * 34, y = f.y + Math.sin(t * .8 * f.v + f.p * 2) * 18, a = night * clamp(Math.sin(t * 1.5 * f.v + f.p) * 1.4); if (a <= 0) continue; ctx.fillStyle = css([.85, 1, .5], a * .2); ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill(); ctx.fillStyle = css([.96, 1, .72], a); ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill(); }
    return L;
  }
  return { resize, draw };
}
