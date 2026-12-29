// 등급 테두리 장식: node tools/build-grade-frames.mjs → assets/media/frames/{t30,t35,t40,t45}.svg(작은 칸) · -card.svg(큰 카드) · ring-*.svg(전투 발밑)
// 테두리는 카드(63:88) 위에 그대로 얹는다. 큰 카드는 모서리가 덜 둥글 뿐 같은 그림이다. 이름표 자리(아래쪽)는 비워 둔다.
import fs from 'node:fs';
const W = 630, H = 880, n = v => +v.toFixed(1), TAU = Math.PI * 2;
const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const poly = (fill, pts, rest = '') => `<path fill="${fill}" d="M${pts.map(p => p.map(n).join(' ')).join('L')}z"${rest}/>`;
const round = (x, y, w, h, r) => `M${n(x + r)} ${n(y)}h${n(w - r * 2)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - r * 2)}a${r} ${r} 0 0 1 ${-r} ${r}h${n(-(w - r * 2))}a${r} ${r} 0 0 1 ${-r} ${-r}v${n(-(h - r * 2))}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const mirror = art => `${art}<g transform="translate(${W} 0) scale(-1 1)">${art}</g>`;
const star = (x, y, r, k = .16) => `M${Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU - Math.PI / 2, q = i % 2 ? r * k * 1.6 : r; return `${n(x + Math.cos(a) * q)} ${n(y + Math.sin(a) * q)}`; }).join('L')}z`;
/** 깎은 보석: 위아래로 뾰족한 팔각. 면마다 밝기가 다르다 */
function gem(x, y, rx, ry, [light, main, dark]) {
  const p = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU - Math.PI / 2; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; }), q = p.map(([a, b]) => [x + (a - x) * .52, y + (b - y) * .52]);
  const tone = [light, main, dark, dark, dark, main, light, '#ffffff'];
  return p.map((_, i) => poly(tone[i], [p[i], p[(i + 1) % 8], q[(i + 1) % 8], q[i]])).join('') + poly(main, q) + poly('#ffffffb0', [q[7], q[0], [x + rx * .1, y - ry * .1], [x - rx * .3, y + ry * .05]]);
}
const setting = (x, y, rx, ry, metal) => `<path d="${`M${Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU - Math.PI / 2; return `${n(x + Math.cos(a) * rx)} ${n(y + Math.sin(a) * ry)}`; }).join('L')}z`}" fill="url(#${metal})" stroke="#1a1f4d" stroke-opacity=".55" stroke-width="5"/>`;
/** 바깥 테: 두께가 있는 금속. 위가 밝고 안쪽에 어두운 홈이 있다 */
let R = [90, 62];   // 바깥·안쪽 모서리의 둥글기
const rim = (b, dark, light) => `<path fill="url(#m)" fill-rule="evenodd" d="${round(0, 0, W, H, R[0])}${round(b, b, W - b * 2, H - b * 2, R[1])}"/><path fill="none" stroke="${light}" stroke-width="5" d="${round(4, 4, W - 8, H - 8, R[0] - 4)}"/><path fill="none" stroke="${dark}" stroke-width="5" d="${round(b, b, W - b * 2, H - b * 2, R[1])}"/>`;
const frames = {
  // 3☆ 금: 모서리마다 덧댄 금판과 못
  t30: { metal: [[0, '#fff6c9'], [.3, '#f3c04a'], [.5, '#fff0ad'], [.75, '#c98a24'], [1, '#f6d67c']], art() {
    const plate = `<path d="M30 200V108Q30 30 108 30H200Q168 62 128 74Q84 90 74 128Q62 168 30 200z" fill="url(#m)" stroke="#7a4b10" stroke-opacity=".6" stroke-width="5"/><path d="M44 158V112Q44 44 112 44H158" fill="none" stroke="#fffbe0" stroke-width="6" stroke-linecap="round" opacity=".85"/><circle cx="82" cy="82" r="15" fill="#fff6c9" stroke="#8f5a14" stroke-width="5"/><circle cx="78" cy="77" r="5" fill="#fff"/>`;
    return rim(33, '#9a661c', '#fffbe2') + mirror(plate) + poly('url(#m)', [[255, 0], [375, 0], [345, 50], [315, 62], [285, 50]], ' stroke="#7a4b10" stroke-opacity=".6" stroke-width="5"') + gem(315, 27, 17, 21, ['#ffe9a0', '#ffc23d', '#d07f16']); } },
  // 3.5☆ 얼음: 모서리에서 자란 수정
  t35: { metal: [[0, '#ffffff'], [.3, '#8bd6f8'], [.5, '#eefcff'], [.76, '#4497d6'], [1, '#c4f0ff']], art() {
    const shard = (x, y, len, a, w) => { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, y + s * u + c * v]; return poly('#e9fbff', [at(0, -w), at(len * .78, -w * .8), at(len, 0), at(0, 0)]) + poly('#6cc3ee', [at(0, 0), at(len, 0), at(len * .8, w * .8), at(0, w)]) + poly('#ffffffcc', [at(len * .1, -w * .72), at(len * .72, -w * .58), at(len * .74, -w * .28), at(len * .1, -w * .3)]) + `<path d="M${[at(0, -w), at(len * .78, -w * .8), at(len, 0), at(len * .8, w * .8), at(0, w)].map(p => p.map(n).join(' ')).join('L')}" fill="none" stroke="#1d5b96" stroke-opacity=".6" stroke-width="4.5" stroke-linejoin="round"/>`; };
    return rim(33, '#2b7cba', '#ffffff') + mirror([[24, 30, 200, .06, 20], [30, 24, 200, Math.PI / 2 - .06, 20], [20, 20, 158, .36, 22], [20, 20, 158, Math.PI / 2 - .36, 22], [18, 18, 150, Math.PI / 4, 27]].map(a => shard(...a)).join('')) + setting(315, 32, 46, 42, 'm') + gem(315, 32, 34, 31, ['#e2fbff', '#59c6ff', '#1d74c4']) + mirror(poly('url(#m)', [[262, 6], [282, 30], [258, 48], [212, 33], [230, 6]], ' stroke="#1d5b96" stroke-opacity=".5" stroke-width="4"')); } },
  // 4☆ 붉은 금: 날개 장식과 루비
  t40: { metal: [[0, '#fff3c0'], [.28, '#ffb04a'], [.46, '#ffe9a8'], [.74, '#d9412f'], [1, '#ffc07a']], art() {
    const feather = (x, y, len, a, w, fill) => { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, y + s * u + c * v].map(n).join(' '); return `<path d="M${at(0, -w * .4)}Q${at(len * .5, -w * 1.2)} ${at(len, -w * .2)}Q${at(len * .7, w * .9)} ${at(0, w * .7)}z" fill="${fill}" stroke="#7a1f22" stroke-opacity=".7" stroke-width="5" stroke-linejoin="round"/><path d="M${at(len * .08, -w * .2)}Q${at(len * .5, -w * .8)} ${at(len * .86, -w * .16)}" fill="none" stroke="#fffbe0" stroke-width="5" stroke-linecap="round" opacity=".8"/>`; };
    const wing = [[34, 34, 236, .02, 26], [34, 50, 196, .28, 25], [38, 66, 150, .58, 23], [34, 34, 250, Math.PI / 2 - .02, 26], [50, 34, 206, Math.PI / 2 - .26, 25], [66, 38, 160, Math.PI / 2 - .56, 23]].map(([x, y, l, a, w]) => feather(x, y, l, a, w, 'url(#m)')).join('');
    return rim(33, '#a62a2c', '#fff8da') + mirror(wing + setting(66, 66, 44, 44, 'm') + gem(66, 66, 31, 31, ['#ffc9c0', '#ff4b52', '#a5123f'])) + mirror(feather(300, 26, 118, Math.PI - .1, 24, 'url(#m)') + feather(300, 44, 86, Math.PI - .42, 20, 'url(#m)')) + setting(315, 44, 56, 62, 'm') + gem(315, 44, 41, 47, ['#ffd0c6', '#ff4550', '#980f3c']) + mirror(poly('url(#m)', [[0, 430], [40, 400], [58, 440], [40, 480], [0, 450]], ' stroke="#7a1f22" stroke-opacity=".55" stroke-width="5"') + gem(26, 440, 13, 20, ['#ffd0c6', '#ff4550', '#980f3c'])); } },
  // 4.5☆ 무지개: 별 왕관과 오로라 띠
  t45: { metal: [[0, '#ffd9f3'], [.2, '#b495ff'], [.42, '#a9f2ff'], [.6, '#fff0a6'], [.8, '#ff96d4'], [1, '#b8a6ff']], art() {
    const ribbon = (k, o) => `<path d="M${30 + k * 26} ${330 - k * 40}Q${24 + k * 26} ${40 + k * 26} ${330 - k * 40} ${30 + k * 26}Q${106 + k * 24} ${72 + k * 25} ${78 + k * 25} ${108 + k * 22}Q${52 + k * 25} ${166 + k * 12} ${30 + k * 26} ${330 - k * 40}z" fill="${['#8a6bff', '#5fdcff', '#ffe58c'][k]}" fill-opacity="${o}" stroke="#3b1f8a" stroke-opacity=".45" stroke-width="4"/>`;
    const ray = (a, len, w, fill) => { const c = Math.cos(a), s = Math.sin(a); return poly(fill, [[315 - s * w, 58 + c * w], [315 + c * len, 58 + s * len], [315 + s * w, 58 - c * w]], ' stroke="#3b1f8a" stroke-opacity=".45" stroke-width="4" stroke-linejoin="round"'); };
    return rim(33, '#6a48d0', '#ffffff') + mirror(ribbon(0, .95) + ribbon(1, .95) + ribbon(2, .95) + `<path d="${star(76, 76, 62, .2)}" fill="#fff" stroke="#6a48d0" stroke-width="5" stroke-linejoin="round"/><path d="${star(76, 76, 30, .24)}" fill="#ffd9f3"/>`) + mirror(ray(Math.PI + .06, 178, 19, 'url(#m)') + ray(Math.PI - .3, 138, 17, 'url(#m)') + ray(Math.PI - .66, 104, 15, 'url(#m)')) + setting(315, 58, 66, 72, 'm') + gem(315, 58, 50, 56, ['#ffffff', '#b48cff', '#5a2fd0']) + poly('#7fe9ff99', [[315, 30], [340, 58], [315, 86], [290, 58]]) + `<path d="${star(352, 24, 26)}" fill="#fff"/><path d="${star(282, 92, 17)}" fill="#fff"/>` + mirror(poly('url(#m)', [[0, 400], [48, 440], [0, 480]], ' stroke="#3b1f8a" stroke-opacity=".5" stroke-width="5"') + `<path d="${star(24, 440, 26, .22)}" fill="#fff"/>`); } }
};
fs.mkdirSync('assets/media/frames', { recursive: true });
for (const [name, { metal, art }] of Object.entries(frames)) for (const [suffix, radii] of [['', [90, 62]], ['-card', [32, 20]]]) {
  R = radii;
  fs.writeFileSync(`assets/media/frames/${name}${suffix}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><!-- tools/build-grade-frames.mjs --><defs>${lin('m', metal, .55, 1)}<clipPath id="k"><path d="${round(0, 0, W, H, R[0])}"/></clipPath></defs><g clip-path="url(#k)">${art()}</g></svg>\n`);
}
// 전투에서 캐릭터 발밑에 깔리는 문양. 바닥에 누운 원이라 세로를 .3 으로 눕힌다
const ring = (r, width, color, o = 1) => `<circle r="${r}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${o}"/>`;
const around = (count, fn, turn = 0) => Array.from({ length: count }, (_, i) => `<g transform="rotate(${n(i / count * 360 + turn)})">${fn(i)}</g>`).join('');
const rings = {
  t30: ['#ffd45e', () => ring(168, 9, 'url(#m)') + ring(146, 3, '#fff0ad', .8) + around(8, () => '<path d="M0 -186L13 -168L0 -150L-13 -168z" fill="#fff3b8"/>')],
  t35: ['#7fdcff', () => ring(172, 8, 'url(#m)') + ring(148, 3, '#ffffff', .85) + around(12, i => `<path d="M-9 -172L0 -${i % 2 ? 190 : 200}L9 -172L0 -142z" fill="${i % 2 ? '#a9e6ff' : '#ffffff'}"/>`)],
  t40: ['#ff7a4d', () => ring(182, 10, 'url(#m)') + ring(160, 3, '#ffe9a8') + ring(112, 5, '#ff9a5c', .9) + around(8, i => i % 2 ? '<path d="M0 -154L10 -137L0 -120L-10 -137z" fill="#ffe39a"/>' : '<path d="M0 -199L22 -164L9 -168L0 -118L-9 -168L-22 -164z" fill="#ffd27a" stroke="#c8372f" stroke-width="3"/>')],
  t45: ['#b18cff', () => ring(186, 9, 'url(#m)') + ring(168, 3, '#ffffff') + around(2, () => `<path d="M0 -164L142 82L-142 82z" fill="none" stroke="url(#m)" stroke-width="7" stroke-linejoin="round"/>`) + ring(94, 5, '#8fefff') + around(6, () => `<path d="${star(0, -176, 26, .2)}" fill="#fff"/>`) + around(6, () => `<path d="${star(0, -94, 15, .22)}" fill="#ffe9a8"/>`, 30)]
};
for (const [name, [glow, art]] of Object.entries(rings)) fs.writeFileSync(`assets/media/frames/ring-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="416" height="126" viewBox="-208 -63 416 126"><!-- tools/build-grade-frames.mjs --><defs>${lin('m', frames[name].metal, 1, .3)}<radialGradient id="a"><stop offset=".3" stop-color="${glow}" stop-opacity="${name > 't35' ? .62 : .42}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><g transform="scale(1 .3)"><circle r="206" fill="url(#a)"/>${art()}</g></svg>\n`);
console.log(Object.keys(frames).join(' '));
