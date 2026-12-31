// 좀비굴의 다섯 지역과 모험의 바다·화산·사막·피라미드. 경기장·숲과 같은 규칙으로 그린다: 벽이 바닥과 만나는 지평선이 있고,
// 빛이 뒤에서 앞으로 오며, 빛을 보는 면은 밝고 등진 면은 어둡다. 가장 가까운 물건이 양옆을 감싼다.
import { TAU, P, usePalette, random, mix, fill, ramp, alpha, footing, beams, floor, grass } from './stage-brush.js';

const rect = (g, x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const line = (g, color, width, ...points) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
const oval = (g, x, y, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
const glow = (g, x, y, R, color, a, flat = 1) => { const c = g.createRadialGradient(0, 0, 0, 0, 0, R); c.addColorStop(0, alpha(color, a)); c.addColorStop(.35, alpha(color, a * .45)); c.addColorStop(1, alpha(color, 0)); g.save(); g.translate(x, y); g.scale(1, flat); g.fillStyle = c; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.restore(); };
/** 위가 둥근 판: 아치, 창, 묘비 */
const arch = (g, x, bottom, a, tall, color, round = 1) => { const y = bottom - tall + a * round; g.fillStyle = color; g.beginPath(); g.moveTo(x - a, bottom); g.lineTo(x - a, y); g.ellipse(x, y, a, a * round, 0, Math.PI, TAU); g.lineTo(x + a, bottom); g.closePath(); g.fill(); };
/** 둥근 통: 옆에서 본 원기둥의 세로 면들 */
const drum = (g, x, y, R, tall, colors) => { g.fillStyle = ramp(g, x - R, 0, x + R, 0, ...colors); g.beginPath(); g.moveTo(x - R, y - tall); g.lineTo(x - R, y); g.ellipse(x, y, R, R * .24, 0, Math.PI, 0, true); g.lineTo(x + R, y - tall); g.closePath(); g.fill(); };
const shadow = (g, x, y, R, lean = 0) => fill(g, alpha(P.deep, .36), [x - R, y], [x + R, y], [x + R * 1.5 + lean, y + R * .9], [x - R * 1.2 + lean, y + R * .9]);

/** 벽돌: 장마다 톤이 다르고 윗변이 빛을 받는다 */
function bricks(g, x0, x1, y0, y1, row, body, seed = 5) {
  const r = random(seed), long = row * 2.5;
  rect(g, x0, y0, x1 - x0, y1 - y0, mix(body, P.deep, .55));
  for (let j = 0, y = y0; y < y1; j++, y += row) for (let x = x0 - (j % 2 ? long / 2 : 0); x < x1; x += long) {
    const t = r(), a = Math.max(x0, x + 1), b = Math.min(x1, x + long - .4), low = Math.min(y1, y + row - .8);
    if (b <= a) continue;
    rect(g, a, y, b - a, low - y, t > .5 ? mix(body, P.lit, (t - .5) * .34) : mix(body, P.deep, (.5 - t) * .5)); rect(g, a, y, b - a, Math.max(.7, row * .12), alpha(P.lit, .13));
  }
}
/** 원근 타일 바닥. tone(i, j, r) 이 칸의 색을 정한다 */
const tiles = (rows, cols, tone, grout) => (g, pt, D) => {
  const r = random(61), v = Array.from({ length: rows + 1 }, (_, j) => (j / rows) ** 1.35);
  for (let j = 0; j < rows; j++) for (let i = -cols; i < cols; i++) { const [a, b, c, d] = [pt(i / cols, v[j]), pt((i + 1) / cols, v[j]), pt((i + 1) / cols, v[j + 1]), pt(i / cols, v[j + 1])]; g.fillStyle = tone(i, j, r); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.fill(); }
  for (let j = 1; j < rows; j++) { const [a, b] = [pt(-1, v[j]), pt(1, v[j])], t = .6 + v[j] * 1.3; line(g, grout, t, a, b); line(g, alpha(P.sun, .13), t * .7, [a[0], a[1] + t], [b[0], b[1] + t]); }
  for (let i = 1 - cols; i < cols; i++) line(g, grout, 1, pt(i / cols, 0), pt(i / cols, 1));
};
/** 물: 멀리서 오는 빛이 결마다 끊겨 비친다 */
const water = strength => (g, pt, D) => {
  const r = random(37), [[x0, y0], [x1, y1]] = [pt(-1, 0), pt(1, 1)]; g.fillStyle = ramp(g, 0, y0, 0, y1, ...P.pool); g.fillRect(x0 - D, y0, x1 - x0 + D * 2, y1 - y0);
  for (let i = 0; i < 150; i++) { const v = r(), u = r() * 2 - 1, [x, y] = pt(u, v), L = (6 + r() * 26) * (.4 + v), near = 1 - Math.abs(u) ** 1.4; g.fillStyle = i % 3 ? alpha(P.sun, strength * (.08 + near * .24 * (1 - v * .6))) : alpha(P.deep, .16); g.beginPath(); g.ellipse(x, y, L, .7 + v * 1.7, 0, 0, TAU); g.fill(); }
};
const haze = (g, w, H, from, color, a) => { g.fillStyle = ramp(g, 0, H * from, 0, H * 1.08, alpha(color, 0), alpha(color, a)); g.fillRect(0, H * from, w, H * (1.1 - from)); };
const mist = (g, w, H, color, a) => { const r = random(17); for (let i = 0; i < 6; i++) glow(g, w * (r() * 1.2 - .1), H * (.8 + r() * .14), w * (.16 + r() * .16), color, a, .15); };

/* ── 공동묘지: 달이 뜬 언덕 ── */
function branch(g, x, y, L, angle, thick, depth, r, color) {
  const X = x + Math.cos(angle) * L, Y = y + Math.sin(angle) * L, n = [Math.sin(angle), -Math.cos(angle)];
  fill(g, color, [x - n[0] * thick, y - n[1] * thick], [X - n[0] * thick * .55, Y - n[1] * thick * .55], [X + n[0] * thick * .55, Y + n[1] * thick * .55], [x + n[0] * thick, y + n[1] * thick]);
  if (depth) for (const s of [-1, 1]) branch(g, X, Y, L * (.62 + r() * .22), angle + s * (.3 + r() * .5), thick * .58, depth - 1, r, color);
}
function headstone(g, x, y, s, kind, lean, light) {
  g.save(); g.translate(x, y); g.rotate(lean); const far = mix(P.rock, P.deep, .2), face = ramp(g, -s * light, 0, s * light, 0, mix(P.rock, P.deep, .48), mix(P.rock, P.lit, .16)), edge = mix(P.rock, P.lit, .78), tall = s * 1.7, t = s * .22 * light;
  if (kind === 2) {
    const arm = s * .24, part = (dx, color) => { fill(g, color, [dx - arm, s * .1], [dx - arm, -tall * 1.2], [dx + arm, -tall * 1.2], [dx + arm, s * .1]); fill(g, color, [dx - s * .78, -tall * .92], [dx + s * .78, -tall * .92], [dx + s * .78, -tall * .92 + arm * 1.9], [dx - s * .78, -tall * .92 + arm * 1.9]); };
    part(t * .8, edge); part(0, mix(P.rock, P.deep, .22));
  } else {
    const round = kind ? .34 : 1; arch(g, t, s * .1, s * .8, tall + s * .1, edge, round); arch(g, 0, s * .1, s * .8, tall + s * .1, face, round); arch(g, 0, -s * .12, s * .6, tall - s * .3, alpha(P.deep, .2), round);
    if (kind) rect(g, -s * .42, -tall * .66, s * .84, s * .12, alpha(P.lit, .4)), rect(g, -s * .3, -tall * .52, s * .6, s * .1, alpha(P.lit, .28));
    else fill(g, alpha(P.lit, .42), [-s * .07, -tall * .85], [s * .07, -tall * .85], [s * .07, -tall * .4], [-s * .07, -tall * .4]), fill(g, alpha(P.lit, .42), [-s * .24, -tall * .73], [s * .24, -tall * .73], [s * .24, -tall * .64], [-s * .24, -tall * .64]);
  }
  fill(g, far, [-s * 1.05, 0], [s * 1.05, 0], [s * 1.12, s * .3], [-s * 1.12, s * .3]); fill(g, mix(P.rock, P.lit, .4), [-s * 1.05, 0], [-s * .98, -s * .1], [s * .98, -s * .1], [s * 1.05, 0]);
  g.restore();
}
const candle = (g, x, y, s) => { glow(g, x, y - s * 1.2, s * 7, '#ffb45c', .55); rect(g, x - s * .32, y - s, s * .64, s, '#efe3c4'); oval(g, x, y - s * 1.35, s * .24, s * .46, '#ffe6a0'); };
const graveyard = {
  colors: { sun: '#f1f7d8', haze: '#6a9d96', rock: '#4f6e7c', lit: '#bfe0c0', wall: '#3a5866', deep: '#0b1b29', floor: ['#6c9089', '#37585f', '#152a38'], moss: ['#28484a', '#557a62', '#86a878', '#1b3639'] },
  lights: w => [.5].map(t => ({ x: w * t, a: w * .07 })), mist: ['#cfe6cf', .3], floor: { moss: true }, grass: true,
  back(g, w, H) {
    rect(g, 0, 0, w, H * 1.1, ramp(g, 0, 0, 0, H, '#0d2036', '#1b4358', '#417b7e', '#b7d3a9'));
    const x = w * .5, y = H * .42, R = H * .23, r = random(11);
    glow(g, x, y, H * 1.5, P.sun, .5); oval(g, x, y, R, R, ramp(g, 0, y - R, 0, y + R, '#fffdf0', '#e3ecc6')); for (const [a, b, c] of [[-.35, -.2, .2], [.3, .22, .26], [.1, -.5, .12], [-.2, .45, .13]]) oval(g, x + a * R, y + b * R, c * R, c * R * .9, alpha('#a9c0a0', .4));
    for (let i = 0; i < 4; i++) oval(g, w * (.2 + i * .2 + r() * .1), y + H * (r() * .34 - .16), w * .13, H * .018, alpha(i % 2 ? '#9cc0ae' : '#23505f', .55));
    // 먼 언덕의 예배당과 앙상한 나무
    const hill = (base, bump, color, seed) => { const q = random(seed), k = q() * 6, top = X => H * base - Math.sin(X / w * 5 + k) * H * bump - Math.sin(X / w * 11 + k * 2) * H * bump * .35; g.fillStyle = color; g.beginPath(); g.moveTo(0, H * 1.1); for (let X = 0; X <= w + 6; X += 6) g.lineTo(X, top(X)); g.lineTo(w + 6, H * 1.1); g.fill(); return top; };
    const far = mix(P.rock, P.haze, .55), top = hill(.74, .05, far, 3), cx = w * .22, cy = top(cx) + H * .04, u = H * .1;
    fill(g, far, [cx - u * 1.7, cy], [cx - u * 1.7, cy - u * 1.6], [cx - u * .3, cy - u * 2.7], [cx + u * 1.1, cy - u * 1.6], [cx + u * 1.1, cy]); fill(g, mix(far, P.deep, .2), [cx + u * .9, cy], [cx + u * .9, cy - u * 3], [cx + u * 1.6, cy - u * 5], [cx + u * 2.3, cy - u * 3], [cx + u * 2.3, cy]); line(g, mix(far, P.deep, .2), u * .12, [cx + u * 1.6, cy - u * 5], [cx + u * 1.6, cy - u * 5.9]); line(g, mix(far, P.deep, .2), u * .12, [cx + u * 1.35, cy - u * 5.55], [cx + u * 1.85, cy - u * 5.55]); arch(g, cx + u * 1.6, cy - u * 2, u * .22, u * .8, '#ffd98a'); arch(g, cx - u * .3, cy - u * .3, u * .26, u * .9, alpha('#ffd98a', .8));
    const near = mix(P.rock, P.haze, .22), low = hill(.84, .035, near, 8);
    for (let i = 0; i < Math.round(w / H * 5); i++) { const X = w * r(), Y = low(X) + H * .03, s = H * (.024 + r() * .016); if (i % 3) arch(g, X, Y, s, s * 2.6, mix(near, P.deep, .3)); else { rect(g, X - s * .25, Y - s * 3.4, s * .5, s * 3.4, mix(near, P.deep, .3)); rect(g, X - s * .8, Y - s * 2.7, s * 1.6, s * .5, mix(near, P.deep, .3)); } }
    branch(g, w * .8, low(w * .8) + H * .05, H * .2, -1.72, H * .022, 5, random(5), mix(P.deep, P.haze, .24)); branch(g, w * .045, low(w * .05) + H * .06, H * .24, -1.35, H * .028, 5, random(9), mix(P.deep, P.haze, .12));
    // 쇠 울타리
    const iron = mix(P.deep, P.wall, .3), bay = w / Math.max(3, Math.round(w / (H * 1.05)) | 1), gap = H * .07, up = footing(w, H);
    rect(g, 0, H * .72, w, H * .018, iron); rect(g, 0, H * .72, w, .8, alpha(P.lit, .4)); rect(g, 0, H * .93, w, H * .018, iron);
    for (let X = gap / 2; X < w; X += gap) { rect(g, X - .9, H * .66, 1.8, H * .36, iron); fill(g, iron, [X - gap * .2, H * .665], [X, H * .6], [X + gap * .2, H * .665]); }
    for (let i = 0; i <= w / bay; i++) { const X = i * bay, s = H * .055, lit = X < w / 2 ? 1 : -1, foot = up(X) + 2; rect(g, X - s, H * .6, s * 2, foot - H * .6, mix(P.wall, P.deep, .4)); rect(g, lit > 0 ? X + s * .3 : X - s, H * .6, s * .7, foot - H * .6, mix(P.wall, P.lit, .42)); fill(g, mix(P.wall, P.lit, .62), [X - s * 1.35, H * .6], [X - s, H * .555], [X + s, H * .555], [X + s * 1.35, H * .6]); rect(g, X - s * 1.35, H * .6, s * 2.7, H * .022, mix(P.wall, P.deep, .5)); }
    haze(g, w, H, .72, P.haze, .5);
  },
  near(g, w, H) {
    const r = random(13), foot = footing(w, H), n = Math.max(5, Math.round(w / (H * .52)));
    for (let i = 0; i < n; i++) { const x = (i + .5 + (r() - .5) * .3) / n * w, s = H * (.075 + r() * .035); headstone(g, x, foot(x) + H * .035, s, i * 2 % 3, (r() - .5) * .16, x < w / 2 ? 1 : -1); }
  },
  props(g, w, h, H, u) {
    const D = h - H; shadow(g, w * .03, H + D * .3, u, -u); headstone(g, w * .02, H + D * .3, u * .95, 0, -.07, 1); headstone(g, w * .985, H + D * .22, u * .8, 1, .05, -1); headstone(g, w * .975, H + D * .5, u, 2, .09, -1);
    headstone(g, w * .035, H + D * .8, u * 1.4, 1, -.06, 1); headstone(g, w * .985, H + D * .86, u * 1.5, 0, .05, -1); candle(g, w * .105, H + D * .805, u * .24); candle(g, w * .135, H + D * .825, u * .18); candle(g, w * .915, H + D * .515, u * .2);
  }
};

/* ── 하수도: 벽돌 굴과 고인 물 ── */
function pipe(g, x, y, R, spill, floorY) {
  const rim = mix(P.rock, P.lit, .5); oval(g, x + R * .1, y + R * .16, R * 1.18, R * 1.18, alpha(P.deep, .5)); oval(g, x, y, R * 1.14, R * 1.14, ramp(g, 0, y - R, 0, y + R, rim, mix(P.rock, P.deep, .5))); oval(g, x, y, R * .86, R * .86, mix(P.deep, P.rock, .12));
  for (let i = 0; i < 8; i++) oval(g, x + Math.cos(i / 8 * TAU + .4) * R, y + Math.sin(i / 8 * TAU + .4) * R, R * .07, R * .07, mix(P.rock, P.deep, .55));
  g.save(); g.beginPath(); g.arc(x, y, R * .86, 0, TAU); g.rect(x - R, y + R * .4, R * 2, floorY - y); g.clip();
  fill(g, ramp(g, 0, y, 0, floorY, spill, alpha(spill, .72)), [x - R * .62, y + R * .22], [x + R * .62, y + R * .22], [x + R * .56, y + R * .8], [x + R * .5, floorY], [x - R * .5, floorY], [x - R * .56, y + R * .8]); for (const k of [-.3, .02, .3]) line(g, alpha(P.sun, .55), R * .07, [x + k * R, y + R * .3], [x + k * R * .9, floorY - R * .1]);
  g.restore(); for (let i = 0; i < 3; i++) oval(g, x, floorY + i * 1.6, R * (.75 + i * .38), R * (.12 + i * .05), alpha(P.sun, .3 - i * .08));
}
const sewer = {
  colors: { sun: '#dcefa6', haze: '#66885c', rock: '#5f7068', lit: '#aec59a', wall: '#4b5f58', deep: '#091815', floor: ['#86998a', '#4c645c', '#1b332e'], moss: ['#2f4f3c', '#56784a', '#87a45c', '#1f3a30'], pool: ['#8fa961', '#47704a', '#17382f'] },
  lights: w => [{ x: w / 2, a: w * .1 }], mist: ['#c4e07c', .22], floor: { moss: true, base: water(1) },
  back(g, w, H) {
    const r = random(19), cx = w / 2, A = H * .5, row = H * .072, floorY = H * 1.06; bricks(g, 0, w, 0, H * 1.1, row, P.wall, 7);
    glow(g, cx, H * .7, H * 1.9, P.sun, .34); rect(g, 0, 0, w, H * .5, ramp(g, 0, 0, 0, H * .5, alpha(P.deep, .78), alpha(P.deep, 0)));
    // 굴: 쐐기돌 두른 아치가 안쪽으로 겹겹이 멀어지고 끝에서 빛이 온다
    const N = 15; arch(g, cx, floorY, A * 1.2, A * 1.2 + H * .4, mix(P.wall, P.deep, .55)); for (let i = 0; i < N; i++) { const a0 = Math.PI + i / N * Math.PI, a1 = a0 + Math.PI / N * .93, y = floorY - H * .4, p = (a, k) => [cx + Math.cos(a) * A * k, y + Math.sin(a) * A * k]; fill(g, mix(P.rock, P.lit, .16 + r() * .3), p(a0, 1), p(a0, 1.17), p(a1, 1.17), p(a1, 1)); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) rect(g, s < 0 ? cx - A * 1.17 : cx + A, floorY - H * .4 + i * H * .1, A * .17, H * .092, mix(P.rock, P.lit, .12 + r() * .24));
    for (let i = 0; i < 6; i++) { const k = 1 - i * .125, t = i / 5; arch(g, cx, floorY - i * H * .018, A * k, A * k + H * .4 * k, mix(mix(P.deep, P.wall, .3), mix(P.haze, P.sun, .6), t ** 1.6)); arch(g, cx, floorY - i * H * .018, A * k * .97, A * k * .97 + H * .4 * k, mix(mix(P.deep, P.wall, .12), mix(P.haze, P.sun, .75), t ** 1.5)); }
    glow(g, cx, H * .72, A * .8, P.sun, .9); fill(g, ramp(g, 0, H * .8, 0, floorY, P.sun, P.pool[0]), [cx - A * .3, H * .93], [cx + A * .3, H * .93], [cx + A * .9, floorY + 4], [cx - A * .9, floorY + 4]);
    // 천장을 지나는 굵은 관
    const y = H * .13, R = H * .07; rect(g, 0, y - R, w, R * 2, ramp(g, 0, y - R, 0, y + R, mix(P.rock, P.lit, .5), P.rock, mix(P.rock, P.deep, .65))); rect(g, 0, y + R, w, H * .05, alpha(P.deep, .35));
    for (let x = H * .5; x < w; x += H * 1.05) { rect(g, x - R * .45, y - R * 1.25, R * .9, R * 2.5, ramp(g, 0, y - R, 0, y + R, mix(P.rock, P.lit, .7), P.rock, mix(P.rock, P.deep, .5))); fill(g, alpha(P.sun, .55), [x - 1, y + R * 1.25], [x + 1, y + R * 1.25], [x, y + R * 2.5]); }
    const side = Math.max(1, Math.round((w / 2 - A * 1.3) / (H * 1.5))), span = (w / 2 - A * 1.3) / side;
    for (const s of [-1, 1]) for (let i = 0; i < side; i++) { const x = cx + s * (A * 1.3 + span * (i + .56)); pipe(g, x, H * .54, H * .15, mix(P.pool[0], P.pool[1], .3), floorY + H * .03 * i); const lx = cx + s * (A * 1.3 + span * (i + .1)); glow(g, lx, H * .4, H * .42, '#ffcf70', .5); rect(g, lx - H * .03, H * .33, H * .06, H * .03, mix(P.rock, P.deep, .4)); oval(g, lx, H * .4, H * .028, H * .045, '#fff0b8'); }
    haze(g, w, H, .72, P.haze, .42);
  },
  props(g, w, h, H, u) {
    const D = h - H, big = (x, y, R, s) => { // 옆으로 누운 깨진 관
      shadow(g, x, y + R, R * 1.4); const body = ramp(g, 0, y - R, 0, y + R, mix(P.rock, P.lit, .55), P.rock, mix(P.rock, P.deep, .7)); g.fillStyle = body; g.beginPath(); g.moveTo(x - s * R * 3, y - R); g.lineTo(x, y - R); g.lineTo(x, y + R); g.lineTo(x - s * R * 3, y + R); g.fill(); rect(g, s > 0 ? x - R * .5 : x + R * .1, y - R * 1.12, R * .4, R * 2.24, mix(P.rock, P.lit, .3)); oval(g, x, y, R * .42, R, mix(P.rock, P.lit, .62)); oval(g, x + s * R * .03, y, R * .32, R * .82, mix(P.deep, P.rock, .1));
      fill(g, ramp(g, 0, y, 0, y + R * 1.5, mix(P.pool[0], P.sun, .25), alpha(P.pool[1], .8)), [x - R * .16, y + R * .46], [x + R * .2, y + R * .46], [x + s * R * .5, y + R * 1.5], [x - s * R * .1, y + R * 1.5]); oval(g, x + s * R * .3, y + R * 1.5, R * 1.3, R * .24, alpha(P.sun, .45)); };
    const keg = (x, y, R) => { shadow(g, x, y, R, R * .5); drum(g, x, y, R, R * 2, [mix(P.deep, P.rock, .5), mix('#8c7a3c', P.lit, .25), mix('#5b4d26', P.deep, .4)]); for (const k of [.35, 1.65]) { g.strokeStyle = mix(P.rock, P.lit, .35); g.lineWidth = R * .14; g.beginPath(); g.ellipse(x, y - R * k, R, R * .24, 0, 0, Math.PI); g.stroke(); } oval(g, x, y - R * 2, R, R * .24, mix(P.rock, P.deep, .3)); oval(g, x, y - R * 2, R * .82, R * .18, mix(P.pool[0], P.sun, .3)); glow(g, x, y - R * 2.1, R * 1.8, P.sun, .3); };
    big(w * .04, H + D * .2, u * .62, 1); keg(w * .985, H + D * .3, u * .62); big(w * .955, H + D * .74, u * .95, -1); keg(w * .02, H + D * .84, u * .95); keg(w * .1, H + D * .885, u * .62);
  }
};

/* ── 폐병원: 달빛 드는 병동 ── */
const windows = (w, H) => { const n = Math.max(3, Math.round(w / (H * .92)) | 1), bay = w / n; return { n, bay, mid: n >> 1, at: i => (i + .5) * bay }; };
const hospital = {
  colors: { sun: '#e9f8ff', haze: '#86b4c4', rock: '#8aa3ad', lit: '#d3edf0', wall: '#6c929d', deep: '#0f2434', floor: ['#b7d3d5', '#7296a1', '#2b4757'], red: '#d0525c' },
  lights(w, H) { const s = windows(w, H); return Array.from({ length: s.n }, (_, i) => i).filter(i => i !== s.mid).map(i => ({ x: s.at(i), a: H * .2 })); },
  mist: ['#dff2f5', .16], floor: { disc: false, pool: true, base: tiles(9, 7, (i, j, r) => { const t = r(); return (i + j) % 2 ? alpha(P.sun, .1 + t * .13) : alpha(P.deep, .16 + t * .12); }, '#1b344466') },
  back(g, w, H) {
    const s = windows(w, H), r = random(31), dado = H * .68; rect(g, 0, 0, w, H * 1.1, ramp(g, 0, 0, 0, H, mix(P.wall, P.deep, .55), P.wall, mix(P.wall, P.lit, .2)));
    for (let i = 0; i < 9; i++) { const x = r() * w, L = H * (.1 + r() * .3); fill(g, alpha(P.deep, .1), [x - H * .05, 0], [x + H * .08, 0], [x + H * .03, L], [x, L * 1.25], [x - H * .02, L * .8]); }
    // 아래 벽의 흰 타일과 붉은 띠
    const t = H * .085; for (let y = dado, j = 0; y < H * 1.1; y += t, j++) for (let x = 0; x < w; x += t) { const k = r(); rect(g, x, y, t - .9, t - .9, k < .05 ? mix(P.wall, P.deep, .5) : mix(P.rock, P.lit, .32 + k * .36)); }
    rect(g, 0, dado - H * .035, w, H * .035, mix(P.red, P.deep, .22)); rect(g, 0, dado - H * .035, w, .9, alpha(P.sun, .5));
    for (let i = 0; i < s.n; i++) {
      const x = s.at(i);
      if (i === s.mid) { // 가운데 여닫이문과 십자 표지
        const a = H * .27, top = H * .22; rect(g, x - a * 1.14, top - H * .035, a * 2.28, H, mix(P.wall, P.deep, .55)); for (const k of [-1, 1]) { rect(g, k < 0 ? x - a : x + 1, top, a - 1, H, ramp(g, x + k * a, 0, x, 0, mix(P.rock, P.deep, .25), mix(P.rock, P.lit, .45))); const px = x + k * a * .5; oval(g, px, top + H * .22, a * .26, a * .26, mix(P.rock, P.deep, .5)); oval(g, px, top + H * .22, a * .21, a * .21, '#c9f0d8'); glow(g, px, top + H * .22, a * .9, '#bff0d0', .4); rect(g, k < 0 ? x - a * .2 : x + a * .12, top + H * .4, a * .08, H * .14, mix(P.rock, P.deep, .6)); rect(g, k < 0 ? x - a : x + 1, top + H * .56, a - 1, H * .06, alpha(P.deep, .25)); }
        const c = H * .075, y = H * .1; rect(g, x - c * 1.5, y - c * 1.05, c * 3, c * 2.1, '#f3fbfb'); rect(g, x - c * .24, y - c * .78, c * .48, c * 1.56, P.red); rect(g, x - c * .78, y - c * .24, c * 1.56, c * .48, P.red); glow(g, x, y, H * .4, P.red, .28); continue;
      }
      const a = H * .23, top = H * .1, low = H * .58; rect(g, x - a * 1.16, top - a * .16, a * 2.32, low - top + a * .32, mix(P.wall, P.lit, .5)); rect(g, x - a, top, a * 2, low - top, ramp(g, 0, top, 0, low, '#2c5a7e', '#7db4cc', '#e2f4f0'));
      if (i === s.mid - 1) oval(g, x + a * .3, top + a * .55, a * .3, a * .3, '#fbfff0'), glow(g, x + a * .3, top + a * .55, a * 1.2, '#ffffff', .6);
      fill(g, alpha('#3f6f86', .7), [x - a, low], [x - a, low - H * .1], [x - a * .5, low - H * .18], [x - a * .1, low - H * .09], [x + a * .4, low - H * .15], [x + a, low - H * .06], [x + a, low]);
      const bar = mix(P.wall, P.deep, .4); rect(g, x - a * .045, top, a * .09, low - top, bar); for (const k of [.36, .7]) rect(g, x - a, top + (low - top) * k, a * 2, a * .07, bar);
      const cr = [x + a * (r() - .5), top + (low - top) * (.2 + r() * .5)]; for (let k = 0; k < 5; k++) { const q = k / 5 * TAU + r(); line(g, alpha('#ffffff', .75), .8, cr, [cr[0] + Math.cos(q) * a * .3, cr[1] + Math.sin(q) * a * .34]); }
      rect(g, x - a * 1.3, low + a * .1, a * 2.6, a * .2, mix(P.wall, P.lit, .8)); rect(g, x - a * 1.3, low + a * .3, a * 2.6, a * .1, mix(P.wall, P.deep, .5));
    }
    for (let i = 0; i <= s.n; i++) { const x = i * s.bay, p = H * .035; rect(g, x - p, 0, p * 2, H * 1.1, mix(P.wall, P.deep, .22)); rect(g, x < w / 2 ? x + p * .2 : x - p, 0, p * .8, H * 1.1, mix(P.wall, P.lit, .35)); }
    rect(g, 0, 0, w, H * .3, ramp(g, 0, 0, 0, H * .3, alpha(P.deep, .5), alpha(P.deep, 0))); haze(g, w, H, .8, P.haze, .4);
  },
  cloth(g, w, H) { // 찢어진 커튼
    const s = windows(w, H); for (let i = 0; i < s.n; i++) if (i !== s.mid) { const x = s.at(i), a = H * .23, top = H * .075, L = H * .46, k = i % 2 ? 1 : -1; for (let f = 0; f < 4; f++) { const x0 = x + k * a * (1.12 - f * .17), x1 = x0 - k * a * .19; fill(g, alpha(mix(P.rock, f % 2 ? P.sun : P.lit, .55 + f * .05), .93), [x0, top], [x1, top], [x1 + k * a * .05, top + L * (.86 + (f % 2) * .16)], [x0 + k * a * .05, top + L * (1.02 - f * .05)]); } rect(g, x - a * 1.25, top - H * .012, a * 2.5, H * .02, mix(P.rock, P.deep, .4)); }
  },
  props(g, w, h, H, u) {
    const D = h - H, steel = mix(P.rock, P.lit, .6), dark = mix(P.rock, P.deep, .5);
    const drip = (x, y, s) => { shadow(g, x, y, s * .8); line(g, dark, s * .16, [x, y], [x, y - s * 4]); line(g, steel, s * .07, [x - s * .03, y], [x - s * .03, y - s * 4]); for (const k of [-1, 0, 1]) line(g, dark, s * .14, [x, y - s * .2], [x + k * s * .75, y + s * .14]); line(g, steel, s * .12, [x - s * .55, y - s * 3.9], [x, y - s * 4.1], [x + s * .55, y - s * 3.9]); fill(g, '#e7f5f3', [x + s * .3, y - s * 3.85], [x + s * .86, y - s * 3.85], [x + s * .82, y - s * 2.7], [x + s * .58, y - s * 2.45], [x + s * .34, y - s * 2.7]); fill(g, P.red, [x + s * .33, y - s * 3.2], [x + s * .84, y - s * 3.2], [x + s * .81, y - s * 2.72], [x + s * .58, y - s * 2.48], [x + s * .35, y - s * 2.72]); line(g, alpha(P.red, .8), s * .06, [x + s * .58, y - s * 2.46], [x + s * .5, y - s * 1.6], [x + s * .1, y - s * 1.1]); };
    const bed = (x, y, s, f) => { shadow(g, x, y + s * .3, s * 2, 0); const q = (a, b) => [x + f * a * s, y + b * s]; for (const a of [-1.9, 1.8]) line(g, dark, s * .13, q(a, .35), q(a, a < 0 ? -1.9 : -1.2)); line(g, steel, s * .11, q(-1.9, -1.9), q(-1.35, -2.2), q(-1.35, -.9)); line(g, steel, s * .11, q(1.8, -1.2), q(2.2, -1.45), q(2.2, -.4)); fill(g, dark, q(-1.9, -.55), q(1.8, -.55), q(1.8, -.3), q(-1.9, -.3)); fill(g, mix(P.lit, P.sun, .4), q(-1.85, -.95), q(-1.3, -1.35), q(2.2, -1.35), q(1.8, -.95)); fill(g, mix(P.rock, P.lit, .4), q(-1.85, -.95), q(1.8, -.95), q(1.8, -.5), q(-1.85, -.5)); fill(g, '#f6fdfb', q(-1.7, -1.1), q(-1.2, -1.5), q(-.4, -1.5), q(-.75, -1.05)); fill(g, mix(P.red, P.rock, .35), q(.1, -.95), q(.6, -1.35), q(2.2, -1.35), q(1.85, -.35), q(1, -.15), q(.5, -.42)); };
    const locker = (x, y, s, f) => { shadow(g, x, y, s); rect(g, x - s, y - s * 3.2, s * 2, s * 3.2, ramp(g, x - f * s, 0, x + f * s, 0, mix(P.rock, P.deep, .45), mix(P.rock, P.lit, .5))); fill(g, mix(P.rock, P.lit, .8), [x - s, y - s * 3.2], [x - s * .8, y - s * 3.45], [x + s * .8, y - s * 3.45], [x + s, y - s * 3.2]); line(g, alpha(P.deep, .6), 1.2, [x, y - s * 3.1], [x, y - s * .1]); for (const k of [-.5, .5]) { for (let i = 0; i < 3; i++) line(g, alpha(P.deep, .5), 1, [x + (k - .22) * s, y - s * (2.8 - i * .16)], [x + (k + .22) * s, y - s * (2.8 - i * .16)]); } rect(g, x + s * .12, y - s * 1.8, s * .12, s * .4, P.sun); };
    locker(w * .015, H + D * .2, u * .62, 1); drip(w * .965, H + D * .24, u * .6); bed(w * .02, H + D * .84, u * .95, 1); drip(w * .175, H + D * .8, u * .62); locker(w * .99, H + D * .8, u * 1.05, -1);
  }
};

/* ── 도살장: 화덕 불빛의 벽돌 창고 ── */
const slaughter = {
  colors: { sun: '#ffd48a', haze: '#a34a3a', rock: '#7c5450', lit: '#f39a62', wall: '#713a3a', deep: '#1a0a10', floor: ['#b5785a', '#69403c', '#26141a'], steel: '#8f8a94' },
  lights: (w, H) => [{ x: w / 2, a: H * .5 }], mist: ['#ff9a5c', .16],
  floor: { disc: false, pool: true, base(g, pt, D) { tiles(8, 5, (i, j, r) => { const t = r(); return t > .5 ? alpha(P.lit, (t - .5) * .3) : alpha(P.deep, .1 + (.5 - t) * .5); }, '#1a0a1077')(g, pt, D);
    // 가운데 배수구
    const [x, y] = pt(0, .5), R = Math.abs(pt(.2, .5)[0] - x); oval(g, x, y + R * .03, R * 1.14, R * .4, alpha(P.deep, .5)); oval(g, x, y, R * 1.1, R * .38, mix(P.steel, P.deep, .45)); oval(g, x, y, R, R * .33, mix(P.deep, P.steel, .16)); g.save(); g.beginPath(); g.ellipse(x, y, R, R * .33, 0, 0, TAU); g.clip(); for (let i = -6; i <= 6; i++) { line(g, mix(P.steel, P.deep, .3), R * .05, [x + i * R * .16, y - R], [x + i * R * .16, y + R]); line(g, alpha(P.sun, .4), .8, [x + i * R * .16 - R * .022, y - R], [x + i * R * .16 - R * .022, y + R]); } line(g, mix(P.steel, P.deep, .2), R * .05, [x - R, y], [x + R, y]); g.restore(); } },
  back(g, w, H) {
    const cx = w / 2, r = random(43), low = H * 1.06, A = H * .36; bricks(g, 0, w, 0, H * 1.1, H * .07, P.wall, 23); glow(g, cx, H * .72, H * 2.1, P.lit, .55); rect(g, 0, 0, w, H * .42, ramp(g, 0, 0, 0, H * .42, alpha(P.deep, .82), alpha(P.deep, 0)));
    // 화덕: 쇠 테두리, 불길, 굴뚝
    rect(g, cx - A * .5, 0, A, H * .4, ramp(g, cx - A * .5, 0, cx + A * .5, 0, mix(P.steel, P.deep, .75), mix(P.steel, P.deep, .3), mix(P.steel, P.deep, .75))); for (const y of [.1, .26]) rect(g, cx - A * .56, H * y, A * 1.12, H * .03, mix(P.steel, P.lit, .3)); arch(g, cx, low, A * 1.42, A * 1.42 + H * .26, mix(P.wall, P.deep, .6)); const N = 13; for (let i = 0; i < N; i++) { const a0 = Math.PI + i / N * Math.PI, a1 = a0 + Math.PI / N * .92, y = low - H * .26, p = (a, k) => [cx + Math.cos(a) * A * k, y + Math.sin(a) * A * k]; fill(g, mix(P.rock, P.lit, .2 + r() * .35), p(a0, 1.08), p(a0, 1.38), p(a1, 1.38), p(a1, 1.08)); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) rect(g, s < 0 ? cx - A * 1.38 : cx + A * 1.08, low - H * .26 + i * H * .088, A * .3, H * .08, mix(P.rock, P.lit, .16 + r() * .3));
    arch(g, cx, low, A * 1.05, A * 1.05 + H * .26, P.deep); arch(g, cx, low, A * .97, A * .97 + H * .26, ramp(g, 0, low - A - H * .26, 0, low, '#5a1514', '#c8401f', '#ff9a3c', '#ffe08a'));
    for (const [k, color] of [[1, '#ff7a2c'], [.74, '#ffb347'], [.46, '#fff0b0']]) { g.fillStyle = color; g.beginPath(); g.moveTo(cx - A * .9 * k, low); const n = 7; for (let i = 0; i < n; i++) { const x0 = cx - A * .9 * k + (i + .5) / n * A * 1.8 * k, x1 = cx - A * .9 * k + (i + 1) / n * A * 1.8 * k, tall = A * k * (1.15 - Math.abs(i - 3) * .16 + (i % 2 ? -.3 : .12)); g.quadraticCurveTo(x0 - A * .1, low - tall * .5, x0, low - tall); g.quadraticCurveTo(x0 + A * .06, low - tall * .5, x1, low - tall * .28); } g.lineTo(cx + A * .9 * k, low); g.fill(); }
    glow(g, cx, H * .78, H * .95, '#ff9a3c', .5); for (let i = -3; i <= 3; i++) rect(g, cx + i * A * .27 - A * .025, low - H * .2, A * .05, H * .2, P.deep); rect(g, cx - A * .95, low - H * .2, A * 1.9, A * .06, P.deep);
    // 옆 벽: 쇠문과 칼걸이
    const side = Math.max(1, Math.round((w / 2 - A * 1.6) / (H * 1.25))), span = (w / 2 - A * 1.6) / side;
    for (const s of [-1, 1]) for (let i = 0; i < side; i++) { const x = cx + s * (A * 1.6 + span * (i + .5)), t = s > 0 ? 0 : 1;
      if ((i + (s > 0)) % 2) { const a = H * .24, top = H * .34; rect(g, x - a * 1.1, top - H * .03, a * 2.2, H, mix(P.wall, P.deep, .7)); rect(g, x - a, top, a * 2, H, ramp(g, x + s * a, 0, x - s * a, 0, mix(P.steel, P.deep, .72), mix(P.steel, P.lit, .28))); for (let k = 0; k < 3; k++) rect(g, x - a, top + H * (.06 + k * .22), a * 2, H * .035, mix(P.steel, P.deep, .5)); for (let k = 0; k < 6; k++) oval(g, x - a * .84 + (k % 2) * a * 1.68, top + H * (.078 + (k >> 1) * .22), H * .01, H * .01, mix(P.steel, P.sun, .5)); g.strokeStyle = mix(P.steel, P.lit, .55); g.lineWidth = H * .02; g.beginPath(); g.arc(x - s * a * .5, top + H * .4, H * .045, 0, TAU); g.stroke(); }
      else { const y = H * .4; rect(g, x - H * .42, y, H * .84, H * .05, mix('#7a4a2c', P.deep, .25)); rect(g, x - H * .42, y, H * .84, 1.1, alpha(P.lit, .6)); for (let k = 0; k < 4; k++) { const X = x + H * (-.3 + k * .2), L = H * (.2 + (k % 2) * .07), b = H * (k % 2 ? .075 : .04); rect(g, X - H * .012, y + H * .05, H * .024, H * .09, '#3b2018'); fill(g, mix(P.steel, P.deep, .2), [X - b * .3, y + H * .13], [X + b * .9, y + H * .13], [X + b * .9, y + H * .13 + L * .8], [X + b * .2, y + H * .13 + L], [X - b * .3, y + H * .13 + L]); fill(g, mix(P.steel, P.sun, .65), t ? [X + b * .55, y + H * .13] : [X - b * .3, y + H * .13], t ? [X + b * .9, y + H * .13] : [X, y + H * .13], t ? [X + b * .9, y + H * .13 + L * .8] : [X, y + H * .13 + L], t ? [X + b * .55, y + H * .13 + L * .9] : [X - b * .3, y + H * .13 + L]); } } }
    haze(g, w, H, .76, P.lit, .28);
  },
  cloth(g, w, H) { // 천장 레일에 걸린 사슬과 갈고리, 고기
    const y = H * .075, n = Math.max(4, Math.round(w / (H * .62))), bay = w / n; rect(g, 0, y - H * .03, w, H * .06, ramp(g, 0, y - H * .03, 0, y + H * .03, mix(P.steel, P.lit, .5), mix(P.steel, P.deep, .7))); rect(g, 0, y + H * .03, w, H * .014, alpha(P.deep, .6));
    for (let i = 0; i < n; i++) { const x = (i + .5) * bay; if (Math.abs(x - w / 2) < H * .3) continue; const L = H * (.16 + (i * 7 % 5) * .035), low = y + L, s = x < w / 2 ? 1 : -1; for (let k = y + H * .03; k < low; k += H * .036) { g.strokeStyle = mix(P.steel, P.deep, .25); g.lineWidth = H * .011; g.beginPath(); g.ellipse(x, k + H * .016, H * .01, H * .021, 0, 0, TAU); g.stroke(); }
      if (i % 2) { g.strokeStyle = mix(P.steel, P.sun, .35); g.lineWidth = H * .02; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, low); g.lineTo(x, low + H * .05); g.arc(x + H * .035, low + H * .06, H * .036, Math.PI, .3, true); g.stroke(); }
      else { const m = H * .085; g.fillStyle = ramp(g, x - s * m, 0, x + s * m, 0, '#6d2329', '#c25a4c', '#f0a07a'); g.beginPath(); g.moveTo(x - m * .2, low); g.quadraticCurveTo(x - m * 1.5, low + m * 2, x - m * .7, low + m * 3.3); g.quadraticCurveTo(x, low + m * 4, x + m * .75, low + m * 3.2); g.quadraticCurveTo(x + m * 1.4, low + m * 1.9, x + m * .2, low); g.fill(); g.strokeStyle = alpha('#ffe0c0', .55); g.lineWidth = m * .14; for (const k of [1.5, 2.1, 2.7]) { g.beginPath(); g.moveTo(x - m * .62, low + m * k); g.quadraticCurveTo(x, low + m * (k + .3), x + m * .5, low + m * (k - .1)); g.stroke(); } } }
  },
  props(g, w, h, H, u) {
    const D = h - H, block = (x, y, s, f) => { shadow(g, x, y, s * 1.1); drum(g, x, y, s, s * 1.5, [mix('#4a2a1e', P.deep, .3), '#a96e44', mix('#5d3524', P.deep, .2)]); oval(g, x, y - s * 1.5, s, s * .3, '#d9a06a'); for (const k of [.72, .42]) { g.strokeStyle = alpha('#8a5230', .8); g.lineWidth = 1; g.beginPath(); g.ellipse(x, y - s * 1.5, s * k, s * .3 * k, 0, 0, TAU); g.stroke(); } const X = x + f * s * .1, Y = y - s * 1.52; fill(g, mix(P.steel, P.deep, .1), [X, Y], [X - f * s * .95, Y - s * .5], [X - f * s * .72, Y - s * 1.12], [X + f * s * .2, Y - s * .62]); fill(g, mix(P.steel, P.sun, .75), [X, Y], [X - f * s * .95, Y - s * .5], [X - f * s * .9, Y - s * .63], [X + f * s * .06, Y - s * .16]); line(g, '#3b2018', s * .17, [X + f * s * .14, Y - s * .5], [X + f * s * .8, Y - s * .86]); };
    const crate = (x, y, s, f) => { shadow(g, x, y, s * 1.1); rect(g, x - s, y - s * 1.7, s * 2, s * 1.7, ramp(g, x - f * s, 0, x + f * s, 0, '#3c2119', '#92593a')); fill(g, '#c98a56', [x - s, y - s * 1.7], [x - s * .75, y - s * 2.05], [x + s * .75, y - s * 2.05], [x + s, y - s * 1.7]); for (const k of [.1, .66, 1.22]) { rect(g, x - s, y - s * (k + .36), s * 2, s * .06, alpha(P.deep, .5)); } line(g, '#6d3f28', s * .24, [x - s * .82, y - s * .16], [x + s * .82, y - s * 1.54]); for (const k of [-1, 1]) rect(g, x + k * s * .88 - s * .12, y - s * 1.7, s * .24, s * 1.7, alpha('#b9784a', .8)); };
    crate(w * .02, H + D * .22, u * .7, 1); block(w * .985, H + D * .26, u * .62, -1); block(w * .035, H + D * .84, u * 1.05, 1); crate(w * .985, H + D * .82, u * 1.1, -1);
  }
};

/* ── 연구소: 배양관이 늘어선 실험실 ── */
const tanks = (w, H) => { const n = Math.max(4, Math.round(w / (H * .78)) & ~1), bay = w / (n + 1.3); return Array.from({ length: n }, (_, i) => ({ x: w / 2 + ((i - (n - 1) / 2) + (i < n / 2 ? -.65 : .65)) * bay, a: Math.min(H * .19, bay * .34), i })); };
const lab = {
  colors: { sun: '#dcf8ff', haze: '#6f62c4', rock: '#6a69a4', lit: '#b9a6ff', wall: '#454382', deep: '#0e0b2a', floor: ['#8d8ad6', '#4d4a90', '#1b1845'], cyan: '#6ff0f2', violet: '#c07bff' },
  lights: (w, H) => tanks(w, H), mist: ['#a99cff', .2], floor: { base: tiles(8, 6, (i, j, r) => { const t = r(); return t > .5 ? alpha(P.lit, (t - .5) * .2) : alpha(P.deep, (.5 - t) * .5); }, '#0e0b2a66') },
  back(g, w, H) {
    const cx = w / 2, r = random(71), low = H * 1.04; rect(g, 0, 0, w, H * 1.1, ramp(g, 0, 0, 0, H, mix(P.wall, P.deep, .72), P.wall));
    const pw = H * .46; for (let x = cx % pw - pw; x < w; x += pw) for (const [y0, y1] of [[.16, .5], [.53, .98]]) { const t = r(); rect(g, x + 1, H * y0, pw - 2, H * (y1 - y0), t > .5 ? alpha(P.lit, (t - .5) * .2) : alpha(P.deep, (.5 - t) * .5)); rect(g, x + 1, H * y0, pw - 2, 1, alpha(P.lit, .35)); }
    // 가운데 고리 문
    const R = H * .4, y = H * .56; glow(g, cx, y, H * 1.4, P.violet, .6); for (const [k, color] of [[1.16, mix(P.rock, P.deep, .5)], [1.08, mix(P.rock, P.lit, .5)], [.98, mix(P.rock, P.deep, .55)], [.86, P.deep]]) oval(g, cx, y, R * k, R * k, color); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; line(g, i % 4 ? mix(P.rock, P.lit, .2) : P.cyan, R * .05, [cx + Math.cos(a) * R * .92, y + Math.sin(a) * R * .92], [cx + Math.cos(a) * R * 1.04, y + Math.sin(a) * R * 1.04]); }
    const core = g.createRadialGradient(cx, y, 0, cx, y, R * .84); core.addColorStop(0, '#ffffff'); core.addColorStop(.3, '#c9f6ff'); core.addColorStop(.66, P.violet); core.addColorStop(1, '#3a1f7a'); oval(g, cx, y, R * .82, R * .82, core); for (let i = 0; i < 5; i++) { g.strokeStyle = alpha('#ffffff', .4); g.lineWidth = R * .035; g.beginPath(); for (let k = 0; k <= 20; k++) { const a = i / 5 * TAU + k * .13, q = R * (.12 + k * .034); g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, y + Math.sin(a) * q); } g.stroke(); }
    // 천장 전선
    for (let i = 0; i < Math.round(w / H * 4); i++) { const x0 = r() * w, x1 = x0 + (r() - .5) * H * 1.6, sag = H * (.12 + r() * .16); g.strokeStyle = i % 4 ? mix(P.deep, P.rock, .3) : mix(P.violet, P.deep, .35); g.lineWidth = H * (.012 + r() * .014); g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo((x0 + x1) / 2, sag * 1.7, x1, 0); g.stroke(); }
    rect(g, 0, 0, w, H * .1, ramp(g, 0, 0, 0, H * .1, P.deep, mix(P.wall, P.deep, .5))); rect(g, 0, H * .1, w, H * .012, alpha(P.cyan, .75));
    for (const { x, a, i } of tanks(w, H)) {
      const c = i % 3 === 1 ? P.violet : P.cyan, top = H * .2, base = low - H * .1, metal = [mix(P.rock, P.deep, .55), mix(P.rock, P.lit, .7), mix(P.rock, P.deep, .4)]; glow(g, x, H * .6, a * 3.4, c, .5);
      rect(g, x - a, top, a * 2, base - top, ramp(g, 0, top, 0, base, mix(c, P.deep, .45), mix(c, P.deep, .15), mix(c, '#ffffff', .35)));
      // 떠 있는 그림자
      g.fillStyle = alpha(P.deep, .62); const bx = x + a * .05, by = H * .56, s = a * .44; g.beginPath(); g.ellipse(bx, by - s * 1.1, s * .62, s * .68, 0, 0, TAU); g.ellipse(bx, by + s * .5, s * .56, s * 1.1, 0, 0, TAU); g.fill(); for (const k of [-1, 1]) { line(g, alpha(P.deep, .62), s * .32, [bx + k * s * .4, by], [bx + k * s * 1.05, by + s * (.5 + (i % 2) * .5)]); line(g, alpha(P.deep, .62), s * .34, [bx + k * s * .25, by + s * 1.3], [bx + k * s * .42, by + s * 2.4]); }
      for (let k = 0; k < 7; k++) oval(g, x + (r() - .5) * a * 1.6, top + r() * (base - top), a * .05 * (1 + r()), a * .05 * (1 + r()), alpha('#ffffff', .75)); rect(g, x - a * .84, top, a * .2, base - top, alpha('#ffffff', .4)); rect(g, x + a * .74, top, a * .1, base - top, alpha('#ffffff', .22));
      for (const [y0, tall] of [[top - H * .06, H * .08], [base - H * .015, H * .13]]) { rect(g, x - a * 1.18, y0, a * 2.36, tall, ramp(g, x - a * 1.18, 0, x + a * 1.18, 0, ...metal)); rect(g, x - a * 1.18, y0, a * 2.36, 1.1, alpha('#ffffff', .5)); } rect(g, x - a * .5, base + H * .045, a, H * .02, c); rect(g, x - a * .16, 0, a * .32, top - H * .06, ramp(g, x - a * .16, 0, x + a * .16, 0, ...metal));
    }
    haze(g, w, H, .8, P.haze, .45);
  },
  after(g, w, h, H) { // 돌판 이음매를 따라 도는 빛
    const D = h - H, cx = w / 2, RU = Math.max(.8, 330 / w), at = (k, a) => { const v = .5 + Math.sin(a) * .4 * k; return [cx + Math.cos(a) * RU * k * w * (.5 + v * .5), H + D * v ** 1.18]; };
    for (const [k, c] of [[.93, P.cyan], [.44, P.violet]]) for (const [width, a] of [[7, .14], [3.4, .3], [1.2, .95]]) { g.strokeStyle = alpha(c, a); g.lineWidth = width; g.beginPath(); for (let i = 0; i <= 180; i++) g[i ? 'lineTo' : 'moveTo'](...at(k, i / 180 * TAU)); g.stroke(); }
  },
  props(g, w, h, H, u) {
    const D = h - H, desk = (x, y, s, f, c) => { shadow(g, x, y, s * 1.3); const q = (a, b) => [x + f * a * s, y - b * s]; fill(g, mix(P.rock, P.deep, .55), q(-1.2, 0), q(1, 0), q(1, 1.2), q(-1.2, 1.2)); fill(g, mix(P.rock, P.lit, .2), q(1, 0), q(1.35, .25), q(1.35, 1.3), q(1, 1.2)); fill(g, mix(P.rock, P.lit, .55), q(-1.2, 1.2), q(1, 1.2), q(1.35, 1.35), q(-1.2, 1.7)); for (let i = 0; i < 4; i++) fill(g, i % 2 ? c : P.violet, q(-.9 + i * .42, 1.32), q(-.66 + i * .42, 1.32), q(-.62 + i * .42, 1.42), q(-.9 + i * .42, 1.44)); fill(g, mix(P.rock, P.deep, .6), q(-1.15, 1.65), q(.75, 1.62), q(.95, 3), q(-1.1, 3.1)); fill(g, mix(c, P.deep, .55), q(-1, 1.8), q(.65, 1.77), q(.8, 2.86), q(-.95, 2.94)); line(g, c, s * .07, q(-.85, 2.2), q(-.45, 2.25), q(-.25, 2.65), q(0, 2.0), q(.2, 2.3), q(.6, 2.28)); glow(g, x, y - s * 2.3, s * 2.4, c, .35); };
    const canister = (x, y, s, c) => { shadow(g, x, y, s); glow(g, x, y - s * 1.4, s * 2.6, c, .5); drum(g, x, y, s, s * 2.6, [mix(c, P.deep, .55), mix(c, '#ffffff', .4), mix(c, P.deep, .35)]); rect(g, x - s * .7, y - s * 2.4, s * .2, s * 2.1, alpha('#ffffff', .45)); for (const [k, t] of [[0, .5], [2.5, .4]]) drum(g, x, y - s * k, s * 1.12, s * t, [mix(P.rock, P.deep, .55), mix(P.rock, P.lit, .6), mix(P.rock, P.deep, .4)]); oval(g, x, y - s * 2.9, s * 1.12, s * .27, mix(P.rock, P.lit, .7)); };
    canister(w * .02, H + D * .22, u * .55, P.violet); desk(w * .985, H + D * .26, u * .62, -1, P.cyan); desk(w * .02, H + D * .83, u * 1.05, 1, P.cyan); canister(w * .98, H + D * .8, u * .95, P.violet); canister(w * .9, H + D * .86, u * .6, P.cyan);
  }
};

/* ── 산호 바다: 물에 잠긴 옛 경기장 ── */
/** 가지 산호. tones = [그늘, 몸, 빛] */
function coral(g, x, y, s, tones, seed, arms = 5) {
  const r = random(seed), runs = [];
  const grow = (x0, y0, a, L, t, depth) => { const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L, bend = (r() - .5) * L * .4; runs.push([t, x0, y0, (x0 + x1) / 2 - Math.sin(a) * bend, (y0 + y1) / 2 + Math.cos(a) * bend, x1, y1]); if (depth) for (const k of [-1, 1]) if (depth > 1 || r() < .8) grow(x1, y1, a + k * (.32 + r() * .32), L * (.62 + r() * .16), t * .74, depth - 1); };
  for (let i = 0; i < arms; i++) { const t = i / (arms - 1) * 2 - 1; grow(x + t * s * .1, y, -Math.PI / 2 + t * .9, s * (.42 - Math.abs(t) * .1), s * .13, 2); }
  g.lineCap = 'round';
  for (const [color, width, dx] of [[tones[0], 1.32, 0], [tones[1], 1, 0], [tones[2], .34, -.2]]) for (const [t, a, b, c, d, e, f] of runs) { g.strokeStyle = color; g.lineWidth = Math.max(.6, t * width + (width > 1 ? s * .012 : 0)); g.beginPath(); g.moveTo(a + dx * t, b); g.quadraticCurveTo(c + dx * t, d, e + dx * t, f); g.stroke(); }
}
/** 부채 산호 */
function seaFan(g, x, y, s, tones, lean = 0) {
  g.save(); g.translate(x, y); g.rotate(lean); const at = (t, q) => { const a = -Math.PI / 2 + t * 1.15, k = s * q * (.94 + .06 * Math.sin(t * 15)); return [Math.cos(a) * k, Math.sin(a) * k]; }, ts = Array.from({ length: 15 }, (_, i) => i / 7 - 1);
  fill(g, alpha(tones[0], .68), [0, 0], ...ts.map(t => at(t, 1))); g.lineCap = 'round';
  for (let k = 3; k < 9; k++) line(g, tones[1], s * .022, ...ts.map(t => at(t, k / 8.6)));
  for (const [color, t, dx] of [[tones[1], .05, 0], [tones[2], .018, -.012]]) for (let i = 0; i < 15; i += 2) line(g, color, s * t, [dx * s, 0], at(ts[i] * .7, .5), at(ts[i], 1));
  line(g, tones[0], s * .1, [0, s * .05], [0, -s * .1]); g.restore();
}
/** 다시마 한 줄기. 양옆으로 긴 잎이 엇갈린다 */
function weed(g, x, y, tall, k, dark, light, seed) {
  const r = random(seed), ph = r() * 6, at = t => [x + Math.sin(t * 5 + ph) * tall * .05 * (1 + t), y - tall * t], n = Math.max(6, Math.round(tall / (12 * k)));
  line(g, dark, 3 * k, ...Array.from({ length: n + 1 }, (_, i) => at(i / n)));
  for (let i = 1; i <= n; i++) { const [a, b] = at(i / n), side = i % 2 ? 1 : -1, L = (30 - i / n * 12) * k * (.85 + r() * .3), q = -Math.PI / 2 + side * (.7 + r() * .3), c = Math.cos(q) * L, s = Math.sin(q) * L; g.fillStyle = side > 0 ? dark : light; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + c * .45 - s * .32, b + s * .45 + c * .32, a + c, b + s); g.quadraticCurveTo(a + c * .45 + s * .32, b + s * .45 - c * .32, a, b); g.fill(); }
}
const boulder = (g, x, y, s, body) => { shadow(g, x, y, s * 1.1); fill(g, mix(body, P.deep, .5), [x - s, y], [x - s * .9, y - s * .7], [x - s * .3, y - s * 1.15], [x + s * .5, y - s], [x + s, y - s * .35], [x + s * 1.02, y + s * .1]); fill(g, mix(body, P.lit, .3), [x - s * .9, y - s * .7], [x - s * .3, y - s * 1.15], [x + s * .5, y - s], [x + s * .1, y - s * .62], [x - s * .4, y - s * .42]); fill(g, mix(body, P.deep, .16), [x - s, y], [x - s * .9, y - s * .7], [x - s * .4, y - s * .42], [x - s * .2, y + s * .05]); };
const CORALS = { pink: ['#8e2f5a', '#e96a8c', '#ffb9c6'], orange: ['#99432f', '#f08d56', '#ffd2a0'], violet: ['#4a3790', '#8f72dc', '#d2c0ff'], gold: ['#94661f', '#e9b64c', '#ffe7a6'] };
const sea = {
  colors: { sun: '#efffe6', haze: '#4aa9ae', rock: '#4b7a93', lit: '#a8ead6', wall: '#2f6480', deep: '#08263f', floor: ['#a9cfae', '#4f8f95', '#184963'], moss: ['#2c6f68', '#56a886', '#8fd6a6', '#1b5253'] },
  lights: w => [.24, .5, .76].map(t => ({ x: w * t, a: w * .05 })), mist: ['#c5f4e6', .24], floor: { moss: true }, grass: false,
  back(g, w, H) {
    const cx = w / 2, r = random(29);
    rect(g, 0, 0, w, H * 1.1, ramp(g, 0, 0, 0, H, '#8fdccb', '#48aab2', '#2d8a9c', '#4fa9a9')); glow(g, cx, -H * .1, H * 1.5, P.sun, .8, .8);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = H * r() * .16, L = H * (.08 + r() * .3); g.fillStyle = alpha('#ffffff', .16 + r() * .3); g.beginPath(); g.ellipse(x, y, L, H * .006 + y * .02, 0, 0, TAU); g.fill(); }
    // 수면에서 내리는 빛줄기
    for (const [t, a, o] of [[-.62, .05, .3], [-.3, .09, .36], [.02, .12, .44], [.36, .07, .34], [.7, .06, .28]]) { const x = cx + t * w * .34, lean = t * w * .3; fill(g, ramp(g, 0, 0, 0, H, alpha(P.sun, o), alpha(P.sun, 0)), [x - a * H, -2], [x + a * H, -2], [x + lean + a * H * 2.6, H], [x + lean - a * H * 2.2, H]); }
    // 먼 바위섬과 물고기 떼
    for (const [t, tall, a] of [[.05, .62, .16], [.17, .42, .1], [.86, .5, .13], [.97, .7, .17]]) { const x = w * t, c = mix(P.rock, P.haze, .62); fill(g, c, [x - a * H, H * 1.05], [x - a * H * .7, H * (1 - tall * .7)], [x - a * H * .3, H * (1 - tall)], [x + a * H * .34, H * (1 - tall * .96)], [x + a * H * .72, H * (1 - tall * .6)], [x + a * H, H * 1.05]); }
    // 물에 잠긴 원형 회랑: 가운데는 무너져 빛이 든다
    const bay = H * .3, n = Math.ceil(w / bay / 2) + 1, up = footing(w, H), y0 = H * .4, face = mix(P.wall, P.haze, .34), side = mix(P.wall, P.deep, .16);
    for (const k of [-1, 1]) for (let i = 0; i < n; i++) {
      const x = cx + k * (H * .42 + (i + .5) * bay), whole = i > 0, top = whole ? y0 - i * H * .012 : H * .56, foot = up(x) + 2, a = bay * .5, open = a * .62;
      const c = mix(face, P.deep, Math.min(.3, i * .06)), light = mix(c, P.lit, .5);
      g.fillStyle = c; g.beginPath(); g.moveTo(x - a, foot); g.lineTo(x - a, top); if (whole) g.lineTo(x + a, top); else { g.lineTo(x - a + a * .5 * (k > 0 ? 1 : 1), top + H * .02); g.lineTo(x, top - H * .05); g.lineTo(x + a * .4, top + H * .05); g.lineTo(x + a, top - H * .02); } g.lineTo(x + a, foot); if (whole) { g.lineTo(x + open, foot); g.lineTo(x + open, top + a * 1.05); g.ellipse(x, top + a * 1.05, open, open, 0, 0, Math.PI, true); g.lineTo(x - open, foot); } g.closePath(); g.fill();
      if (whole) { rect(g, x - k * open - (k > 0 ? 0 : a * .13), top + a * 1.05, a * .13, foot - top - a * 1.05, light); g.strokeStyle = light; g.lineWidth = Math.max(1, H * .012); g.beginPath(); g.ellipse(x, top + a * 1.05, open + H * .008, open + H * .008, 0, Math.PI, TAU); g.stroke(); fill(g, light, [x - a * 1.02, top - H * .03], [x + a * 1.02, top - H * .03], [x + a * 1.02, top + H * .008], [x - a * 1.02, top + H * .008]); rect(g, x - a * 1.02, top + H * .008, a * 2.04, H * .022, side); for (let q = 0; q < 3; q++) rect(g, x - a + q * a * .72, top - H * .03 - H * .012, a * .3, H * .014, mix(c, P.moss[1], .6)); }
      else for (let q = 0; q < 3; q++) rect(g, x - a * .8 + q * a * .5, top + H * (.12 + q * .07), a * .5, H * .012, alpha(P.lit, .3));
    }
    haze(g, w, H, .55, P.haze, .6);
    for (const [t, tall, k, seed] of [[.03, .74, .9, 3], [.1, .5, .75, 8], [.3, .3, .5, 12], [.69, .32, .5, 15], [.9, .56, .78, 21], [.975, .8, .95, 27]]) weed(g, w * t, H * 1.05, H * tall, k * H / 116, mix('#1f6a66', P.deep, .24), mix('#4fae8c', P.haze, .16), seed);
    for (const [t, s, c, seed] of [[.2, .17, 'pink', 4], [.37, .1, 'gold', 9], [.63, .1, 'violet', 6], [.8, .18, 'orange', 13]]) coral(g, w * t, up(w * t) + 1, H * s * 1.5, CORALS[c].map(v => mix(v, P.haze, .22)), seed);
  },
  near(g, w, H) { // 헤엄쳐 가는 물고기 떼
    const r = random(71); for (let i = 0; i < 9; i++) { const x = w * (.36 + r() * .3), y = H * (.2 + r() * .3), s = H * (.022 + r() * .014), c = alpha('#1d6f86', .8); g.fillStyle = c; g.beginPath(); g.moveTo(x + s, y); g.quadraticCurveTo(x + s * .2, y - s * .6, x - s * .6, y); g.lineTo(x - s * 1.1, y - s * .42); g.lineTo(x - s * 1.1, y + s * .42); g.lineTo(x - s * .6, y); g.quadraticCurveTo(x + s * .2, y + s * .6, x + s, y); g.fill(); }
  },
  after(g, w, h, H) { // 바닥에 일렁이는 물그물
    const D = h - H, r = random(83); g.lineCap = 'round';
    for (let i = 0; i < 34; i++) { const v = r() ** .8, u = (r() * 2 - 1) * .9, x = w / 2 + u * w * (.5 + v * .5), y = H + D * v ** 1.18, L = (12 + r() * 26) * (.4 + v); g.strokeStyle = alpha(P.sun, .1 + r() * .16); g.lineWidth = .8 + v * 1.7; g.beginPath(); g.moveTo(x - L, y); g.quadraticCurveTo(x - L * .4, y - L * .22, x, y - L * .02); g.quadraticCurveTo(x + L * .4, y + L * .2, x + L, y - L * .06); g.stroke(); }
  },
  props(g, w, h, H, u) {
    const D = h - H;
    boulder(g, w * .015, H + D * .24, u * .8, P.rock); coral(g, w * .035, H + D * .2, u * 1.9, CORALS.violet, 31); seaFan(g, w * .985, H + D * .25, u * 1.7, CORALS.pink, -.14); boulder(g, w * .99, H + D * .28, u * .7, P.rock);
    boulder(g, w * .01, H + D * .86, u * 1.5, P.rock); coral(g, w * .06, H + D * .82, u * 2.7, CORALS.pink, 37); seaFan(g, w * -.01, H + D * .8, u * 2.5, CORALS.orange, .2);
    boulder(g, w * .99, H + D * .88, u * 1.45, P.rock); coral(g, w * .965, H + D * .84, u * 2.8, CORALS.gold, 43); coral(g, w * .9, H + D * .93, u * 1.5, CORALS.violet, 47);
    // 모래에 묻힌 항아리
    const x = w * .12, y = H + D * .95, s = u * .62; shadow(g, x, y, s); g.save(); g.translate(x, y); g.rotate(-1.05); g.fillStyle = ramp(g, 0, -s, 0, s, '#e0a87a', '#a8623f', '#5a3138'); g.beginPath(); g.moveTo(-s * 1.1, -s * .3); g.bezierCurveTo(-s * .6, -s * 1.05, s * .7, -s * .95, s * 1.1, -s * .36); g.lineTo(s * 1.5, -s * .5); g.lineTo(s * 1.5, s * .5); g.lineTo(s * 1.1, s * .36); g.bezierCurveTo(s * .7, s * .95, -s * .6, s * 1.05, -s * 1.1, s * .3); g.fill(); oval(g, s * 1.5, 0, s * .17, s * .52, '#3a2230'); line(g, alpha('#ffe0b8', .6), s * .08, [-s * .3, -s * .7], [-s * .3, s * .7]); g.restore();
  },
  cloth(g, w, H) { for (const [t, tall, k, seed] of [[-.005, 1, 1.25, 51], [.055, .72, 1, 55], [.95, .7, 1, 57], [1.005, 1.02, 1.25, 61]]) weed(g, w * t, H, H * tall, k * H / 116, '#0f4a55', '#2f8c78', seed); }
};

/* ── 잿불 화산: 돌기둥이 둘러싼 식은 분화구 ── */
/** 육각 돌기둥. 빛은 화면 한가운데에서 온다 */
function basalt(g, x, foot, a, tall, body, cx) {
  const s = x < cx ? 1 : -1, k = a * .42, y = foot - tall, q = (u, v) => [x + s * u * a, v];
  fill(g, mix(body, P.deep, .55), q(-1, y), q(-.5, y + k), q(-.5, foot + k), q(-1, foot)); fill(g, mix(body, P.deep, .25), q(-.5, y + k), q(.5, y + k), q(.5, foot + k), q(-.5, foot + k)); fill(g, mix(body, P.lit, .22), q(.5, y + k), q(1, y), q(1, foot), q(.5, foot + k));
  fill(g, mix(body, P.lit, .42), q(-1, y), q(-.5, y - k), q(.5, y - k), q(1, y), q(.5, y + k), q(-.5, y + k));
}
const volcano = {
  colors: { sun: '#ffdcb4', haze: '#8f5654', rock: '#5f4450', lit: '#dca184', wall: '#4d2f3e', deep: '#1f1424', floor: ['#8d6a66', '#5f444c', '#33222d'] },
  lights: w => [.26, .5, .74].map(t => ({ x: w * t, a: w * .045 })), mist: ['#e0a98c', .16], floor: {}, grass: false,
  back(g, w, H) {
    const cx = w / 2, up = footing(w, H), r = random(29), q = (x, y) => [cx + x * H, y * H];
    rect(g, 0, 0, w, H * 1.1, ramp(g, 0, 0, 0, H, '#2a1a2c', '#54303f', '#8f5654')); glow(g, cx, H * .5, H * 1.15, '#d08a70', .6, .85);
    // 연기: 위로 갈수록 크고 옆으로 눕는다
    const plume = [[.004, .43, .04], [-.02, .37, .055], [.04, .32, .07], [0, .24, .09], [.1, .19, .11], [.06, .08, .13], [.22, .05, .15], [.2, -.08, .18], [.42, -.06, .2]];
    for (const [c, dx, k] of [['#573143', .015, 1], ['#693d4a', 0, .9], ['#774851', -.02, .74]]) { g.fillStyle = c; g.beginPath(); for (const [x, y, R] of plume) { const p = q(x + dx, y + dx); g.moveTo(p[0] + R * k * H, p[1]); g.arc(...p, R * k * H, 0, TAU); } g.fill(); }
    // 먼 화산
    fill(g, '#6b3b49', q(-.9, 1.06), q(-.42, .84), q(-.2, .64), q(-.055, .45), q(.055, .45), q(.2, .64), q(.42, .84), q(.9, 1.06));
    fill(g, '#87504f', q(-.9, 1.06), q(-.42, .84), q(-.2, .64), q(-.055, .45), q(-.03, .45), q(-.05, .62), q(-.12, .8), q(-.26, 1.06)); fill(g, '#5a3041', q(.055, .45), q(.2, .64), q(.42, .84), q(.9, 1.06), q(.34, 1.06), q(.16, .82), q(.08, .62));
    oval(g, ...q(0, .45), H * .056, H * .014, '#3c1f30'); oval(g, ...q(0, .453), H * .042, H * .009, '#ffc27a'); fill(g, '#f08448', q(-.012, .455), q(-.018, .52), q(-.004, .58), q(-.016, .65), q(.002, .72), q(-.002, .65), q(.01, .58), q(-.002, .52), q(.012, .455));
    glow(g, ...q(0, .45), H * .34, '#ff9a55', .6);
    haze(g, w, H, .6, P.haze, .8);
    // 둘러싼 돌기둥: 뒷줄은 높고 옅고, 앞줄은 낮고 짙다. 가운데로 올수록 낮다
    for (const [far, a, tall] of [[.42, .062, 1], [.12, .078, .7]]) for (const s of [-1, 1]) for (let x = cx + s * (H * .36 + far * H * .1), i = 0; x > -a * H * 2 && x < w + a * H * 2; x += s * a * H * 1.5, i++) {
      const side = Math.min(1, Math.abs(x - cx) / (w * .5)), t = H * tall * (.14 + side * .62 + (i % 3) * .07 + r() * .1); basalt(g, x, up(x) + 1, a * H, t, mix(P.rock, P.haze, far), cx); }
  },
  props(g, w, h, H, u) {
    const D = h - H, cx = w / 2, stack = (x, y, k, list) => { shadow(g, x, y + k * .6, k * 2.2); for (const [dx, dy, tall] of list) basalt(g, x + dx * k, y + dy * k, k, tall * k, P.rock, cx); };
    stack(w * .005, H + D * .2, u * .42, [[0, -.7, 4.6], [1.55, -.3, 3], [.6, .5, 1.8]]); stack(w * .995, H + D * .22, u * .42, [[0, -.7, 3.8], [-1.55, -.3, 2.2], [-.5, .5, 1.3]]);
    stack(w * -.01, H + D * .82, u * .8, [[0, -.7, 4.4], [1.55, -.3, 2.6], [.5, .6, 1.5]]); stack(w * 1.01, H + D * .84, u * .8, [[0, -.7, 5], [-1.55, -.3, 3.1], [-.5, .6, 1.9]]);
  }
};

/* ── 신기루 사막: 모래에 묻힌 옛 신전 터 ── */
/** 층층이 쌓인 사암 기둥. 단단한 층은 나오고 무른 층은 들어간다. 빛은 화면 한가운데에서 온다 */
function sandstone(g, x, foot, a, tall, body, cx, seed) {
  const r = random(seed), s = x < cx ? 1 : -1, q = (u, v) => [x + s * u * a, v]; let y = foot, hard = true;
  while (y > foot - tall) {
    const t = Math.min(a * (hard ? .62 + r() * .5 : .2 + r() * .14), y - foot + tall + 2), k = (hard ? 1 : .84) * (.74 + .26 * (foot - y < a ? 1 : .86 + r() * .16)), top = y - t, c = mix(body, P.deep, hard ? r() * .1 : .34), e = Math.min(t * .22, a * .1);
    fill(g, mix(c, P.deep, .4), q(-k, y), q(-k * .98, top + e), q(-k * .9, top), q(-k * .3, top), q(-k * .34, y)); fill(g, mix(c, P.deep, .1), q(-k * .34, y), q(-k * .3, top), q(k * .52, top), q(k * .46, y));
    fill(g, mix(c, P.lit, hard ? .42 : .2), q(k * .46, y), q(k * .52, top), q(k * .92, top), q(k, top + e), q(k * 1.02, y - e), q(k * .96, y));
    if (hard) fill(g, mix(c, P.lit, .7), q(-k * .3, top), q(k * .92, top), q(k * .86, top + Math.max(1, a * .06)), q(-k * .26, top + Math.max(1, a * .05))); else { g.fillStyle = alpha(P.deep, .3); g.fillRect(Math.min(q(-k, 0)[0], q(k, 0)[0]), top, k * 2 * a, t * .5); }
    y = top; hard = !hard;
  }
}
/** 신전 기둥 하나. 부러진 윗면이 비스듬하다 */
function column(g, x, foot, a, tall, body, cx, whole) {
  const s = x < cx ? 1 : -1, top = foot - tall, q = (u, v) => [x + s * u * a, v], n = 5;
  for (let i = 0; i < n; i++) { const u0 = -Math.cos(i / n * Math.PI), u1 = -Math.cos((i + 1) / n * Math.PI), t = (i + .5) / n, cut = u => whole ? 0 : a * (.5 - u * .7 + (i % 2) * .16); fill(g, mix(mix(body, P.deep, .42 * (1 - t)), P.lit, .5 * t ** 1.6), q(u0, foot), q(u0, top + cut(u0)), q(u1, top + cut(u1)), q(u1, foot)); }
  for (const v of [.3, .62]) { g.fillStyle = alpha(P.deep, .22); g.fillRect(x - a, foot - tall * v, a * 2, Math.max(1, a * .09)); }
  if (whole) { fill(g, mix(body, P.deep, .16), q(-1.3, top), q(-1.3, top - a * .5), q(.4, top - a * .5), q(.4, top)); fill(g, mix(body, P.lit, .5), q(.4, top), q(.4, top - a * .5), q(1.3, top - a * .5), q(1.3, top)); }
}
/** 사구. 능선이 굽이쳐 내려오며 볕 드는 면과 그늘진 면을 가른다 */
function dune(g, x, y, foot, l, r, bend, lit, shade) {
  const D = foot - y;
  g.fillStyle = lit; g.beginPath(); g.moveTo(x - l, foot); g.bezierCurveTo(x - l * .5, foot - D * .3, x - l * .24, y + D * .1, x, y); g.bezierCurveTo(x + r * .24, y + D * .2, x + r * .6, foot - D * .2, x + r, foot); g.fill();
  g.fillStyle = shade; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + r * .24, y + D * .2, x + r * .6, foot - D * .2, x + r, foot); g.lineTo(x + bend * .6, foot); g.bezierCurveTo(x - bend * .7, foot - D * .3, x + bend * 1.1, y + D * .4, x, y); g.fill();
}
/** 부푼 모래구름 둑: 크기가 다른 마루를 잇고, 해를 보는 윗가장자리를 밝힌다 */
function billows(g, w, H, base, rise, gap, size, body, rim, seed) {
  const cx = w / 2, r = random(seed), tops = []; for (let x = -size; x < w + size * 2; x += size * (.8 + r() * .6)) tops.push([x, H * base - rise * H * Math.min(1, Math.max(0, Math.abs(x - cx) - gap * H) / (H * 1.1)) ** .7, size * (.62 + r() * .3)]);
  for (const [color, dy] of [[rim, 0], [body, size * .12]]) { g.fillStyle = color; g.beginPath(); for (const [x, y, R] of tops) { g.moveTo(x + R, y + dy); g.arc(x, y + dy, R, 0, TAU); g.rect(x - R, y + dy, R * 2, H * 1.1 - y); } g.fill(); }
}
const desert = {
  colors: { sun: '#ffe9bd', haze: '#d3a072', rock: '#9f6a4d', lit: '#f3c590', wall: '#7d4d3f', deep: '#2f1a20', floor: ['#dba874', '#ab7450', '#5f3934'] },
  lights: w => [.26, .5, .74].map(t => ({ x: w * t, a: w * .045 })), mist: ['#f0cf9c', .2], floor: {}, grass: false,
  back(g, w, H) {
    const cx = w / 2, up = footing(w, H);
    rect(g, 0, 0, w, H * 1.1, ramp(g, 0, 0, 0, H, '#28484d', '#7d7463', '#d09c6c', '#c98f62')); glow(g, cx, H * .5, H * 1.05, P.sun, .62, .9);
    oval(g, cx, H * .5, H * .27, H * .27, alpha(P.sun, .3)); oval(g, cx, H * .5, H * .2, H * .2, '#fbe6bd');
    billows(g, w, H, .78, .62, .22, H * .2, '#99705a', '#b98a69', 5); billows(g, w, H, .86, .46, .12, H * .16, '#ad7f60', '#cf9f76', 17); billows(g, w, H, .93, .28, .06, H * .12, '#c08e69', '#dfb185', 31);
    haze(g, w, H, .5, P.haze, .6);
    dune(g, cx - H * .5, H * .74, H * 1.06, H * .9, H * .95, H * .1, '#cf9a69', '#a06a50'); dune(g, cx + H * .62, H * .7, H * 1.06, H * .95, H * .9, H * .1, '#c79162', '#96614a'); dune(g, cx + H * .06, H * .86, H * 1.07, H * .8, H * .9, H * .08, '#d8a673', '#aa7355');
    // 신전의 남은 기둥: 가운데로 올수록 낮고 부러졌다
    const body = mix(P.rock, P.haze, .3), a = H * .058;
    for (const s of [-1, 1]) for (let i = 0; i < Math.ceil(w / H * 3); i++) { const x = cx + s * H * (.52 + i * .28), whole = i > 1 && i !== 3, tall = H * (.2 + Math.min(4, i) * .1); if (Math.abs(x - cx) > w * .56) break; if (whole && i !== 2) { const y = up(x) - tall - a * .5; fill(g, mix(body, P.deep, .12), [x - H * .2, y], [x + H * .2, y], [x + H * .2, y - a * .9], [x - H * .2, y - a * .9]); fill(g, mix(body, P.lit, .5), [x - H * .2, y - a * .9], [x + H * .2, y - a * .9], [x + H * .2, y - a * .7], [x - H * .2, y - a * .7]); } column(g, x, up(x) + 2, a, tall, body, cx, whole); }
    // 양옆의 사암 절벽
    for (const [far, u, tall, seed] of [[.26, .1, .84, 7], [.04, .13, 1.12, 11]]) for (const s of [-1, 1]) { const x = cx + s * (w * .5 - H * (.03 + (far > .1 ? .14 : 0))); sandstone(g, x, up(x) + 2, H * u, H * tall, mix(P.rock, P.haze, far), cx, seed + s); }
  },
  after(g, w, h, H) { // 돌판 위로 밀려온 모래와 바람 자국
    const D = h - H, r = random(61), pt = (u, v) => [w / 2 + u * w * (.5 + v * .5), H + D * v ** 1.18];
    for (const [u, v, a, b] of [[-.62, .2, .36, .05], [.66, .17, .34, .045], [-.7, .66, .3, .1], [.7, .74, .32, .11], [.1, .97, .5, .06], [-.3, .08, .26, .03]]) { const [x, y] = pt(u, v), A = w * a, B = D * b; g.fillStyle = alpha(P.deep, .16); g.beginPath(); g.ellipse(x + A * .03, y + B * .2, A, B, 0, 0, TAU); g.fill(); g.fillStyle = ramp(g, x - A, 0, x + A, 0, mix(P.floor[0], P.lit, .3), mix(P.floor[1], P.floor[0], .5)); g.beginPath(); g.ellipse(x, y, A, B, 0, 0, TAU); g.fill(); }
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const v = r() ** .8, side = r() < .5 ? -1 : 1, [x, y] = pt(side * (.44 + r() * .5), v), L = (10 + r() * 22) * (.5 + v); g.strokeStyle = i % 3 ? alpha(P.deep, .12 + r() * .1) : alpha(P.sun, .2 + r() * .16); g.lineWidth = .8 + v * 1.1; g.beginPath(); g.moveTo(x - L, y); g.quadraticCurveTo(x - L * .4, y - L * .16, x, y); g.quadraticCurveTo(x + L * .4, y + L * .14, x + L, y - L * .04); g.stroke(); }
  },
  props(g, w, h, H, u) {
    const D = h - H, cx = w / 2;
    shadow(g, w * .01, H + D * .24, u * 1.1); sandstone(g, w * .01, H + D * .26, u * .85, u * 2.6, P.rock, cx, 23); shadow(g, w * .99, H + D * .22, u); column(g, w * .985, H + D * .24, u * .5, u * 2.2, P.rock, cx, false);
    shadow(g, w * -.005, H + D * .86, u * 1.6); sandstone(g, w * -.01, H + D * .9, u * 1.35, u * 3.6, P.rock, cx, 41); shadow(g, w * 1.0, H + D * .86, u * 1.6); sandstone(g, w * 1.015, H + D * .9, u * 1.3, u * 4.2, P.rock, cx, 47);
    // 누운 기둥 토막과 묻힌 항아리
    const x = w * .1, y = H + D * .955, s = u * .6; shadow(g, x, y, s); g.save(); g.translate(x, y); g.rotate(-1.05); g.fillStyle = ramp(g, 0, -s, 0, s, '#e8b485', '#a9684a', '#5f3b36'); g.beginPath(); g.moveTo(-s * 1.1, -s * .3); g.bezierCurveTo(-s * .6, -s * 1.05, s * .7, -s * .95, s * 1.1, -s * .36); g.lineTo(s * 1.5, -s * .5); g.lineTo(s * 1.5, s * .5); g.lineTo(s * 1.1, s * .36); g.bezierCurveTo(s * .7, s * .95, -s * .6, s * 1.05, -s * 1.1, s * .3); g.fill(); oval(g, s * 1.5, 0, s * .17, s * .52, '#3a2027'); g.restore();
  }
};

/* ── 황금 피라미드: 층층이 좁아지는 회랑 끝의 문. 지도의 배경(tools/build-pyramid-scene.mjs)과 같은 곳이다 ── */
const REED = { gold: '#d9a55f', teal: '#3f7a7d', red: '#9c5042' };
/** 채색 기둥. 가운데의 빛을 보는 안쪽 면이 밝다 */
function papyrus(g, x, bottom, R, top, body, cx, fade = 0) {
  const s = x < cx ? 1 : -1, tint = c => mix(c, P.wall, fade), lit = tint(P.lit), dark = mix(body, P.deep, .62), arc = R * .2;
  const band = (y, tall, color) => { g.fillStyle = ramp(g, x + s * R, 0, x - s * R, 0, mix(color, lit, .5), color, mix(color, P.deep, .6)); g.beginPath(); g.moveTo(x - R, y); g.ellipse(x, y, R, arc, 0, Math.PI, 0, true); g.lineTo(x + R, y + tall); g.ellipse(x, y + tall, R, arc, 0, 0, Math.PI); g.closePath(); g.fill(); };
  const height = bottom - top; band(top, height, body);
  for (const u of [-.5, -.18, .16, .5]) rect(g, x + u * R, top, R * .05, height, alpha(dark, .55));
  const unit = R * .3; for (let y = bottom - R * 2.4; y > top + R; y -= R * 4.4) { band(y, unit * .4, tint(REED.gold)); band(y + unit * .5, unit, tint(REED.teal)); band(y + unit * 1.6, unit * .4, tint(REED.gold)); band(y + unit * 2.1, unit, tint(REED.red)); band(y + unit * 3.2, unit * .4, tint(REED.gold)); }
  // 꽃 모양 기둥머리
  const bell = (a, b, color) => { const n = 8, at = (u, t) => [x + u * R * (1 + .65 * t ** 2.2), top - t * R * 1.5], side = u => Array.from({ length: n + 1 }, (_, k) => at(u, k / n)); fill(g, color, ...side(a), ...side(b).reverse()); };
  bell(-1, 1, ramp(g, x + s * R * 1.6, 0, x - s * R * 1.6, 0, mix(body, lit, .65), body, dark));
  for (let k = 0; k < 4; k++) bell(-.76 + k * .4, -.6 + k * .4, tint(k % 2 ? REED.red : REED.teal));
  rect(g, x - R * 1.75, top - R * 1.72, R * 3.5, R * .24, tint(REED.gold)); rect(g, x - R * 1.2, -4, R * 2.4, top - R * 1.7 + 4, mix(body, P.deep, .25));
  band(top - unit * .2, unit * .5, tint(REED.gold)); rect(g, x - R * 1.24, bottom - R * .1, R * 2.48, R * .4, ramp(g, x + s * R, 0, x - s * R, 0, mix(body, lit, .6), body, dark));
}
const flame = (g, x, y, s) => { glow(g, x, y - s * .7, s * 4.4, '#ffab55', .5); for (const [k, color] of [[1, '#f28a43'], [.55, '#ffd88a']]) { g.fillStyle = color; g.beginPath(); g.moveTo(x - s * .5 * k, y); g.bezierCurveTo(x - s * .95 * k, y - s * .9 * k, x - s * .1 * k, y - s * 1.1 * k, x - s * .05 * k, y - s * 2 * k); g.bezierCurveTo(x + s * .6 * k, y - s * 1.3 * k, x + s * .85 * k, y - s * .7 * k, x + s * .5 * k, y); g.closePath(); g.fill(); } };
const pyramid = {
  colors: { sun: '#ffdca0', haze: '#c98a55', rock: '#7a5548', lit: '#e8b876', wall: '#4a3440', deep: '#1a1322', floor: ['#c08a5c', '#7d5548', '#3a2733'] },
  lights: w => [.5].map(t => ({ x: w * t, a: w * .06 })), mist: ['#f3bd7c', .13], grass: false,
  floor: {},
  back(g, w, H) {
    const cx = w / 2, up = footing(w, H), far = H * .24, vy = H * .72, at = (u, v, k) => [cx + u * k, vy - v * k];
    rect(g, 0, 0, w, H * 1.1, ramp(g, 0, 0, 0, H, '#1d1527', '#3a2935', '#6a4841'));
    // 층마다 안으로 튀어나온 회랑. 가까울수록 어둡다
    const steps = [[1, -.3, .5], [.84, .5, .82], [.68, .82, 1.14], [.52, 1.14, 1.46], [.36, 1.46, 1.78]], rings = Array.from({ length: 9 }, (_, k) => far * 1.38 ** k), r = random(29);
    rings.slice(1).forEach((b, n) => { const a = rings[n], near = Math.min(1, n / 6) ** .7; for (const [k, [u, y0, y1]] of steps.entries()) for (const s of [-1, 1]) { const face = mix(mix('#b98654', '#33232f', near), P.deep, k * .05 + r() * .08), next = steps[k + 1];
      fill(g, face, at(s * u, y0, a), at(s * u, y0, b), at(s * u, y1, b), at(s * u, y1, a)); line(g, alpha(P.deep, .4), 1, at(s * u, y0, b), at(s * u, y1, b));
      if (next) { fill(g, mix(face, P.deep, .55), at(s * u, y1, a), at(s * u, y1, b), at(s * next[0], y1, b), at(s * next[0], y1, a)); line(g, alpha(P.lit, .5 * (1 - near) + .1), 1.2, at(s * next[0], y1, a), at(s * next[0], y1, b)); }
      else fill(g, mix(face, P.deep, .7), at(s * u, y1, a), at(s * u, y1, b), at(0, y1, b), at(0, y1, a)); } });
    // 회랑 끝의 벽
    const wall = steps.flatMap(([u, y0, y1]) => [at(u, y0, far), at(u, y1, far)]); fill(g, ramp(g, 0, vy - far * 1.8, 0, vy + far * .3, '#7c5142', '#c78d56', '#dca763'), ...wall, ...wall.map(([x, y]) => [2 * cx - x, y]).reverse());
    glow(g, cx, H * .82, H * .95, P.sun, .5, .8);
    // 계단 위의 문
    const y = H * .98, d = H * .155;
    for (let k = 0; k < 4; k++) rect(g, cx - d * (1.25 - k * .1), y - k * H * .022, d * (2.5 - k * .2), H * .05, k % 2 ? '#c99259' : '#e2b272');
    const base = y - H * .07; fill(g, '#9a6442', [cx - d * .92, base], [cx - d * .8, base - H * .33], [cx + d * .8, base - H * .33], [cx + d * .92, base]); fill(g, '#dca763', [cx - d * .92, base], [cx - d * .8, base - H * .33], [cx - d * .68, base - H * .33], [cx - d * .76, base]);
    fill(g, ramp(g, 0, base - H * .3, 0, base, '#f0b468', '#ffe3a8', '#fff4d2'), [cx - d * .56, base], [cx - d * .5, base - H * .29], [cx + d * .5, base - H * .29], [cx + d * .56, base]);
    fill(g, '#e2ae68', [cx - d, base - H * .33], [cx - d * 1.08, base - H * .385], [cx + d * 1.08, base - H * .385], [cx + d, base - H * .33]); for (let k = 0; k < 9; k++) rect(g, cx - d * .92 + k * d * .22, base - H * .375, d * .08, H * .035, '#a86e45');
    haze(g, w, H, .55, P.haze, .32);
    // 앞으로 늘어선 기둥
    for (const [off, R, tall, fade] of [[.62, .05, .7, .3], [.92, .068, .86, .16], [1.34, .088, 1.05, 0], [1.86, .1, 1.1, 0], [2.4, .1, 1.1, 0]]) for (const s of [-1, 1]) { const x = cx + s * H * off; if (Math.abs(x - cx) < w * .56) papyrus(g, x, up(x) + 2, H * R, up(x) - H * tall, mix(mix('#7a5548', P.deep, .1), '#b98a5c', fade), cx, fade * .6); }
  },
  props(g, w, h, H, u) {
    const D = h - H, cx = w / 2;
    for (const [x, y, k] of [[w * .012, H + D * .2, .8], [w * .988, H + D * .2, .8], [w * -.004, H + D * .93, 1.25], [w * 1.004, H + D * .93, 1.25]]) { // 화로
      const s = u * k; shadow(g, x, y, s * 1.1); drum(g, x, y, s * .8, s * .3, ['#e0ae68', '#a06a48', '#5b3c3a']); drum(g, x, y - s * .28, s * .42, s * 1.3, ['#557a86', '#33505f', '#1e2f40']); drum(g, x, y - s * .8, s * .45, s * .18, ['#f0c37c', '#b87c4c', '#6d4538']);
      g.fillStyle = ramp(g, x - s, 0, x + s, 0, '#f0c37c', '#b87c4c', '#6d4538'); g.beginPath(); g.moveTo(x - s * 1.1, y - s * 2.1); g.quadraticCurveTo(x - s * .8, y - s * 1.45, x, y - s * 1.42); g.quadraticCurveTo(x + s * .8, y - s * 1.45, x + s * 1.1, y - s * 2.1); g.closePath(); g.fill(); oval(g, x, y - s * 2.1, s * 1.1, s * .26, '#ffe0a0'); oval(g, x, y - s * 2.08, s * .94, s * .19, '#5a2f2c'); flame(g, x, y - s * 2.05, s * .9);
    }
  }
};

const PLACES = { graveyard, sewer, hospital, slaughter, lab, sea, volcano, desert, pyramid };
export const hasPlace = name => name in PLACES;

export function paintPlace(name, layer, w, h, H) {
  const place = PLACES[name], low = h - H, lights = (usePalette(place.colors), place.lights(w, H));
  place.back(layer('sky', 0, 0, w, Math.ceil(H * 1.1)), w, H);
  mist(layer('clouds', -w * .15, 0, w * 1.3, Math.ceil(H)), w, H, ...place.mist);
  const front = layer('front', 0, 0, w, h);
  floor(front, w, h, H, lights, place.floor);
  place.after?.(front, w, h, H);
  place.near?.(front, w, H);
  front.save(); front.beginPath(); front.rect(0, 0, w, h); front.clip();
  place.props(front, w, h, H, Math.min(30, w * .062));
  const edge = front.createRadialGradient(w / 2, h * .5, Math.min(w, h) * .45, w / 2, h * .5, Math.max(w, h) * .8); edge.addColorStop(0, alpha(P.deep, 0)); edge.addColorStop(1, alpha(P.deep, .55)); front.fillStyle = edge; front.fillRect(0, 0, w, h);
  front.restore();
  beams(layer('beams', 0, H - 2, w, low * .78), w, h, H, lights, .5);
  const cloth = layer('cloth', 0, 0, w, Math.ceil(H)); place.cloth?.(cloth, w, H);
  const blades = layer('grass', 0, h - Math.ceil(low * .11), w, Math.ceil(low * .11)); if (place.grass) grass(blades, w, h, H);
}
