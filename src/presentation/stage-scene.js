// 전투 무대. 콜로세움의 노을을 한 번 그려 두고, 배치가 바뀔 때만 다시 그린다.
const TAU = Math.PI * 2;
const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const mix = (a, b, t) => { const n = i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t); return `rgb(${n(1)},${n(3)},${n(5)})`; };
let canvas, observer, painted = '';

export function syncStageScene() {
  const arena = document.querySelector('#game .arena'), enemy = document.getElementById('aiSlots'), ally = document.getElementById('playerSlots');
  if (!arena || !enemy || !ally) return;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'stage-scene';
    canvas.setAttribute('aria-hidden', 'true');
    observer = new ResizeObserver(paintStage);
    [arena, enemy, ally].forEach(el => observer.observe(el));
    // 하단 고정 행동창이 차지한 만큼만 아래를 비운다. 고정 여백은 빈 스크롤을 만든다.
    const actions = document.getElementById('actions');
    new ResizeObserver(() => actions.offsetHeight && arena.parentNode.style.setProperty('--actions-h', actions.offsetHeight + 'px')).observe(actions);
  }
  if (canvas.parentNode !== arena) arena.prepend(canvas);
  paintStage();
}

function paintStage() {
  const arena = canvas?.parentNode, enemy = document.getElementById('aiSlots'), ally = document.getElementById('playerSlots');
  if (!arena?.clientWidth || !enemy?.offsetHeight) return;
  const box = arena.getBoundingClientRect(), top = enemy.closest('.side').getBoundingClientRect().top - box.top,
    e = enemy.getBoundingClientRect(), bottom = ally.closest('.side').getBoundingClientRect().bottom - box.top,
    w = Math.round(arena.clientWidth), h = Math.round(bottom - top), horizon = Math.round(e.top - box.top - top + e.height * .5);
  const key = [w, h, horizon, Math.round(top)].join();
  if (key === painted || h < 50) return;
  painted = key;
  canvas.style.top = Math.round(top) + 'px';
  paint(canvas, w, h, horizon);
}

/** 결과창 MVP 뒤에 까는 같은 경기장 */
export function paintResultStage(root) {
  const target = root?.querySelector('.mvp-stage');
  if (target?.parentNode.clientWidth) paint(target, target.parentNode.clientWidth, target.parentNode.clientHeight, Math.round(target.parentNode.clientHeight * .56));
}

function paint(target, w, h, horizon) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  target.width = w * dpr; target.height = h * dpr;
  Object.assign(target.style, { width: w + 'px', height: h + 'px' });
  const g = target.getContext('2d');
  g.scale(dpr, dpr);
  sky(g, w, horizon);
  stands(g, w, horizon);
  floor(g, w, h, horizon);
}

function sky(g, w, H) {
  const r = random(11), grad = g.createLinearGradient(0, 0, 0, H);
  [[0, '#1b2358'], [.38, '#54479a'], [.68, '#d9697f'], [.88, '#ffa66b'], [1, '#ffd694']].forEach(([p, c]) => grad.addColorStop(p, c));
  g.fillStyle = grad; g.fillRect(0, 0, w, H);
  // 해
  const sx = w * .5, sy = H * .8, glow = g.createRadialGradient(sx, sy, 0, sx, sy, w * .55);
  glow.addColorStop(0, '#fff3c4'); glow.addColorStop(.12, '#ffdf9bd0'); glow.addColorStop(.45, '#ff9e6a50'); glow.addColorStop(1, '#ff9e6a00');
  g.fillStyle = glow; g.fillRect(0, 0, w, H);
  // 구름: 바닥이 평평하고 위가 뭉게뭉게한 덩어리. 해 쪽(아래)이 밝다
  for (let i = 0; i < 7; i++) {
    const x = r() * w * 1.1 - w * .1, y = H * (.1 + r() * .42), L = Math.min(w * .34, H * (.5 + r() * .8)), bumps = 5 + Math.floor(r() * 3), path = new Path2D();
    path.moveTo(x, y);
    let px = x;
    for (let j = 0; j < bumps; j++) { const nx = x + L * (j + 1) / bumps, tall = L / bumps * (.35 + Math.sin((j + .5) / bumps * Math.PI) * (.45 + r() * .5)); path.bezierCurveTo(px - L / bumps * .12, y - tall, nx + L / bumps * .12, y - tall, nx, y - (j < bumps - 1 ? tall * .3 : 0)); px = nx; }
    path.quadraticCurveTo(x + L * .5, y + L * .035, x, y);
    const c = g.createLinearGradient(0, y - L * .17, 0, y + 3);
    c.addColorStop(0, '#4b3f86'); c.addColorStop(.62, '#a35f8d'); c.addColorStop(1, '#ffb09a');
    g.globalAlpha = .72; g.fillStyle = c; g.fill(path); g.globalAlpha = 1;
  }
}

function stands(g, w, H) {
  const r = random(29), cx = w / 2;
  // 원형 관중석: 가운데가 낮고 양옆이 다가오는 곡선 3층
  const rim = (x, lift, bend) => H - lift - bend * ((x - cx) / cx) ** 2;
  const tiers = [[H * .4, H * .3, '#4d3a72', '#6f4b80'], [H * .27, H * .22, '#5f4070', '#8b566f'], [H * .14, H * .12, '#6e4560', '#a5655f']];
  tiers.forEach(([lift, bend, dark, lit], t) => {
    const face = g.createLinearGradient(0, H - lift - bend, 0, H);
    face.addColorStop(0, lit); face.addColorStop(.35, dark); face.addColorStop(1, '#3a2546');
    g.fillStyle = face; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= w; x += 6) g.lineTo(x, rim(x, lift, bend));
    g.lineTo(w, H); g.fill();
    // 윗단 햇빛 받은 모서리
    g.lineWidth = 2; g.strokeStyle = t ? '#ffb98a' : '#e79a92'; g.beginPath();
    for (let x = 0; x <= w; x += 6) g[x ? 'lineTo' : 'moveTo'](x, rim(x, lift, bend)); g.stroke();
    if (t === 0) { // 맨 위층: 아치 창
      const n = Math.max(9, Math.round(w / 34));
      for (let i = 0; i < n; i++) { const x = (i + .5) * w / n, y = rim(x, lift, bend) + 7, aw = w / n * .27, ah = H * .085; g.fillStyle = '#ffcf98'; g.globalAlpha = .75 - Math.abs(x - cx) / w; g.beginPath(); g.moveTo(x - aw, y + ah); g.lineTo(x - aw, y + aw); g.arc(x, y + aw, aw, Math.PI, 0); g.lineTo(x + aw, y + ah); g.fill(); }
      g.globalAlpha = 1;
    } else { // 관중
      const people = ['#2f2145', '#46305a', '#ffd9a8', '#e8788a', '#7ec8e8', '#f0b35a', '#cfa7e0'], count = Math.round(w * (t === 1 ? .62 : .5));
      for (let i = 0; i < count; i++) { const x = r() * w, y = rim(x, lift, bend) + 6 + r() * H * .1, s = 1.5 + t * .6; g.globalAlpha = .9; g.fillStyle = people[Math.floor(r() * (r() < .72 ? 2 : 7))]; g.beginPath(); g.arc(x, y, s, 0, TAU); g.rect(x - s * 1.1, y + s, s * 2.2, s * 2); g.fill(); }
      g.globalAlpha = 1;
    }
  });
  // 깃발
  for (const q of [.07, .27, .73, .93]) {
    const x = w * q, y = rim(x, tiers[0][0], tiers[0][1]), s = Math.min(34, H * .16), c = q < .5 ? '#3f8fe8' : '#e8505f';
    g.strokeStyle = '#2b1c3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x, y - s * 1.15); g.stroke();
    g.fillStyle = c; g.beginPath(); g.moveTo(x, y - s * 1.12); g.bezierCurveTo(x + s * .3, y - s * 1.3, x + s * .55, y - s * .9, x + s * .9, y - s * 1.05); g.lineTo(x + s * .66, y - s * .82); g.lineTo(x + s * .86, y - s * .56); g.bezierCurveTo(x + s * .5, y - s * .45, x + s * .3, y - s * .8, x, y - s * .62); g.fill();
  }
  // 경기장 벽: 돌 블록과 문
  const wall = H * .075, y0 = H - wall, stone = g.createLinearGradient(0, y0, 0, H);
  stone.addColorStop(0, '#c58a68'); stone.addColorStop(1, '#7c4d4c'); g.fillStyle = stone; g.fillRect(0, y0, w, wall + 1);
  g.fillStyle = '#ffd4a0'; g.fillRect(0, y0 - 2, w, 3);
  g.strokeStyle = '#5b354380'; g.lineWidth = 1; g.beginPath();
  for (let row = 0; row < 3; row++) { const y = y0 + wall * (row / 3); g.moveTo(0, y); g.lineTo(w, y); for (let x = row % 2 ? 11 : 0; x < w; x += 23) { g.moveTo(x, y); g.lineTo(x, y + wall / 3); } } g.stroke();
}

function floor(g, w, h, H) {
  const r = random(53), cx = w / 2, D = h - H, sand = g.createLinearGradient(0, H, 0, h);
  [[0, '#f0bd82'], [.12, '#dda06c'], [.45, '#b87d5a'], [.8, '#8a5a4b'], [1, '#5d3b3d']].forEach(([p, c]) => sand.addColorStop(p, c));
  g.fillStyle = sand; g.fillRect(0, H, w, D);
  g.save(); g.beginPath(); g.rect(0, H, w, D); g.clip();
  // 지평선에서 멀어질수록 넓어지는 원근: 바닥 좌표(u -1~1, v 0~1) → 화면
  const px = (u, v) => cx + u * w * (.42 + v * 1.05), py = v => H + D * v ** 1.35;
  // 벽 그림자
  const shade = g.createLinearGradient(0, H, 0, H + D * .07); shade.addColorStop(0, '#5a333ca0'); shade.addColorStop(1, '#5a333c00'); g.fillStyle = shade; g.fillRect(0, H, w, D * .07);
  // 고른 모랫결
  for (let i = 0; i < w * 2.6; i++) { const v = r(), x = r() * w, y = py(v), s = .4 + v * 1.7; g.fillStyle = r() < .5 ? '#fff0cf' : '#5f3a33'; g.globalAlpha = .1 + r() * .16; g.fillRect(x, y, s * (1.5 + r() * 2.5), s * .7); }
  // 경기장에 그어진 석회선: 큰 원과 중앙선, 닳아서 군데군데 끊김
  const mark = (path, width) => { for (const p of path) { if (r() < .13) continue; g.globalAlpha = .3 + r() * .3; g.lineWidth = width * (.45 + p.v * 1.2); g.strokeStyle = '#fff1d6'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x2, p.y2); g.stroke(); } };
  const ring = (ru, vc, rv, n = 96) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, b = (i + 1.05) / n * TAU, v = vc + Math.sin(a) * rv, v2 = vc + Math.sin(b) * rv; return { v, x: px(Math.cos(a) * ru, v), y: py(v), x2: px(Math.cos(b) * ru, v2), y2: py(v2) }; });
  mark(ring(.4, .5, .33), 5); mark(ring(.115, .5, .095, 40), 4);
  mark(Array.from({ length: 40 }, (_, i) => ({ v: .5, x: i / 40 * w, y: py(.5), x2: (i + 1) / 40 * w, y2: py(.5) })), 4);
  // 돌멩이
  for (let i = 0; i < 26; i++) { const v = .04 + r() * .95, x = r() * w, y = py(v), s = 1.4 + v * 5 * r() + v * 2; g.globalAlpha = .4; g.fillStyle = '#3f2529'; g.beginPath(); g.ellipse(x + s * .6, y + s * .55, s * 1.4, s * .4, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = mix('#a87862', '#7a5350', v); g.beginPath(); g.moveTo(x - s, y + s * .5); g.lineTo(x - s * .6, y - s * .5); g.lineTo(x + s * .3, y - s * .8); g.lineTo(x + s, y); g.lineTo(x + s * .8, y + s * .5); g.fill(); g.fillStyle = '#ffd9a8'; g.globalAlpha = .55; g.beginPath(); g.moveTo(x - s * .6, y - s * .5); g.lineTo(x + s * .3, y - s * .8); g.lineTo(x + s * .1, y - s * .3); g.fill(); }
  g.globalAlpha = 1; g.restore();
  // 노을이 비친 앞마당과 화면 가장자리 어둠
  const light = g.createRadialGradient(cx, H, 0, cx, H, w * .8); light.addColorStop(0, '#ffe0a466'); light.addColorStop(1, '#ffe0a400'); g.fillStyle = light; g.fillRect(0, H, w, D);
  const edge = g.createRadialGradient(cx, h * .48, Math.min(w, h) * .42, cx, h * .5, Math.max(w, h) * .78); edge.addColorStop(0, '#1a0f2400'); edge.addColorStop(1, '#1a0f24b8'); g.fillStyle = edge; g.fillRect(0, 0, w, h);
}
