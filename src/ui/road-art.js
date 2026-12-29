/* 스테이지 길의 앞 그림. 타일도 장식도 배경에서 떨어져 떠 있는 돌이다. 빛은 왼쪽 위에서 온다. 배경은 tools/build-road-scene.mjs 가 그린다. */
const circles = (list, fill) => `<g fill="${fill}">${list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`;
const shade = (rx, ry = rx * .34, x = 0, y = 0) => `<ellipse cx="${x + rx * .16}" cy="${y}" rx="${rx}" ry="${ry}" fill="#12302c" opacity=".22"/>`;

/* 소품은 모두 발이 (0,0) */
const PROPS = {
  tree: () => shade(25) + `<path d="M-4.5 1C-3-6-3.5-14-6-20H6C3.5-14 3-6 4.5 1Q0 3-4.5 1z" fill="#8a5a3c"/><path d="M1 2C2-6 2-14 3-20H6C3.5-14 3-6 4.5 1z" fill="#6d432c"/>`
    + circles([[-14, -29, 14], [13, -28, 14], [0, -41, 18], [0, -26, 13]], "#2f6f57") + circles([[-15, -32, 11.5], [9, -33, 11], [-2, -44, 15.5]], "#4b9068") + circles([[-17, -35, 7.5], [-6, -48, 10], [7, -39, 6]], "#86b878"),
  pine: () => shade(18) + `<path d="M-3.5 1V-10H3.500V1Q0 2.5-3.5 1z" fill="#7a4d35"/>` + [[-8, 19, 20], [-21, 15.5, 19], [-34, 11.5, 19]].map(([y, w, h]) =>
    `<path d="M0 ${y - h}Q${w * .35} ${y - h * .42} ${w} ${y - 2}Q${w} ${y + 1} ${w * .8} ${y + 1.5}Q0 ${y + 6}-${w * .8} ${y + 1.5}Q-${w} ${y + 1}-${w} ${y - 2}Q-${w * .35} ${y - h * .42} 0 ${y - h}z" fill="#2a6656"/><path d="M0 ${y - h}Q${w * .1} ${y - h * .4}-${w * .1} ${y + 3.6}Q-${w * .5} ${y + 3}-${w * .8} ${y + 1.5}Q-${w} ${y + 1}-${w} ${y - 2}Q-${w * .35} ${y - h * .42} 0 ${y - h}z" fill="#4c9070"/>`).join(""),
  bush: () => shade(19) + circles([[-11, -7, 9], [10, -7, 9], [0, -11, 11], [0, -5, 8]], "#37795a") + circles([[-12, -9, 6.5], [-1, -14, 8], [9, -10, 5.5]], "#62a06e") + circles([[4, -6, 1.7], [-6, -5, 1.7], [11, -3.5, 1.6]], "#ffc06a"),
  rock: () => shade(17) + `<path d="M-16 0Q-18-7-11-13Q-5-19 3-17Q12-15 16-6Q18 0 13 2Q0 5-13 2z" fill="#b7b3a8"/><path d="M-16 0Q-18-7-11-13Q-5-19 3-17Q-1-11-2-7Q-10-6-12 2Q-15 2-16 0z" fill="#d9d5c8"/><path d="M-11-13Q-5-19 3-17Q8-16 11-13Q3-12-2-7Q-9-8-11-13z" fill="#ece8db"/>`,
  mushroom: () => shade(9) + `<path d="M-3.5-9H3.500Q3-3 4.5 0Q0 2.5-4.5 0Q-3-3-3.5-9z" fill="#fff3df"/><path d="M-12-8Q-11-20 0-20Q11-20 12-8Q6-5 0-5Q-6-5-12-8z" fill="#ee6a55"/><path d="M-12-8Q-11-20 0-20Q-7-15-6-5.600Q-9-6.2-12-8z" fill="#ff8d72"/><circle cx="2" cy="-15" r="2.2" fill="#fff3df"/><circle cx="7.5" cy="-10" r="1.7" fill="#fff3df"/><circle cx="-5" cy="-11" r="1.8" fill="#fff3df"/>`,
  mill: () => shade(32) + `<path d="M-17 2-11.5-48H11.500L17 2Q0 9-17 2z" fill="#fff4de"/><path d="M4 5.4 3-48H11.500L17 2Q11 4.8 4 5.400z" fill="#e6d2b0"/><path d="M-13.6-28Q0-23 13.6-28L14.3-22Q0-16.5-14.3-22z" fill="#e9b48a"/><path d="M-15-46Q-13-64 0-68Q13-64 15-46Q0-40-15-46z" fill="#d9694f"/><path d="M-15-46Q-13-64 0-68Q-6-58-5-43.300Q-11-44-15-46z" fill="#ef8a6b"/><path d="M-5 6.600V-7Q0-13 5-7V6.600Q0 7.6-5 6.600z" fill="#8f5f41"/><circle cx="0" cy="-36" r="3.6" fill="#8fc7e8"/><g class="sail" style="transform-origin:0 -54px">`
    + [0, 90, 180, 270].map(a => `<g transform="rotate(${a} 0 -54)"><path d="M0-54V-86" stroke="#8f5f41" stroke-width="2.2" stroke-linecap="round"/><path d="M1.5-85h8.500v23H1.500z" fill="#fffaf0"/><path d="M1.5-77.500h8.500M1.5-70h8.500M5.7-85v23" stroke="#d8c3a0" stroke-width="1"/></g>`).join("") + `</g><circle cx="0" cy="-54" r="3.6" fill="#b9774e"/>`
};
const put = ([name, x, y, s = 1]) => `<g transform="translate(${x} ${y}) scale(${s})">${PROPS[name]()}</g>`;

export const SIZE = { w: 360, h: 1400 };
const X = [142, 226, 296, 220, 132, 66, 146, 228, 142], FIRST = SIZE.h - 190, GAP = 94;
export const SPOTS = [...X.map((x, i) => [x, FIRST - i * GAP]), [180, FIRST - 8 * GAP - 128]];
export const CHESTS = { 2: [190, SPOTS[2][1] + 12], 5: [166, SPOTS[5][1] + 2], 9: [300, SPOTS[9][1] + 40] };
/* 우두머리 앞에서 기다리는 자리 */
export const WAIT = [86, SPOTS[9][1] + 48];
/* 장식 섬: [가운데 x, y, 반너비, 올린 것들] */
const ISLES = [
  [56, SPOTS[0][1] + 4, 40, [["tree", 0, 2, .95], ["mushroom", 20, 8, .7]]],
  [54, SPOTS[2][1] - 12, 46, [["mill", 0, 4, .95], ["bush", 27, 6, .55]]],
  [326, SPOTS[4][1] + 24, 36, [["pine", -6, 0, 1.05], ["pine", 13, 6, .75]]],
  [318, SPOTS[6][1] + 10, 34, [["rock", -5, 3, .85], ["mushroom", 15, 6, .8]]],
  [44, SPOTS[8][1] + 26, 38, [["tree", -4, 1, .85], ["bush", 17, 7, .6]]],
  [...WAIT, 32, []]
];
/* 타일: 위가 마름모로 보이는 정사각형 돌. 모서리를 둥글리고 두께를 준다. */
const rhomb = (w, h, k = .16, y = 0) => {
  const p = [[0, -h], [w, 0], [0, h], [-w, 0]], at = (a, b, t) => `${(a[0] + (b[0] - a[0]) * t).toFixed(1)} ${(a[1] + (b[1] - a[1]) * t + y).toFixed(1)}`;
  return p.map((c, i) => { const a = p[(i + 3) % 4], b = p[(i + 1) % 4]; return `${i ? "L" : "M"}${at(a, c, 1 - k)}Q${c[0]} ${c[1] + y} ${at(c, b, k)}`; }).join("") + "z";
};
const TONES = {
  done: { top: "#fff3d6", rim: "#fffdf4", inlay: "#efb646", inner: "#ffd36b", l: "#d9a968", r: "#a97642", ink: "#a4640f" },
  now: { top: "#ffffff", rim: "#ffffff", inlay: "#3478f6", inner: "#619bff", l: "#b3c8ee", r: "#7d98cf", ink: "#fff" },
  later: { top: "#b9c4bb", rim: "#d3dcd2", inlay: "#94a39c", inner: "#a3b1a9", l: "#71857f", r: "#546a67", ink: "#5f746f" },
  boss: { top: "#ffe3d3", rim: "#fff3ea", inlay: "#c9402f", inner: "#ef6a55", l: "#b97766", r: "#8b5048", ink: "#fff" }
};
/** 떠 있는 돌의 밑동. 아래로 갈수록 좁아지고 끝이 들쭉날쭉하다 */
const under = (w, h, d, l, r) => `<path d="M0 ${h + d - 3}L${w * .94} ${d - 3}L${w * .72} ${d + h * .62}L${w * .5} ${d + h * .7}L${w * .34} ${h + d + 13}L${w * .13} ${h + d + 11}L0 ${h + d + 21}z" fill="${r}"/><path d="M0 ${h + d - 3}L${-w * .94} ${d - 3}L${-w * .76} ${d + h * .5}L${-w * .52} ${d + h * .78}L${-w * .4} ${h + d + 5}L${-w * .16} ${h + d + 10}L0 ${h + d + 21}z" fill="${l}"/>`;
const block = (w, h, d, t) => under(w, h, d, `color-mix(in oklab,${t.l} 74%,#16302f)`, `color-mix(in oklab,${t.r} 70%,#0d2223)`)
  + `<path d="${rhomb(w, h, .16, d)}" fill="${t.r}"/><path d="M${-w * .92} 1V${d}L${-w * .08} ${h + d - 2.4}L0 ${h + d - 1}V0z" fill="${t.l}"/><path d="M${w * .92} 0V${d}L${w * .1} ${h + d - 3}Q0 ${h + d + 1} 0 ${h + d - 1}V0z" fill="${t.r}"/><path d="M${-w * .92} ${d * .3}V${d}L${-w * .08} ${h + d - 2.4}V${h + d * .5}z" fill="${t.r}" opacity=".28"/>`;
export function tileSVG(state, label, big = false) {
  const t = TONES[state], w = big ? 68 : 50, h = w * .6, d = big ? 15 : 12;
  return `<svg viewBox="-76 -52 152 132" aria-hidden="true">${block(w, h, d, t)}
<path class="face" d="${rhomb(w, h)}" fill="${t.top}"/><path d="${rhomb(w - 2.4, h - 1.5)}" fill="none" stroke="${t.rim}" stroke-width="2.2"/>
<path d="${rhomb(w * .7, h * .7)}" fill="${t.inlay}"/><path d="${rhomb(w * .7, h * .7, .16, 1.8)}" fill="${t.inner}"/>
${label ? `<text transform="translate(0 ${big ? 10 : 8}) scale(1 .74)" text-anchor="middle" font-size="${big ? 34 : 27}" font-weight="900" fill="${t.ink}">${label}</text>` : `<path transform="translate(0 1.5) scale(${big ? 1.3 : 1} ${big ? .92 : .7})" d="M0-15 4.4-5 15-4 7 3.2 9.3 14 0 8.4-9.3 14-7 3.2-15-4-4.4-5z" fill="${t.ink}" stroke="${t.ink}" stroke-width="2.6" stroke-linejoin="round"/>`}</svg>`;
}
const MOSS = { l: "#7c7a66", r: "#575b50" };
const isleBody = (w, props) => { const h = w * .56, d = w * .2; return `${block(w, h, d, MOSS)}<path d="${rhomb(w, h)}" fill="#6f9f6c"/><path d="M${-w * .97} 1Q${-w * .8} ${h * .36} ${-w * .62} ${h * .42}T${-w * .3} ${h * .86}T0 ${h + d * .5}T${w * .32} ${h * .84}T${w * .66} ${h * .4}T${w * .97} 1L0 ${-h * .5}z" fill="#6f9f6c"/><path d="${rhomb(w * .9, h * .88, .2, -1)}" fill="#89b57b"/>${props.map(([n, x, y, s]) => put([n, x, y, s])).join("")}`; };
/* 떠다니는 것은 한 장씩 따로 둔다. 한 장으로 합치면 흔들릴 때마다 길 전체를 다시 그린다 */
export const islesHTML = () => ISLES.map(([x, y, w, props], i) => `<svg class="road-isle" viewBox="-60 -96 120 160" style="left:${x / SIZE.w * 100}%;top:${y / SIZE.h * 100}%;--i:${i * 1.7}" aria-hidden="true">${isleBody(w, props)}</svg>`).join("");
/* 판과 판 사이의 디딤돌 */
const pebble = (x, y, w) => `<g transform="translate(${x} ${y})"><path d="M${-w} 0L${-w * .5} ${w * 1.05}L0 ${w * 1.5}L${w * .55} ${w}L${w} 0z" fill="#3d534f"/><path d="M${-w} 0L${-w * .5} ${w * 1.05}L0 ${w * 1.5}V0z" fill="#5d746c"/><path d="${rhomb(w, w * .58, .24)}" fill="#a3b5a4"/><path d="${rhomb(w * .8, w * .46, .24, -.6)}" fill="#c3d0bc"/></g>`;
const steps = SPOTS.slice(1).map(([x, y], i) => { const [a, b] = SPOTS[i]; return [.4, .6].map((t, k) => pebble(a + (x - a) * t + (k ? 5 : -5), b + (y - b) * t + 6, i === 8 ? 9 : 7.5)).join(""); }).join("");
export const groundSVG = () => `<svg class="road-ground" viewBox="0 0 ${SIZE.w} ${SIZE.h}" aria-hidden="true">${steps}</svg>`;
export const chestSVG = open => `<svg viewBox="-34 -34 68 62" aria-hidden="true">${block(30, 16, 7, MOSS)}<path d="${rhomb(30, 16)}" fill="#89b57b"/>
<path d="M-18-13H18V2Q18 5 15 5H-15Q-18 5-18 2z" fill="#c07a45"/><path d="M4-13H18V2Q18 5 15 5H4z" fill="#a3622f"/>${open
  ? `<path d="M-18-13H18L16-20H-16z" fill="#5a3420"/><path d="M-17-19Q-18-31-10-31H10Q18-31 17-19L16-17H-16z" fill="#dda064"/><path d="M-13-20Q-13-27-8-27H8Q13-27 13-20z" fill="#8a512b"/>`
  : `<path d="M-18-13V-17Q-18-28-8-28H8Q18-28 18-17V-13z" fill="#e0a566"/><path d="M4-13V-28H8Q18-28 18-17V-13z" fill="#c98a4c"/><path d="M-18-15.500H18V-11H-18z" fill="#ffcf5c"/><path d="M-4.5-17H4.500V-7Q0-3.5-4.5-7z" fill="#ffe08a"/><circle cx="0" cy="-11.5" r="1.7" fill="#8a512b"/>`}
<path d="M-13.5 5V${open ? -13 : -26.5}M13.5 5V${open ? -13 : -26.5}" stroke="#ffcf5c" stroke-width="3"/></svg>`;

/** 홈의 모험 카드. 배경은 같은 숲이다 */
export const bannerSVG = label => { const bare = svg => svg.replace(/<\/?svg[^>]*>/g, ""); return `<svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g transform="translate(296 34) scale(.66)">${bare(tileSVG("later", label.after))}</g>${pebble(262, 66, 8)}<g transform="translate(212 84)">${bare(tileSVG("now", label.now))}</g><g transform="translate(320 116) scale(.86)">${isleBody(36, [["pine", -7, 0, 1], ["pine", 12, 6, .72]])}</g></svg>`; };
