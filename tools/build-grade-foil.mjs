// 등급 무늬: node tools/build-grade-foil.mjs → assets/media/foil/{t30,t35,t40}.svg(작은 칸 배경에 새긴 포일. 4.5☆은 grades.css 의 원뿔 그러데이션) · ring-*.svg(전투 발밑의 빛)
// 큰 카드는 같은 무늬를 card-canvas.js 의 foil() 이 그린다. 덧붙인 장식은 두지 않는다: 재질과 빛으로만 등급을 나타낸다.
import fs from 'node:fs';
const W = 200, H = 240, CX = 100, CY = 112, n = v => +v.toFixed(1), TAU = Math.PI * 2, out = 'assets/media/foil';
const at = (a, r) => `${n(CX + Math.cos(a) * r)} ${n(CY + Math.sin(a) * r)}`;
const wedge = (a, w, o) => `<path d="M${at(a, 0)}L${at(a - w, 190)}L${at(a + w, 190)}z" fill-opacity="${n(o * 100) / 100}"/>`;
const hash = (x, y) => { const v = Math.sin(x * 41.3 + y * 289.1) * 43758.5; return v - Math.floor(v); };
const fade = (c, a, b) => `<radialGradient id="f" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="150"><stop offset=".12" stop-color="#fff" stop-opacity="${a}"/><stop offset=".6" stop-color="#fff" stop-opacity="${b}"/></radialGradient><mask id="m"><rect width="${W}" height="${H}" fill="url(#f)"/></mask>`;
const beams = (count, turn, o) => Array.from({ length: count }, (_, i) => wedge(i / count * TAU + turn, TAU / count * .27, o)).join('');
const foil = {
  // 3☆ 금빛 햇살
  t30: () => [fade('', .1, 1), `<g mask="url(#m)" fill="#fff6d2">${beams(20, .1, .34)}</g>`],
  // 3.5☆ 얼음 결정면
  t35: () => { const s = 44, h = s * .866, a = []; for (let y = -1; y < 7; y++) for (let x = -2; x < 7; x++) { const X = x * s + (y % 2 ? s / 2 : 0), Y = y * h; for (const [k, d] of [[0, `M${n(X)} ${n(Y + h)}L${n(X + s / 2)} ${n(Y)}L${n(X + s)} ${n(Y + h)}z`], [1, `M${n(X + s / 2)} ${n(Y)}L${n(X + s * 1.5)} ${n(Y)}L${n(X + s)} ${n(Y + h)}z`]]) { const v = hash(x + k * 9, y); if (v > .42) a.push(`<path d="${d}" fill-opacity="${n((v - .42) * 72) / 100}"/>`); } }
    return [fade('', .45, 1), `<g mask="url(#m)" fill="#f2fcff" stroke="#fff" stroke-opacity=".22" stroke-width="1">${a.join('')}</g>`]; },
  // 4☆ 붉은 금의 넓은 빛살(큰 카드에는 세공 무늬까지 새긴다)
  t40: () => [fade('', .15, 1), `<g mask="url(#m)" fill="#ffe6b4">${beams(9, .28, .42)}</g>`]
};
fs.mkdirSync(out, { recursive: true });
for (const [name, art] of Object.entries(foil)) { const [defs, body] = art(); fs.writeFileSync(`${out}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><!-- tools/build-grade-foil.mjs --><defs>${defs}</defs>${body}</svg>\n`); }
// 발밑의 빛: 부드러운 빛 웅덩이와 가는 고리. 바닥에 누운 원이라 세로를 .3 으로 눕힌다
const rings = { t30: ['#ffcf5a', ['#fff0b4', '#ffc13d', '#fff0b4'], [[170, 5]]], t35: ['#7fdcff', ['#ffffff', '#79d3ff', '#ffffff'], [[172, 5]]], t40: ['#ff7a4d', ['#ffe6a0', '#ff7a45', '#ffe6a0'], [[182, 6], [158, 2.5]]], t45: ['#b18cff', ['#ff9fdc', '#a58bff', '#7fe6ff', '#ffe58a', '#ff9fdc'], [[186, 6], [162, 2.5]]] };
for (const [name, [glow, stops, list]] of Object.entries(rings)) fs.writeFileSync(`${out}/ring-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="416" height="126" viewBox="-208 -63 416 126"><!-- tools/build-grade-foil.mjs --><defs><linearGradient id="m">${stops.map((c, i) => `<stop offset="${n(i / (stops.length - 1) * 100)}%" stop-color="${c}"/>`).join('')}</linearGradient><radialGradient id="a"><stop stop-color="${glow}" stop-opacity=".10"/><stop offset=".72" stop-color="${glow}" stop-opacity="${name > 't35' ? .58 : .42}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><g transform="scale(1 .3)"><circle r="206" fill="url(#a)"/>${list.map(([r, w]) => `<circle r="${r}" fill="none" stroke="url(#m)" stroke-width="${w}"/>`).join('')}</g></svg>\n`);
console.log(Object.keys(foil).join(' '));
