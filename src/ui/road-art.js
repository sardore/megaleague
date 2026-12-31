/* 스테이지 길의 앞 그림. 타일도 상자도 배경에서 떨어져 떠 있는 돌이다. 빛은 왼쪽 위에서 온다. 배경은 tools/build-road-scene.mjs 와 build-<지역>-scene.mjs, 장식 섬은 build-isles.mjs 가 그린다.
   땅마다 다른 색은 --stone-* 로 받는다(road.css). */
import { firefliesHTML } from "./forest.js";

export const SIZE = { w: 360, h: 1400 };
const GAP = 94, X = [142, 226, 296, 220, 132, 66, 146, 228, 142], turn = x => SIZE.w - x;
/** 지역마다: 발판 자리, 상자, 우두머리 앞에서 기다리는 자리, 장식 섬 [그림, 가운데 x, y], 다음 지역으로 가는 문 */
const forest = () => {
  const first = SIZE.h - 190, spots = [...X.map((x, i) => [x, first - i * GAP]), [180, first - 8 * GAP - 128]], y = i => spots[i][1], wait = [86, y(9) + 48];
  return { spots, waits: { 9: wait }, chests: { 2: [190, y(2) + 12], 5: [166, y(5) + 2], 9: [300, y(9) + 40] }, gate: [250, 158],
    isles: [["axe", 52, y(0) + 2], ["cabin", 56, y(2) - 14], ["camp", 316, y(4) + 26], ["shrooms", 318, y(6) + 8], ["oak", 46, y(8) + 22], ["stones", ...wait]] };
};
/* 숲은 올라가고 바다는 내려간다 */
const sea = () => {
  const first = 196, spots = [...X.map((x, i) => [turn(x), first + i * GAP]), [180, first + 8 * GAP + 198]], y = i => spots[i][1], wait = [290, y(9) - 74];
  return { spots, waits: { 9: wait }, gate: [254, 1290], chests: { 2: [170, y(2) + 12], 5: [194, y(5) + 2], 9: [58, y(9) + 26] },
    isles: [["sea-garden", 314, y(0) + 8], ["sea-wreck", 302, y(2) + 4], ["sea-clam", 44, y(4) + 26], ["sea-kelp", 42, y(6) + 8], ["sea-ruin", 58, y(8) + 40], ["sea-anchor", ...wait]] };
};
function volcano() {
  const spots = [[162,1220],[247,1128],[170,1038],[72,951],[144,860],[248,762],[266,648],[183,557],[85,466],[180,336]];
  const wait = [282,390];
  return { spots, waits: { 9: wait }, gate: [254,166], chests: { 2:[66,1058], 5:[136,750], 9:[54,340] },
    isles: [["kiln",55,1200],["spires",302,1002],["forge",49,795],["crater",94,608],["flare",312,520],["basalt",...wait]] };
}
function desert() {
  const spots = [
    [232,2222],[122,2148],[70,2048],[150,1956],[254,1892],[296,1792],[212,1704],[106,1640],[88,1536],[180,1392],
    [108,1220],[222,1156],[284,1050],[184,982],[82,914],[82,800],[184,732],[284,664],[268,540],[166,388]
  ];
  const waits = { 9: [284,1448], 19: [76,464] };
  return { spots, waits, height: 2400,
    chests: { 2:[168,2060], 5:[196,1802], 9:[58,1396], 12:[172,1082], 15:[186,866], 19:[284,384] },
    isles: [
      ["tent",58,2262],["arch",306,2046],["cactus",50,1900],["jars",46,1752],["ribs",310,1618],["pit",...waits[9]],
      ["dais",...waits[19]],["obelisk",294,1250],["jars",58,1054],["brazier",304,927],["obelisk",50,670],["brazier",148,602],["pyramid",172,208]
    ] };
}
export const LAYOUT = { forest: forest(), sea: sea(), volcano: volcano(), desert: desert() };
/* 다음 지역으로 가는 문은 그 지역의 풍경 하나다 */
const GATES = { forest: "spring", sea: "crater", volcano: "oasis" };
export const gateURL = land => "./assets/media/road/isle-" + GATES[land] + ".svg";
/* 타일: 위가 마름모로 보이는 정사각형 돌. 모서리를 둥글리고 두께를 준다. */
const rhomb = (w, h, k = .16, y = 0) => {
  const p = [[0, -h], [w, 0], [0, h], [-w, 0]], at = (a, b, t) => `${(a[0] + (b[0] - a[0]) * t).toFixed(1)} ${(a[1] + (b[1] - a[1]) * t + y).toFixed(1)}`;
  return p.map((c, i) => { const a = p[(i + 3) % 4], b = p[(i + 1) % 4]; return `${i ? "L" : "M"}${at(a, c, 1 - k)}Q${c[0]} ${c[1] + y} ${at(c, b, k)}`; }).join("") + "z";
};
const TONES = {
  done: { top: "#fff3d6", rim: "#fffdf4", inlay: "#efb646", inner: "#ffd36b", l: "#d9a968", r: "#a97642", ink: "#a4640f" },
  now: { top: "#ffffff", rim: "#ffffff", inlay: "#3478f6", inner: "#619bff", l: "#b3c8ee", r: "#7d98cf", ink: "#fff" },
  later: { top: "var(--stone-top)", rim: "var(--stone-rim)", inlay: "var(--stone-inlay)", inner: "var(--stone-inner)", l: "var(--stone-l)", r: "var(--stone-r)", ink: "var(--stone-ink)" },
  boss: { top: "#ffe3d3", rim: "#fff3ea", inlay: "#c9402f", inner: "#ef6a55", l: "#b97766", r: "#8b5048", ink: "#fff" }
};
/** 떠 있는 돌의 밑동. 아래로 갈수록 좁아지고 끝이 들쭉날쭉하다 */
const under = (w, h, d, l, r) => `<path d="M0 ${h + d - 3}L${w * .94} ${d - 3}L${w * .72} ${d + h * .62}L${w * .5} ${d + h * .7}L${w * .34} ${h + d + 13}L${w * .13} ${h + d + 11}L0 ${h + d + 21}z" fill="${r}"/><path d="M0 ${h + d - 3}L${-w * .94} ${d - 3}L${-w * .76} ${d + h * .5}L${-w * .52} ${d + h * .78}L${-w * .4} ${h + d + 5}L${-w * .16} ${h + d + 10}L0 ${h + d + 21}z" fill="${l}"/>`;
const block = (w, h, d, t) => under(w, h, d, `color-mix(in oklab,${t.l} 74%,var(--stone-under-l))`, `color-mix(in oklab,${t.r} 70%,var(--stone-under-r))`)
  + `<path d="${rhomb(w, h, .16, d)}" fill="${t.r}"/><path d="M${-w * .92} 1V${d}L${-w * .08} ${h + d - 2.4}L0 ${h + d - 1}V0z" fill="${t.l}"/><path d="M${w * .92} 0V${d}L${w * .1} ${h + d - 3}Q0 ${h + d + 1} 0 ${h + d - 1}V0z" fill="${t.r}"/><path d="M${-w * .92} ${d * .3}V${d}L${-w * .08} ${h + d - 2.4}V${h + d * .5}z" fill="${t.r}" opacity=".28"/>`;
/** label: 숫자, 빈 글자면 별, null 이면 아무것도 새기지 않는다(그 위에 누가 서 있다) */
export function tileSVG(state, label, big = false) {
  const t = TONES[state], w = big ? 68 : 50, h = w * .6, d = big ? 15 : 12;
  return `<svg viewBox="-76 -52 152 132" aria-hidden="true">${block(w, h, d, t)}
<path class="face" d="${rhomb(w, h)}" fill="${t.top}"/><path d="${rhomb(w - 2.4, h - 1.5)}" fill="none" stroke="${t.rim}" stroke-width="2.2"/>
<path d="${rhomb(w * .7, h * .7)}" fill="${t.inlay}"/><path d="${rhomb(w * .7, h * .7, .16, 1.8)}" fill="${t.inner}"/>
${label === null ? "" : label ? `<text transform="translate(0 ${big ? 10 : 8}) scale(1 .74)" text-anchor="middle" font-size="${big ? 34 : 27}" font-weight="900" fill="${t.ink}">${label}</text>` : `<path transform="translate(0 1.5) scale(${big ? 1.3 : 1} ${big ? .92 : .7})" d="M0-15 4.4-5 15-4 7 3.2 9.3 14 0 8.4-9.3 14-7 3.2-15-4-4.4-5z" fill="${t.ink}" stroke="${t.ink}" stroke-width="2.6" stroke-linejoin="round"/>`}</svg>`;
}
const MOSS = { l: "var(--turf-l)", r: "var(--turf-r)" };
/* 떠다니는 것은 한 장씩 따로 둔다. 한 장으로 합치면 흔들릴 때마다 길 전체를 다시 그린다 */
export const islesHTML = land => LAYOUT[land].isles.map(([name, x, y], i) => `<img class="road-isle" src="./assets/media/road/isle-${name}.svg" style="left:${x / SIZE.w * 100}%;top:${y / (LAYOUT[land].height || SIZE.h) * 100}%;--i:${i * 1.7}" alt="" draggable="false">`).join("");
/* 판과 판 사이의 디딤돌 */
const pebble = (x, y, w) => `<g transform="translate(${x} ${y})"><path d="M${-w} 0L${-w * .5} ${w * 1.05}L0 ${w * 1.5}L${w * .55} ${w}L${w} 0z" fill="var(--pebble-r)"/><path d="M${-w} 0L${-w * .5} ${w * 1.05}L0 ${w * 1.5}V0z" fill="var(--pebble-l)"/><path d="${rhomb(w, w * .58, .24)}" fill="var(--pebble)"/><path d="${rhomb(w * .8, w * .46, .24, -.6)}" fill="var(--pebble-top)"/></g>`;
const steps = ({ spots, gate }) => [...spots, ...gate ? [gate] : []].slice(1).map(([x, y], i) => { const [a, b] = spots[i], L = Math.hypot(x - a, y - b); return (L > 150 ? [.34, .5, .66] : [.4, .6]).map((t, k) => pebble(a + (x - a) * t + (k % 2 ? 5 : -5), b + (y - b) * t + 6, i > 7 ? 9 : 7.5)).join(""); }).join("");
export const groundSVG = land => `<svg class="road-ground" viewBox="0 0 ${SIZE.w} ${LAYOUT[land].height || SIZE.h}" aria-hidden="true">${steps(LAYOUT[land])}</svg>`;
export const chestSVG = open => `<svg viewBox="-34 -34 68 62" aria-hidden="true">${block(30, 16, 7, MOSS)}<path d="${rhomb(30, 16)}" fill="var(--turf)"/>
<path d="M-18-13H18V2Q18 5 15 5H-15Q-18 5-18 2z" fill="#c07a45"/><path d="M4-13H18V2Q18 5 15 5H4z" fill="#a3622f"/>${open
  ? `<path d="M-18-13H18L16-20H-16z" fill="#5a3420"/><path d="M-17-19Q-18-31-10-31H10Q18-31 17-19L16-17H-16z" fill="#dda064"/><path d="M-13-20Q-13-27-8-27H8Q13-27 13-20z" fill="#8a512b"/>`
  : `<path d="M-18-13V-17Q-18-28-8-28H8Q18-28 18-17V-13z" fill="#e0a566"/><path d="M4-13V-28H8Q18-28 18-17V-13z" fill="#c98a4c"/><path d="M-18-15.500H18V-11H-18z" fill="#ffcf5c"/><path d="M-4.5-17H4.500V-7Q0-3.5-4.5-7z" fill="#ffe08a"/><circle cx="0" cy="-11.5" r="1.7" fill="#8a512b"/>`}
<path d="M-13.5 5V${open ? -13 : -26.5}M13.5 5V${open ? -13 : -26.5}" stroke="#ffcf5c" stroke-width="3"/></svg>`;

/** 홈의 모험 그림: 실제 지도에서 지금 설 판 둘레를 그대로 비추는 창. 숲은 위로, 바다는 아래로 앞길이 보인다.
    왼쪽 아래는 제목 자리라 비워 둔다 */
export const bannerSVG = (now, ratio, land, opened) => {
  const { spots, isles, chests, gate } = LAYOUT[land], w = Math.max(470, 250 * ratio), h = w / ratio, x = Math.min(SIZE.w + 8 - w, spots[now][0] - w * .5), down = spots[1][1] > spots[0][1], y = spots[now][1] - h * (down ? .27 : .7);
  const bare = svg => svg.replace(/<\/?svg[^>]*>/g, ""), seen = (py, r) => py > y - r && py < y + h + r, put = ([px, py], body) => `<g transform="translate(${px} ${py})">${body}</g>`;
  const propVisible = ([px, py]) => land === "volcano" ? px - x > w * .66 && py - y > h * .25 : px - x > w * .46 || py - y < h * .55;
  return `${firefliesHTML(9)}<svg viewBox="${x} ${y} ${w} ${h}">${steps(LAYOUT[land])}${isles.map(([name, px, py]) => seen(py, 90) && propVisible([px, py]) ? `<image href="./assets/media/road/isle-${name}.svg" x="${px - 60}" y="${py - 100}" width="120" height="170"/>` : "").join("")}${gate && seen(gate[1], 90) ? `<image href="${gateURL(land)}" x="${gate[0] - 60}" y="${gate[1] - 100}" width="120" height="170"/>` : ""}${Object.entries(chests).map(([n, p]) => seen(p[1], 40) && (land !== "volcano" || propVisible(p)) ? put(p, bare(chestSVG(opened(+n)))) : "").join("")}${spots.map((p, i) => seen(p[1], 70) ? put(p, bare(tileSVG(i < now ? "done" : i > now ? "later" : "now", i < now ? "" : String(i + 1), !!LAYOUT[land].waits[i]))) : "").join("")}</svg>`;
};
