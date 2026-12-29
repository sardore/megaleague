// 전투 무대. 노을 진 경기장을 층으로 나눠 한 번 그려 두고, 배치가 바뀔 때만 다시 그린다.
// 움직이는 것(햇살·구름·깃발·바닥 빛·풀)은 제 층을 CSS 로 옮길 뿐이라 다시 그리지 않는다.
const TAU = Math.PI * 2;
const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const hexOf = n => '#' + n.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => hexOf([1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t));
let stage, observer, waiting = 0, painted = '';

export function syncStageScene() {
  const arena = document.querySelector('#game .arena'), enemy = document.getElementById('aiSlots'), ally = document.getElementById('playerSlots');
  if (!arena || !enemy || !ally) return;
  if (!stage) {
    stage = document.createElement('div');
    stage.className = 'stage-scene';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = '<canvas data-layer="sky"></canvas><i class="rays"></i><canvas data-layer="clouds"></canvas><canvas data-layer="front"></canvas><i class="shade"></i><canvas data-layer="beams"></canvas><canvas data-layer="cloth"></canvas><canvas data-layer="grass"></canvas><div class="dust">' + '<i></i>'.repeat(9) + '</div>';
    setInterval(breatheStage, 66);
    observer = new ResizeObserver(paintStage);
    [arena, enemy, ally].forEach(el => observer.observe(el));
    // 하단 고정 행동창이 차지한 만큼만 아래를 비운다. 고정 여백은 빈 스크롤을 만든다.
    const actions = document.getElementById('actions');
    new ResizeObserver(() => actions.offsetHeight && arena.parentNode.style.setProperty('--actions-h', actions.offsetHeight + 'px')).observe(actions);
  }
  if (stage.parentNode !== arena) arena.prepend(stage);
  // 전장을 고치는 도중에 크기를 재면 배치 계산이 되풀이된다. 다 고친 뒤 화면에 나가기 직전에 한 번만 그린다
  waiting ||= requestAnimationFrame(() => { waiting = 0; paintStage(); });
}

/** 배경은 느리게 움직여 초당 15번이면 충분하다. 층들을 한 박자에 옮겨, 배경 때문에 화면을 60번씩 합성하지 않게 한다 */
function breatheStage() {
  if (document.hidden || !stage.offsetParent) return;
  const now = performance.now();
  for (const motion of stage.getAnimations({ subtree: true })) {
    if (motion.effect.target === stage) continue;   // 지진 같은 전투 연출은 제 속도대로
    if (motion.playState !== 'paused') motion.pause();
    motion.currentTime = now;
  }
}

function paintStage() {
  const arena = stage?.parentNode, enemy = document.getElementById('aiSlots'), ally = document.getElementById('playerSlots');
  if (!arena?.clientWidth || !enemy?.offsetHeight) return;
  const box = arena.getBoundingClientRect(), top = enemy.closest('.side').getBoundingClientRect().top - box.top,
    e = enemy.getBoundingClientRect(), bottom = ally.closest('.side').getBoundingClientRect().bottom - box.top,
    w = Math.round(arena.clientWidth), h = Math.round(bottom - top), horizon = Math.round(e.top - box.top - top + e.height * .5);
  const key = [w, h, horizon, Math.round(top), document.body.classList.contains('boss-raid-active'), inWoods(), woods.ready].join();
  if (key === painted || h < 50) return;
  painted = key;
  Object.assign(stage.style, { top: Math.round(top) + 'px', width: w + 'px', height: h + 'px' });
  paint((name, x, y, width, height) => surface(stage.querySelector(`[data-layer=${name}]`), x, y, width, height), w, h, horizon);
  const sun = sunAt(w, horizon);
  for (const [name, value] of [['--sun-x', sun.x + 'px'], ['--sun-y', sun.y + 'px'], ['--ray', P.sun], ['--floor', horizon + 'px'], ['--rays', Math.max(w, horizon * 2) * 1.5 + 'px']]) stage.style.setProperty(name, value);
}

/** 결과창 MVP 뒤에 까는 같은 경기장 */
export function paintResultStage(root) {
  const target = root?.querySelector('.mvp-stage');
  if (!target?.parentNode.clientWidth) return;
  const w = target.parentNode.clientWidth, h = target.parentNode.clientHeight, one = surface(target, 0, 0, w, h);
  paint(() => one, w, h, Math.round(h * .56));
}

/* 도형으로 깊이를 만드는 규칙: 해가 경기장 뒤에 있다. 해를 보는 면은 밝고 등진 면은 어둡다.
   멀수록 안개색에 섞이고, 두께가 있는 것은 윗면과 옆면을 따로 칠한다. */
const DUSK = { sky: ['#34407f', '#7a5a96', '#cf7488', '#f79f7c', '#ffd79c'], sun: '#fff0c8', haze: '#f3a585', rock: '#84506f', lit: '#ffc795', wall: '#a3626a', deep: '#4a2944', floor: ['#eab183', '#c07d6c', '#6e4358'], cloth: '#d8455f' };
const BLOOD = { sky: ['#1c0b20', '#4a1230', '#8c1f38', '#d9473f', '#ff9a5c'], sun: '#ffd9a0', haze: '#b13a44', rock: '#4a1730', lit: '#ff7a55', wall: '#5c1f38', deep: '#1f0a1d', floor: ['#9c4048', '#642539', '#331428'], cloth: '#1f0a1d' };
const WOODS = { sky: ['#0b2529', '#0b2529'], sun: '#eaf6c8', haze: '#5c9882', rock: '#4c6d63', lit: '#a9d29a', wall: '#2f5f57', deep: '#071b1e', floor: ['#6da182', '#3a6f5d', '#1a4340'], cloth: '#071b1e' };
let P = DUSK;

/* 모험의 싸움터는 깊은 숲 속 빈터다. 나무는 길 배경의 그림을 그대로 쓰고, 바닥의 돌판은 경기장과 같은 붓으로 이끼 빛을 입힌다 */
const inWoods = () => document.body.classList.contains('forest-battle');
const woods = { ready: 0, images: null, shot: null };
function loadWoods() {
  if (woods.images) return;
  woods.images = ['glow', 'far', 'rays', 'mid'].map(name => Object.assign(new Image(), { src: `./assets/media/road/${name}.svg` }));
  Promise.all(woods.images.map(image => image.decode())).then(() => { woods.ready = 1; if (stage?.offsetParent) paintStage(); }, () => { woods.images = null; });
}
/** 숲은 무거운 그림이라 크기가 같으면 떠 둔 것을 쓴다 */
function trees(g, w, H) {
  loadWoods();
  g.fillStyle = ramp(g, 0, 0, 0, H, '#0f3034', '#3c7a6b'); g.fillRect(0, 0, w, H * 1.1);
  if (!woods.ready) return;
  const k = Math.max(w / 1250, H / 620), key = [w, H].join(), dpr = Math.min(2, window.devicePixelRatio || 1);
  if (woods.shot?.key !== key) {
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * dpr), height: Math.ceil(H * 1.1 * dpr) }), c = canvas.getContext('2d');
    c.scale(dpr, dpr);
    for (const image of woods.images) c.drawImage(image, w / 2 - 800 * k, H - 1262 * k, 1600 * k, 1500 * k);
    woods.shot = { key, canvas };
  }
  g.drawImage(woods.shot.canvas, 0, 0, w, H * 1.1);
  g.fillStyle = ramp(g, 0, 0, 0, H * .6, alpha(P.deep, .72), alpha(P.deep, 0)); g.fillRect(0, 0, w, H * .6);
  g.fillStyle = ramp(g, 0, H * .7, 0, H * 1.1, alpha(P.haze, 0), alpha(P.haze, .7)); g.fillRect(0, H * .7, w, H * .4);
}
function mist(g, w, H) {
  const r = random(17);
  for (let i = 0; i < 5; i++) { const x = w * r() * 1.1, y = H * (.8 + r() * .12), R = w * (.16 + r() * .16), c = g.createRadialGradient(0, 0, 0, 0, 0, R); c.addColorStop(0, alpha('#b9dcc0', .3)); c.addColorStop(1, alpha('#b9dcc0', 0)); g.save(); g.translate(x, y); g.scale(1, .16); g.fillStyle = c; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.restore(); }
}
function clearing(layer, w, h, H) {
  const shafts = [.24, .5, .77].map(t => ({ x: w * t, a: w * .045 }));
  trees(layer('sky', 0, 0, w, Math.ceil(H * 1.1)), w, H);
  mist(layer('clouds', -w * .15, 0, w * 1.3, Math.ceil(H)), w, H);
  const front = layer('front', 0, 0, w, h);
  floor(front, w, h, H, shafts, true);
  foreground(front, w, h, H);
  beams(layer('beams', 0, H - 2, w, (h - H) * .78), w, h, H, shafts, .5);
  grass(layer('grass', 0, h - Math.ceil((h - H) * .11), w, Math.ceil((h - H) * .11)), w, h, H);
}

/** 화면의 (x, y, 너비, 높이) 자리를 맡는 캔버스. 그리는 쪽은 늘 무대 전체 좌표를 쓴다 */
function surface(target, x, y, width, height) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.ceil(width), h = Math.ceil(height);
  target.width = w * dpr; target.height = h * dpr;
  Object.assign(target.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const g = target.getContext('2d');
  g.scale(dpr, dpr); g.translate(-x, -y);
  return g;
}
const sunAt = (w, H) => ({ x: w * .5, y: H * .64, R: Math.min(w * .1, H * .13) });

function paint(layer, w, h, H) {
  P = inWoods() ? WOODS : document.body.classList.contains('boss-raid-active') ? BLOOD : DUSK;
  if (P === WOODS) return clearing(layer, w, h, H);
  sky(layer('sky', 0, 0, w, H), w, H);
  clouds(layer('clouds', -w * .15, 0, w * 1.3, Math.ceil(H * .62)), w, H);
  const front = layer('front', 0, 0, w, h);
  mountains(front, w, H);
  const { arches, banners } = colosseum(front, w, H);
  floor(front, w, h, H, arches);
  foreground(front, w, h, H);
  beams(layer('beams', 0, H - 2, w, (h - H) * .78), w, h, H, arches.filter(({ x }) => x > w * .12 && x < w * .88), .5);
  banners(layer('cloth', 0, Math.floor(H * .46), w, Math.ceil(H * .54)));
  grass(layer('grass', 0, h - Math.ceil((h - H) * .11), w, Math.ceil((h - H) * .11)), w, h, H);
}

const fill = (g, color, ...points) => { g.fillStyle = color; g.beginPath(); points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); if (color.length === 7) { g.strokeStyle = color; g.lineWidth = .7; g.lineJoin = 'round'; g.stroke(); } };
const ramp = (g, x0, y0, x1, y1, ...stops) => { const c = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((v, i) => c.addColorStop(i / (stops.length - 1), v)); return c; };
const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

function sky(g, w, H) {
  g.fillStyle = ramp(g, 0, 0, 0, H, ...P.sky); g.fillRect(0, 0, w, H);
  const { x: sx, y: sy, R } = sunAt(w, H);
  const glow = g.createRadialGradient(sx, sy, R * .6, sx, sy, Math.max(w * .55, H));
  glow.addColorStop(0, alpha(P.sun, .75)); glow.addColorStop(.25, alpha(P.lit, .4)); glow.addColorStop(1, alpha(P.lit, 0));
  g.fillStyle = glow; g.fillRect(0, 0, w, H);
  g.fillStyle = ramp(g, 0, sy - R, 0, sy + R, '#fffbe6', P.sun, P.lit); g.beginPath(); g.arc(sx, sy, R, 0, TAU); g.fill();
}

function clouds(g, w, H) {
  const r = random(29);
  // 납작한 렌즈 두 장. 아래쪽이 노을을 받는다
  for (let i = 0; i < 8; i++) {
    const left = i % 2, x = w * (left ? r() * .36 : .64 + r() * .36), y = H * (.16 + i * .055), L = w * (.14 + r() * .16), T = H * (.018 + r() * .016);
    const lens = (dx, dy, l, t, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - l + dx, y + dy); g.quadraticCurveTo(x - l * .2 + dx, y - t * 2.6 + dy, x + l + dx, y + dy); g.quadraticCurveTo(x + dx, y + t + dy, x - l + dx, y + dy); g.fill(); };
    lens(0, T * .9, L * .94, T, alpha(P.lit, .55)); lens(0, 0, L, T, alpha(mix(P.sky[1], P.sky[2], i / 8), .85)); lens(L * .25, -T * 1.2, L * .5, T * .8, alpha(mix(P.sky[1], P.sky[2], i / 8), .7));
  }
}

function mountains(g, w, H) {
  const r = random(23), sx = w / 2;
  [[.42, .7, .78], [.32, .77, .55], [.2, .82, .32]].forEach(([tall, base, far], layer) => {
    const y = H * base, step = w / (3.2 + layer * 1.3), body = mix(P.rock, P.haze, far), lit = mix(P.lit, P.haze, far * .8), dark = mix(P.deep, P.haze, far);
    for (let x = -step * .4; x < w + step; x += step * (.72 + r() * .4)) {
      const side = Math.min(1, Math.abs(x - sx) / sx), top = y - H * tall * (.3 + side * .75 + r() * .25), half = step * (.62 + r() * .22), s = x < sx ? 1 : -1, at = t => top + (y - top) * t;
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

/** 벽과 바닥이 만나는 선. 눈높이 위의 단은 양끝이 올라가고, 아래인 바닥 선은 양끝이 내려온다 */
const footing = (w, H) => x => H * (1 + ((x - w / 2) / (w / 2)) ** 2 * .035);

/** 바깥벽과 계단 관중석. 벽에 붙는 것은 모두 벽 곡선 위의 점으로 그린다.
   아치 사이로 들어온 빛을 바닥에 그리도록 아치 자리를 돌려준다. */
function colosseum(g, w, H) {
  const cx = w / 2, rise = x => ((x - cx) / cx) ** 2, base = x => H * (.86 - rise(x) * .04), wallTop = x => H * (.68 - rise(x) * .2), foot = footing(w, H);
  const curve = (f0, f1, color) => { g.fillStyle = color; g.beginPath(); for (let x = 0; x <= w + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, f0(x)); for (let x = w + 6; x >= 0; x -= 6) g.lineTo(x, f1(x)); g.fill(); };
  // 벽 위의 조각: 좌우 x0~x1, 갓돌에서 d0~d1 만큼 아래. 위아래 변이 벽을 따라 휜다
  const patch = (x0, x1, d0, d1, color) => { const xs = [0, 1, 2, 3, 4].map(i => x0 + (x1 - x0) * i / 4); fill(g, color, ...xs.map(x => [x, wallTop(x) + d0]), ...xs.reverse().map(x => [x, wallTop(x) + d1])); };
  const n = Math.max(7, Math.round(w / 52)) | 1, bay = w / n, a = Math.min(bay * .27, H * .078), cope = H * .024, arches = [];
  curve(wallTop, () => H, ramp(g, 0, H * .48, 0, H * .9, mix(P.wall, P.haze, .22), P.wall));
  for (let i = 0; i < n; i++) {
    const x = (i + .5) * bay, bottom = base(x) + H * .02, y = wallTop(x) + H * .048 + a * 1.18, lean = (cx - x) / cx;
    const arch = (dx, k, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x - a * k + dx, bottom); g.lineTo(x - a * k + dx, y); g.arc(x + dx, y, a * k, Math.PI, 0); g.lineTo(x + a * k + dx, bottom); g.fill(); };
    // 문틀 → 두께 → 뒤로 보이는 노을. 비스듬히 볼수록 두께가 많이 보인다
    arch(0, 1.18, mix(P.wall, P.lit, .3));
    arch(0, 1, mix(P.deep, P.wall, .45));
    g.save(); g.beginPath(); g.moveTo(x - a, bottom); g.lineTo(x - a, y); g.arc(x, y, a, Math.PI, 0); g.lineTo(x + a, bottom); g.clip();
    arch(lean * a * .55, .95, ramp(g, 0, y - a, 0, bottom, P.lit, P.sun)); g.restore();
    // 이맛돌
    fill(g, mix(P.wall, P.lit, .55), [x - a * .2, y - a * 1.3], [x + a * .2, y - a * 1.3], [x + a * .13, y - a * .93], [x - a * .13, y - a * .93]);
    arches.push({ x, a });
  }
  // 갓돌 아래 띠돌림
  curve(x => wallTop(x) + cope * 1.35, x => wallTop(x) + cope * 1.6, mix(P.wall, P.lit, .3));
  // 기둥: 해 쪽 면과 그늘 면, 기둥머리
  const pw = Math.max(3, bay * .085);
  for (let i = 1; i < n; i++) {
    const x = i * bay, low = base(x) - wallTop(x) + H * .02, lit = x < cx ? 1 : -1, light = [x + lit * pw * .15, x + lit * pw].sort((p, q) => p - q);
    patch(x - pw, x + pw, 0, low, mix(P.wall, P.deep, .35)); patch(...light, 0, low, mix(P.wall, P.lit, .5));
    patch(x - pw * 1.45, x + pw * 1.45, cope, cope * 1.75, mix(P.wall, P.lit, .72)); patch(x - pw * 1.45, x + pw * 1.45, cope * 1.75, cope * 2.05, mix(P.wall, P.deep, .55));
  }
  // 갓돌: 빛 받는 윗면과 그 아래 그림자
  curve(x => wallTop(x) - H * .012, x => wallTop(x) + H * .006, mix(P.lit, P.sun, .35)); curve(x => wallTop(x) + H * .006, x => wallTop(x) + cope, mix(P.wall, P.deep, .5));
  // 관중석: 단마다 밝은 윗면과 어두운 앞면
  for (let t = 0; t < 4; t++) {
    const y0 = x => H * (.845 + t * .034 - rise(x) * (.05 - t * .019)), tread = H * .013;
    curve(y0, x => y0(x) + tread, mix(P.wall, P.lit, .62 - t * .1)); curve(x => y0(x) + tread, foot, ramp(g, 0, 0, w, 0, mix(P.wall, P.deep, .3 + t * .1), mix(P.wall, P.lit, .16 - t * .03), mix(P.wall, P.deep, .3 + t * .1)));
  }
  const banners = g => {
    // 드리운 천: 기둥 앞에 걸려 아치를 가리지 않는다. 봉, 주름, 문양 모두 벽 기울기를 따른다
    const at = Math.max(1, Math.round(n * .12));
    for (const i of [at, n - at]) {
      const x = i * bay, b = Math.min(13, (bay / 2 - a * 1.18) / 1.25), d = cope * 1.3, L = (base(x) - wallTop(x)) * .74, s = x < cx ? 1 : -1, on = (u, v) => [x + u * b, wallTop(x + u * b) + d + v * L];
      const hem = u => 1 + .13 * (1 - Math.abs(u)) + .02 * Math.cos(u * Math.PI * 3);
      fill(g, alpha(P.deep, .4), ...[[-1, 0], [1, 0], [1, hem(1)], [0, hem(0)], [-1, hem(-1)]].map(([u, v]) => { const q = on(u, v); return [q[0] - s * b * .3, q[1] + H * .012]; }));
      for (let k = 0; k < 6; k++) { const u0 = -1 + k / 3, u1 = u0 + 1 / 3, t = s > 0 ? (k + .5) / 6 : 1 - (k + .5) / 6, tone = t * .8 + (k % 2 ? .18 : 0); fill(g, tone < .5 ? mix(mix(P.cloth, P.deep, .55), P.cloth, tone * 2) : mix(P.cloth, P.lit, (tone - .5) * .8), on(u0, 0), on(u1, 0), on(u1, hem(u1)), on(u0, hem(u0))); }
      fill(g, mix(P.sun, P.lit, .4), on(0, .3), on(.5, .5), on(0, .7), on(-.5, .5)); fill(g, mix(P.lit, P.cloth, .35), on(0, .3), on(-s * .5, .5), on(0, .7));
      patch(x - b * 1.25, x + b * 1.25, d - H * .013, d + H * .007, mix(P.sun, P.lit, .5)); patch(x - b * 1.25, x + b * 1.25, d + H * .007, d + H * .016, mix(P.cloth, P.deep, .6));
    }
  };
  return { arches, banners };
}

/** 아치로 들어온 빛이 앞으로 퍼진다. 바닥에 옅게 깔고, 한 겹 더 얹어 일렁이게 한다 */
function beams(g, w, h, H, arches, strength) {
  const cx = w / 2, D = h - H, foot = footing(w, H);
  for (const { x, a } of arches) {
    const q = (x - cx) / cx, far = x + q * w * .34, spread = a * 2.5, L = H + D * .74, beam = g.createLinearGradient(0, H, 0, L);
    beam.addColorStop(0, alpha(P.sun, .34 * strength)); beam.addColorStop(.35, alpha(P.lit, .15 * strength)); beam.addColorStop(1, alpha(P.lit, 0));
    fill(g, beam, [x - a * .9, foot(x - a)], [x + a * .9, foot(x + a)], [far + spread, L], [far - spread, L]);
  }
}

function floor(g, w, h, H, arches, moss = false) {
  const cx = w / 2, D = h - H, r = random(53), foot = footing(w, H);
  g.save(); g.beginPath(); for (let x = 0; x <= w + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, foot(x)); g.lineTo(w + 6, h); g.lineTo(0, h); g.clip();
  g.fillStyle = ramp(g, 0, H, 0, h, ...P.floor); g.fillRect(0, H, w, D);
  // 바닥 좌표(u -1~1, v 0~1) → 화면. 가까울수록 넓다
  const pt = (u, v) => [cx + u * w * (.5 + v * .5), H + D * v ** 1.18];
  // 단: 아래 그림자, 옆면, 윗면
  const RU = Math.max(.8, 330 / w), VC = .5, RV = .4, disc = (k, dy, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i <= 180; i++) { const a = i / 180 * TAU, [x, y] = pt(Math.cos(a) * RU * k, VC + Math.sin(a) * RV * k); g[i ? 'lineTo' : 'moveTo'](x, y + dy); } g.fill(); };
  const lift = Math.max(9, D * .035);
  disc(1.05, lift * 1.9, alpha(P.deep, .35)); disc(1, lift, mix(P.deep, P.rock, .5));
  disc(1, 0, ramp(g, 0, H, 0, h, mix(P.floor[0], P.lit, .45), mix(P.floor[1], P.lit, .16), mix(P.floor[2], P.floor[1], .55)));
  disc(1, 0, alpha(P.sun, .16)); disc(.985, 0, ramp(g, 0, H, 0, h, mix(P.floor[0], P.lit, .45), mix(P.floor[1], P.lit, .16), mix(P.floor[2], P.floor[1], .55)));
  // 판석: 조각마다 톤이 조금씩 다르고, 이음매는 어두운 홈과 해를 받는 턱 한 쌍. 가까울수록 굵다
  const on = (k, a) => pt(Math.cos(a) * RU * k, VC + Math.sin(a) * RV * k);
  const groove = points => [[alpha(P.deep, .3), 0], [alpha(P.sun, .2), 1]].forEach(([color, shift]) => { for (let i = 1; i < points.length; i++) { const [p, q] = [points[i - 1], points[i]], t = .7 + (p[1] - H) / D * 1.1; g.strokeStyle = color; g.lineWidth = t; g.beginPath(); g.moveTo(p[0], p[1] + shift * t); g.lineTo(q[0], q[1] + shift * t); g.stroke(); } });
  const rings = [[.93, .7, 20], [.7, .44, 14], [.44, .2, 9]];
  rings.forEach(([out, inn, count], ring) => { for (let i = 0; i < count; i++) { const a0 = (i + ring * .5) / count * TAU, step = TAU / count, tone = r(), edge = k => Array.from({ length: 21 }, (_, j) => on(k, a0 + step * j / 20)); fill(g, tone > .5 ? alpha(P.sun, (tone - .5) * .2) : alpha(P.deep, (.5 - tone) * .26), ...edge(out), ...edge(inn).reverse()); } });
  rings.forEach(([out, inn, count], ring) => { for (let i = 0; i < count; i++) { const a = (i + ring * .5) / count * TAU; groove([0, .25, .5, .75, 1].map(t => on(inn + (out - inn) * t, a))); } });
  for (const k of [.93, .7, .44, .2]) groove(Array.from({ length: 181 }, (_, i) => on(k, i / 180 * TAU)));
  // 가운데 별 문양: 꼭짓점마다 밝은 면과 그늘 면
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, k = i % 2 ? .1 : .17, p = (kk, aa) => pt(Math.cos(aa) * RU * kk, VC + Math.sin(aa) * RV * kk), c = pt(0, VC); fill(g, alpha(P.sun, .2), c, p(k, a), p(.06, a + TAU / 16)); fill(g, alpha(P.deep, .22), c, p(k, a), p(.06, a - TAU / 16)); }
  beams(g, w, h, H, arches, .6);
  // 벽 밑 그늘도 벽을 따라 휜다
  for (let i = 1; i <= 30; i++) { g.fillStyle = alpha(P.deep, .02); g.beginPath(); for (let x = 0; x <= w + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, foot(x) + D * .05 * i / 30); g.lineTo(w + 6, H - 9); g.lineTo(0, H - 9); g.fill(); }
  if (moss) {   // 풀이 돌판의 틈과 가장자리를 덮었다
    for (let i = 0; i < 46; i++) { const a = r() * TAU, k = i < 30 ? .96 + r() * .16 : Math.sqrt(r()) * .9, c = pt(Math.cos(a) * RU * k, VC + Math.sin(a) * RV * k), z = .5 + (c[1] - H) / D, R = w * (.016 + r() * .03) * z, n = 11, blob = Array.from({ length: n }, (_, j) => { const b = j / n * TAU, q = R * (.75 + r() * .4); return [c[0] + Math.cos(b) * q, c[1] + Math.sin(b) * q * .42]; });
      g.fillStyle = mix('#2c6350', '#5f9a69', r() * .8); g.beginPath(); blob.forEach(([x, y], j) => { const [nx, ny] = blob[(j + 1) % n]; g[j ? 'quadraticCurveTo' : 'moveTo'](x, y, (x + nx) / 2, (y + ny) / 2); }); g.fill();
      for (let j = 0; j < 5; j++) { const x = c[0] + (r() - .5) * R * 1.5, y = c[1] + (r() - .3) * R * .4, L = (3 + r() * 5) * z; fill(g, j % 2 ? '#7fb375' : '#28594a', [x - 1, y], [x + 1, y], [x + (r() - .5) * 3, y - L]); } }
    const pool = g.createRadialGradient(cx, H + D * .42, 0, cx, H + D * .42, w * .62); pool.addColorStop(0, alpha(P.sun, .2)); pool.addColorStop(1, alpha(P.sun, 0)); g.fillStyle = pool; g.fillRect(0, H, w, D);
  }
  g.restore();
  if (moss) return;
  g.strokeStyle = mix(P.deep, P.wall, .3); g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x <= w + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, foot(x)); g.stroke();
}

/** 부러진 기둥과 바위. 화면을 감싸는 액자이자 가장 가까운 층 */
function foreground(g, w, h, H) {
  const D = h - H, u = Math.min(30, w * .062), r = random(7);
  const column = (x, y, R, tall, s) => {
    const dark = mix(P.deep, P.rock, .35), top = y - tall, tilt = R * .55 * s;
    fill(g, alpha(P.deep, .34), [x - R, y], [x + R, y], [x + R * 2.1 - s * R * 1.5, y + R * 3.4], [x - R * 1.3 - s * R * 1.5, y + R * 3.4]);
    // 주춧돌
    fill(g, mix(P.rock, P.deep, .25), [x - R * 1.4, y - R * .1], [x + R * 1.4, y - R * .1], [x + R * 1.4, y + R * .5], [x - R * 1.4, y + R * .5]); fill(g, mix(P.rock, P.lit, .55), [x - R * 1.4, y - R * .1], [x - R * 1.15, y - R * .38], [x + R * 1.15, y - R * .38], [x + R * 1.4, y - R * .1]);
    // 세로 홈: 둥근 기둥이라 가장자리 면일수록 좁고, 밑동과 윗면은 타원을 따른다
    const F = 8, ry = R * .24, nick = [0, .3, .1, .5, .16, .42, .05, .28, 0], px = i => x - R * Math.cos(i / F * Math.PI), dip = i => ry * Math.sin(i / F * Math.PI), slope = i => (px(i) - x) / R * tilt;
    const rim = i => [px(i), top + slope(i) + dip(i) + nick[i] * R], back = i => [px(i), top + slope(i) - dip(i) - nick[F - i] * R * .5];
    const ids = Array.from({ length: F + 1 }, (_, i) => i);
    fill(g, alpha(P.deep, .4), ...ids.map(i => [px(i) * 1.12 - x * .12, y - R * .2 + dip(i) * 1.3]), [x + R, y - R * .34], [x - R, y - R * .34]);
    fill(g, mix(P.lit, P.sun, .4), ...ids.map(rim), ...ids.slice().reverse().map(back));
    for (let i = 0; i < F; i++) { const t = s > 0 ? (i + .5) / F : 1 - (i + .5) / F, groove = i % 2 ? .12 : 0; fill(g, ramp(g, 0, top, 0, y, mix(mix(dark, P.lit, t ** 1.7 * .75), P.deep, groove), mix(mix(dark, P.rock, t * .8), P.deep, groove)), rim(i), [rim(i + 1)[0] + .4, rim(i + 1)[1]], [px(i + 1) + .4, y - R * .24 + dip(i + 1)], [px(i), y - R * .24 + dip(i)]); }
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
  const edge = g.createRadialGradient(w / 2, h * .5, Math.min(w, h) * .45, w / 2, h * .5, Math.max(w, h) * .8); edge.addColorStop(0, alpha(P.deep, 0)); edge.addColorStop(1, alpha(P.deep, .5)); g.fillStyle = edge; g.fillRect(0, 0, w, h);
  g.restore();
}

function grass(g, w, h, H) {
  const D = h - H, r = random(41);
  // 맨 앞 풀섶: 어두운 잎과 노을을 받은 잎끝
  for (const s of [1, -1]) for (let i = 0; i < 26; i++) { const x = s > 0 ? r() ** 1.5 * w * .3 : w - r() ** 1.5 * w * .3, L = D * (.035 + r() * .06) * (1 - Math.abs(s > 0 ? x : w - x) / (w * .42)), b = 2 + r() * 2.5, bend = (r() - .3) * L * .7 * s; fill(g, mix(P.deep, P.rock, r() * .4), [x - b, h], [x + b, h], [x + bend, h - L]); if (i % 3 === 0) fill(g, alpha(P.lit, .55), [x + b * .5 + bend * .5, h - L * .5], [x + bend, h - L], [x + bend * .55, h - L * .48]); }
}
