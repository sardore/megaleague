/* 잿불 화산의 배경을 그린다. 장식 섬은 build-isles.mjs 에 있다.
   숲과 같은 규칙이다: 가운데만 어슴푸레 밝고, 양옆의 주상절리가 어둡게 감싸며, 발판보다 튀는 것은 두지 않는다.
   용암은 먼 화구와 바닥의 가는 물길에만 있다. 폰에는 가운데 400 남짓만 보인다.
   node tools/build-volcano-scene.mjs → assets/media/road/volcano-*.svg */
import { W, H, R, S, f, mix, save, mist, smooth, P, oval } from "./scene-pen.mjs";

const poly = (...p) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}z`;
/** 육각 돌기둥. 빛은 길 한가운데에서 온다. tones = [등진 면, 앞면, 빛 받는 면, 윗면] */
function column(x, w, top, foot, tones, joints = 0) {
  const s = x < W / 2 ? 1 : -1, k = w * .2, at = (a, y) => [x + s * a * w, y], [dark, face, lit, cap] = tones;
  let art = P(dark, poly(at(-.5, top), at(-.25, top + k), at(-.25, foot), at(-.5, foot))) + P(face, poly(at(-.26, top + k), at(.25, top + k), at(.25, foot), at(-.26, foot)))
    + P(lit, poly(at(.24, top + k), at(.5, top), at(.5, foot), at(.24, foot)));
  // 가로 마디: 돌기둥은 토막토막 끊긴다
  let cut = "", chip = "";
  for (let i = 0, y = top + 120 + R() * 260; i < joints && y < foot - 30; i++, y += 190 + R() * 330) {
    cut += poly(at(-.5, y - k), at(-.25, y), at(.25, y), at(.5, y - k), at(.5, y - k + 2.4), at(.25, y + 2.4), at(-.25, y + 2.4), at(-.5, y - k + 2.4));
    if (R() < .45) { const q = .05 + R() * .16; chip += poly(at(.25, y), at(.25 - q, y), at(.25, y - w * .3), at(.36, y - k * .5)); }
  }
  if (cut) art += P(dark, cut);
  if (chip) art += P(cap, chip, ' opacity=".45"');
  return art + P(cap, poly(at(-.5, top), at(-.25, top - k), at(.25, top - k), at(.5, top), at(.25, top + k), at(-.25, top + k)));
}

/* 1. 재 너머의 희미한 불빛 */
save("volcano-glow", `<path fill="#1f1424" d="M0 0H${W}V${H}H0z"/><ellipse cx="800" cy="960" rx="640" ry="780" fill="url(#g)"/>`,
  `<radialGradient id="g"><stop stop-color="#d08d72"/><stop offset=".2" stop-color="#9c5a57" stop-opacity=".95"/><stop offset=".55" stop-color="#4d2c41" stop-opacity=".85"/><stop offset="1" stop-color="#1f1424" stop-opacity="0"/></radialGradient>`);

/* 2. 먼 화산과 연기 */
const puff = (list, c, dx = 0, dy = 0, k = 1, more = "") => P(c, list.map(([x, y, r]) => { const q = r * k; return `M${f(x + dx - q)} ${f(y + dy)}a${f(q)} ${f(q)} 0 1 0 ${f(q * 2)} 0a${f(q)} ${f(q)} 0 1 0 ${f(-q * 2)} 0z`; }).join(""), ` fill-rule="nonzero"${more}`);
/* 점마다 다른 크기의 둥근 덩이를 이어 붙인다. 위로 갈수록 크고 옆으로 눕는다 */
const plume = [[802, 800, 20], [786, 762, 27], [818, 736, 34], [792, 690, 42], [836, 652, 50], [806, 590, 60], [868, 548, 70], [838, 470, 82], [914, 428, 92], [886, 332, 106], [978, 288, 112], [962, 176, 128], [1080, 146, 132], [1090, 30, 150], [1220, 20, 150]];
const cone = P("#6b3b49", "M250 1330L470 1168L560 1120L640 1010L704 936L756 830L772 822L828 822L846 832L892 926L962 1012L1040 1118L1150 1176L1350 1330z")
  + P("#87504f", "M772 822L756 830L704 936L640 1010L560 1120L470 1168L250 1330H560L640 1190L700 1096L716 1010L758 930z")
  + P("#5a3041", "M828 822L846 832L892 926L962 1012L1040 1118L1150 1176L1350 1330H1010L960 1210L900 1120L884 1020L842 930z")
  + P("#7a4650", "M758 930L716 1010L700 1096L640 1190L676 1186L722 1108L738 1016z") + P("#4c2839", "M842 930L884 1020L900 1120L960 1210L930 1206L878 1128L862 1030z");
const crater = oval(800, 824, 36, 8, "#3c1f30") + oval(800, 826, 28, 5.6, "#ffc27a") + P("#f08448", "M790 828L786 868L796 906L788 950L800 988L797 950L806 908L798 868L804 829z") + P("#ffc27a", "M795 828L792 866L799 902L798 868L801 828z");
save("volcano-far", `<g transform="translate(168 292) scale(.79)">` + puff(plume, "#573143", 8, 10) + puff(plume, "#693d4a", -3, -3, .9) + puff(plume, "#774851", -13, -11, .74) + `</g><g transform="translate(168 292) scale(.79)">` + `<circle cx="800" cy="815" r="215" fill="url(#h)"/>` + cone + crater + `<circle cx="800" cy="826" r="105" fill="url(#h)" opacity=".55"/></g>`
  + `<path fill="url(#m)" d="M0 820H${W}V${H}H0z"/>`
  + [[70, 1010], [190, 1090], [320, 1040], [430, 1150], [520, 1060], [604, 1130], [668, 1236], [940, 1242], [1004, 1150], [1086, 1040], [1170, 1140], [1290, 1056], [1410, 1100], [1530, 1000]].map(([x, y]) => [-1, 1, 0].map(k => column(x + k * 26, 30, y + Math.abs(k) * 26 + R() * 24, H + 10, ["#442637", "#573241", "#74454b", "#8d5a58"])).join("")).join("")
  + `<path fill="url(#n)" d="M0 1000H${W}V${H}H0z"/>`,
  `<radialGradient id="h"><stop stop-color="#ffa65e" stop-opacity=".85"/><stop offset=".4" stop-color="#e2703f" stop-opacity=".32"/><stop offset="1" stop-color="#e2703f" stop-opacity="0"/></radialGradient>` + mist("m", 840, 1300, "#9a5f58", 0, .8) + mist("n", 1000, 1420, "#7c464d", 0, .85));

/* 3. 길 옆 돌기둥과 바닥의 용암 물길 */
const TONE = [["#2d1a27", "#3e2633", "#643c47", "#744650"], ["#24151f", "#33202c", "#54323f", "#613b46"], ["#1a0f18", "#281823", "#432836", "#4e303c"]];
/* 안쪽일수록 낮다. [가운데에서 떨어진 거리, 너비, 꼭대기, 앞뒤] */
const wall = side => [
  [168, 34, 1010, 0], [206, 40, 760, 0], [246, 38, 420, 0], [284, 44, 150, 0], [330, 46, -40, 0], [378, 46, -40, 0], [428, 48, 90, 0], [480, 48, -40, 0], [536, 54, -40, 0], [596, 54, 60, 0], [656, 58, -40, 0], [716, 58, -40, 0], [780, 60, 40, 0],
  [186, 42, 1180, 1], [226, 44, 960, 1], [268, 48, 700, 1], [318, 50, 560, 1], [372, 54, 320, 1], [430, 54, 520, 1], [490, 58, 260, 1], [556, 60, 440, 1], [624, 62, 210, 1], [694, 64, 380, 1], [766, 66, 160, 1],
  [160, 40, 1352, 2], [204, 48, 1290, 2], [254, 52, 1150, 2], [308, 56, 1020, 2], [366, 58, 890, 2], [430, 62, 980, 2], [496, 66, 800, 2], [566, 68, 930, 2], [640, 72, 740, 2], [716, 76, 860, 2], [790, 76, 700, 2]
].map(([d, w, y, k]) => column(W / 2 + side * (d - 14 + S() * 5), w, y > 0 ? y + side * 34 + S() * 26 : y, H + 10, TONE[k], 4)).join("");
const flow = (l, r) => `M${l[0][0]} ${l[0][1]}${smooth(l)}L${r.at(-1)[0]} ${r.at(-1)[1]}${smooth(r.slice().reverse())}z`;
const river = (k, dx = 0) => { const mid = [[806, 1258, 5], [838, 1282, 11], [846, 1312, 17], [786, 1346, 24], [742, 1384, 32], [790, 1430, 42], [842, 1470, 52], [836, 1512, 64]]; return flow(mid.map(([x, y, w]) => [f(x - w * k + dx), y]), mid.map(([x, y, w]) => [f(x + w * k + dx), y])); };
const shard = (x, y, s) => P("#1c1019", poly([x - s, y], [x - s * .8, y - s * .6], [x - s * .1, y - s * .95], [x + s * .7, y - s * .5], [x + s, y])) + P("#4a2c38", poly([x - s * .8, y - s * .6], [x - s * .1, y - s * .95], [x + s * .7, y - s * .5], [x, y - s * .35]));
save("volcano-mid", P("#2b1a26", `M0 ${H}V1290${smooth(Array.from({ length: 17 }, (_, i) => [i * 100, 1262 + Math.abs(i - 8) * 9 + Math.sin(i * 1.7) * 7]))}V${H}z`)
 
  + wall(-1) + wall(1) + [[676, 1300, 15], [700, 1318, 9], [930, 1308, 17], [902, 1330, 9], [668, 1398, 22], [936, 1412, 26], [890, 1440, 12], [716, 1452, 14]].map(a => shard(...a)).join("")
  + `<path fill="url(#m)" d="M0 1150H${W}V${H}H0z"/>`
  // 용암은 그늘 위에 얹어 제 빛을 낸다
  + `<ellipse cx="800" cy="1400" rx="250" ry="170" fill="url(#h)"/>` + P("#5e2b31", river(1.62)) + P("#cf5a35", river(1)) + P("#f79a50", river(.56, -2)) + P("#ffd389", river(.18, -5)),
  mist("m", 1150, 1500, "#160d17", 0, .5) + `<radialGradient id="h"><stop stop-color="#e2703f" stop-opacity=".42"/><stop offset="1" stop-color="#e2703f" stop-opacity="0"/></radialGradient>`);
