// 전투 무대를 그리는 공용 붓. 경기장·숲·바다·좀비굴이 모두 이 붓과 바닥을 쓴다.
export const TAU = Math.PI * 2;
export const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const hexOf = n => '#' + n.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => hexOf([1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t));
/** 지금 칠하는 장소의 색 */
export let P;
export const usePalette = palette => { P = palette; };

export const fill = (g, color, ...points) => { g.fillStyle = color; g.beginPath(); points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); if (color.length === 7) { g.strokeStyle = color; g.lineWidth = .7; g.lineJoin = 'round'; g.stroke(); } };
export const ramp = (g, x0, y0, x1, y1, ...stops) => { const c = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((v, i) => c.addColorStop(i / (stops.length - 1), v)); return c; };
export const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

/** 벽과 바닥이 만나는 선. 눈높이 위의 단은 양끝이 올라가고, 아래인 바닥 선은 양끝이 내려온다 */
export const footing = (w, H) => x => H * (1 + ((x - w / 2) / (w / 2)) ** 2 * .035);

/** 아치로 들어온 빛이 앞으로 퍼진다. 바닥에 옅게 깔고, 한 겹 더 얹어 일렁이게 한다 */
export function beams(g, w, h, H, arches, strength) {
  const cx = w / 2, D = h - H, foot = footing(w, H);
  for (const { x, a } of arches) {
    const q = (x - cx) / cx, far = x + q * w * .34, spread = a * 2.5, L = H + D * .74, beam = g.createLinearGradient(0, H, 0, L);
    beam.addColorStop(0, alpha(P.sun, .34 * strength)); beam.addColorStop(.35, alpha(P.lit, .15 * strength)); beam.addColorStop(1, alpha(P.lit, 0));
    fill(g, beam, [x - a * .9, foot(x - a)], [x + a * .9, foot(x + a)], [far + spread, L], [far - spread, L]);
  }
}

/** 돌판 무대. moss: 틈에 난 풀, base: 돌판 둘레에 먼저 까는 것(물·타일), disc: 돌판을 그릴지 */
export function floor(g, w, h, H, arches, { moss = false, base, disc: slab = true, pool: lit = moss } = {}) {
  const cx = w / 2, D = h - H, r = random(53), foot = footing(w, H);
  g.save(); g.beginPath(); for (let x = 0; x <= w + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, foot(x)); g.lineTo(w + 6, h); g.lineTo(0, h); g.clip();
  g.fillStyle = ramp(g, 0, H, 0, h, ...P.floor); g.fillRect(0, H, w, D);
  // 바닥 좌표(u -1~1, v 0~1) → 화면. 가까울수록 넓다
  const pt = (u, v) => [cx + u * w * (.5 + v * .5), H + D * v ** 1.18];
  base?.(g, pt, D);
  const RU = Math.max(.8, 330 / w), VC = .5, RV = .4;
  if (slab) {
  // 단: 아래 그림자, 옆면, 윗면
  const disc = (k, dy, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i <= 180; i++) { const a = i / 180 * TAU, [x, y] = pt(Math.cos(a) * RU * k, VC + Math.sin(a) * RV * k); g[i ? 'lineTo' : 'moveTo'](x, y + dy); } g.fill(); };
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
  }
  beams(g, w, h, H, arches, .6);
  // 벽 밑 그늘도 벽을 따라 휜다
  for (let i = 1; i <= 30; i++) { g.fillStyle = alpha(P.deep, .02); g.beginPath(); for (let x = 0; x <= w + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, foot(x) + D * .05 * i / 30); g.lineTo(w + 6, H - 9); g.lineTo(0, H - 9); g.fill(); }
  if (moss) {   // 풀이 돌판의 틈과 가장자리를 덮었다
    for (let i = 0; i < 46; i++) { const a = r() * TAU, k = i < 30 ? .96 + r() * .16 : Math.sqrt(r()) * .9, c = pt(Math.cos(a) * RU * k, VC + Math.sin(a) * RV * k), z = .5 + (c[1] - H) / D, R = w * (.016 + r() * .03) * z, n = 11, blob = Array.from({ length: n }, (_, j) => { const b = j / n * TAU, q = R * (.75 + r() * .4); return [c[0] + Math.cos(b) * q, c[1] + Math.sin(b) * q * .42]; });
      g.fillStyle = mix(P.moss[0], P.moss[1], r() * .8); g.beginPath(); blob.forEach(([x, y], j) => { const [nx, ny] = blob[(j + 1) % n]; g[j ? 'quadraticCurveTo' : 'moveTo'](x, y, (x + nx) / 2, (y + ny) / 2); }); g.fill();
      for (let j = 0; j < 5; j++) { const x = c[0] + (r() - .5) * R * 1.5, y = c[1] + (r() - .3) * R * .4, L = (3 + r() * 5) * z; fill(g, j % 2 ? P.moss[2] : P.moss[3], [x - 1, y], [x + 1, y], [x + (r() - .5) * 3, y - L]); } }
  }
  if (lit) {
    const pool = g.createRadialGradient(cx, H + D * .42, 0, cx, H + D * .42, w * .62); pool.addColorStop(0, alpha(P.sun, .2)); pool.addColorStop(1, alpha(P.sun, 0)); g.fillStyle = pool; g.fillRect(0, H, w, D);
  }
  g.restore();
  if (moss || base) return;
  g.strokeStyle = mix(P.deep, P.wall, .3); g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x <= w + 6; x += 6) g[x ? 'lineTo' : 'moveTo'](x, foot(x)); g.stroke();
}

export function grass(g, w, h, H) {
  const D = h - H, r = random(41);
  // 맨 앞 풀섶: 어두운 잎과 노을을 받은 잎끝
  for (const s of [1, -1]) for (let i = 0; i < 26; i++) { const x = s > 0 ? r() ** 1.5 * w * .3 : w - r() ** 1.5 * w * .3, L = D * (.035 + r() * .06) * (1 - Math.abs(s > 0 ? x : w - x) / (w * .42)), b = 2 + r() * 2.5, bend = (r() - .3) * L * .7 * s; fill(g, mix(P.deep, P.rock, r() * .4), [x - b, h], [x + b, h], [x + bend, h - L]); if (i % 3 === 0) fill(g, alpha(P.lit, .55), [x + b * .5 + bend * .5, h - L * .5], [x + bend, h - L], [x + bend * .55, h - L * .48]); }
}
