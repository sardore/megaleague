/* 모험 길의 배경과 섬을 그리는 공용 붓. 숲(build-road-scene.mjs)과 바다(build-sea-scene.mjs)가 같이 쓴다. 빛은 왼쪽 위에서 온다. */
import fs from "node:fs";
export const W = 1600, H = 1500, OUT = "assets/media/road/";
fs.mkdirSync(OUT, { recursive: true });
let seed = 23;
export const R = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646, S = () => R() * 2 - 1, f = n => +n.toFixed(1), mix = (a, b, t) => a + (b - a) * t;
export const save = (name, body, defs = "", anchor = "Max") => fs.writeFileSync(`${OUT}${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidY${anchor} slice"><defs>${defs}</defs>${body}</svg>`);
export const mist = (id, y1, y2, c, a, b) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y1}" y2="${y2}"><stop stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="${b}"/></linearGradient>`;
/** 점들을 부드럽게 잇는다 */
export const smooth = p => p.slice(1).reduce((d, q, i) => { const a = p[i - 1] || p[i], b = p[i], c = p[i + 2] || q; return `${d}C${f(b[0] + (q[0] - a[0]) / 6)} ${f(b[1] + (q[1] - a[1]) / 6)} ${f(q[0] - (c[0] - b[0]) / 6)} ${f(q[1] - (c[1] - b[1]) / 6)} ${f(q[0])} ${f(q[1])}`; }, "");
export const shape = (l, r) => `M${f(l[0][0])} ${f(l[0][1])}${smooth(l)}L${f(r.at(-1)[0])} ${f(r.at(-1)[1])}${smooth(r.slice().reverse())}z`;

/** 잎 한 장, 그리고 잎 무더기 */
export const leaf = (x, y, a, n) => { const c = Math.cos(a) * n, s = Math.sin(a) * n; return `M${f(x)} ${f(y)}Q${f(x + c * .45 - s * .34)} ${f(y + s * .45 + c * .34)} ${f(x + c)} ${f(y + s)}Q${f(x + c * .45 + s * .34)} ${f(y + s * .45 - c * .34)} ${f(x)} ${f(y)}z`; };
export const P = (fill, d, more = "") => `<path fill="${fill}" d="${d}"${more}/>`, line = (c, w, d, more = "") => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"${more}/>`;
export const oval = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}"${more}/>`;
