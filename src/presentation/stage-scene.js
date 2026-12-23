// 전투 무대. 노을 진 경기장을 한 번 그려 두고, 배치가 바뀔 때만 다시 그린다.
const TAU = Math.PI * 2;
const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const hexOf = n => '#' + n.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => hexOf([1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t));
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
  const key = [w, h, horizon, Math.round(top), document.body.classList.contains('boss-raid-active')].join();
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

/* 도형으로 깊이를 만드는 규칙: 해가 경기장 뒤에 있다. 해를 보는 면은 밝고 등진 면은 어둡다.
   멀수록 안개색에 섞이고, 두께가 있는 것은 윗면과 옆면을 따로 칠한다. */
const DUSK = { sky: ['#2b2a72', '#574596', '#a65f9f', '#f0908f', '#ffd0a0'], sun: '#fff0c8', haze: '#eb9a9c', rock: '#5d3f82', lit: '#ffb68f', wall: '#6b4a8c', deep: '#2f2359', floor: ['#c48a9d', '#8a5c90', '#4b3674'], cloth: '#e0566f' };
const BLOOD = { sky: ['#1c0b20', '#4a1230', '#8c1f38', '#d9473f', '#ff9a5c'], sun: '#ffd9a0', haze: '#b13a44', rock: '#4a1730', lit: '#ff7a55', wall: '#5c1f38', deep: '#1f0a1d', floor: ['#9c4048', '#642539', '#331428'], cloth: '#1f0a1d' };
let P = DUSK;

function paint(target, w, h, horizon) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  target.width = w * dpr; target.height = h * dpr;
  Object.assign(target.style, { width: w + 'px', height: h + 'px' });
  const g = target.getContext('2d');
  g.scale(dpr, dpr);
  P = document.body.classList.contains('boss-raid-active') ? BLOOD : DUSK;
  sky(g, w, horizon);
  mountains(g, w, horizon);
  const arches = colosseum(g, w, horizon);
  floor(g, w, h, horizon, arches);
  foreground(g, w, h, horizon);
}

const fill = (g, color, ...points) => { g.fillStyle = color; g.beginPath(); points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
const ramp = (g, x0, y0, x1, y1, ...stops) => { const c = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((v, i) => c.addColorStop(i / (stops.length - 1), v)); return c; };
const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

function sky(g, w, H) {
  g.fillStyle = ramp(g, 0, 0, 0, H, ...P.sky); g.fillRect(0, 0, w, H);
  const r = random(11), sx = w * .5, sy = H * .74, R = Math.min(w * .1, H * .22);
  const glow = g.createRadialGradient(sx, sy, R * .6, sx, sy, Math.max(w * .55, H));
  glow.addColorStop(0, alpha(P.sun, .75)); glow.addColorStop(.25, alpha(P.lit, .4)); glow.addColorStop(1, alpha(P.lit, 0));
  g.fillStyle = glow; g.fillRect(0, 0, w, H);
  // 햇살: 해에서 퍼지는 쐐기
  for (let i = 0; i < 9; i++) { const a = Math.PI * (1.06 + i * .11 + r() * .03), d = .02 + r() * .035, L = w + H; g.fillStyle = alpha(P.sun, .05 + r() * .04); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a - d) * L, sy + Math.sin(a - d) * L); g.lineTo(sx + Math.cos(a + d) * L, sy + Math.sin(a + d) * L); g.fill(); }
  g.fillStyle = ramp(g, 0, sy - R, 0, sy + R, '#fffbe6', P.sun, P.lit); g.beginPath(); g.arc(sx, sy, R, 0, TAU); g.fill();
  // 구름: 납작한 렌즈 두 장. 아래쪽이 노을을 받는다
  for (let i = 0; i < 8; i++) {
    const left = i % 2, x = w * (left ? r() * .36 : .64 + r() * .36), y = H * (.16 + i * .055), L = w * (.14 + r() * .16), T = H * (.018 + r() * .016);
    const lens = (dx, dy, l, t, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - l + dx, y + dy); g.quadraticCurveTo(x - l * .2 + dx, y - t * 2.6 + dy, x + l + dx, y + dy); g.quadraticCurveTo(x + dx, y + t + dy, x - l + dx, y + dy); g.fill(); };
    lens(0, T * .9, L * .94, T, alpha(P.lit, .55)); lens(0, 0, L, T, alpha(mix(P.sky[1], P.sky[2], i / 8), .85)); lens(L * .25, -T * 1.2, L * .5, T * .8, alpha(mix(P.sky[1], P.sky[2], i / 8), .7));
  }
}

function mountains(g, w, H) {
  const r = random(23), sx = w / 2;
  [[.3, .5, .72], [.22, .72, .5], [.13, .86, .28]].forEach(([tall, base, far], layer) => {
    const y = H * (base + .14), step = w / (3.2 + layer * 1.3), body = mix(P.rock, P.haze, far), lit = mix(P.lit, P.haze, far * .8), dark = mix(P.deep, P.haze, far);
    for (let x = -step * .4; x < w + step; x += step * (.72 + r() * .4)) {
      const side = Math.min(1, Math.abs(x - sx) / sx), top = y - H * tall * (.5 + side * .75 + r() * .3), half = step * (.62 + r() * .22), s = x < sx ? 1 : -1, at = t => top + (y - top) * t;
      const spine = [[x, top], [x + s * half * .1, at(.3)], [x - s * half * .06, at(.62)], [x + s * half * .16, y]];
      fill(g, dark, [x, top], [x - s * half * .34, at(.38)], [x - s * half * .5, at(.5)], [x - s * half, y], ...spine.slice().reverse());
      fill(g, body, [x, top], [x + s * half * .38, at(.36)], [x + s * half * .55, at(.58)], [x + s * half, y], ...spine.slice().reverse());
      // 해를 보는 면의 조각 셋
      fill(g, lit, [x, top], [x + s * half * .38, at(.36)], [x + s * half * .2, at(.44)], spine[1]);
      fill(g, mix(P.lit, P.haze, .5 + far * .4), [x + s * half * .38, at(.36)], [x + s * half * .55, at(.58)], [x + s * half * .36, at(.8)], [x + s * half * .2, at(.44)]);
      fill(g, mix(P.rock, P.haze, far * .7), [x - s * half * .34, at(.38)], [x - s * half * .1, at(.52)], [x - s * half * .28, at(.95)], [x - s * half * .62, at(.72)]);
    }
    g.fillStyle = ramp(g, 0, y - H * .2, 0, y, alpha(P.haze, 0), alpha(P.haze, .75 - layer * .15)); g.fillRect(0, y - H * .2, w, H * .2);
    g.fillStyle = mix(P.rock, P.haze, far); g.fillRect(0, y, w, H - y);
  });
}

/** 바깥벽과 계단 관중석. 아치 사이로 들어온 빛을 바닥에 그리도록 아치 자리를 돌려준다. */
function colosseum(g, w, H) {
  const cx = w / 2, rise = x => ((x - cx) / cx) ** 2, base = x => H * (.86 - rise(x) * .04), wallTop = x => H * (.68 - rise(x) * .2);
  const curve = (f0, f1, color) => { g.fillStyle = color; g.beginPath(); for (let x = 0; x <= w + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, f0(x)); for (let x = w + 6; x >= 0; x -= 6) g.lineTo(x, f1(x)); g.fill(); };
  const n = Math.max(7, Math.round(w / 52)) | 1, bay = w / n, arches = [];
  curve(wallTop, () => H, ramp(g, 0, H * .48, 0, H * .9, mix(P.wall, P.haze, .22), P.wall));
  for (let i = 0; i < n; i++) {
    const x = (i + .5) * bay, s = x < cx - 1 ? 1 : x > cx + 1 ? -1 : 0, top = wallTop(x), foot = base(x), height = foot - top, a = bay * .27, y = top + height * .36 + a * .6;
    const arch = (dx, k, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x - a * k + dx, foot); g.lineTo(x - a * k + dx, y); g.arc(x + dx, y, a * k, Math.PI, 0); g.lineTo(x + a * k + dx, foot); g.fill(); };
    // 문틀 → 두께 → 뒤로 보이는 노을
    arch(0, 1.2, mix(P.wall, P.lit, .28));
    arch(0, 1, mix(P.deep, P.wall, .45));
    g.save(); g.beginPath(); g.moveTo(x - a, foot); g.lineTo(x - a, y); g.arc(x, y, a, Math.PI, 0); g.lineTo(x + a, foot); g.clip();
    arch(s * a * .34, .96, ramp(g, 0, y - a, 0, foot, P.lit, P.sun)); g.restore();
    arches.push({ x, a, foot });
    // 기둥: 해 쪽 면과 그늘 면
    const px = i * bay, pt = wallTop(px), ph = base(px) - pt, pw = Math.max(3, bay * .09), ps = px < cx ? 1 : -1;
    if (i) { g.fillStyle = mix(P.wall, P.deep, .35); g.fillRect(px - pw, pt - H * .012, pw * 2, ph + H * .02); g.fillStyle = mix(P.wall, P.lit, .5); g.fillRect(ps > 0 ? px + pw * .2 : px - pw, pt - H * .012, pw * .8, ph + H * .02); g.fillStyle = mix(P.wall, P.lit, .75); g.fillRect(px - pw * 1.4, pt - H * .02, pw * 2.8, H * .016); }
    // 아치 위 작은 창
    g.fillStyle = mix(P.deep, P.wall, .3); g.fillRect(x - a * .55, top + height * .13, a * .42, height * .11); g.fillRect(x + a * .13, top + height * .13, a * .42, height * .11);
  }
  // 갓돌: 빛 받는 윗면과 그 아래 그림자
  curve(x => wallTop(x) - H * .012, x => wallTop(x) + H * .006, mix(P.lit, P.sun, .35)); curve(x => wallTop(x) + H * .006, x => wallTop(x) + H * .024, alpha(P.deep, .45));
  // 관중석: 단마다 밝은 윗면과 어두운 앞면
  for (let t = 0; t < 4; t++) {
    const y0 = x => H * (.845 + t * .034 - rise(x) * (.05 - t * .011)), tread = H * .013;
    curve(y0, x => y0(x) + tread, mix(P.wall, P.lit, .62 - t * .1)); curve(x => y0(x) + tread, () => H, ramp(g, 0, 0, w, 0, mix(P.wall, P.deep, .3 + t * .1), mix(P.wall, P.lit, .16 - t * .03), mix(P.wall, P.deep, .3 + t * .1)));
  }
  // 드리운 천: 접힌 면마다 명암
  for (const q of [.13, .87]) {
    const x = w * q, y = wallTop(x) - H * .005, b = Math.min(12, bay * .24), L = H * .24, s = q < .5 ? 1 : -1;
    fill(g, mix(P.cloth, P.deep, .35), [x - b, y], [x + b, y], [x + b, y + L], [x, y + L * 1.16], [x - b, y + L]);
    fill(g, mix(P.cloth, P.lit, .25), [x + s * b * .15, y], [x + s * b, y], [x + s * b, y + L], [x + s * b * .15, y + L * 1.12]);
    fill(g, mix(P.sun, P.lit, .4), [x, y + L * .3], [x + b * .5, y + L * .48], [x, y + L * .66], [x - b * .5, y + L * .48]);
  }
  return arches;
}

function floor(g, w, h, H, arches) {
  const cx = w / 2, D = h - H, r = random(53);
  g.save(); g.beginPath(); g.rect(0, H, w, D); g.clip();
  g.fillStyle = ramp(g, 0, H, 0, h, ...P.floor); g.fillRect(0, H, w, D);
  // 바닥 좌표(u -1~1, v 0~1) → 화면. 가까울수록 넓다
  const pt = (u, v) => [cx + u * w * (.5 + v * .5), H + D * v ** 1.18];
  // 단: 아래 그림자, 옆면, 윗면
  const RU = Math.max(.8, 330 / w), VC = .5, RV = .4, disc = (k, dy, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, [x, y] = pt(Math.cos(a) * RU * k, VC + Math.sin(a) * RV * k); g[i ? 'lineTo' : 'moveTo'](x, y + dy); } g.fill(); };
  const lift = Math.max(9, D * .035);
  disc(1.05, lift * 1.9, alpha(P.deep, .35)); disc(1, lift, ramp(g, 0, 0, w, 0, mix(P.deep, P.rock, .3), mix(P.rock, P.lit, .25), mix(P.deep, P.rock, .3)));
  disc(1, 0, ramp(g, 0, H, 0, h, mix(P.floor[0], P.lit, .45), mix(P.floor[1], P.lit, .16), mix(P.floor[2], P.floor[1], .55)));
  // 판석: 고리마다 부채꼴 조각. 조각마다 톤이 조금씩 다르고 앞모서리에 그늘이 진다
  [[.97, .74, 20], [.72, .46, 14], [.44, .2, 9]].forEach(([out, inn, count], ring) => {
    for (let i = 0; i < count; i++) {
      const gap = .012 / out, a0 = (i + ring * .5) / count * TAU + gap, a1 = (i + 1 + ring * .5) / count * TAU - gap, edge = (k, from, to) => Array.from({ length: 7 }, (_, j) => { const a = from + (to - from) * j / 6; return pt(Math.cos(a) * RU * k, VC + Math.sin(a) * RV * k); });
      const tone = r(), facing = -Math.sin((a0 + a1) / 2);
      fill(g, tone > .5 ? alpha(P.sun, .025 + tone * .06 + facing * .03) : alpha(P.deep, .03 + tone * .13), ...edge(out, a0, a1), ...edge(inn, a1, a0));
      g.strokeStyle = alpha(P.deep, .16); g.lineWidth = 1.4; g.beginPath(); edge(facing > 0 ? inn : out, a0, a1).forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](x, y)); g.stroke();
      g.strokeStyle = alpha(P.sun, .13); g.beginPath(); edge(facing > 0 ? out : inn, a0, a1).forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](x, y + 1)); g.stroke();
    }
  });
  // 가운데 별 문양: 꼭짓점마다 밝은 면과 그늘 면
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, k = i % 2 ? .1 : .17, p = (kk, aa) => pt(Math.cos(aa) * RU * kk, VC + Math.sin(aa) * RV * kk), c = pt(0, VC); fill(g, alpha(P.sun, .2), c, p(k, a), p(.06, a + TAU / 16)); fill(g, alpha(P.deep, .22), c, p(k, a), p(.06, a - TAU / 16)); }
  // 아치로 들어온 빛이 앞으로 퍼진다
  for (const { x, a } of arches) {
    const q = (x - cx) / cx, far = x + q * w * .34, spread = a * 2.5, L = H + D * .74, beam = g.createLinearGradient(0, H, 0, L);
    beam.addColorStop(0, alpha(P.sun, .34)); beam.addColorStop(.35, alpha(P.lit, .15)); beam.addColorStop(1, alpha(P.lit, 0));
    fill(g, beam, [x - a * .9, H], [x + a * .9, H], [far + spread, L], [far - spread, L]);
  }
  g.fillStyle = ramp(g, 0, H, 0, H + D * .05, alpha(P.deep, .5), alpha(P.deep, 0)); g.fillRect(0, H, w, D * .05);
  g.restore();
}

/** 부러진 기둥과 바위. 화면을 감싸는 액자이자 가장 가까운 층 */
function foreground(g, w, h, H) {
  const D = h - H, u = Math.min(30, w * .062), r = random(7);
  const column = (x, y, R, tall, s) => {
    const dark = mix(P.deep, P.rock, .35), top = y - tall, tilt = R * .55 * s;
    fill(g, alpha(P.deep, .34), [x - R, y], [x + R, y], [x + R * 2.1 - s * R * 1.5, y + R * 3.4], [x - R * 1.3 - s * R * 1.5, y + R * 3.4]);
    // 주춧돌
    fill(g, mix(P.rock, P.deep, .25), [x - R * 1.4, y - R * .1], [x + R * 1.4, y - R * .1], [x + R * 1.4, y + R * .5], [x - R * 1.4, y + R * .5]); fill(g, mix(P.rock, P.lit, .55), [x - R * 1.4, y - R * .1], [x - R * 1.15, y - R * .38], [x + R * 1.15, y - R * .38], [x + R * 1.4, y - R * .1]);
    // 세로 홈: 해 쪽으로 갈수록 밝은 여섯 면
    for (let i = 0; i < 6; i++) { const t = s > 0 ? i / 5 : 1 - i / 5, x0 = x - R + R * 2 * i / 6, x1 = x0 + R * 2 / 6, yy = xx => top + (xx - x) / R * tilt + (i % 2 ? R * .16 : 0); fill(g, ramp(g, 0, top, 0, y, mix(dark, P.lit, t ** 1.7 * .72), mix(dark, P.rock, t * .8)), [x0, yy(x0)], [x1 + .5, yy(x1)], [x1 + .5, y - R * .2], [x0, y - R * .2]); }
    fill(g, mix(P.lit, P.sun, .4), [x - R, top - tilt], [x - R * .35, top - tilt - R * .3], [x + R * .7, top + tilt - R * .34], [x + R, top + tilt], [x + R * .3, top + tilt * .3 + R * .14]);
  };
  const boulder = (x, y, R, s) => {
    fill(g, alpha(P.deep, .32), [x - R * 1.2, y - R * .1], [x + R * 1.2, y - R * .1], [x + R - s * R, y + R * .8], [x - R - s * R, y + R * .8]);
    const top = [x + s * R * .1, y - R * 1.25], mid = [x + s * R * .18, y - R * .5];
    fill(g, mix(P.deep, P.rock, .4), [x - s * R, y], [x - s * R * .8, y - R * .7], top, mid, [x, y]); fill(g, mix(P.rock, P.lit, .2), mid, [x + s * R * .95, y - R * .45], [x + s * R * 1.1, y], [x, y]);
    fill(g, mix(P.rock, P.lit, .72), top, [x + s * R * .72, y - R * .95], [x + s * R * .95, y - R * .45], mid); fill(g, mix(P.deep, P.rock, .75), [x - s * R * .8, y - R * .7], top, mid, [x - s * R * .25, y - R * .35]);
  };
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  column(w * .015, H + D * .2, u * .55, u * 2.6, 1); column(w * .985, H + D * .17, u * .5, u * 1.7, -1);
  boulder(w * .035, H + D * .32, u * .6, 1); boulder(w * .985, H + D * .47, u * .8, -1);
  column(w * .99, H + D * .8, u * .95, u * 3.6, -1); boulder(w * .02, H + D * .72, u * 1.15, 1); boulder(w * .075, H + D * .765, u * .5, 1);
  // 맨 앞 풀섶: 어두운 잎과 노을을 받은 잎끝
  for (const s of [1, -1]) for (let i = 0; i < 26; i++) { const x = s > 0 ? r() ** 1.5 * w * .3 : w - r() ** 1.5 * w * .3, L = D * (.035 + r() * .06) * (1 - Math.abs(s > 0 ? x : w - x) / (w * .42)), b = 2 + r() * 2.5, bend = (r() - .3) * L * .7 * s; fill(g, mix(P.deep, P.rock, r() * .4), [x - b, h], [x + b, h], [x + bend, h - L]); if (i % 3 === 0) fill(g, alpha(P.lit, .55), [x + b * .5 + bend * .5, h - L * .5], [x + bend, h - L], [x + bend * .55, h - L * .48]); }
  const edge = g.createRadialGradient(w / 2, h * .5, Math.min(w, h) * .45, w / 2, h * .5, Math.max(w, h) * .8); edge.addColorStop(0, alpha(P.deep, 0)); edge.addColorStop(1, alpha(P.deep, .5)); g.fillStyle = edge; g.fillRect(0, 0, w, h);
  g.restore();
}
