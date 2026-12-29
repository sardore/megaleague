/* 카드 배경. 등급마다 그림은 이 한 벌뿐이고, 카드가 보이는 모든 곳(모음·덱·뽑기·작은 미리보기·크게 보기)이 같은 것을 쓴다.
     CHROMIUM_PATH=/opt/pw-browsers/chromium node tools/build-card-scenes.mjs
   → assets/media/cards/<땅>.webp         한 장으로 합친 그림(작은 칸)
     assets/media/cards/<땅>-layers.webp  하늘 | 빛(빛살·구름·행성) | 먼 땅 | 앞 땅을 옆으로 나란히 둔 그림(크게 보기: 기울이면 층이 어긋나고 빛이 반짝인다)
     assets/media/cards/ring-*.svg        전투 발밑의 빛
   해나 행성은 늘 캐릭터 머리 뒤(SUN)에 있다. 등급이 오를수록 풍경이 깊어진다: 들판 → 가는 빛의 사막 → 얼음 결정면 → 해 질 녘 협곡 → 고리 행성이 뜬 결정의 밤. */
import fs from "node:fs";
import { chromium } from "@playwright/test";
const OUT = "assets/media/cards/", W = 640, H = 912, SUN = [320, 300], TAU = Math.PI * 2, n = v => +v.toFixed(1);
const at = (a, r) => `${n(SUN[0] + Math.cos(a) * r)} ${n(SUN[1] + Math.sin(a) * r)}`;
const hash = (x, y) => { const v = Math.sin(x * 41.3 + y * 289.1) * 43758.5; return v - Math.floor(v); };
let ids = 0;
const down = (stops, y0 = 0, y1 = H) => { const id = `g${ids++}`; return [`url(#${id})`, `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y0}" y2="${y1}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`]; };
const fill = ([ref, def], d) => `${def}<path fill="${ref}" d="${d}"/>`, flat = (c, d, o = 1) => `<path fill="${c}" d="${d}"${o < 1 ? ` opacity="${o}"` : ""}/>`;
const sky = (stops, core, glow, r = 96) => fill(down(stops, 0, 700), `M0 0H${W}V${H}H0z`) + [2.35, 1.6].map((k, i) => `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="${r * k}" fill="${glow}" opacity="${[.16, .2][i]}"/>`).join("") + `<circle cx="${SUN[0]}" cy="${SUN[1]}" r="${r}" fill="${core}"/>`;
/** 점들을 부드럽게 이은 땅 */
const land = (...p) => `M${p[0]}${p.slice(1).map((q, i) => { const a = p[i], m = (a[0] + q[0]) / 2; return `C${m} ${a[1]} ${m} ${q[1]} ${q}`; }).join("")}V${H}H${p[0][0]}z`;
const wedge = (a, w, r0 = 108, r1 = 900) => `M${at(a - w, r0)}L${at(a - w, r1)}L${at(a + w, r1)}L${at(a + w, r0)}z`;
const rays = (count, turn, w, c, o) => Array.from({ length: count }, (_, i) => flat(c, wedge(i / count * TAU + turn, w), o)).join("");

const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${r * 2} 0a${r} ${r} 0 1 1 ${-r * 2} 0z`;
const glow = (x, y, r, c, o) => { const id = `g${ids++}`; return `<radialGradient id="${id}"><stop stop-color="${c}" stop-opacity="${o}"/><stop offset=".5" stop-color="${c}" stop-opacity="${o * .45}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`; };
const tilted = (stops, x1, y1, x2, y2) => { const id = `g${ids++}`; return [`url(#${id})`, `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`]; };
/** 양끝이 가늘어지는 구름 띠 */
const streak = (x, y, w, h) => `M${x - w} ${y}C${x - w * .4} ${y - h * .3} ${x - w * .3} ${y - h} ${x} ${y - h}S${x + w * .5} ${y - h * .2} ${x + w} ${y}C${x + w * .5} ${y + h * .5} ${x + w * .2} ${y + h * .7} ${x} ${y + h * .6}S${x - w * .5} ${y + h * .4} ${x - w} ${y}z`;
/** 윗면이 평평하고 아래로 벌어지는 바위 */
const butte = (x, y, w, lit, dark, foot = 740) => { const l = x - w / 2, r = x + w / 2, h = foot - y, side = (e, k) => `L${n(e + k * w * .05)} ${n(y + h * .42)}Q${n(e + k * w * .12)} ${n(y + h * .7)} ${n(e + k * w * .5)} ${foot}`;
  return flat(lit, `M${x} ${foot}V${y}H${r - 7}Q${r} ${y} ${r} ${y + 8}${side(r, 1)}z`) + flat(lit, `M${x + w * .16} ${foot}V${y}H${l + 7}Q${l} ${y} ${l} ${y + 8}${side(l, -1)}z`) + flat(dark, `M${n(x + w * .14)} ${y}H${r - 7}Q${r} ${y} ${r} ${y + 8}${side(r, 1)}H${n(x + w * .3)}Q${n(x + w * .2)} ${n(y + h * .6)} ${n(x + w * .14)} ${y}z`); };
/** 행성의 고리. 앞쪽 반은 행성 위로 지난다 */
const ring = half => { const e = (rx, ry) => `M${320 - rx} 300a${rx} ${ry} 0 0 ${half === "front" ? 0 : 1} ${rx * 2} 0`, back = (rx, ry) => `L${320 + rx} 300a${rx} ${ry} 0 0 ${half === "front" ? 1 : 0} ${-rx * 2} 0z`, c = tilted(["#9fe8ff", "#e6d0ff", "#ffb6e8", "#ffe3b8"], 40, 300, 600, 300);
  return fill(c, e(292, 62) + back(246, 48)) + fill(tilted(["#6fb8ff", "#b28cff", "#ff8fd6"], 40, 300, 600, 300), e(236, 45) + back(212, 38)); };
const crystal = (x, y, w, lean, lit, mid, dark, foot = 760) => { const top = w * 1.5; return `<g transform="rotate(${lean} ${x} ${foot})">${flat(mid, `M${x} ${y}L${x + w} ${y + top}V${foot}H${x - w}V${y + top}z`)}${flat(lit, `M${x} ${y}L${x - w} ${y + top}V${foot}H${n(x - w * .35)}V${n(y + top * 1.25)}z`)}${flat(dark, `M${x} ${y}L${x + w} ${y + top}V${foot}H${n(x + w * .4)}V${n(y + top * 1.25)}z`)}</g>`; };

const SCENES = {
  meadow: () => [
    sky(["#7089dc", "#a9b9f3", "#e8ebff"], "#fffdf6", "#fff"), "",
    fill(down(["#93a6ea", "#7288d8"], 520, 720), land([0, 560], [200, 610], [430, 540], [W, 590])),
    fill(down(["#5d72c6", "#2c3a86"], 620, 860), land([0, 640], [250, 690], [W, 630]))],
  dunes: () => [
    sky(["#f2a032", "#ffc866", "#ffe9b8"], "#fffdf0", "#fff6d8"),
    rays(20, TAU / 40, TAU / 20 * .24, "#fff7da", .4),
    fill(down(["#ffd584", "#f3b256"], 520, 720), land([0, 600], [210, 540], [420, 610], [W, 560])) + flat("#e39a41", "M210 540C290 540 330 620 470 690C330 720 190 700 60 720C190 660 230 610 210 540z", .55),
    fill(down(["#c97c36", "#7a431f"], 620, 880), land([0, 650], [330, 690], [W, 625]))],
  glacier: () => [
    sky(["#1b62b8", "#48a8e6", "#c4eefb"], "#fbfeff", "#dff8ff"),
    /* 해를 둘러싼 결정면. 열두 조각이 같은 무늬를 거울처럼 되풀이한다 */
    [108, 178, 268, 384, 540, 760].flatMap((r, k, all) => Array.from({ length: 12 }, (_, i) => { const s = TAU / 12, a = (i + (k % 2) / 2) * s, R = all[k + 1] || 1000, odd = i % 2;
      return [flat("#f4fdff", `M${at(a, r)}L${at(a + s, r)}L${at(a + s / 2, R)}z`, [[.5, .2], [.12, .34], [.44, .16], [.14, .36], [.46, .18], [.2, .4]][k][odd]), flat("#f4fdff", `M${at(a + s / 2, R)}L${at(a + s, r)}L${at(a + s * 1.5, R)}z`, [[.1, .3], [.24, .04], [.06, .26], [.28, .08], [.06, .26], [.2, .06]][k][odd])]; })).join(""),
    [[330, 560, 150], [78, 452, 178], [578, 418, 208]].map(([x, y, w]) => { const h = 740 - y, ridge = [[x, y], [x + w * .1, y + h * .3], [x - w * .02, y + h * .52], [x + w * .12, 740]].join("L"); return flat("#7fc3ea", `M${x} ${y}L${x + w} 740H${x - w}z`) + flat("#e9f9ff", `M${ridge}H${x - w}z`); }).join(""),
    fill(down(["#3a9ad9", "#114c8b"], 640, 880), land([0, 665], [320, 690], [W, 665]))],
  /* 해 질 녘 협곡: 큰 해 앞으로 구름 띠가 지나고, 바위 벽이 세 겹으로 멀어진다 */
  canyon: () => [
    fill(down(["#54205a", "#a92f5c", "#ee6650", "#ffae68", "#ffe0a4"], 0, 720), `M0 0H${W}V${H}H0z`) + glow(320, 330, 330, "#ffe2a0", .75) + fill(down(["#fffdf0", "#ffeab4", "#ffc272"], 175, 475), disc(320, 325, 150)),
    [[60, 118, 210, 9, "#d8566a", .55], [470, 164, 170, 8, "#e8705f", .55], [520, 262, 215, 11, "#ffcf92", .9], [118, 300, 190, 10, "#ffcf92", .8], [388, 372, 150, 8, "#fff0c8", .95], [190, 412, 230, 12, "#ffdca2", .95], [560, 436, 190, 10, "#ffe6b4", .9]].map(([x, y, w, h, c, o]) => flat(c, streak(x, y, w, h), o)).join(""),
    butte(90, 452, 92, "#f7a071", "#e47a62") + butte(566, 430, 120, "#f7a071", "#e47a62") + butte(330, 548, 70, "#f39468", "#dd6d5c") + fill(down(["#e8795c", "#d65a56"], 600, 740), land([0, 640], [220, 622], [430, 640], [W, 618])) + butte(196, 560, 84, "#d95f55", "#b23e54", 760) + butte(486, 536, 96, "#d95f55", "#b23e54", 760),
    fill(down(["#a63552", "#7a2348"], 400, 760), "M0 372H40Q50 372 51 384L55 470H86Q94 470 96 480L104 590Q108 640 170 690L200 912H0z") + fill(down(["#a63552", "#7a2348"], 470, 760), "M640 468H606Q596 468 595 480L590 560H560Q551 560 549 572L540 640Q520 690 470 712L440 912H640z") + flat("#e8705f", "M0 372H40Q50 372 51 384L52 396Q48 386 38 386H0zM54 470H86Q94 470 96 480L97 492Q92 483 84 483H55zM640 468H606Q596 468 595 480L594 492Q599 482 608 482H640zM591 560H560Q551 560 549 572L548 584Q553 574 562 574H590z") + fill(down(["#6b1f46", "#38122f"], 670, 900), land([0, 690], [220, 722], [450, 712], [W, 676]))],
  /* 고리 행성이 뜬 결정의 밤: 큰 행성이 캐릭터 뒤를 받치고, 결정 기둥이 양옆에 선다 */
  crystal: () => [
    fill(down(["#0f0a3c", "#26156f", "#5b2fb6", "#b46fe6", "#ffc0ea"], 0, 740), `M0 0H${W}V${H}H0z`) + glow(320, 330, 360, "#c07bff", .6)
      + Array.from({ length: 34 }, (_, i) => `<circle cx="${n(hash(i, 1) * W)}" cy="${n(hash(i, 2) * 430)}" r="${n(1.2 + hash(i, 3) ** 3 * 3.4)}" fill="#fff" opacity="${n(.45 + hash(i, 4) * .5)}"/>`).join(""),
    `<g transform="rotate(-18 320 300)">${ring("back")}${fill(tilted(["#fff3ff", "#e3b4ff", "#9a62ee", "#4e2bb0"], 200, 170, 440, 440), disc(320, 300, 152))}<clipPath id="pl"><circle cx="320" cy="300" r="152"/></clipPath><g clip-path="url(#pl)">${flat("#ffffff", "M150 226Q320 262 490 218V240Q320 284 150 250z", .28)}${flat("#ffffff", "M150 290Q320 330 490 282V292Q320 342 150 304z", .2)}${flat("#3c1f9c", "M150 352Q320 396 490 344V480H150z", .22)}</g>${ring("front")}</g>`,
    [[34, 392, 34, -5], [96, 500, 26, 4], [606, 360, 36, 5], [546, 478, 27, -4], [500, 580, 18, 5], [146, 592, 18, -5]].map(([x, y, w, lean]) => crystal(x, y, w, lean, "#ffd9fb", "#c58cf6", "#7a45dc")).join("") + fill(down(["#8a4fdf00", "#7d43d8"], 610, 730), `M0 610H${W}V${H}H0z`),
    [[74, 610, 22, -9], [112, 648, 15, 8], [572, 600, 24, 8], [534, 646, 15, -8]].map(([x, y, w, lean]) => crystal(x, y, w, lean, "#a97bf5", "#6a40cd", "#43259f", 800)).join("") + fill(down(["#43209a", "#150940"], 660, 890), land([0, 690], [190, 726], [430, 722], [W, 684]))]
};
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }), page = await browser.newPage();
for (const [name, make] of Object.entries(SCENES)) {
  const layers = make().map(body => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`);
  const [wide, one] = await page.evaluate(async ([layers, W, H]) => {
    const images = await Promise.all(layers.map(async svg => { const i = new Image(); i.src = "data:image/svg+xml," + encodeURIComponent(svg); await i.decode(); return i; }));
    const wide = Object.assign(document.createElement("canvas"), { width: W * layers.length, height: H }), one = Object.assign(document.createElement("canvas"), { width: 360, height: 513 }), g = wide.getContext("2d"), o = one.getContext("2d");
    images.forEach((image, i) => { g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.drawImage(image, i * W, 0, W, H); g.restore(); o.drawImage(image, 0, 0, 360, 513); });
    return [wide.toDataURL("image/webp", .9), one.toDataURL("image/webp", .88)];
  }, [layers, W, H]);
  for (const [file, data] of [[`${name}-layers`, wide], [name, one]]) { const bytes = Buffer.from(data.split(",")[1], "base64"); fs.writeFileSync(`${OUT}${file}.webp`, bytes); console.log(file, bytes.length); }
}
await browser.close();
// 발밑의 빛: 부드러운 빛 웅덩이와 가는 고리. 바닥에 누운 원이라 세로를 .3 으로 눕힌다
const rings = { t30: ["#ffcf5a", ["#fff0b4", "#ffc13d", "#fff0b4"], [[170, 5]]], t35: ["#7fdcff", ["#ffffff", "#79d3ff", "#ffffff"], [[172, 5]]], t40: ["#ff7a4d", ["#ffe6a0", "#ff7a45", "#ffe6a0"], [[182, 6], [158, 2.5]]], t45: ["#b18cff", ["#ff9fdc", "#a58bff", "#7fe6ff", "#ffe58a", "#ff9fdc"], [[186, 6], [162, 2.5]]] };
for (const [name, [glow, stops, list]] of Object.entries(rings)) fs.writeFileSync(`${OUT}ring-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="416" height="126" viewBox="-208 -63 416 126"><!-- tools/build-card-scenes.mjs --><defs><linearGradient id="m">${stops.map((c, i) => `<stop offset="${n(i / (stops.length - 1) * 100)}%" stop-color="${c}"/>`).join("")}</linearGradient><radialGradient id="a"><stop stop-color="${glow}" stop-opacity=".10"/><stop offset=".72" stop-color="${glow}" stop-opacity="${name > "t35" ? .58 : .42}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><g transform="scale(1 .3)"><circle r="206" fill="url(#a)"/>${list.map(([r, w]) => `<circle r="${r}" fill="none" stroke="url(#m)" stroke-width="${w}"/>`).join("")}</g></svg>\n`);
