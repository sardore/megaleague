/* 산호 바다와 그 앞에 떠 있는 섬들을 그린다. 길은 위의 밝은 물결에서 시작해 아래의 어두운 바닥으로 내려간다.
   배경은 겹마다 한 장이고 스크롤에 따라 다른 빠르기로 움직인다. 폰에는 가운데 400 남짓만 보인다.
   node tools/build-sea-scene.mjs → assets/media/road/sea-*.svg */
import fs from "node:fs";
import { W, H, OUT, R, S, f, mix, save, mist, smooth, shape, leaf, P, line, group, oval, crag, lipOf, topOf, isle, small } from "./scene-pen.mjs";

const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const down = (id, ...stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${H}">${stops.map(([at, c, a = 1]) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;

/* ── 바다 풀과 산호 ── */
/** 다시마: 물결치는 띠 줄기와 양옆으로 엇갈리는 긴 잎 */
function kelp(x, y, tall, c, lit, k = 1) {
  const n = Math.max(6, Math.round(tall / (15 * k))), ph = R() * 6, at = t => [x + Math.sin(t * 5 + ph) * tall * .045 * (1 + t), y - tall * t], l = [], r = [];
  for (let i = 0; i <= n; i++) { const [a, b] = at(i / n), w = 2.6 * k * (1 - i / n * .75); l.push([a - w, b]); r.push([a + w, b]); }
  let dark = shape(l, r), light = "";
  for (let i = 1; i <= n; i++) { const [a, b] = at(i / n), side = i % 2 ? 1 : -1, len = (36 - i / n * 14) * k * (.85 + R() * .3); const d = leaf(a, b, -Math.PI / 2 + side * (.75 + R() * .25), len); if (side > 0) dark += d; else light += d; }
  return P(c, dark) + P(lit, light);
}
/** 가지 산호: 끝이 둥근 굵은 가지가 갈라지며 가늘어진다. tones = [그늘, 몸, 빛] */
function antler(x, y, size, tones, spread = 1, arms = 5) {
  const runs = [];
  const grow = (x0, y0, a, len, w, depth) => { const bend = S() * .3, x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len, mx = (x0 + x1) / 2 + Math.cos(a + 1.57) * len * bend, my = (y0 + y1) / 2 + Math.sin(a + 1.57) * len * bend; runs.push([w, `M${f(x0)} ${f(y0)}Q${f(mx)} ${f(my)} ${f(x1)} ${f(y1)}`]); if (depth) for (const s of [-1, 1]) if (depth > 1 || R() < .8) grow(x1, y1, a + s * (.32 + R() * .3), len * (.62 + R() * .16), w * .74, depth - 1); };
  for (let i = 0; i < arms; i++) { const t = arms > 1 ? i / (arms - 1) * 2 - 1 : 0; grow(x + t * size * .1, y, -Math.PI / 2 + t * .85 * spread, size * (.42 - Math.abs(t) * .1), size * .13, 2); }
  return runs.map(([w, d]) => line(tones[0], f(w + size * .035), d)).join("") + runs.map(([w, d]) => line(tones[1], f(w), d)).join("") + runs.map(([w, d]) => line(tones[2], f(w * .36), d, ` transform="translate(${f(-w * .2)} ${f(-w * .12)})"`)).join("");
}
/** 부채 산호: 잔가지가 그물처럼 펼쳐진 납작한 부채 */
function fan(x, y, size, tones) {
  let web = "", veins = "";
  const rim = range(15, i => { const t = i / 14 * 2 - 1, a = -Math.PI / 2 + t * 1.15, q = size * (.94 + .07 * Math.sin(i * 2.1)) * (1 - Math.abs(t) * .1); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  for (let i = 0; i < 15; i += 2) veins += `M${x} ${y}Q${f(mix(x, rim[i][0], .35) + (rim[i][0] - x) * .02)} ${f(mix(y, rim[i][1], .55))} ${f(rim[i][0])} ${f(rim[i][1])}`;
  for (let k = 3; k < 8; k++) web += rim.slice(1).map(([a, b], i) => { const [c, d] = rim[i], q = k / 8.4; return `M${f(mix(x, c, q))} ${f(mix(y, d, q))}Q${f(mix(x, (a + c) / 2, q + .05))} ${f(mix(y, (b + d) / 2, q + .05))} ${f(mix(x, a, q))} ${f(mix(y, b, q))}`; }).join("");
  return P(tones[0], `M${x} ${y}L${f(rim[0][0])} ${f(rim[0][1])}${smooth(rim)}z`, ' opacity=".62"') + line(tones[1], f(size * .026), web) + line(tones[1], f(size * .05), veins) + line(tones[2], f(size * .018), veins, ` transform="translate(${f(-size * .012)} 0)"`) + line(tones[0], f(size * .1), `M${x} ${f(y + size * .06)}V${f(y - size * .1)}`);
}
/** 관 해면: 속이 빈 둥근 통들 */
const tubes = (x, y, s, tones) => [[-.62, .72, .8], [.62, .62, .74], [0, 1.15, 1], [-.28, .5, .66], [.34, .38, .6]].map(([dx, tall, k]) => { const a = x + dx * s, w = s * .24 * k, t = y - s * tall, lean = dx * s * .16; return P(tones[0], `M${f(a - w * .72)} ${f(y + 1)}Q${f(a - w * 1.1)} ${f((y + t) / 2)} ${f(a + lean - w)} ${f(t)}H${f(a + lean + w)}Q${f(a + w * 1.06)} ${f((y + t) / 2)} ${f(a + w * .72)} ${f(y + 1)}Q${f(a)} ${f(y + w * .5)} ${f(a - w * .72)} ${f(y + 1)}z`) + P(tones[1], `M${f(a - w * .72)} ${f(y + 1)}Q${f(a - w * 1.1)} ${f((y + t) / 2)} ${f(a + lean - w)} ${f(t)}H${f(a + lean + w * .3)}Q${f(a + w * .2)} ${f((y + t) / 2)} ${f(a + w * .1)} ${f(y + 1.6)}Q${f(a - w * .4)} ${f(y + 1.6)} ${f(a - w * .72)} ${f(y + 1)}z`) + oval(a + lean, t, w * 1.12, w * .5, tones[2]) + oval(a + lean, t + w * .06, w * .74, w * .3, tones[3]); }).join("");
/** 뇌산호: 구불구불한 골이 난 둥근 덩이 */
const brain = (x, y, r, tones) => P(tones[0], `M${x - r} ${y}C${f(x - r * 1.08)} ${f(y - r * 1.15)} ${f(x + r * 1.08)} ${f(y - r * 1.15)} ${x + r} ${y}Q${x} ${f(y + r * .34)} ${x - r} ${y}z`) + P(tones[1], `M${f(x - r * .94)} ${f(y - r * .1)}C${f(x - r)} ${f(y - r * 1.05)} ${f(x + r * .5)} ${f(y - r * 1.1)} ${f(x + r * .62)} ${f(y - r * .42)}Q${f(x + r * .1)} ${f(y + r * .1)} ${f(x - r * .94)} ${f(y - r * .1)}z`)
  + line(tones[2], f(r * .085), [[-.7, -.24], [-.46, -.5], [-.12, -.66], [.24, -.6], [-.36, -.14], [.02, -.3], [.4, -.26], [.66, -.36]].map(([a, b], i) => `M${f(x + a * r)} ${f(y + b * r)}q${f(r * .1)} ${f(-r * .16)} ${f(r * .16)} ${f(i % 2 ? r * .06 : -r * .02)}t${f(r * .15)} ${f(r * .07)}`).join(""));
/** 불가사리 */
const star = (x, y, r, tones) => { const d = q => range(10, i => { const a = i / 10 * Math.PI * 2 - Math.PI / 2, k = (i % 2 ? .42 : 1) * r * q; return [x + Math.cos(a) * k, y + Math.sin(a) * k * .62]; }).map(([a, b], i) => `${i ? "L" : "M"}${f(a)} ${f(b)}`).join("") + "z"; return `<path d="${d(1)}" fill="${tones[0]}" stroke="${tones[0]}" stroke-width="${f(r * .34)}" stroke-linejoin="round" transform="translate(0 ${f(r * .16)})"/><path d="${d(1)}" fill="${tones[1]}" stroke="${tones[1]}" stroke-width="${f(r * .34)}" stroke-linejoin="round"/>` + line(tones[2], f(r * .12), range(5, i => { const a = i / 5 * Math.PI * 2 - Math.PI / 2; return `M${f(x)} ${f(y)}L${f(x + Math.cos(a) * r * .72)} ${f(y + Math.sin(a) * r * .45)}`; }).join("")); };
const bubbles = list => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d8fbff" fill-opacity=".22" stroke="#e6fdff" stroke-width="${f(r * .2)}" stroke-opacity=".85"/>` + oval(x - r * .34, y - r * .36, r * .2, r * .14, "#ffffff")).join("");

const PINK = ["#a8345c", "#ee6f8e", "#ffb3c0"], ORANGE = ["#b4502c", "#f59055", "#ffcf9a"], VIOLET = ["#5a3f9c", "#9a78e0", "#d3bdff"], GOLD = ["#b87a22", "#f2bd4d", "#ffe49a", "#7a4a16"], AQUA = ["#1f7f86", "#4fc4bd", "#a9f0dd", "#10565f"];

/* ── 배경 ── */
/* 1. 물빛: 해가 든 수면에서 깊은 바닥까지 */
const waves = (y, a, n, o) => P("#e9fff4", range(n, () => { const x = R() * W, q = y + R() * a, L = 26 + R() * 80, t = 1.4 + q / 40; return `M${f(x - L)} ${f(q)}Q${f(x - L * .4)} ${f(q - t * 1.6)} ${f(x)} ${f(q - t * .5)}T${f(x + L)} ${f(q)}Q${f(x + L * .4)} ${f(q + t * 1.2)} ${f(x)} ${f(q + t * .8)}T${f(x - L)} ${f(q)}z`; }).join(""), ` opacity="${o}"`);
save("sea-glow", P("url(#d)", `M0 0H${W}V${H}H0z`) + `<ellipse cx="800" cy="-10" rx="700" ry="620" fill="url(#g)"/>` + waves(6, 34, 46, .5) + waves(40, 90, 40, .22),
  down("d", [0, "#6fc9c6"], [.1, "#3fa3ae"], [.3, "#1f7893"], [.52, "#14557a"], [.76, "#0c3557"], [1, "#071f3a"]) + `<radialGradient id="g"><stop stop-color="#f3ffe6" stop-opacity=".95"/><stop offset=".3" stop-color="#b9f0da" stop-opacity=".55"/><stop offset="1" stop-color="#4fb0b4" stop-opacity="0"/></radialGradient>`, "Min");

/* 2. 먼 바위 기둥, 가라앉은 배, 다시마 숲 */
const spire = (x, w, top, foot = H + 10) => { const n = 11, l = [], r = [], ph = R() * 6; for (let i = 0; i <= n; i++) { const t = i / n, y = mix(top, foot, t), k = w * (.34 + .66 * t ** .8) * (1 + .13 * Math.sin(i * 2.3 + ph)) * (i ? 1 : .55); l.push([x - k + Math.sin(i * 1.7 + ph) * w * .06, y]); r.push([x + k * (.9 + R() * .16), y]); } return [l, r]; };
const farRock = (x, w, top, c, lit) => { const [l, r] = spire(x, w, top), edge = x < 800 ? r : l, s = x < 800 ? -1 : 1; return P(c, shape(l, r)) + P(lit, shape(edge, edge.map(([a, y], i) => [a + s * w * (.18 + .1 * Math.sin(i * 1.9)), y])), ' opacity=".55"'); };
const ship = () => { const hull = "#17486a", lit = "#2f7391"; return `<g transform="translate(838 1268) rotate(-9)">` + P(hull, "M-150-44Q-120-34-60-36T70-44L128-64Q122-14 84 22Q20 50-70 40Q-126 24-150-44z") + P(lit, "M-150-44Q-120-34-60-36T70-44L128-64L126-54L72-33Q0-24-60-25T-146-32z") + line("#0f3654", 3, "M-134-8Q-40 16 108-18M-112 14Q-30 34 88 6") + range(5, i => oval(-84 + i * 38, -4 + (i % 2) * 2, 6.5, 6.5, "#0c2e49")).join("")
  + P(hull, "M-66-34L-52-190L-46-190L-52-34zM36-38L52-150L57-150L50-38z") + P(hull, "M-92-150L-6-162L-5-156L-91-144zM22-118L88-124L88-119L22-113z") + P(lit, "M-88-144L-52-149L-52-84Q-66-92-74-78Q-80-98-90-92zM-44-150L-10-155Q-16-122-4-104Q-22-110-28-92Q-34-104-46-98z", ' opacity=".55"') + line(hull, 2.2, "M-49-188L-148-42M-49-188L48-42M54-148L120-60") + `</g>`; };
const xs = (n, gap) => range(n, i => (i + .5 + S() * .34) * W / n).filter(x => Math.abs(x - 800) > gap);
save("sea-far", [[120, 92, 760], [330, 70, 900], [520, 58, 820], [668, 40, 1010], [962, 46, 960], [1120, 74, 800], [1300, 66, 930], [1490, 96, 740]].map(([x, w, t]) => farRock(x, w, t, "#1d6383", "#3f93a4")).join("") + ship() + `<path fill="url(#m)" d="M0 700H${W}V${H}H0z"/>`
  + xs(26, 90).map(x => kelp(x, H + 10, 300 + R() * 330, "#174f6b", "#2a7583", 1.15)).join("") + P("#123f5e", `M0 ${H}V1446${smooth(range(17, i => [i * 100, 1446 + Math.sin(i * 1.4) * 16]))}V${H}z`) + `<path fill="url(#n)" d="M0 900H${W}V${H}H0z"/>`,
  mist("m", 760, 1500, "#1a5f7e", 0, .72) + mist("n", 1000, 1500, "#0c3557", 0, .7));

/* 3. 수면에서 내리는 빛줄기 */
save("sea-rays", [[470, 90, .26], [640, 60, .34], [775, 120, .42], [930, 56, .3], [1080, 110, .26]].map(([x, w, o]) => { const lean = (x - 800) * .55; return P("url(#r)", `M${x - w * .3} -20H${x + w * .5}L${f(x + lean + w * 1.9)} 1180H${f(x + lean - w * 1.2)}z`, ` opacity="${o}"`); }).join(""), `<linearGradient id="r" x2="0" y2="1"><stop stop-color="#f1ffe8" stop-opacity=".95"/><stop offset=".45" stop-color="#b8f2e0" stop-opacity=".42"/><stop offset="1" stop-color="#8fdcd6" stop-opacity="0"/></linearGradient>`, "Min");

/* 4. 길 양옆의 바위벽: 턱마다 산호가 자란다 */
const BACK = { pink: ["#4c2f5c", "#8c4a72", "#c97c93"], orange: ["#54404f", "#9b6656", "#d69b76"], violet: ["#2f3a78", "#5562a6", "#8d9ad6"], gold: ["#4c5a50", "#8f8b57", "#cfc07a", "#2b3a40"], aqua: ["#14506a", "#2f8791", "#6cc6bd", "#0c3a52"] };
/** 산호가 자라는 바위 기둥. cx 는 가운데, ledges = [높이, 가운데에서 나온 길이(왼쪽은 음수)]. 위로 갈수록 가늘다 */
function pillar(cx, half, top, ledges, c, lit, crack) {
  const edge = s => { const mine = ledges.filter(([, x]) => Math.sign(x) === s), pts = [[s * half * .34, top + 6]]; let y0 = top; for (const [y, x] of mine) { const body = s * half * (.6 + .4 * (y - top) / (H - top)); if (y - y0 > 90) pts.push([body * (.92 + R() * .16), mix(y0, y, .55)]); pts.push([body * .96, y - 34], [x - s * 20, y - 7], [x, y + 3], [x - s * 5, y + 24], [x - s * 28, y + 44], [body * 1.02, y + 78]); y0 = y + 78; } if (H - y0 > 120) pts.push([s * half * 1.02, mix(y0, H, .5)]); pts.push([s * half * 1.2, H + 20]); return pts.map(([x, y]) => [cx + x, y]); };
  const l = edge(-1), r = edge(1), curve = p => p.slice(1).map(([x, y], i) => { const [q, w] = p[i]; return `Q${f(mix(q, x, .5) + S() * 6)} ${f(mix(w, y, .5) + S() * 5)} ${f(x)} ${f(y)}`; }).join("");
  let art = P(c, `M${f(l[0][0])} ${f(l[0][1])}Q${f(cx)} ${f(top - 26)} ${f(r[0][0])} ${f(r[0][1])}${curve(r)}L${f(l.at(-1)[0])} ${H + 20}${curve(l.slice().reverse())}z`);
  art += P(lit, `M${f(l[0][0])} ${f(l[0][1])}Q${f(cx)} ${f(top - 26)} ${f(r[0][0])} ${f(r[0][1])}Q${f(cx)} ${f(top + 4)} ${f(l[0][0])} ${f(l[0][1])}z`);
  for (let i = 0; i < half / 7; i++) { const y = top + 40 + R() * (H - top - 60), a = cx + S() * half * .62, k = half * (.14 + R() * .2); art += P(crack, `M${f(a)} ${f(y)}L${f(a + k)} ${f(y - k * .2)}L${f(a + k * .84)} ${f(y + k * .7)}L${f(a + k * .1)} ${f(y + k * .56)}z`, ` opacity="${f(.22 + R() * .34)}"`); }
  for (const [y, x] of ledges) { const s = Math.sign(x), root = s * half * .1; art += P(lit, `M${f(cx + root)} ${f(y - 15)}Q${f(cx + mix(root, x, .5))} ${f(y - 24)} ${f(cx + x - s * 22)} ${f(y - 9)}Q${f(cx + x + s * 3)} ${f(y - 4)} ${f(cx + x)} ${f(y + 5)}Q${f(cx + x - s * 24)} ${f(y + 9)} ${f(cx + mix(root, x, .52))} ${f(y + 3)}T${f(cx + root)} ${f(y - 15)}z`) + P(lit, `M${f(cx + x)} ${f(y + 8)}L${f(cx + x - s * 6)} ${f(y + 25)}L${f(cx + x - s * 20)} ${f(y + 37)}L${f(cx + x - s * 17)} ${f(y + 13)}z`, ' opacity=".5"'); }
  return art;
}
const M = x => W - x, ROCK = ["#0f3f5b", "#2f7c8a", "#2a6c80"], reeds = (x, y, n, tall, k = 1.5) => range(n, i => kelp(x + (i - (n - 1) / 2) * 34 * k + S() * 12, y, tall * (.7 + R() * .5), "#0d3d58", "#23717c", k)).join("");
save("sea-mid", reeds(560, 1210, 3, 520) + reeds(M(560), 1120, 3, 520) + reeds(330, 1470, 4, 640, 1.8) + reeds(M(330), 1470, 4, 700, 1.8) + reeds(60, 1470, 3, 560, 1.8) + reeds(M(70), 1470, 3, 520, 1.8)
  + pillar(150, 120, 640, [[800, 170], [1010, -170], [1130, 176], [1320, -160]], ...ROCK) + pillar(M(170), 126, 580, [[760, -176], [930, 160], [1150, -180], [1330, 170]], ...ROCK)
  + pillar(520, 96, 700, [[770, 128], [860, -140], [968, 156], [1178, 122], [1240, -150], [1352, 170]], ...ROCK) + pillar(M(520), 96, 610, [[700, 116], [872, 152], [960, -150], [1078, 168], [1276, 132], [1370, -150]].map(([y, x]) => [y, -x]), ...ROCK)
  + antler(610, 764, 74, BACK.pink) + fan(556, 752, 70, BACK.violet) + brain(578, 772, 22, BACK.gold) + antler(410, 854, 70, BACK.orange)
  + tubes(640, 966, 46, BACK.gold) + antler(585, 958, 70, BACK.orange) + kelp(664, 968, 150, "#0c3a52", "#23717c")
  + fan(612, 1174, 66, BACK.pink) + antler(562, 1172, 74, BACK.violet) + brain(628, 1180, 16, BACK.aqua) + fan(404, 1236, 66, BACK.aqua)
  + antler(656, 1350, 66, BACK.pink) + tubes(606, 1346, 44, BACK.aqua) + brain(680, 1354, 15, BACK.gold)
  + antler(M(600), 694, 72, BACK.orange) + kelp(M(556), 690, 190, "#0c3a52", "#23717c") + brain(M(416), 958, 24, BACK.violet) + antler(M(386), 956, 58, BACK.pink)
  + fan(M(640), 868, 72, BACK.pink) + brain(M(600), 872, 26, BACK.aqua) + antler(M(566), 862, 60, BACK.violet)
  + tubes(M(654), 1076, 48, BACK.orange.concat("#2f2a45")) + antler(M(598), 1070, 74, BACK.pink) + kelp(M(678), 1076, 130, "#0c3a52", "#23717c")
  + antler(M(616), 1272, 72, BACK.violet) + brain(M(640), 1278, 18, BACK.gold) + fan(M(566), 1268, 66, BACK.orange)
  + antler(286, 796, 78, BACK.violet) + brain(240, 800, 24, BACK.pink) + fan(20, 1006, 70, BACK.orange) + antler(300, 1126, 74, BACK.gold) + antler(30, 1316, 70, BACK.pink)
  + fan(M(306), 756, 72, BACK.aqua) + antler(M(262), 756, 60, BACK.pink) + antler(M(30), 926, 74, BACK.gold) + tubes(M(312), 1146, 50, BACK.violet.concat("#1c2450")) + brain(M(34), 1326, 28, BACK.orange)
  // 모래 바닥과 물결 자국
  + P("#123c57", `M0 ${H}V1440${smooth(range(17, i => [i * 100, 1440 + Math.sin(i * 1.7 + 1) * 9]))}V${H}z`) + P("#2a6a7c", `M0 1446V1440${smooth(range(17, i => [i * 100, 1440 + Math.sin(i * 1.7 + 1) * 9]))}V1450${smooth(range(17, i => [W - i * 100, 1450 + Math.sin((16 - i) * 1.7 + 1) * 9]))}z`)
  + line("#1f5670", 3, range(40, () => { const x = R() * W, y = 1462 + R() * 34; return `M${f(x)} ${f(y)}q14-5 28 0t28 0`; }).join("")) + antler(712, 1452, 44, BACK.orange) + star(900, 1470, 11, ["#5a3a4c", "#b06a5a", "#e0a07c"]) + brain(870, 1448, 20, BACK.violet)
  + `<path fill="url(#m)" d="M0 900H${W}V${H}H0z"/>`, mist("m", 900, 1500, "#061a33", 0, .46));

/* 5. 물고기 떼 */
const fishShape = (x, y, s, c, lit) => P(c, `M${f(x + s)} ${f(y)}Q${f(x + s * .3)} ${f(y - s * .52)} ${f(x - s * .5)} ${f(y - s * .08)}L${f(x - s)} ${f(y - s * .4)}Q${f(x - s * .8)} ${f(y)} ${f(x - s)} ${f(y + s * .4)}L${f(x - s * .5)} ${f(y + s * .08)}Q${f(x + s * .3)} ${f(y + s * .52)} ${f(x + s)} ${f(y)}z`) + P(lit, `M${f(x + s * .92)} ${f(y - s * .04)}Q${f(x + s * .3)} ${f(y - s * .5)} ${f(x - s * .46)} ${f(y - s * .08)}Q${f(x + s * .2)} ${f(y - s * .24)} ${f(x + s * .92)} ${f(y - s * .04)}z`) + `<circle cx="${f(x + s * .62)}" cy="${f(y - s * .08)}" r="${f(s * .07)}" fill="#0c2e49"/>`;
const spots = []; for (let i = 0; spots.length < 12 && i < 400; i++) { const p = [30 + R() * 200, 14 + R() * 72]; if (spots.every(([a, b]) => Math.hypot(a - p[0], (b - p[1]) * 1.8) > 34)) spots.push(p); }
fs.writeFileSync(`${OUT}sea-school.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 100">${spots.map(([x, y]) => fishShape(x, y, 12 + R() * 4, "#2b8296", "#9fe3d4")).join("")}</svg>`);

/* ── 떠 있는 섬 ── */
const BLUE = { rock: ["#9fb6bf", "#7f9cab", "#648396", "#4b6a80", "#3a566d"], dim: "#1c3a52", dark: "#12304a", lit: "#d6eef0", bit: ["#7f9cab", "#33506a"], under: "#0b2640" };
/** 모래가 덮인 산호 바위 */
function reef(w, h, deep) {
  const { n, art } = crag(w, h, deep, BLUE), lip = lipOf(w, h, n), top = topOf(w, h);
  let hang = "";
  for (const [t, c, l] of [[-.6, "#2b7a6c", "#58b591"], [.24, "#2b7a6c", "#58b591"], [.72, "#8b3f63", "#d9718f"]]) { const x = t * w, y = Math.sqrt(1 - t * t) * h, len = 12 + R() * deep * .5; hang += line(c, 1.8, `M${f(x)} ${f(y)}q5 ${f(len * .25)} 0 ${f(len * .5)}t0 ${f(len * .5)}`) + P(l, range(5, i => leaf(x + Math.sin(i * 1.6) * 2, y + len * (i + .5) / 5, Math.PI / 2 + (i % 2 ? 1 : -1) * .85, 4.4)).join("")); }
  let ripple = ""; for (let i = 0; i < w * .22; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * .74, x = Math.cos(a) * r * w, y = Math.sin(a) * r * h; ripple += `M${f(x - 4)} ${f(y)}q2-1.4 4 0t4 0`; }
  const crust = range(Math.round(w * .34), i => { const a = Math.PI * (i + .5) / Math.round(w * .34) + S() * .06, x = Math.cos(a) * w * .97, y = Math.sin(a) * h * .97 + 2.4, r = 1.5 + R() * 1.7; return oval(x, y, r, r * .8, ["#e98aa0", "#f2b06a", "#7cc9b8", "#b79be8"][Math.floor(R() * 4)]) + oval(x - r * .25, y - r * .3, r * .4, r * .28, "#ffffff", ' opacity=".55"'); }).join("");
  return art + P("#a9835c", lip(5.4, 2.2)) + P("#d3aa78", lip(3.6, 1.8)) + hang + P("#e2c08c", top(1)) + P("#f0d7a4", top(.95, -h * .035)) + P("#fff0c6", `M${f(-w * .86)} ${f(-h * .1)}Q${f(-w * .7)} ${f(-h * .86)} ${f(-w * .06)} ${f(-h * .85)}Q${f(w * .5)} ${f(-h * .8)} ${f(w * .34)} ${f(-h * .46)}Q${f(-w * .1)} ${f(-h * .3)} ${f(-w * .42)} ${f(h * .06)}Q${f(-w * .78)} ${f(h * .32)} ${f(-w * .86)} ${f(-h * .1)}z`, ' opacity=".7"') + line("#cfa874", 1, ripple, ' opacity=".8"') + crust;
}
const shade = (rx, ry = rx * .3, x = 0) => oval(x + rx * .22, 1, rx, ry, "#8a6a48", ' opacity=".38"');
const column = (x, y, tall, w, broken = false) => { const t = y - tall; return P("#6f8798", `M${f(x - w)} ${f(y)}V${f(t)}H${f(x + w)}V${f(y)}Q${x} ${f(y + w * .5)} ${f(x - w)} ${f(y)}z`) + P("#c9dcdc", `M${f(x - w)} ${f(y)}V${f(t)}H${f(x + w * .1)}V${f(y + w * .3)}Q${f(x - w * .5)} ${f(y + w * .28)} ${f(x - w)} ${f(y)}z`) + line("#8ea6b2", f(w * .14), [-.55, -.1, .35, .7].map(k => `M${f(x + k * w)} ${f(t + 3)}V${f(y - 1)}`).join("")) + (broken ? P("#e8f3ee", `M${f(x - w)} ${f(t + 1)}L${f(x - w * .5)} ${f(t - w * .9)}L${f(x)} ${f(t - w * .1)}L${f(x + w * .5)} ${f(t - w * .5)}L${f(x + w)} ${f(t + 1)}Q${x} ${f(t + w * .5)} ${f(x - w)} ${f(t + 1)}z`) : P("#7f98a6", `M${f(x - w * 1.5)} ${f(t - w * .1)}H${f(x + w * 1.5)}V${f(t - w * .9)}H${f(x - w * 1.5)}z`) + P("#e8f3ee", `M${f(x - w * 1.5)} ${f(t - w * .1)}H${f(x + w * .5)}V${f(t - w * .9)}H${f(x - w * 1.5)}z`)) + P("#7f98a6", `M${f(x - w * 1.4)} ${f(y + w * .3)}H${f(x + w * 1.4)}V${f(y - w * .5)}H${f(x - w * 1.4)}z`) + P("#e8f3ee", `M${f(x - w * 1.4)} ${f(y + w * .3)}H${f(x + w * .4)}V${f(y - w * .5)}H${f(x - w * 1.4)}z`); };
const PROPS = {
  coral: t => shade(16, 5) + antler(0, 2, 44, t),
  fan: t => shade(9, 3) + fan(0, 0, 34, t),
  tubes: t => shade(17, 5) + tubes(0, 0, 25, t),
  brain: t => shade(13, 4) + brain(0, 0, 13, t),
  star: t => star(0, 0, 7, t),
  kelp: () => shade(14, 4) + kelp(-8, 2, 62, "#1f6b5e", "#4fb287", .62) + kelp(9, 1, 48, "#1f6b5e", "#4fb287", .55) + kelp(1, 3, 74, "#2b8068", "#74cf9b", .68),
  // 입을 벌린 대왕조개와 빛나는 진주
  clam: () => { const lobes = range(7, i => { const a = Math.PI * (1 + (i + .5) / 7); return [Math.cos(a) * 25, Math.sin(a) * 29 - 9]; }), back = `M-24-7${lobes.map(([x, y], i) => { const a = Math.PI * (1 + (i + 1) / 7); return `Q${f(x * 1.2)} ${f((y + 9) * 1.2 - 9)} ${f(Math.cos(a) * 24)} ${f(Math.sin(a) * 27 - 8)}`; }).join("")}Q0 6-24-7z`;
    return shade(30, 8) + P("#9d3f74", back, ' transform="translate(1.500 1) scale(1.050)"') + P("#e582a8", back) + P("#ffc6d6", back, ' transform="translate(0 -3) scale(.8)"') + line("#c65b8c", 1.3, range(6, i => { const a = Math.PI * (1 + (i + 1) / 7); return `M${f(Math.cos(a) * 5)} -8L${f(Math.cos(a) * 21)} ${f(Math.sin(a) * 24 - 8)}`; }).join(""))
      + `<circle cx="0" cy="-10" r="24" fill="url(#pearl)"/><circle cx="0" cy="-10" r="8.500" fill="#cfd8f2"/><circle cx="-.8" cy="-10.800" r="7.300" fill="#f7f8ff"/><circle cx="-3" cy="-13.500" r="2.400" fill="#ffffff"/>`
      + P("#9d3f74", "M-28-6Q-26 11 0 12T28-6Q22-1 17-5T7-4T-3-3.500T-13-4T-20-4.500T-28-6z") + P("#d96a98", "M-28-6Q-26 11 0 12Q6 12 10 11Q-4 6-7-3.700Q-10-1-13-4T-20-4.500T-28-6z") + line("#a94a7f", 1.200, "M-20-3Q-16 5-8 10M-9-3Q-7 5 0 11M4-3Q5 5 8 10M15-4Q15 3 13 8"); },
  // 모래에 박힌 뱃머리
  wreck: () => shade(36, 10) + P("#4a3428", "M-32 3Q-36-12-27-27L30-40Q28-14 14 5Q-8 12-32 3z") + P("#7d573e", "M-32 3Q-36-12-27-27L30-40Q29-34 27-28L-26-15Q-30-6-26 5z") + P("#a3734f", "M-27-27L30-40Q30-37 29-34L-29-21z") + line("#4a3428", 1.200, "M-31-9L24-21M-31-2L20-12M-26 5L15-3") + line("#c89668", .8, "M-28-16L27-29")
    + [[-14, -8], [2, -11.500], [16, -14.800]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.200" fill="#3a271e"/><circle cx="${x}" cy="${y}" r="3" fill="#ffd982"/><circle cx="${f(x - .8)}" cy="${f(y - .9)}" r="1.100" fill="#fff8dc"/>`).join("") + `<circle cx="2" cy="-12" r="24" fill="url(#w)" opacity=".5"/>`
    + P("#4a3428", "M-9-30L-3-74L1.500-74L-2-32z") + P("#7d573e", "M-9-30L-3-74L-.8-74L-5-31z") + line("#5f4231", 2.600, "M-20-62L18-67") + P("#e8e2cf", "M-18-61L-4-63L-7-41Q-11-45-13-39Q-17-45-20-42Q-16-52-18-61z") + P("#cfc6ae", "M1-63.500L15-65.500Q12-54 17-45Q11-47 9-41Q5-46-1-43z") + line("#6b4b38", .9, "M-1-73L-26-28M-1-73L28-40") + P("#5f4231", "M27-38L46-51L48-48L30-34z") + P("#8a6246", "M27-38L46-51L47-49.500L28-36z"),
  ruin: () => shade(32, 9) + column(-17, 3, 40, 5.4) + column(17, -3, 40, 5.400) + P("#7f98a6", "M-27-41L26-47L27-55L-26-50z") + P("#e8f3ee", "M-27-41L10-45.200L10.500-53.500L-26-50z") + P("#b4c9cc", "M-26-50L27-55L22-59L-20-54z") + column(2, 7, 17, 4.600, true) + `<g transform="rotate(74 24 9)">${column(24, 14, 13, 4.200, true)}</g>` + line("#3f9b7e", 1.600, "M-22-40q3 5 0 9t1 9M20-46q3 5 0 9t1 8") + P("#6cc59c", [[-22, -34], [-21, -27], [21, -39], [20, -32]].map(([x, y], i) => leaf(x, y, i % 2 ? .6 : 2.5, 5)).join("")),
  // 이끼 낀 닻: 이 섬에는 기다리는 이가 앞에 선다
  anchor: () => shade(20, 6) + `<g transform="rotate(13)">` + line("#24425a", 7, "M0-4V-50M-13-41H13M-22-18Q-18 0 0 2Q18 0 22-18") + `<circle cx="0" cy="-56" r="5" fill="none" stroke="#24425a" stroke-width="4.500"/>` + P("#24425a", "M-22-26L-29-13L-15-13zM22-26L29-13L15-13z") + line("#7f9db0", 3, "M-1-4V-50M-12-42H11M-21-17Q-17-2-1 1") + line("#d6eef0", 1, "M-2-8V-48M-11-42.700H-3") + P("#7f9db0", "M-22.500-23L-27-14.500L-19-14.500zM21.500-23L26-14.500H19z") + `</g>` + line("#3d5b70", 2.400, "M13-52q9 3 8 11t7 12t2 13t6 12", ' stroke-dasharray="3.500 3"') + P("#58b591", [[-3, -30], [2, -24], [-2, -16]].map(([x, y], i) => leaf(x + 6, y, i % 2 ? .4 : 2.6, 6)).join(""))
};
const glows = `<radialGradient id="pearl"><stop stop-color="#ffffff" stop-opacity=".9"/><stop offset=".45" stop-color="#ffd6ea" stop-opacity=".45"/><stop offset="1" stop-color="#ffb3d6" stop-opacity="0"/></radialGradient>`;
/* [반너비, 밑 깊이, [소품, x, y, 크기, 색]…] */
const ISLES = {
  garden: [44, 36, ["fan", -20, -8, 1.05, VIOLET], ["coral", 12, -4, 1.18, PINK], ["tubes", -8, 9, .72, GOLD], ["star", 27, 9, .8, ["#b4502c", "#f59055", "#ffcf9a"]]],
  wreck: [50, 42, ["wreck", -4, 4, .94], ["coral", 34, 6, .52, ORANGE], ["star", -34, 9, .7, ["#a8345c", "#ee6f8e", "#ffc2cd"]]],
  clam: [42, 34, ["coral", -22, -7, .74, ORANGE], ["clam", 5, 3, .86], ["brain", -25, 9, .6, AQUA]],
  ruin: [44, 36, ["ruin", 0, 1, .92], ["brain", 30, 9, .52, VIOLET]],
  kelp: [40, 34, ["kelp", -6, -2, 1.06], ["brain", 20, 3, .98, PINK], ["star", -20, 11, .78, ["#b87a22", "#f2bd4d", "#fff0b8"]]],
  anchor: [40, 34, ["anchor", 9, -10, .82], ["tubes", -25, -5, .56, VIOLET.concat("#38256b")]]
};
for (const [name, [w, deep, ...props]] of Object.entries(ISLES)) small(`isle-sea-${name}`, "-60 -100 120 170", glows + reef(w, w * .46, deep) + props.map(([p, x, y, s, t]) => group(x, y, s, PROPS[p](t))).join("") + bubbles([[-34, -44, 2.4], [36, -58, 3], [31, -48, 1.6]]));

/* 숲 끝의 샘: 소용돌이로 뛰어들면 바다다 */
const swirl = range(4, k => { let d = ""; for (let i = 0; i <= 26; i++) { const a = k * Math.PI / 2 + i * .19, q = 1 - i / 28; d += `${i ? "L" : "M"}${f(Math.cos(a) * 32 * q)} ${f(Math.sin(a) * 14.4 * q + 1)}`; } return line(k % 2 ? "#d9fff6" : "#8fe9e2", 1.900, d, ` opacity="${k % 2 ? .9 : .7}"`); }).join("");
small("isle-spring", "-60 -100 120 170", `<radialGradient id="pool"><stop stop-color="#0a3b63"/><stop offset=".55" stop-color="#1c7fa0"/><stop offset="1" stop-color="#4fc7c9"/></radialGradient>` + isle(50, 24, 40) + oval(0, 1.4, 39, 17.6, "#5c6f6a") + oval(-.6, -.4, 38, 17, "#a9b8a8") + oval(0, 1.600, 34, 15, "#22474f") + oval(0, 1.600, 33, 14.4, "url(#pool)") + swirl + oval(0, 2, 5, 2.200, "#062a4a")
  + `<ellipse cx="0" cy="-12" rx="44" ry="34" fill="url(#c)" opacity=".5"/>` + range(9, i => { const a = Math.PI * (.1 + i * .1), x = Math.cos(a) * 38, y = Math.sin(a) * 17; return oval(x, y, 4.600, 3.200, i % 2 ? "#7d8f88" : "#93a297") + oval(x - 1, y - 1, 2.600, 1.500, "#c3d0bc"); }).join("") + bubbles([[-10, -22, 3], [9, -34, 2.200], [-2, -46, 1.800], [15, -16, 1.700]]));
console.log(fs.readdirSync(OUT).filter(n => /sea|spring/.test(n)).map(n => `${n} ${Math.round(fs.statSync(OUT + n).size / 1024)}KB`).join("  "));
