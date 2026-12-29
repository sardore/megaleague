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
export const defs = `<radialGradient id="w"><stop stop-color="#fff3b8" stop-opacity=".95"/><stop offset=".3" stop-color="#ffcf6b" stop-opacity=".5"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient><radialGradient id="c"><stop stop-color="#d6fff0" stop-opacity=".8"/><stop offset=".4" stop-color="#7fe8cf" stop-opacity=".32"/><stop offset="1" stop-color="#5fd6c0" stop-opacity="0"/></radialGradient>`;
export const P = (fill, d, more = "") => `<path fill="${fill}" d="${d}"${more}/>`, line = (c, w, d, more = "") => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"${more}/>`;
export const group = (x, y, s, body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
export const oval = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}"${more}/>`;
export const drop = (rx, ry = rx * .3, x = 0) => oval(x + rx * .22, 1, rx, ry, "#173b33", ' opacity=".34"');
const MOSSY = { rock: ["#9aa695", "#84938a", "#6d7f7a", "#586c6a", "#475b5b"], dim: "#22393d", dark: "#1b3237", lit: "#d3dccb", bit: ["#7d8f88", "#3b4f50"], under: "#14292f" };
/** 떠 있는 바위: 아래로 갈수록 좁아지는 결 */
export function crag(w, h, deep, T = MOSSY) {
  const n = Math.max(7, Math.round(w / 7) | 1), rim = i => { const a = Math.PI * (1 - i / n); return [Math.cos(a) * w * (1 + .035 * Math.sin(i * 2.3)), Math.sin(a) * h * (1 + .06 * Math.sin(i * 1.7))]; };
  let rock = "";
  const tips = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; return [mix(rim(i)[0], 0, .24 + .12 * R()), rim(i)[1] * .8 + deep * (1 - Math.abs(t) ** 1.5) * (i % 2 ? .62 + R() * .2 : .95 + R() * .4) + 5]; });
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [rim(i), rim(i + 1), tips[i + 1], tips[i]], t = i / n, tone = T.rock[Math.min(4, Math.floor(t * 4.2 + R() * 1.1))];
    const q = .42 + R() * .16, m = [mix(a[0], d[0], q), mix(a[1], d[1], q)], k = [mix(b[0], c[0], q + .1), mix(b[1], c[1], q + .1)];
    rock += P(tone, `M${f(a[0])} ${f(a[1])}L${f(b[0] + .5)} ${f(b[1])}L${f(k[0] + .5)} ${f(k[1])}L${f(m[0])} ${f(m[1])}z`) + P(T.dim, `M${f(a[0])} ${f(a[1])}L${f(b[0] + .5)} ${f(b[1])}L${f(k[0] + .5)} ${f(k[1])}L${f(m[0])} ${f(m[1])}z`, ' opacity=".06"')
      + P(tone, `M${f(m[0])} ${f(m[1])}L${f(k[0] + .5)} ${f(k[1])}L${f(c[0] + .4)} ${f(c[1])}L${f(d[0])} ${f(d[1])}z`) + P(T.dark, `M${f(m[0])} ${f(m[1])}L${f(k[0] + .5)} ${f(k[1])}L${f(c[0] + .4)} ${f(c[1])}L${f(d[0])} ${f(d[1])}z`, ' opacity=".34"');
    if (R() < .7) rock += line(T.lit, .8, `M${f(a[0] + 1)} ${f(a[1] + 5)}L${f(m[0] + .6)} ${f(m[1] - 1)}`, ` opacity="${f(.42 * (1 - t))}"`);
  }
  for (const [t, k] of [[-.52, .6], [.3, 1], [.62, .5]]) { const x = t * w, y = deep * (1.02 - Math.abs(t) * .55) + h + 6, r = 3.2 * k * (1 + w / 120); rock += P(T.bit[0], `M${f(x - r)} ${f(y)}L${f(x - r * .3)} ${f(y - r * .7)}L${f(x + r)} ${f(y - r * .3)}L${f(x + r * .5)} ${f(y + r * .9)}L${f(x - r * .4)} ${f(y + r * 1.2)}z`) + P(T.bit[1], `M${f(x + r * .1)} ${f(y + r * .1)}L${f(x + r)} ${f(y - r * .3)}L${f(x + r * .5)} ${f(y + r * .9)}L${f(x - r * .4)} ${f(y + r * 1.2)}z`); }
  const under = `M${f(-w)} 0${Array.from({ length: n + 1 }, (_, i) => `L${f(tips[i][0])} ${f(tips[i][1])}`).join("")}L${f(w)} 0z`;
  rock += P("url(#u)", under);
  return { n, art: `<linearGradient id="u" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f(h * .4)}" y2="${f(deep + h)}"><stop stop-color="${T.under}" stop-opacity="0"/><stop offset="1" stop-color="${T.under}" stop-opacity=".62"/></linearGradient>${rock}` };
}
/** 윗면 둘레의 흙 테 */
export const lipOf = (w, h, n) => (y, p) => { let d = `M${f(-w)} 0`; const pts = Array.from({ length: n * 2 + 1 }, (_, i) => { const a = Math.PI * (1 - i / n / 2); return [Math.cos(a) * w * (1 + .035 * Math.sin(i * 1.15)), Math.sin(a) * h * (1 + .06 * Math.sin(i * .85)) + y + (i % 2 ? p : 0) * (.6 + R())]; }); d += `L${f(pts[0][0])} ${f(pts[0][1])}${smooth(pts)}L${f(w)} 0z`; return d; };
export const topOf = (w, h) => (k, y = 0) => { const p = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.cos(a) * w * k * (1 + .03 * Math.sin(a * 3 + 1)), Math.sin(a) * h * k * (1 + .05 * Math.sin(a * 2)) + y]; }); return `M${f(p[0][0])} ${f(p[0][1])}${smooth(p)}z`; };
/** 섬 몸: 이끼 낀 윗면, 흙 테, 아래로 갈수록 좁아지는 바위 결 */
export function isle(w, h, deep) {
  const { n, art } = crag(w, h, deep), lip = lipOf(w, h, n), top = topOf(w, h);
  let soil = "", fringe = "", hang = "";
  soil = P("#4b3a30", lip(5.5, 2.4)) + P("#6b5140", lip(4, 2));
  for (let i = 0; i < w * 1.5; i++) { const a = Math.PI * R(), x = Math.cos(a) * w * .985, y = Math.sin(a) * h * .985; fringe += leaf(x, y - 1, Math.PI / 2 + S() * .5 - x / w * .3, 4.5 + R() * 6.5); }
  for (const t of [-.62, .18, .7]) { const x = t * w, y = Math.sqrt(1 - t * t) * h; let d = `M${f(x)} ${f(y)}`, px = x, py = y; const len = 10 + R() * deep * .5; for (let i = 0; i < 4; i++) d += `q${f(S() * 5)} ${f(len / 8)} ${f((px = S() * 3))} ${f(len / 4)}`; hang += line("#35594a", 1.3, d) + P("#4d8057", Array.from({ length: 6 }, (_, i) => leaf(x + S() * 2.5, y + len * (i + .6) / 6, Math.PI / 2 + (i % 2 ? 1 : -1) * .9, 3.6)).join("")); }
  let turf = P("#3b6b4d", top(1)) + P("#4d8057", top(.95, -h * .035)) + P("#74a468", `M${f(-w * .86)} ${f(-h * .1)}Q${f(-w * .7)} ${f(-h * .86)} ${f(-w * .06)} ${f(-h * .85)}Q${f(w * .5)} ${f(-h * .8)} ${f(w * .34)} ${f(-h * .46)}Q${f(-w * .1)} ${f(-h * .3)} ${f(-w * .42)} ${f(h * .06)}Q${f(-w * .78)} ${f(h * .32)} ${f(-w * .86)} ${f(-h * .1)}z`, ' opacity=".55"');
  let tufts = "", dots = ""; for (let i = 0; i < w * .7; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * .84, x = Math.cos(a) * r * w, y = Math.sin(a) * r * h; (i % 3 ? tufts += leaf(x, y, -Math.PI / 2 - .4, 3.4) + leaf(x, y, -Math.PI / 2 + .35, 4) : dots += leaf(x, y, -Math.PI / 2, 4.6)); }
  turf += P("#35644a", tufts, ' opacity=".75"') + P("#8fbb78", dots, ' opacity=".8"');
  return `${art}${soil}${hang}${turf}${P("#3b6b4d", fringe)}${P("#659a62", Array.from({ length: Math.round(w * .5) }, () => { const a = Math.PI * (.45 + R() * .55), x = Math.cos(a) * w * .97, y = Math.sin(a) * h * .97; return leaf(x, y - 1.5, Math.PI / 2 + S() * .5, 4 + R() * 4); }).join(""))}`;
}
export const small = (name, view, body) => fs.writeFileSync(`${OUT}${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}"><defs>${defs}</defs>${body}</svg>`);
