/* 어두운 숲길 속과 그 앞에 떠 있는 섬들을 그린다. 배경은 겹마다 한 장이고 스크롤에 따라 다른 빠르기로 움직인다.
   아래는 오솔길이 난 숲 바닥, 가운데는 나무 기둥 사이, 위는 우거진 잎이다. 폰에는 가운데 400 남짓만 보인다.
   섬의 빛은 왼쪽 위에서 온다.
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


/* ── 떠 있는 섬 ── */
const defs = `<radialGradient id="w"><stop stop-color="#fff3b8" stop-opacity=".95"/><stop offset=".3" stop-color="#ffcf6b" stop-opacity=".5"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient><radialGradient id="c"><stop stop-color="#d6fff0" stop-opacity=".8"/><stop offset=".4" stop-color="#7fe8cf" stop-opacity=".32"/><stop offset="1" stop-color="#5fd6c0" stop-opacity="0"/></radialGradient>`;
const P = (fill, d, more = "") => `<path fill="${fill}" d="${d}"${more}/>`, line = (c, w, d, more = "") => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"${more}/>`;
const group = (x, y, s, body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const oval = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}"${more}/>`;
const drop = (rx, ry = rx * .3, x = 0) => oval(x + rx * .22, 1, rx, ry, "#173b33", ' opacity=".34"');

/** 섬 몸: 이끼 낀 윗면, 흙 테, 아래로 갈수록 좁아지는 바위 결 */
function isle(w, h, deep) {
  const n = Math.max(7, Math.round(w / 7) | 1), rim = i => { const a = Math.PI * (1 - i / n); return [Math.cos(a) * w * (1 + .035 * Math.sin(i * 2.3)), Math.sin(a) * h * (1 + .06 * Math.sin(i * 1.7))]; };
  let rock = "", soil = "", fringe = "", hang = "";
  const tips = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; return [mix(rim(i)[0], 0, .24 + .12 * R()), rim(i)[1] * .8 + deep * (1 - Math.abs(t) ** 1.5) * (i % 2 ? .62 + R() * .2 : .95 + R() * .4) + 5]; });
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [rim(i), rim(i + 1), tips[i + 1], tips[i]], t = i / n, tone = ["#9aa695", "#84938a", "#6d7f7a", "#586c6a", "#475b5b"][Math.min(4, Math.floor(t * 4.2 + R() * 1.1))];
    const q = .42 + R() * .16, m = [mix(a[0], d[0], q), mix(a[1], d[1], q)], k = [mix(b[0], c[0], q + .1), mix(b[1], c[1], q + .1)];
    rock += P(tone, `M${f(a[0])} ${f(a[1])}L${f(b[0] + .5)} ${f(b[1])}L${f(k[0] + .5)} ${f(k[1])}L${f(m[0])} ${f(m[1])}z`) + P("#22393d", `M${f(a[0])} ${f(a[1])}L${f(b[0] + .5)} ${f(b[1])}L${f(k[0] + .5)} ${f(k[1])}L${f(m[0])} ${f(m[1])}z`, ' opacity=".06"')
      + P(tone, `M${f(m[0])} ${f(m[1])}L${f(k[0] + .5)} ${f(k[1])}L${f(c[0] + .4)} ${f(c[1])}L${f(d[0])} ${f(d[1])}z`) + P("#1b3237", `M${f(m[0])} ${f(m[1])}L${f(k[0] + .5)} ${f(k[1])}L${f(c[0] + .4)} ${f(c[1])}L${f(d[0])} ${f(d[1])}z`, ' opacity=".34"');
    if (R() < .7) rock += line("#d3dccb", .8, `M${f(a[0] + 1)} ${f(a[1] + 5)}L${f(m[0] + .6)} ${f(m[1] - 1)}`, ` opacity="${f(.42 * (1 - t))}"`);
  }
  for (const [t, k] of [[-.52, .6], [.3, 1], [.62, .5]]) { const x = t * w, y = deep * (1.02 - Math.abs(t) * .55) + h + 6, r = 3.2 * k * (1 + w / 120); rock += P("#7d8f88", `M${f(x - r)} ${f(y)}L${f(x - r * .3)} ${f(y - r * .7)}L${f(x + r)} ${f(y - r * .3)}L${f(x + r * .5)} ${f(y + r * .9)}L${f(x - r * .4)} ${f(y + r * 1.2)}z`) + P("#3b4f50", `M${f(x + r * .1)} ${f(y + r * .1)}L${f(x + r)} ${f(y - r * .3)}L${f(x + r * .5)} ${f(y + r * .9)}L${f(x - r * .4)} ${f(y + r * 1.2)}z`); }
  // 아래로 흐르는 그늘과 흙
  const under = `M${f(-w)} 0${Array.from({ length: n + 1 }, (_, i) => `L${f(tips[i][0])} ${f(tips[i][1])}`).join("")}L${f(w)} 0z`;
  rock += P("url(#u)", under);
  const lip = (y, p) => { let d = `M${f(-w)} 0`; const pts = Array.from({ length: n * 2 + 1 }, (_, i) => { const a = Math.PI * (1 - i / n / 2); return [Math.cos(a) * w * (1 + .035 * Math.sin(i * 1.15)), Math.sin(a) * h * (1 + .06 * Math.sin(i * .85)) + y + (i % 2 ? p : 0) * (.6 + R())]; }); d += `L${f(pts[0][0])} ${f(pts[0][1])}${smooth(pts)}L${f(w)} 0z`; return d; };
  soil = P("#4b3a30", lip(5.5, 2.4)) + P("#6b5140", lip(4, 2));
  for (let i = 0; i < w * 1.5; i++) { const a = Math.PI * R(), x = Math.cos(a) * w * .985, y = Math.sin(a) * h * .985; fringe += leaf(x, y - 1, Math.PI / 2 + S() * .5 - x / w * .3, 4.5 + R() * 6.5); }
  for (const t of [-.62, .18, .7]) { const x = t * w, y = Math.sqrt(1 - t * t) * h; let d = `M${f(x)} ${f(y)}`, px = x, py = y; const len = 10 + R() * deep * .5; for (let i = 0; i < 4; i++) d += `q${f(S() * 5)} ${f(len / 8)} ${f((px = S() * 3))} ${f(len / 4)}`; hang += line("#35594a", 1.3, d) + P("#4d8057", Array.from({ length: 6 }, (_, i) => leaf(x + S() * 2.5, y + len * (i + .6) / 6, Math.PI / 2 + (i % 2 ? 1 : -1) * .9, 3.6)).join("")); }
  const top = (k, y = 0) => { const p = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.cos(a) * w * k * (1 + .03 * Math.sin(a * 3 + 1)), Math.sin(a) * h * k * (1 + .05 * Math.sin(a * 2)) + y]; }); return `M${f(p[0][0])} ${f(p[0][1])}${smooth(p)}z`; };
  let turf = P("#3b6b4d", top(1)) + P("#4d8057", top(.95, -h * .035)) + P("#74a468", `M${f(-w * .86)} ${f(-h * .1)}Q${f(-w * .7)} ${f(-h * .86)} ${f(-w * .06)} ${f(-h * .85)}Q${f(w * .5)} ${f(-h * .8)} ${f(w * .34)} ${f(-h * .46)}Q${f(-w * .1)} ${f(-h * .3)} ${f(-w * .42)} ${f(h * .06)}Q${f(-w * .78)} ${f(h * .32)} ${f(-w * .86)} ${f(-h * .1)}z`, ' opacity=".55"');
  let tufts = "", dots = ""; for (let i = 0; i < w * .7; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * .84, x = Math.cos(a) * r * w, y = Math.sin(a) * r * h; (i % 3 ? tufts += leaf(x, y, -Math.PI / 2 - .4, 3.4) + leaf(x, y, -Math.PI / 2 + .35, 4) : dots += leaf(x, y, -Math.PI / 2, 4.6)); }
  turf += P("#35644a", tufts, ' opacity=".75"') + P("#8fbb78", dots, ' opacity=".8"');
  return `<linearGradient id="u" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f(h * .4)}" y2="${f(deep + h)}"><stop stop-color="#14292f" stop-opacity="0"/><stop offset="1" stop-color="#14292f" stop-opacity=".62"/></linearGradient>${rock}${soil}${hang}${turf}${P("#3b6b4d", fringe)}${P("#659a62", Array.from({ length: Math.round(w * .5) }, () => { const a = Math.PI * (.45 + R() * .55), x = Math.cos(a) * w * .97, y = Math.sin(a) * h * .97; return leaf(x, y - 1.5, Math.PI / 2 + S() * .5, 4 + R() * 4); }).join(""))}`;
}
/** 잎이 우거진 덩이 하나: 그늘 → 빛 받는 왼쪽 위 */
function leafy(x, y, r, tones = ["#1f4a42", "#2f6b56", "#4a8f64", "#79b26d"], size = r * .42) {
  return tones.map((c, k) => { const q = [1, .9, .7, .42][k], ox = x - r * k * .13, oy = y - r * k * .17; let d = k < 2 ? `M${f(ox - r * q * .84)} ${f(oy)}a${f(r * q * .84)} ${f(r * q * .8)} 0 1 0 ${f(r * q * 1.68)} 0a${f(r * q * .84)} ${f(r * q * .8)} 0 1 0 ${f(-r * q * 1.68)} 0z` : ""; for (let i = 0; i < [26, 26, 22, 12][k]; i++) { const a = R() * 6.283, e = k < 2 ? .72 + R() * .26 : Math.sqrt(R()), px = ox + Math.cos(a) * e * r * q, py = oy + Math.sin(a) * e * r * q * .94; d += leaf(px, py, Math.atan2(py - oy, px - ox) + S() * .7 + (k > 1 ? .5 : 0), size * (.62 + R() * .5)); } return P(c, d); }).join("");
}
const PROPS = {
  oak: () => drop(27) + P("#5d3f30", "M-7 2C-4-6-4.500-16-9-30L-20-42-17-44-7-35-4-48H2L3-34 14-46 17-43 7-28C4-16 4.500-7 9 2Q4 4 1 3Q-3 5-7 2z") + P("#8a6246", "M-7 2C-4-6-4.500-16-9-30L-20-42-17-44-7-35-4-48H-1L-3-30C-1.500-16-2-6-2 3.500Q-5 4-7 2z") + line("#432c24", .9, "M1-6C2-14 1-20 3-27M-4-10C-4-15-5-19-6-23")
    + leafy(0, -52, 22, ["#1b423c", "#22554a"]) + leafy(24, -47, 14) + leafy(-25, -44, 14) + leafy(11, -40, 11, ["#1f4a42", "#2a6150", "#3b7d5c"]) + leafy(-10, -41, 12, ["#1f4a42", "#2a6150", "#3b7d5c", "#5b9a66"]) + leafy(14, -61, 17) + leafy(-14, -60, 18) + leafy(0, -72, 16),
  fir: () => { let out = drop(17) + P("#5a3d2e", "M-3 1V-14H3V1Q0 3-3 1z") + P("#7d573e", "M-3 1V-14H-.5V2Q-2 2-3 1z"); for (let i = 0; i < 5; i++) { const y = -9 - i * 13.5, w = 20 - i * 3.4, h = 25 - i * 1.6, n = 6 - (i > 2); let a = `M0 ${f(y - h)}`, edge = []; for (let k = 0; k <= n; k++) { const t = k / n * 2 - 1; edge.push([t * w, y + (1 - t * t) * 4 + (k % 2 ? -3.4 : 1.2)]); }
    a += `Q${f(-w * .24)} ${f(y - h * .4)} ${f(edge[0][0])} ${f(edge[0][1])}` + edge.slice(1).map(([x, q], k) => `Q${f((edge[k][0] + x) / 2)} ${f(Math.max(q, edge[k][1]) + 2.4)} ${f(x)} ${f(q)}`).join("") + `Q${f(w * .24)} ${f(y - h * .4)} 0 ${f(y - h)}z`;
    out += P(["#1e4c45", "#22554a", "#275f50", "#2d6a55", "#33745a"][i], a) + P("#5a9a6c", `M0 ${f(y - h)}Q${f(-w * .24)} ${f(y - h * .4)} ${f(edge[0][0])} ${f(edge[0][1])}Q${f(-w * .84)} ${f(y + .5)} ${f(edge[1][0])} ${f(edge[1][1])}Q${f(-w * .3)} ${f(y - h * .34)} 0 ${f(y - h)}z`, ' opacity=".78"') + P("#173f3a", `M${f(-w * .72)} ${f(y - 2)}Q0 ${f(y + 5)} ${f(w * .74)} ${f(y - 2)}L${f(w)} ${f(y - 1)}Q${f(w * .6)} ${f(y + 6)} 0 ${f(y + 6)}T${f(-w * .72)} ${f(y - 2)}z`, ' opacity=".28"'); } return out; },
  // 통나무집: 불 켜진 창
  cabin: () => { const logs = [0, 1, 2, 3, 4].map(i => `<rect x="-23" y="${-6.600 - i * 6.2}" width="30" height="7" rx="3.4" fill="${i % 2 ? "#a87750" : "#b5845a"}"/><path d="M-20 ${f(-5.200 - i * 6.2)}H4" stroke="#d5a878" stroke-width="1" stroke-linecap="round"/><path d="M-20 ${f(-1.100 - i * 6.2)}H5" stroke="#7a5138" stroke-width="1"/>`).join("");
    return drop(33, 9) + P("#7c5239", "M6 1L25-7V-33L15-47 6-31z") + [0, 1, 2, 3].map(i => line("#5d3b2b", 1, `M6 ${f(-5.200 - i * 6.2)}L25 ${f(-12.600 - i * 5.6)}`)).join("") + logs + [0, 1, 2, 3, 4].map(i => `<circle cx="-21" cy="${f(-3.100 - i * 6.2)}" r="2.700" fill="#e0b684"/><circle cx="-21" cy="${f(-3.100 - i * 6.2)}" r="1.200" fill="none" stroke="#a87750" stroke-width=".8"/>`).join("")
      + P("#4e3226", "M-6 .6V-15Q-6-20-1-20T4-15V.6z") + P("#6f4a35", "M-4.500 .6V-14.500Q-4.500-18.500-1-18.500T2.500-14.500V.6z") + `<circle cx="1" cy="-8" r=".9" fill="#ffd27a"/>` + `<circle cx="-14" cy="-15" r="17" fill="url(#w)" opacity=".55"/><rect x="-18.500" y="-20" width="9" height="9.500" rx="2" fill="#54362a"/><rect x="-17.200" y="-18.700" width="6.400" height="6.900" rx="1" fill="#ffdf87"/><path d="M-14-18.700V-11.800M-17.200-15.300H-10.800" stroke="#54362a" stroke-width="1"/><path d="M12.500-15.500 19-18.200V-26.500L12.500-24z" fill="#4a2f25"/><path d="M13.500-17.100 18-19V-25L13.500-23.200z" fill="#ffd27a"/>`
      + P("#6d7f7a", "M9-46V-62L16-64.500V-49z") + P("#93a297", "M9-46V-62L12-63V-48z") + P("#b4c0b0", "M8-61.500 12.500-64.500 18-65.500 13-62z") + P("#2c5a4e", "M-29-30-12-52Q-10-54.500-7-54.500L12-51.500 28-31.500 24-29.500 14-43 5-28.500Q3-27 0-27.500L-26-28.500Q-29.500-28-29-30z") + P("#3f7a5e", "M-29-30-12-52Q-10-54.500-7-54.500L12-51.500 5-31Q4-28.500 1-28.800L-26-29.200Q-29.500-28-29-30z") + [0, 1, 2].map(r => P(["#2f6552", "#3a7359", "#498a64"][r], Array.from({ length: 6 }, (_, k) => { const x = -23 + r * 5 + k * 5.2, y = -33 - r * 6.4; return `M${f(x)} ${f(y)}h5v2.200q-2.500 3.200-5 0z`; }).join(""), ' opacity=".8"')).join("") + P("#9acb84", "M-24-37Q-19-40-15-38T-7-39Q-9-44-14-45T-19-43z", ' opacity=".55"')
      + [[13, -70, 3.2, .42], [16, -78, 4.4, .3], [21, -88, 5.6, .18]].map(([x, y, r, o]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfeadb" opacity="${o}"/>`).join(""); },
  fire: () => `<circle cx="0" cy="-8" r="34" fill="url(#w)" opacity=".85"/>` + [-13, -7, 0, 7, 13].map((x, i) => { const y = Math.sqrt(1 - (x / 14) ** 2) * 5; return P(i < 2 ? "#9fab9d" : "#6d7f7a", `M${x - 4} ${f(y + 1)}Q${x - 4.500} ${f(y - 4)} ${x} ${f(y - 4.500)}T${x + 4} ${f(y + 1)}Q${x} ${f(y + 3)} ${x - 4} ${f(y + 1)}z`); }).join("") + line("#6b452f", 4, "M-9 0L7-6M9 0L-7-6") + line("#a3714b", 1.4, "M-9-1.200L6-6.800") + P("#ff8a3c", "M-7-4C-9-12-3-15-3-22C2-19 3-16 3-13C5-15 5-17 5-18C9-13 8-7 6-4Q0-1-7-4z") + P("#ffc94f", "M-4-4C-5-9-1-11-1-16C3-12 5-8 3-4Q0-2-4-4z") + P("#fff2b0", "M-2-4C-2-7 0-8 0-11C2-8 2.500-6 1.500-4Q0-3-2-4z"),
  shrooms: () => { const cap = (x, y, k, g) => `<circle cx="${x}" cy="${f(y - 21 * k)}" r="${f(27 * k)}" fill="url(#c)"/>` + P("#e8f1dc", `M${f(x - 3.4 * k)} ${f(y - 17 * k)}H${f(x + 3.4 * k)}Q${f(x + 2.4 * k)} ${f(y - 7 * k)} ${f(x + 5 * k)} ${y}Q${x} ${f(y + 2.4 * k)} ${f(x - 5 * k)} ${y}Q${f(x - 2.4 * k)} ${f(y - 7 * k)} ${f(x - 3.4 * k)} ${f(y - 17 * k)}z`) + P("#a9c4b4", `M${f(x + .6 * k)} ${f(y - 17 * k)}H${f(x + 3.4 * k)}Q${f(x + 2.4 * k)} ${f(y - 7 * k)} ${f(x + 5 * k)} ${y}Q${f(x + 3 * k)} ${f(y + 1.4 * k)} ${f(x + 1.400 * k)} ${f(y + 1.5 * k)}Q${f(x + 1.5 * k)} ${f(y - 8 * k)} ${f(x + .6 * k)} ${f(y - 17 * k)}z`) + oval(x, y - 15.5 * k, 14 * k, 4.6 * k, "#bff5e2") + Array.from({ length: 9 }, (_, i) => line("#6cc9b6", .7 * k, `M${x} ${f(y - 17 * k)}L${f(x + (i - 4) * 3.2 * k)} ${f(y - (12.4 - Math.abs(i - 4) * .55) * k)}`)).join("") + P(g[0], `M${f(x - 15.5 * k)} ${f(y - 16 * k)}C${f(x - 15 * k)} ${f(y - 32 * k)} ${f(x + 15 * k)} ${f(y - 32 * k)} ${f(x + 15.5 * k)} ${f(y - 16 * k)}Q${x} ${f(y - 21 * k)} ${f(x - 15.5 * k)} ${f(y - 16 * k)}z`) + P(g[1], `M${f(x - 15.5 * k)} ${f(y - 16 * k)}C${f(x - 15 * k)} ${f(y - 29 * k)} ${f(x - 4 * k)} ${f(y - 29 * k)} ${f(x + 2 * k)} ${f(y - 27.4 * k)}C${f(x - 6 * k)} ${f(y - 26 * k)} ${f(x - 9 * k)} ${f(y - 22 * k)} ${f(x - 9 * k)} ${f(y - 18.2 * k)}Q${f(x - 13 * k)} ${f(y - 17.2 * k)} ${f(x - 15.5 * k)} ${f(y - 16 * k)}z`) + [[2, -24, 2], [8, -21, 1.5], [-4, -21.500, 1.4]].map(([a, b, r]) => oval(x + a * k, y + b * k, r * k, r * k * .8, "#eafff6")).join("");
    return drop(20, 5) + cap(11, -3, .78, ["#2f8f86", "#56b7a4"]) + cap(-7, 2, 1.35, ["#2a8480", "#5cc0aa"]) + cap(9, 8, .46, ["#37a093", "#7dd6bd"]); },
  stump: () => drop(17, 5) + P("#5d3f30", "M-13-12Q-12-4-17 2Q-9 1-7 4Q0 2 6 4.500Q9 1 16 2Q11-4 12-12z") + P("#8a6246", "M-13-12Q-12-4-17 2Q-9 1-7 4Q-4 3-2 3Q-4-4-4-9z") + oval(-.5, -12, 12.600, 5, "#d9ae7c") + `<ellipse cx="-.5" cy="-12" rx="8.500" ry="3.200" fill="none" stroke="#b4835a" stroke-width="1"/><ellipse cx="-.5" cy="-12" rx="4.500" ry="1.600" fill="none" stroke="#b4835a" stroke-width="1"/>` + line("#a3714b", 2.600, "M2-13L17-34") + line("#d9ae7c", .9, "M1.500-14L16-34.500") + P("#7f9296", "M-3-15Q-1-21 5-24L9-18Q6-13 1-11z") + P("#c3d1d0", "M-3-15Q-1-21 5-24L6.500-21.500Q2-19 0-13z"),
  stones: () => [[-14, -2, .95, -4], [12, -4, 1.15, 5], [0, -9, .8, 0]].map(([x, y, k, a]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${drop(9, 3)}${P("#6d7f7a", "M-7 1L-8-20Q-7-30 0-31Q7-30 8-19L7 1Q0 4-7 1z")}${P("#a3b0a0", "M-7 1L-8-20Q-7-30 0-31Q-2-28-2-19L-1 3Q-5 2-7 1z")}${line("#a8f3dc", 1.500, "M2-22L4-18 1.500-14 3.500-10")}${P("#6ba065", "M-8-20Q-7-30 0-31Q5-30 7-25Q3-23 1-26T-4-23T-8-20z")}</g>`).join(""),
  lantern: () => drop(5, 2) + line("#5d3f30", 3, "M0 1V-37Q0-41 5-41H12") + line("#8a6246", 1, "M-.8 0V-37Q-.6-42 5-42") + line("#3d2a22", 1, "M11-41V-36") + `<circle cx="11" cy="-29" r="22" fill="url(#w)"/>` + P("#4b3a30", "M6.500-35L11-38 15.500-35V-33H6.500zM7-24H15V-21.500Q11-20 7-21.500z") + P("#ffe28f", "M7.500-33H14.500L14-24H8z") + P("#fff8d8", "M9.300-32H12L11.500-25H9.600z") + line("#4b3a30", .9, "M7.400-33L8-24M14.600-33L14-24"),
  shroom: () => drop(8, 2.4) + shroom(0, 1, .9, "#d95f45", "#ef8a62") + shroom(9, 3, .55, "#d95f45", "#ef8a62"),
  fern: () => fern(0, 1, 17, "#2b6450", "#4f9267"),
  rock: () => drop(14, 4) + P("#6d7f7a", "M-14 1Q-16-7-9-12Q-3-17 4-15Q12-13 14-5Q15 0 11 2Q0 4-14 1z") + P("#a3b0a0", "M-14 1Q-16-7-9-12Q-3-17 4-15Q-1-9-2-5Q-9-4-11 2z") + P("#6ba065", "M-11-10Q-3-17 4-15Q9-14 11-11Q6-9 2-12T-5-10T-11-10z")
};
/* [이름, 반너비, 밑 깊이, [소품, x, y, 크기]…] */
const ISLES = {
  oak: [42, 36, ["oak", -3, 1, 1.05], ["shroom", 21, 8, .95], ["fern", -27, 8, .7]],
  cabin: [50, 42, ["fir", 25, -8, .82], ["cabin", -9, 6, .98], ["shroom", 27, 10, .7]],
  camp: [44, 36, ["fir", -21, -7, 1], ["fir", 22, -9, .78], ["fire", 3, 7, .82]],
  shrooms: [38, 34, ["shrooms", 0, 2, 1.12], ["fern", 21, 6, .62]],
  axe: [40, 34, ["fir", -15, -6, 1.08], ["stump", 11, 5, .9]],
  stones: [40, 34, ["stones", 0, -9, .92]]
};
const small = (name, view, body) => fs.writeFileSync(`${OUT}${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}"><defs>${defs}</defs>${body}</svg>`);
for (const [name, [w, deep, ...props]] of Object.entries(ISLES)) small(`isle-${name}`, "-60 -100 120 170", isle(w, w * .46, deep) + props.map(([p, x, y, s]) => group(x, y, s, PROPS[p]())).join(""));
for (const n of fs.readdirSync(OUT)) if (n === "near.svg") fs.unlinkSync(OUT + n);
console.log(fs.readdirSync(OUT).map(n => `${n} ${Math.round(fs.statSync(OUT + n).size / 1024)}KB`).join("  "));
