/* 신기루 사막의 배경을 그린다. 장식 섬은 build-isles.mjs 에 있다.
   다른 지역과 같은 규칙이다: 가운데만 어슴푸레 밝고, 양옆의 사암 절벽이 어둡게 감싸며, 발판보다 튀는 것은 두지 않는다.
   하늘은 먼지 낀 청록이고 지평선에 모래폭풍이 서 있다. 폰에는 가운데 700 남짓만 보인다.
   node tools/build-desert-scene.mjs → assets/media/road/desert-*.svg */
import { W, H, R, S, f, mix, save, mist, smooth, P, oval } from "./scene-pen.mjs";

const cx = W / 2, range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const hex = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, "0")).join("");
const move = p => `M${f(p[0])} ${f(p[1])}`, to = p => `L${f(p[0])} ${f(p[1])}`;
const area = (...lines) => lines.map((l, i) => (i ? to(l[0]) : move(l[0])) + smooth(l)).join("") + "z";

const sand = (y, amp, ph) => range(17, i => [i * 100, y + Math.abs(i - 8) * 7 + Math.sin(i * 1.3 + ph) * amp]);

/* 1. 먼지 낀 하늘과 낮은 해 */
save("desert-glow", `<path fill="url(#s)" d="M0 0H${W}V${H}H0z"/><ellipse cx="800" cy="1080" rx="560" ry="620" fill="url(#g)"/>`,
  `<linearGradient id="s" x2="0" y2="1"><stop stop-color="#142a33"/><stop offset=".42" stop-color="#28484d"/><stop offset=".68" stop-color="#7d6f5f"/><stop offset=".82" stop-color="#8d5f45"/><stop offset="1" stop-color="#4a2a2a"/></linearGradient><radialGradient id="g"><stop stop-color="#f0c48b"/><stop offset=".3" stop-color="#d79f6b" stop-opacity=".82"/><stop offset=".66" stop-color="#a8735a" stop-opacity=".34"/><stop offset="1" stop-color="#7d6f5f" stop-opacity="0"/></radialGradient>`);

/* 2. 해, 다가오는 모래폭풍, 바위산과 묻힌 유적, 사구 */
/** 다가오는 모래폭풍: 부푼 구름 둑을 앞뒤로 겹친다. 뒤가 높고 짙고, 앞으로 올수록 낮고 밝다. 가운데가 가장 낮다 */
function bank(base, rise, gap, size, c, rim, foot = 1240) {
  // 가장자리를 따라 크기가 다른 둥근 마루를 이어 붙인다
  const pts = []; let x = cx - 560;
  while (x < cx + 560) { const d = Math.max(0, Math.abs(x - cx) - gap) / 420; pts.push([x, base - rise * Math.min(1, d) ** .72 + S() * size * .22]); x += size * (.8 + R() * .7); }
  const top = dy => pts.slice(1).map(([x1, y1], i) => { const [x0, y0] = pts[i], q = Math.hypot(x1 - x0, y1 - y0) * (.54 + (i % 3) * .04); return `A${f(q)} ${f(q)} 0 0 1 ${f(x1)} ${f(y1 + dy)}`; }).join("");
  const body = dy => `M${f(pts[0][0])} ${foot}L${f(pts[0][0])} ${f(pts[0][1] + dy)}${top(dy)}V${foot}z`;
  return P(rim, body(0)) + P(c, body(size * .13));
}
const storm = bank(1090, 330, 60, 92, "#7b5749", "#94694f") + bank(1130, 270, 74, 80, "#8b6150", "#a87a5a") + bank(1160, 190, 50, 66, "#9c6e55", "#bd8c65") + bank(1190, 110, 20, 54, "#ae7e5d", "#cf9d70");
/** 바위산. 해를 보는 안쪽 면이 밝고, 층마다 가로 줄이 있다 */
function butte(x, y, w, tall, c, lit, dark) {
  const s = x < cx ? 1 : -1, q = (u, v) => [x + s * u * w, y - v * tall], poly = (...p) => `M${p.map(([a, b]) => `${f(a)} ${f(b)}`).join("L")}z`;
  let art = P(c, poly(q(-1.25, 0), q(-.72, .42), q(-.62, .5), q(-.6, .96), q(-.5, 1), q(.36, 1), q(.46, .95), q(.5, .52), q(.66, .42), q(1.2, 0)))
    + P(lit, poly(q(.36, 1), q(.46, .95), q(.5, .52), q(.66, .42), q(1.2, 0), q(.5, 0), q(.3, .4), q(.2, .5), q(.18, .97))) + P(dark, poly(q(-1.25, 0), q(-.72, .42), q(-.62, .5), q(-.6, .96), q(-.5, 1), q(-.42, .98), q(-.4, .5), q(-.5, .4), q(-.8, 0)));
  let cut = "";
  for (const v of [.88, .74, .62, .5]) cut += poly(q(-.58, v), q(.46, v), q(.46, v - .022), q(-.58, v - .022));
  for (const u of [-.3, -.08, .1]) cut += poly(q(u, .96), q(u + .03, .96), q(u + .05 + S() * .02, .5), q(u, .5));
  return art + P(dark, cut, ' opacity=".5"');
}
/** 사구 하나. 봉우리에서 굽이쳐 내려오는 능선이 볕 드는 면과 그늘진 면을 가른다 */
function dune(x, y, foot, l, r, bend, [lit, shade, rim]) {
  const D = foot - y, left = [[x - l, foot], [x - l * .62, foot - D * .3], [x - l * .28, foot - D * .72], [x, y]], right = [[x, y], [x + r * .3, foot - D * .66], [x + r * .66, foot - D * .26], [x + r, foot]];
  const crest = [[x, y], [x + bend * .34, y + D * .16], [x + bend * .16, y + D * .38], [x - bend * .34, y + D * .62], [x - bend * .1, y + D * .84], [x + bend * .5, foot]];
  return P(lit, area([...left, ...right.slice(1)])) + P(shade, area(right, [...crest].reverse())) + P(rim, area(crest, crest.map(([a, b], i) => [a - 7 * (1 - i / 6) - 2, b + 2]).reverse()));
}
/** 모래에 묻힌 문: 기운 두 기둥과 부러진 들보 */
const gate = (x, y, k) => { const poly = (...p) => `M${p.map(([a, b]) => `${f(x + a * k)} ${f(y + b * k)}`).join("L")}z`; return P("#7a4f45", poly([-74, 10], [-66, -150], [-30, -150], [-26, 10]) + poly([30, 10], [32, -132], [68, -138], [76, 10])) + P("#b27f60", poly([-40, 10], [-42, -150], [-30, -150], [-26, 10]) + poly([30, 10], [32, -132], [42, -134], [43, 10])) + P("#7a4f45", poly([-88, -150], [-86, -186], [12, -180], [24, -164], [10, -150])) + P("#b27f60", poly([-86, -186], [12, -180], [16, -174], [-87, -178])) + P("#5f3b3b", poly([-66, -116], [-30, -116], [-30, -110], [-66, -110]) + poly([33, -100], [70, -104], [70, -98], [33, -94]) + poly([-72, -150], [-28, -150], [-28, -143], [-72, -143])) + P("#7a4f45", poly([88, 12], [82, -14], [112, -30], [146, -12], [142, 14])) + P("#b27f60", poly([82, -14], [112, -30], [146, -12], [116, 0])); };
save("desert-far", oval(800, 1000, 128, 128, "#f3cf9b", ' opacity=".28"') + oval(800, 1000, 88, 88, "#f8dfb2")
  + `<g opacity=".92">${storm}</g><path fill="url(#h)" d="M0 800H${W}V1300H0z"/>`
  + butte(628, 1210, 40, 170, "#93674f", "#c08d66", "#7b5145") + butte(972, 1212, 34, 128, "#93674f", "#c08d66", "#7b5145") + butte(1040, 1216, 58, 220, "#875a4b", "#b27c5b", "#704640") + butte(470, 1220, 80, 300, "#875a4b", "#b27c5b", "#704640") + butte(1240, 1220, 96, 330, "#875a4b", "#b27c5b", "#704640")
  + `<path fill="url(#n)" d="M0 980H${W}V${H}H0z"/>` + gate(768, 1216, .56)
  + dune(890, 1166, 1330, 330, 420, 44, ["#c58f62", "#8f5e4b", "#e0b47f"]) + dune(660, 1192, 1370, 380, 400, 50, ["#b98259", "#865646", "#d6a675"]) + dune(1050, 1206, 1400, 420, 400, 50, ["#b07952", "#7d4e41", "#cd9b69"]) + dune(430, 1200, 1420, 380, 560, 60, ["#a8714e", "#77483e", "#c79362"])
  + P("#9c6749", area(sand(1356, 9, 1), [[W, H + 5], [0, H + 5]])) + `<path fill="url(#m)" d="M0 1180H${W}V${H}H0z"/>`,
  `<linearGradient id="h" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="800" y2="1220"><stop stop-color="#d9a673" stop-opacity="0"/><stop offset="1" stop-color="#d9a673" stop-opacity=".6"/></linearGradient>` + mist("n", 1000, 1300, "#d6a473", 0, .5) + mist("m", 1180, 1480, "#6b3f38", 0, .7));

/* 3. 길 양옆의 사암 절벽과 발밑의 모래 */
/* [짙은 띠, 옅은 띠, 볕, 틈] : 뒤에서 앞으로 */
const TONE = [["#7a493d", "#97624b", "#cf9a6c", "#5a332f"], ["#4f2b2e", "#6d433b", "#a8744f", "#381e25"], ["#2c181f", "#45292c", "#7c5040", "#1c0f18"]];
/** 바람에 깎인 절벽 한 덩이. 단단한 층은 튀어나오고 무른 층은 파여, 지층마다 턱이 진다.
    볕 드는 면도 층마다 폭이 달라 모서리가 층층이 꺾인다. dist = 길 가운데에서 떨어진 거리, thick = 층 두께 */
function cliff(side, dist, top, k, thick, swell = 26) {
  const [dark, light, sun, gap] = TONE[k], X = d => cx + side * d, ph = R() * 6, cap = top > 0;
  const bulge = y => Math.sin(y / 104 + ph) * swell * .7 + Math.sin(y / 47 + ph * 2.3) * swell * .26 + Math.sin(y / 260 + ph) * swell * .5;
  const line = (y, i, d) => range(7, n => { const u = n * 130; return [X(d + u), y + (Math.sin(u / 88 + i * .5 + ph) - Math.sin(i * .5 + ph)) * 9 + u * .03]; });
  let art = "", y0 = top;
  for (let i = 0; y0 < H + 10; i++) {
    const hard = i % 2 === 0, tall = thick * (hard ? .8 + R() * .9 : .3 + R() * .4), y1 = y0 + tall, out = hard ? -R() * 5 : 5 + R() * 7;
    const edge = y => dist + (H - y) * .035 + bulge(y) + out + (cap && i < 2 ? (i ? 10 : 24) : 0), r = Math.min(7, tall * .4), n = Math.max(2, Math.round(tall / 9));
    // 층의 옆모습: 위아래 모서리가 닳아 둥글다
    const side1 = w => range(n + 1, q => { const t = q / n, y = mix(y0, y1, t), round = Math.max(0, 1 - Math.min(y - y0, y1 - y) / r) ** 2 * r * .9; return [X(edge(y) + round + w * (1.1 - bulge(y) / swell * .7)), y]; });
    const c = hex(dark, light, hard ? .7 + R() * .3 : R() * .25), a = side1(0), low = line(y1 + 1, i + 1, edge(y1)), up = line(y0, i, edge(y0));
    art += P(c, `${move(a[0])}${smooth(a)}${to(low[0])}${smooth(low)}${to(up.at(-1))}${smooth(up.slice().reverse())}z`);
    const wide = (hard ? 24 : 13) + R() * 12, lit1 = side1(wide), lit2 = side1(hard ? 6 + R() * 4 : 3);
    art += P(hex(c, sun, hard ? .42 : .26), area(a, lit1.reverse())) + P(hex(c, sun, hard ? .86 : .5), area(a, lit2.reverse()));
    // 튀어나온 층의 밝은 윗면과, 그 아래 층에 지는 그늘
    if (hard && i) art += P(hex(c, sun, .7), area(up.slice(0, 3), up.slice(0, 3).map(([x, y], q) => [x, y + 3.4 - q * 1.6]).reverse()), ' opacity=".7"');
    if (!hard) art += P(gap, area(up.slice(0, 5), up.slice(0, 5).map(([x, y], q) => [x, y + tall * .42 * (1 - q / 5)]).reverse()), ' opacity=".6"');
    if (hard && R() < .5) { const u = edge(y0) + wide + 14 + R() * 200, h1 = tall * (.35 + R() * .5); art += P(gap, `M${f(X(u))} ${f(y0 + 6)}L${f(X(u + 4))} ${f(y0 + 6)}L${f(X(u + 1 + S() * 7))} ${f(y0 + 6 + h1)}z`, ' opacity=".6"'); }
    y0 = y1;
  }
  return art;
}
const ripple = range(26, i => { const v = (i % 13) / 13, y = 1424 + v * 76 + R() * 6, x = cx + S() * (190 + v * 160), L = 26 + v * 54 + R() * 30; return `M${f(x - L)} ${f(y)}Q${f(x - L * .4)} ${f(y - 5)} ${f(x)} ${f(y)}T${f(x + L)} ${f(y - 1)}Q${f(x + L * .5)} ${f(y + 5)} ${f(x)} ${f(y + 2.6)}T${f(x - L)} ${f(y)}z`; }).join("");
/** 마른 풀 한 포기 */
const tuft = (x, y, s, c) => P(c, range(9, i => { const a = -Math.PI / 2 + (i - 4) * .22 + S() * .08, L = s * (.7 + R() * .5), ex = x + Math.cos(a) * L * 1.1, ey = y + Math.sin(a) * L; return `M${f(x + (i - 4) * s * .06 - 1.6)} ${f(y)}Q${f(x + Math.cos(a) * L * .4)} ${f(y + Math.sin(a) * L * .7)} ${f(ex)} ${f(ey)}Q${f(x + Math.cos(a) * L * .4 + 3)} ${f(y + Math.sin(a) * L * .6)} ${f(x + (i - 4) * s * .06 + 1.6)} ${f(y)}z`; }).join(""));
save("desert-mid", cliff(-1, 112, 800, 0, 40, 20) + cliff(1, 108, 960, 0, 40, 20) + `<path fill="url(#a)" d="M0 700H${W}V${H}H0z"/>` + cliff(-1, 134, 380, 1, 48, 24) + cliff(1, 130, 590, 1, 48, 24) + `<path fill="url(#b)" d="M0 900H${W}V${H}H0z"/>` + cliff(1, 160, -40, 2, 56, 26) + cliff(-1, 162, 120, 2, 56, 26)
  + P("#9a6549", area(sand(1404, 8, 0), [[W, H + 5], [0, H + 5]])) + P("#c08c62", area(sand(1404, 8, 0), sand(1409, 8, 0).reverse())) + P("#7f4f3f", ripple, ' opacity=".55"')
  + tuft(676, 1424, 24, "#5e3a34") + tuft(916, 1430, 28, "#5e3a34") + tuft(936, 1436, 18, "#7d5141") + P("#6d443a", area(sand(1470, 7, 2), [[W, H + 5], [0, H + 5]])) + `<path fill="url(#m)" d="M0 1240H${W}V${H}H0z"/>`,
  mist("a", 800, 1450, "#b57d60", 0, .3) + mist("b", 1000, 1450, "#a8705a", 0, .2) + mist("m", 1240, 1500, "#2a1620", 0, .5));
