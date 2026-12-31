/* 황금 피라미드(4-11~4-20)의 배경을 그린다. 장식 섬은 build-isles.mjs 에 있다.
   다른 지역과 같은 규칙이다: 가운데만 어슴푸레 밝고, 양옆의 기둥이 어둡게 감싸며, 발판보다 튀는 것은 두지 않는다.
   위로 갈수록 층층이 좁아지는 큰 회랑 끝에 빛이 새는 문이 있다. 벽·바닥·새김은 모두 같은 원근으로 놓는다.
   폰에는 가운데 360 남짓만 보인다. node tools/build-pyramid-scene.mjs → assets/media/road/pyramid-*.svg */
import { W, H, R, S, f, mix, save, mist, P, line, oval } from "./scene-pen.mjs";

const cx = W / 2, VY = 1080, EYE = .78, range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const hex = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(Math.max(0, Math.min(255, mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)))).toString(16).padStart(2, "0")).join("");
const poly = p => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}z`;
/** 회랑 단면의 (폭 w, 높이 h)가 크기 s 인 깊이에서 놓이는 자리 */
const at = (w, h, s) => [cx + w * s, VY + (EYE - h) * s];
/** 두 깊이 사이를 u 만큼 나아간 곳의 크기. 원근 때문에 역수로 나눈다 */
const between = (a, b, u) => 1 / mix(1 / a, 1 / b, u);
const RINGS = range(13, i => 84 * 1.29 ** i), near = s => Math.min(1, Math.log(s / 84) / Math.log(11));
const tone = (far, close, s) => hex(far, close, near(s) ** .62);

/* 1. 회랑을 채운 어스름 */
save("pyramid-glow", `<path fill="url(#s)" d="M0 0H${W}V${H}H0z"/>`,
  `<linearGradient id="s" x2="0" y2="1"><stop stop-color="#120f20"/><stop offset=".5" stop-color="#231a2e"/><stop offset=".74" stop-color="#4a3238"/><stop offset="1" stop-color="#241927"/></linearGradient>`);

/* 2. 회랑 */
/** 벽에 새긴 글자. (u, v) 는 칸 안의 자리로, 0~1 이다 */
const ring = (x, y, a, b, n = 14) => range(n, i => [x + Math.cos(i / n * 6.2832) * a, y + Math.sin(i / n * 6.2832) * b]);
const GLYPHS = [
  [[...ring(.5, .74, .15, .17)], [[.45, .56], [.55, .56], [.55, .12], [.45, .12]], [[.26, .5], [.74, .5], [.74, .41], [.26, .41]]],
  [[[.12, .55], [.32, .7], [.62, .7], [.88, .52], [.62, .46], [.36, .46]], ring(.5, .58, .09, .1, 10).reverse(), [[.44, .44], [.54, .44], [.5, .16], [.42, .2]], [[.12, .78], [.5, .9], [.88, .76], [.88, .7], [.5, .83], [.12, .72]]],
  [[[.42, .1], [.52, .1], [.52, .4], [.66, .62], [.58, .92], [.42, .7], [.4, .4]], [[.72, .1], [.8, .1], [.8, .5], [.72, .5]], [[.2, .1], [.28, .1], [.28, .5], [.2, .5]]],
  range(3, k => { const y = .24 + k * .24, z = range(9, i => [.1 + i * .1, y + (i % 2 ? .08 : 0)]); return [...z, ...z.map(([a, b]) => [a, b - .07]).reverse()]; }),
  [[...ring(.5, .62, .19, .22)], [[.12, .74], [.22, .84], [.27, .5], [.5, .32], [.73, .5], [.78, .84], [.88, .74], [.82, .38], [.56, .2], [.56, .08], [.44, .08], [.44, .2], [.18, .38]]]
];
const wall = (side, a, b, h0, h1) => (u, v) => at(side, mix(h0, h1, v), between(a, b, u));
const STEP = [[1, 0, 1.06], [.86, 1.06, 1.4], [.72, 1.4, 1.74], [.58, 1.74, 2.08], [.44, 2.08, 2.42], [.3, 2.42, 2.76]];
let far = "", carve = "", trim = "", fire = "";
for (const [k, [w, h0, h1]] of STEP.entries()) for (const side of [-1, 1]) for (let i = 0; i < RINGS.length - 1; i++) {
  // 돌 한 장. 줄마다 이음매가 반 칸씩 어긋난다
  const half = k % 2 ? .5 : 0, a = half && i ? between(RINGS[i - 1], RINGS[i], half) : RINGS[i], b = half ? between(RINGS[i], RINGS[i + 1], half) : RINGS[i + 1], s = Math.sqrt(a * b);
  const face = hex(tone("#b98654", "#2c2033", s), "#000000", .05 + k * .05 + R() * .07), next = STEP[k + 1];
  const rows = k ? [[h0, h1]] : [[0, .3], [.3, .84], [.84, h1]];
  for (const [y0, y1] of rows) {
    far += P(hex(face, "#000000", k ? 0 : R() * .08), poly([at(side * w, y0, a), at(side * w, y0, b), at(side * w, y1, b), at(side * w, y1, a)]));
    far += P(hex(face, "#000000", .32), poly([at(side * w, y0, b), at(side * w, y1, b), at(side * w, y1, b * .985), at(side * w, y0, b * .985)]));
  }
  // 튀어나온 층의 아랫면은 그늘지고, 모서리에는 빛이 걸린다
  if (next) far += P(hex(face, "#120c1c", .55), poly([at(side * w, h1, a), at(side * w, h1, b), at(side * next[0], h1, b), at(side * next[0], h1, a)]));
  else far += P(tone("#5d3f38", "#120d1b", s), poly([at(side * w, h1, a), at(side * w, h1, b), at(0, h1, b), at(0, h1, a)]));
  trim += P(hex(face, "#ffd58a", .5 * (1 - near(s)) + .12), poly([at(side * w, h0, a), at(side * w, h0, b), at(side * w, h0 + .035, b), at(side * w, h0 + .035, a)]));
  if (k) continue;
  // 새김띠: 위아래 금테와 글자
  const gold = hex(face, "#eeb766", .42 - near(s) * .16);
  for (const y of [.3, .81]) trim += P(gold, poly([at(side, y, a), at(side, y, b), at(side, y + .03, b), at(side, y + .03, a)]));
  for (const c of range(2, n => n)) for (const shape of GLYPHS[(i * 2 + c + (side > 0 ? 2 : 0)) % GLYPHS.length]) { const q = wall(side, a, b, .37, .77); carve += poly(shape.map(([u, v]) => q((c + .1 + u * .8) / 2, v))); }
}
far += P("#e9ae63", carve, ' opacity=".34"') + trim;
/** 바닥: 돌판과 가운데 양탄자 */
let floor = "";
for (let i = 0; i < RINGS.length - 1; i++) {
  const a = RINGS[i], b = RINGS[i + 1], s = Math.sqrt(a * b), lanes = [-1, -.66, -.34, .34, .66, 1];
  for (let n = 0; n < lanes.length - 1; n++) { const rug = n === 2, c = rug ? tone("#8d5a4c", "#2c2038", s) : hex(tone("#c79660", "#38283a", s), "#000000", R() * .1 + ((i + n) % 2) * .06); floor += P(c, poly([at(lanes[n], 0, a), at(lanes[n + 1], 0, a), at(lanes[n + 1], 0, b), at(lanes[n], 0, b)])); }
  floor += P(hex(tone("#c79660", "#38283a", s), "#1a1020", .35), poly([at(-1, 0, b), at(1, 0, b), at(1, 0, b * .988), at(-1, 0, b * .988)]));
  for (const w of [-.34, .31]) floor += P(tone("#f0c37c", "#6b4c46", s), poly([at(w, 0, a), at(w + .03, 0, a), at(w + .03, 0, b), at(w, 0, b)]));
  floor += P(tone("#d79a63", "#553c49", s), poly([at(0, 0, between(a, b, .22)), at(.15, 0, between(a, b, .5)), at(0, 0, between(a, b, .8)), at(-.15, 0, between(a, b, .5))]), ' opacity=".7"');
}
far += floor;
/* 회랑 끝: 층진 벽, 날개 달린 해, 문과 계단 */
const s0 = RINGS[0], end = STEP.flatMap(([w, h0, h1]) => [at(w, h0, s0), at(w, h1, s0)]);
far += `<path fill="url(#e)" d="${poly([...end, ...end.map(([x, y]) => [2 * cx - x, y]).reverse()])}"/>`;
for (const h of [1.06, 1.4, 1.74, 2.08, 2.42]) far += P("#b5794a", poly([at(-1, h, s0), at(1, h, s0), at(1, h + .02, s0), at(-1, h + .02, s0)].map(([x, y]) => [Math.max(cx - s0 * (h < 1.1 ? 1 : 1.28 - h * .4), Math.min(cx + s0 * (h < 1.1 ? 1 : 1.28 - h * .4), x)), y])), ' opacity=".5"');
const door = (x, y) => [cx + x * s0, VY + (EYE - y) * s0], D = p => poly(p.map(([x, y]) => door(x, y)));
const wing = side => range(3, k => D([[side * .13, 1.52 - k * .075], [side * (.62 - k * .12), 1.6 - k * .1], [side * (.6 - k * .12), 1.52 - k * .1], [side * .13, 1.45 - k * .075]])).join("");
far += P("#96603f", D([[-.5, 0], [-.44, 1.18], [.44, 1.18], [.5, 0]])) + P("#d9a35e", D([[-.5, 0], [-.44, 1.18], [-.38, 1.18], [-.42, 0]])) + P("#e0ab64", D([[-.56, 1.18], [-.6, 1.36], [.6, 1.36], [.56, 1.18]])) + P("#a86e45", D([[-.56, 1.18], [-.57, 1.23], [.57, 1.23], [.56, 1.18]]))
  + P("#a76c43", range(9, i => D([[-.5 + i * .12, 1.24], [-.51 + i * .12, 1.35], [-.47 + i * .12, 1.35], [-.46 + i * .12, 1.24]])).join(""))
  + `<path fill="url(#d)" d="${D([[-.32, 0], [-.28, 1.04], [.28, 1.04], [.32, 0]])}"/>` + P("#cf9150", wing(1) + wing(-1)) + oval(...door(0, 1.52), s0 * .13, s0 * .13, "#f6b765") + oval(...door(-.02, 1.54), s0 * .085, s0 * .085, "#ffdc9a");
far += range(6, i => { const a = s0 * 1.29 ** (i * .4), b = s0 * 1.29 ** (i * .4 + .4), w = .46 + i * .02, h = .3 - i * .05, y = VY + (EYE - h) * a, y2 = VY + (EYE - h) * b, y3 = VY + (EYE - h + .05) * b; return P(hex("#ffdc98", "#b98254", i / 6), poly([[cx - w * a, y], [cx + w * a, y], [cx + w * b, y2], [cx - w * b, y2]])) + P(hex("#b57c4e", "#6d4a44", i / 6), poly([[cx - w * b, y2], [cx + w * b, y2], [cx + w * b, y3], [cx - w * b, y3]])); }).join("");
/* 벽을 따라 늘어선 횃불 */
for (const i of [1, 3, 5, 7]) for (const side of [-1, 1]) {
  const s = RINGS[i] * 1.1, [x, y] = at(side * .93, .98, s), k = s / 100, q = pts => poly(pts.map(([a, b]) => [x + a * k, y + b * k]));
  fire += `<circle cx="${f(x)}" cy="${f(y - 8 * k)}" r="${f(44 * k)}" fill="url(#f)"/>` + P("#6d4538", q([[-6, 2], [6, 2], [2, 20], [-2, 20]])) + P("#e2a65a", q([[-7, 0], [7, 0], [6, 4], [-6, 4]]))
    + P("#f28a43", `M${f(x - 6 * k)} ${f(y)}Q${f(x - 8 * k)} ${f(y - 9 * k)} ${f(x)} ${f(y - 20 * k)}Q${f(x + 9 * k)} ${f(y - 9 * k)} ${f(x + 6 * k)} ${f(y)}z`) + P("#ffd88a", `M${f(x - 3 * k)} ${f(y)}Q${f(x - 4 * k)} ${f(y - 5 * k)} ${f(x)} ${f(y - 11 * k)}Q${f(x + 4.500 * k)} ${f(y - 5 * k)} ${f(x + 3 * k)} ${f(y)}z`);
}
/* 문에서 새어 나온 빛 */
const beam = `<path fill="url(#b)" d="${poly([door(-.3, 1), door(.3, 1), [cx + 330, H], [cx - 330, H]])}"/>`;
save("pyramid-far", far + `<path fill="url(#n)" d="M0 0H${W}V1100H0z"/>` + fire + beam + `<ellipse cx="800" cy="1070" rx="430" ry="470" fill="url(#g)"/><path fill="url(#m)" d="M0 1200H${W}V${H}H0z"/>`,
  `<linearGradient id="e" x2="0" y2="1"><stop stop-color="#7c5142"/><stop offset=".55" stop-color="#c78d56"/><stop offset="1" stop-color="#dca763"/></linearGradient><linearGradient id="d" x2="0" y2="1"><stop stop-color="#f0b468"/><stop offset=".5" stop-color="#ffe3a8"/><stop offset="1" stop-color="#fff4d2"/></linearGradient><radialGradient id="g"><stop stop-color="#ffcf88" stop-opacity=".42"/><stop offset=".4" stop-color="#e79a5a" stop-opacity=".18"/><stop offset="1" stop-color="#c0714a" stop-opacity="0"/></radialGradient><radialGradient id="f"><stop stop-color="#ffb865" stop-opacity=".6"/><stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></radialGradient><linearGradient id="b" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="1060" y2="1460"><stop stop-color="#ffdfa0" stop-opacity=".4"/><stop offset="1" stop-color="#ffdfa0" stop-opacity="0"/></linearGradient>` + mist("n", 560, 1060, "#1a1326", .72, 0) + mist("m", 1200, 1500, "#1c1324", 0, .6));

/* 3. 길 양옆의 파피루스 기둥 */
/* [몸, 볕, 그늘, 금띠, 청록띠, 붉은띠] : 뒤에서 앞으로 */
const TONE = [["#6b4a44", "#c08d5c", "#3c2a35", "#d3a05c", "#417a7b", "#9a4f41"], ["#3a2934", "#7c5748", "#221828", "#94694a", "#2d4f58", "#673b3b"]];
/** 기둥 하나. d = 길 가운데에서 떨어진 거리, r = 반지름. 빛은 회랑 끝에서 오므로 안쪽이 밝다 */
function column(side, d, r, top, foot, k) {
  const [body, lit, dark, gold, teal, red] = TONE[k], X = u => cx + side * (d + u * r), arc = r * .2;
  // u: -1 이 안쪽 가장자리, 1 이 바깥쪽
  const band = (c, y0, y1, u0 = -1, u1 = 1, grow = 0) => { const g = u => u * (1 + grow), n = 8, pt = (y, i) => { const u = mix(u0, u1, i / n); return [X(g(u)), y + arc * Math.sqrt(Math.max(0, 1 - u * u))]; }; return P(c, poly([...range(n + 1, i => pt(y0, i)), ...range(n + 1, i => pt(y1, n - i))])); };
  let art = band(body, top, foot) + band(hex(body, lit, .45), top, foot, -1, -.42) + band(lit, top, foot, -.93, -.7) + band(hex(body, dark, .55), top, foot, .3, 1) + band(dark, top, foot, .72, 1);
  // 세로 골
  for (const u of [-.42, -.08, .3]) art += band(hex(body, dark, .7), top, foot, u, u + .035);
  // 채색 띠와 새김
  const unit = r * .26, belt = y => band(gold, y, y + unit * .4, -1, 1, .02) + band(teal, y + unit * .5, y + unit * 1.3) + band(gold, y + unit * 1.4, y + unit * 1.7, -1, 1, .02) + band(red, y + unit * 1.8, y + unit * 2.6) + band(gold, y + unit * 2.7, y + unit * 3.1, -1, 1, .02);
  for (let y = foot - r * 2.1, n = 0; y > top + r * 2; y -= r * 4.6, n++) {
    art += belt(y);
    const g = GLYPHS[(n + k * 2 + (side > 0 ? 1 : 0)) % GLYPHS.length], hgt = r * 1.5, y1 = y - r * .5;
    art += P(hex(body, gold, .5), g.map(shape => poly(shape.map(([a, b]) => { const u = -.52 + a * 1.0; return [X(u), y1 - b * hgt + arc * Math.sqrt(1 - u * u)]; }))).join(""), ' opacity=".8"');
    art += band(hex(body, dark, .5), y - r * 2.6, y - r * 2.52);
  }
  // 볕과 그늘은 띠 위에도 얹힌다
  art += band(dark, top, foot, .55, 1).replace("/>", ' opacity=".5"/>') + band("#ffd593", top, foot, -.95, -.82).replace("/>", ' opacity=".28"/>');
  // 주춧돌
  art += band(dark, foot - 2, foot + r * .42, -1, 1, .26) + band(hex(body, lit, .5), foot - 2, foot + r * .12, -1, .3, .26) + band(lit, foot - 2, foot + r * .42, -1, -.8, .26);
  if (top > 0) {   // 파피루스 꽃 모양 기둥머리
    const bell = (u0, u1, c) => { const n = 10, y = t => top - t * r * 1.7, grow = t => 1 + .62 * t ** 2.2; return P(c, poly([...range(n + 1, i => [X(u0 * grow(i / n)), y(i / n)]), ...range(n + 1, i => [X(u1 * grow(1 - i / n)), y(1 - i / n)])])); };
    art = bell(-1, 1, body) + bell(-1, -.5, hex(body, lit, .5)) + bell(-1, -.84, lit) + bell(.45, 1, dark) + range(4, i => bell(-.72 + i * .4, -.6 + i * .4, i % 2 ? red : teal)).join("") + P(gold, poly([[X(-1.68), top - r * 1.7], [X(1.68), top - r * 1.7], [X(1.62), top - r * 1.9], [X(-1.62), top - r * 1.9]])) + art + band(gold, top - unit * .3, top + unit * .3, -1, 1, .04) + band(teal, top + unit * .4, top + unit) + band(gold, top + unit * 1.1, top + unit * 1.5, -1, 1, .03);
    art += P(body, poly([[X(-1.1), top - r * 1.9], [X(1.1), top - r * 1.9], [X(1.1), -10], [X(-1.1), -10]])) + P(hex(body, lit, .6), poly([[X(-1.1), top - r * 1.9], [X(-.85), top - r * 1.9], [X(-.85), -10], [X(-1.1), -10]]));
  }
  return art;
}
/** 받침 위에 엎드린 자칼 상. 길을 바라본다 */
const jackal = (side, x, y, k) => { const q = (...p) => poly(p.map(([a, b]) => [cx + side * (x + a * k), y + b * k])), c = (fill, d) => P(fill, d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${f(cx + side * (x + a * k))} ${f(y + b * k)}`));
  return P("#54393c", q([-44, 0], [50, 0], [50, 40], [-44, 40])) + P("#a77350", q([-44, 0], [-34, 0], [-34, 40], [-44, 40])) + P("#d9a35c", q([-50, -7], [56, -7], [56, 2], [-50, 2])) + P("#30536a", q([-28, 12], [44, 12], [44, 28], [-28, 28])) + P("#c08a50", q([-24, 14], [-16, 14], [-16, 26], [-24, 26]) + q([-8, 14], [0, 14], [0, 26], [-8, 26]) + q([8, 14], [16, 14], [16, 26], [8, 26]) + q([24, 14], [32, 14], [32, 26], [24, 26]))
    + c("#1c1626", "M-46 -8L-46 -14Q-30 -17 -18 -18Q-22 -32 -20 -44Q-32 -45 -42 -49Q-44 -54 -36 -56Q-26 -62 -20 -66L-17 -86L-10 -68L-4 -84L-2 -62Q2 -52 0 -42Q14 -34 34 -32Q48 -28 48 -8z") + c("#b87f4e", "M-46 -14Q-30 -17 -18 -18Q-22 -32 -20 -44L-16 -44Q-18 -30 -12 -16Q-28 -13 -46 -11z") + c("#e0a95e", "M-20 -44Q-10 -38 0 -42L1 -34Q-10 -29 -20 -34z") + c("#e0a95e", "M-24 -56L-17 -57L-20 -54z"); };
/** 기둥 너머의 컴컴한 벽 */
const outer = side => { const X = d => cx + side * d; let art = P("#191320", poly([[X(268), 0], [X(820), 0], [X(820), H], [X(268), H]])); for (let y = 40, i = 0; y < H; y += 74, i++) art += P("#120d19", poly([[X(268), y], [X(820), y], [X(820), y + 3], [X(268), y + 3]]) + range(5, n => poly([[X(300 + n * 116 + (i % 2) * 58), y], [X(303 + n * 116 + (i % 2) * 58), y], [X(303 + n * 116 + (i % 2) * 58), y - 74], [X(300 + n * 116 + (i % 2) * 58), y - 74]])).join("")); return art; };
const ground = P("#33232f", `M0 1452L${cx - 210} 1452L${cx - 150} ${H}H0z`) + P("#33232f", `M${W} 1452L${cx + 210} 1452L${cx + 150} ${H}H${W}z`) + P("#7c5748", `M0 1452H${cx - 210}L${cx - 206} 1456H0zM${W} 1452H${cx + 210}L${cx + 206} 1456H${W}z`);
save("pyramid-mid", [-1, 1].map(side => outer(side) + column(side, 148, 26, side < 0 ? 770 : 770, 1330, 0)).join("") + `<path fill="url(#a)" d="M0 700H${W}V${H}H0z"/>` + ground + jackal(-1, 152, 1424, .8) + jackal(1, 152, 1424, .8)
  + [-1, 1].map(side => [700, 460].map(d => column(side, d, 74, -20, 1420, 1)).join("") + column(side, 236, 64, -20, 1428, 1)).join("") + `<path fill="url(#m)" d="M0 1200H${W}V${H}H0z"/>`,
  mist("a", 900, 1450, "#c07a50", 0, .14) + mist("m", 1240, 1500, "#150e1c", 0, .55));
