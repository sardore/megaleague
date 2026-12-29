/* 스테이지 길의 배경, 어두운 숲길 속을 그린다. 겹마다 한 장이고 스크롤에 따라 다른 빠르기로 움직인다.
   아래는 오솔길이 난 숲 바닥, 가운데는 나무 기둥 사이, 위는 우거진 잎이다. 폰에는 가운데 400 남짓만 보인다.
   node tools/build-road-scene.mjs → assets/media/road/*.svg */
import fs from "node:fs";
const W = 1600, H = 1500, OUT = "assets/media/road/";
fs.mkdirSync(OUT, { recursive: true });
let seed = 23;
const R = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646, S = () => R() * 2 - 1, f = n => +n.toFixed(1), mix = (a, b, t) => a + (b - a) * t;
const save = (name, body, defs = "") => fs.writeFileSync(`${OUT}${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><defs>${defs}</defs>${body}</svg>`);
const mist = (id, y1, y2, c, a, b) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y1}" y2="${y2}"><stop stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="${b}"/></linearGradient>`;
/** 점들을 부드럽게 잇는다 */
const smooth = p => p.slice(1).reduce((d, q, i) => { const a = p[i - 1] || p[i], b = p[i], c = p[i + 2] || q; return `${d}C${f(b[0] + (q[0] - a[0]) / 6)} ${f(b[1] + (q[1] - a[1]) / 6)} ${f(q[0] - (c[0] - b[0]) / 6)} ${f(q[1] - (c[1] - b[1]) / 6)} ${f(q[0])} ${f(q[1])}`; }, "");
const shape = (l, r) => `M${f(l[0][0])} ${f(l[0][1])}${smooth(l)}L${f(r.at(-1)[0])} ${f(r.at(-1)[1])}${smooth(r.slice().reverse())}z`;

/** 가지: 뿌리쪽이 굵고 끝이 가늘다. 잔가지를 친다 */
function branch(x, y, ang, len, w, depth = 0) {
  const l = [], r = [], mid = []; let a = ang, px = x, py = y;
  for (let i = 0; i <= 5; i++) { const k = w * (1 - i / 5.4) / 2; l.push([px + Math.sin(a) * k, py - Math.cos(a) * k]); r.push([px - Math.sin(a) * k, py + Math.cos(a) * k]); mid.push([px, py, a]); a += S() * .22 - (depth ? 0 : .07 * Math.sign(Math.cos(ang))); px += Math.cos(a) * len / 5; py += Math.sin(a) * len / 5; }
  let d = Math.cos(ang) < 0 ? shape(r, l) : shape(l, r);
  if (depth < 2) for (const i of [2, 3, 4]) if (R() < .85) d += branch(mid[i][0], mid[i][1], mid[i][2] + (R() < .5 ? -1 : 1) * (.45 + R() * .5), len * (.5 - i * .05), w * (.5 - i * .06), depth + 1);
  return d;
}
/** 나무 기둥: 휘고, 밑동이 뿌리로 벌어지고, 빛 드는 옆면과 껍질 골이 있다 */
function trunk(x, w, foot, c, lit, arms = 2) {
  const lean = S() * 34, ph = R() * 6, at = y => x + lean * (foot - y) / 1000 + Math.sin(y / 260 + ph) * w * .16, wide = y => w * (.38 + .14 * Math.max(0, y / foot)) * (1 + Math.sin(y / 71 + ph) * .045) + w * .62 * Math.max(0, 1 - (foot - y) / 120) ** 2.4;
  const ys = Array.from({ length: 17 }, (_, i) => -20 + (foot + 20) * (1 - (1 - i / 16) ** 1.35));
  const l = ys.map(y => [at(y) - wide(y), y]), r = ys.map(y => [at(y) + wide(y), y]);
  let body = shape(l, r), light = "", bark = "", limbs = "";
  for (let i = -2; i <= 2; i++) { const a = x + i * w * .34, e = x + i * w * .62 + S() * w * .2; body += `M${f(a - w * .2)} ${foot - 26}Q${f(a - w * .12)} ${foot + 4} ${f(e - w * .16)} ${foot + 16 + R() * 10}Q${f(e + w * .1)} ${foot + 16} ${f(a + w * .22)} ${foot - 26}z`; }
  const side = x < W / 2 ? 1 : -1, edge = side > 0 ? r : l;   // 빛은 길 한가운데에서 온다
  light = shape(edge, edge.map(([a, y], i) => [a - side * w * (.16 + .13 * Math.sin(i * 1.7 + ph) + .05 * S()), y]));
  for (let i = 0; i < w / 5; i++) { const y = R() * foot * .92, t = S() * .7, h = 40 + R() * 130, k = w * .035; bark += `M${f(at(y) + t * wide(y))} ${f(y)}Q${f(at(y + h / 2) + t * wide(y) + S() * 4 + k)} ${f(y + h / 2)} ${f(at(y + h) + t * wide(y + h))} ${f(y + h)}Q${f(at(y + h / 2) + t * wide(y) - k)} ${f(y + h / 2)} ${f(at(y) + t * wide(y))} ${f(y)}z`; }
  for (let i = 0; i < arms; i++) { const y = 80 + R() * foot * .55, s = R() < .5 ? -1 : 1; limbs += branch(at(y) + s * wide(y) * .5, y, s > 0 ? -.35 - R() * .4 : Math.PI + .35 + R() * .4, w * (2.2 + R() * 1.6), w * (.24 + R() * .12)); }
  return `${limbs && `<path fill="${c}" fill-rule="nonzero" d="${limbs}"/>`}<path fill="${c}" d="${body}"/><path fill="${lit}" opacity=".8" d="${light}"/>${w > 30 ? `<path fill="${lit}" opacity=".32" d="${bark}"/>` : ""}`;
}
/** 잎 한 장, 그리고 잎 무더기 */
const leaf = (x, y, a, n) => { const c = Math.cos(a) * n, s = Math.sin(a) * n; return `M${f(x)} ${f(y)}Q${f(x + c * .45 - s * .34)} ${f(y + s * .45 + c * .34)} ${f(x + c)} ${f(y + s)}Q${f(x + c * .45 + s * .34)} ${f(y + s * .45 - c * .34)} ${f(x)} ${f(y)}z`; };
function clump(x, y, rx, ry, tones, size, n) {
  return tones.map((c, k) => { let d = ""; const q = 1 - k * .16; for (let i = 0; i < n * (1 - k * .3); i++) { const a = R() * 6.283, r = Math.sqrt(R()) * q, px = x + Math.cos(a) * r * rx, py = y + Math.sin(a) * r * ry + k * ry * .16; d += leaf(px, py, Math.PI * .5 + S() * 1.15 + (px - x) / rx * -.7, size * (.7 + R() * .6)); } return `<path fill="${c}" d="${k ? "" : `M${f(x - rx * .86)} ${f(y)}a${f(rx * .86)} ${f(ry * .86)} 0 1 0 ${f(rx * 1.72)} 0a${f(rx * .86)} ${f(ry * .86)} 0 1 0 ${f(-rx * 1.72)} 0z`}${d}"/>`; }).join("");
}
/** 고사리: 휜 줄기 양쪽으로 잎이 줄어든다 */
function fern(x, y, size, c, lit) {
  let a = "", b = "";
  for (let i = 0; i < 7; i++) { const t = i / 6 * 2 - 1, len = size * (1 - Math.abs(t) * .22) * (.85 + R() * .3), ang = -Math.PI / 2 + t * 1.12; let px = x, py = y, g = ang; for (let k = 0; k < 13; k++) { g += t * .055 + Math.sign(t || 1) * .012; px += Math.cos(g) * len / 13; py += Math.sin(g) * len / 13; const m = size * .23 * Math.sin(Math.PI * (.16 + k / 13 * .84)); a += leaf(px, py, g - 1.05, m); b += leaf(px, py, g + 1.05, m); } }
  return `<path fill="${c}" d="${a}"/><path fill="${lit}" d="${b}"/>`;
}
const shroom = (x, y, k, cap, lit) => `<path fill="#c9d8bd" d="M${x - 2.6 * k} ${y - 9 * k}H${x + 2.6 * k}Q${x + 2 * k} ${y - 4 * k} ${x + 3.4 * k} ${y}H${x - 3.4 * k}Q${x - 2 * k} ${y - 4 * k} ${x - 2.6 * k} ${y - 9 * k}z"/><path fill="${cap}" d="M${x - 9 * k} ${y - 8 * k}Q${x - 7 * k} ${y - 18 * k} ${x} ${y - 18.5 * k}Q${x + 7 * k} ${y - 18 * k} ${x + 9 * k} ${y - 8 * k}Q${x} ${y - 5.5 * k} ${x - 9 * k} ${y - 8 * k}z"/><path fill="${lit}" d="M${x + 2 * k} ${y - 18.3 * k}Q${x + 7.5 * k} ${y - 17 * k} ${x + 9 * k} ${y - 8 * k}Q${x + 6 * k} ${y - 7 * k} ${x + 3.6 * k} ${y - 6.7 * k}Q${x + 5 * k} ${y - 13 * k} ${x + 2 * k} ${y - 18.3 * k}z"/>`;
const ground = (y, a, p, c) => `<path fill="${c}" d="M0 ${H}V${y}${smooth(Array.from({ length: 33 }, (_, i) => [i * 50, y + Math.sin(i / 2.7 + p) * a + Math.sin(i * 1.3 + p) * a * .35]))}V${H}z"/>`;
const grass = (y, a, p, n, h, c) => { let d = ""; for (let i = 0; i < n; i++) { const x = R() * W, i5 = x / 50, gy = y + Math.sin(i5 / 2.7 + p) * a + Math.sin(i5 * 1.3 + p) * a * .35 + 3; d += leaf(x, gy, -Math.PI / 2 + S() * .5, h * (.5 + R())); } return `<path fill="${c}" d="${d}"/>`; };

/* 1. 숲 너머의 희미한 빛 */
save("glow", `<path fill="#0b2529" d="M0 0H${W}V${H}H0z"/><ellipse cx="800" cy="900" rx="620" ry="760" fill="url(#g)"/>`, `<radialGradient id="g"><stop stop-color="#86b893"/><stop offset=".22" stop-color="#4f8f7e" stop-opacity=".95"/><stop offset=".55" stop-color="#235a5a" stop-opacity=".8"/><stop offset="1" stop-color="#0b2529" stop-opacity="0"/></radialGradient>`);

/* 2. 먼 나무들 */
const spread = (n, gap) => Array.from({ length: n }, (_, i) => (i + .5 + S() * .34) * W / n).filter(x => Math.abs(x - 800) > gap);
save("far", spread(42, 14).map(x => trunk(x, 9 + R() * 9, 1190 + S() * 14, "#3f7d72", "#5d9a84", 1)).join("") + `<path fill="url(#m)" d="M0 700H${W}V${H}H0z"/>` + spread(26, 46).map(x => trunk(x, 17 + R() * 13, 1240 + S() * 18, "#2a5f5c", "#457f73", 2)).join("")
  + Array.from({ length: 13 }, (_, i) => clump(60 + i * 124, 30 + R() * 90, 120, 90, ["#2a5f5c", "#316a64", "#3f7d72"], 30, 46)).join("") + `<path fill="url(#n)" d="M0 860H${W}V${H}H0z"/>`,
  mist("m", 700, 1230, "#5c9882", 0, .85) + mist("n", 860, 1290, "#467f73", 0, .9));

/* 3. 빛줄기 */
save("rays", [[560, 120, .3], [735, 60, .22], [850, 150, .34], [1050, 70, .24], [1210, 130, .24]].map(([x, w, o], i) => `<path fill="url(#r)" opacity="${o}" d="M${x} -20H${x + w * .55}L${x - 330 + w * 1.5} 1300H${x - 400}z"/>`).join(""), `<linearGradient id="r" x2="0" y2="1"><stop stop-color="#e9f3c4" stop-opacity=".95"/><stop offset=".6" stop-color="#d5e9b4" stop-opacity=".5"/><stop offset="1" stop-color="#d5e9b4" stop-opacity="0"/></linearGradient>`);

/* 4. 길 옆 나무와 오솔길 */
const track = `M770 1262C790 1276 850 1284 842 1304C830 1334 720 1340 706 1384C694 1424 760 1452 700 1510H960C1000 1452 850 1420 866 1386C884 1350 930 1330 916 1300C904 1276 836 1272 806 1262z`;
save("mid", ground(1262, 9, 1, "#26564f") + grass(1262, 9, 1, 420, 15, "#26564f") + `<path fill="#56886f" d="${track}"/><path fill="#7eab84" opacity=".6" d="M778 1264C800 1278 866 1284 858 1304C846 1334 744 1342 732 1384C722 1424 800 1452 760 1510H880C920 1452 812 1420 826 1386C840 1350 896 1330 886 1302C876 1278 826 1272 798 1264z"/>`
  + [530, 610, 655, 946, 1000, 1075].concat(spread(12, 300)).map((x, i) => trunk(x, 32 + R() * 22, 1286 + (i % 3) * 12, "#143a3c", "#336860", 2)).join("")
  + `<path fill="#123637" d="M0 1500V1372C260 1350 480 1364 604 1404C664 1426 690 1462 676 1500zM1600 1500V1366C1340 1352 1120 1362 1000 1400C930 1424 896 1466 906 1500z"/>` + Array.from({ length: 150 }, () => { const t = R(), l = R() < .5, x = l ? t * 640 : 1600 - t * 640, y = 1372 + 34 * Math.max(0, t - .72) / .28; return leaf(x, y + 4, -Math.PI / 2 + S() * .5, 24 * (.5 + R())); }).reduce((a, d) => a.replace('"/>', d + '"/>'), '<path fill="#123637" d=""/>')
  + [580, 672, 930, 1040, 470, 1150, 340, 1270].map(x => fern(x, 1330 + R() * 30, 52 + R() * 22, "#19443f", "#2d6354")).join("")
  + [[690, 1424, 1.1], [712, 1432, .8], [902, 1420, 1]].map(([x, y, k]) => shroom(x, y, k, "#d08a5a", "#f0b37c")).join("")
  + Array.from({ length: 12 }, (_, i) => clump(40 + i * 138 + S() * 20, 20 + R() * 70, 140, 110, ["#143a3c", "#1c4a48", "#286058"], 32, 80)).join("") + `<path fill="url(#m)" d="M0 1180H${W}V${H}H0z"/>`,
  mist("m", 1180, 1500, "#081d21", 0, .5));

/* 5. 바로 앞: 화면 가장자리만 가린다 */
save("near", [560, 1052, 330, 1290, 90, 1510].map(x => trunk(x, 74 + R() * 24, 1470, "#06181b", "#123638", 1)).join("")
  + [[590, 1500, 120], [1015, 1500, 124], [700, 1512, 78], [900, 1514, 74], [430, 1500, 130], [1180, 1500, 130], [240, 1500, 140], [1400, 1500, 140]].map(([x, y, s]) => fern(x, y, s, "#06181b", "#103234")).join("")
  + [[560, 60, 170, 130], [1060, 50, 170, 140], [800, -30, 190, 90], [300, 50, 200, 140], [1330, 50, 200, 140], [60, 60, 180, 140], [1560, 60, 180, 140], [600, 640, 76, 66], [1010, 850, 82, 66]].map(([x, y, a, b]) => clump(x, y, a, b, ["#06181b", "#0b2529", "#123638"], 38, a < 100 ? 60 : 130)).join(""));
console.log(fs.readdirSync(OUT).map(n => `${n} ${Math.round(fs.statSync(OUT + n).size / 1024)}KB`).join("  "));
