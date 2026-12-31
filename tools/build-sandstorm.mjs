/* 사막 스테이지의 모래폭풍 한 장(assets/media/sandstorm.webp). 뭉게뭉게 이는 앞머리가 오른쪽이고, 왼쪽으로 갈수록 바람결로 늘어져 풀린다.
   덩어리는 점에서 떨어진 거리(워리 잡음)를 겹쳐 만들고, 기울기로 빛을 받게 한 뒤 몇 단계 색으로 나눈다. */
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const W = 1800, H = 800, TONES = ["#5f3a33", "#7f5040", "#9f6b4c", "#bd875d", "#d6a471", "#ebc48f", "#fae0b4"].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
const hash = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const ease = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), step = (a, b, v) => ease(clamp((v - a) / (b - a)));
const value = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; };
const fbm = (x, y, s, n = 4) => { let sum = 0, amp = .5, all = 0; for (let k = 0; k < n; k++) { sum += value(x, y, s + k) * amp; all += amp; x *= 2.03; y *= 2.03; amp *= .5; } return sum / all; };
/** 둘레 덩이들이 매끈하게 이어진 봉긋한 높이 */
const dome = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let sum = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const R = .62 + hash(i + a, j + b, s + 2) * .42, dx = x - i - a - .15 - hash(i + a, j + b, s) * .7, dy = y - j - b - .15 - hash(i + a, j + b, s + 1) * .7, d = 1 - (dx * dx + dy * dy) / (R * R); sum += Math.exp(d * 13); } return Math.sqrt(clamp(Math.log(sum / 1.2) / 13)); };
/* 앞머리에서 뒤로 갈수록 가로로 늘어난다 */
const FRONT = 1640, flow = [0]; for (let d = 1; d <= W + 200; d++) flow[d] = flow[d - 1] + 1 / (1 + 13 * step(230, 1000, d));
const along = x => { const d = FRONT + 160 - x; return -flow[clamp(Math.round(d), 0, W + 200)]; };
function height(px, py) {
  const u = along(px) / 210, v = py / 210, wx = (fbm(u * 1.6 + 9, v * 1.6, 11, 2) - .5) * .34, wy = (fbm(u * 1.6, v * 1.6 + 5, 23, 2) - .5) * .34, x = u + wx, y = v + wy;
  const big = dome(x, y, 40), mid = dome(x * 2.1 + 3, y * 2.1, 50), low = dome(x * 4.4, y * 4.4 + 7, 60);
  return big * .62 + mid * (.09 + big * .2) + low * (.015 + mid * .06);
}
const field = new Float32Array((W + 2) * (H + 2));
for (let y = 0; y < H + 2; y++) for (let x = 0; x < W + 2; x++) field[y * (W + 2) + x] = height(x, y);
const out = Buffer.alloc(W * H * 4), shade = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const at = y * (W + 2) + x, h = field[at], gx = field[at + 1] - h, gy = field[at + W + 2] - h, back = FRONT - x;
  // 앞머리의 윤곽: 가운데 아래가 불룩하고, 덩이의 높이만큼 튀어나온다
  const belly = 90 * Math.sin(clamp(y / H * .9 + .1) * Math.PI) - 60, edge = back + belly + (h - .5) * 260 + (fbm(y / 230, 3, 80, 2) - .5) * 200;
  // 꼬리: 긴 바람결로 갈라지며 옅어진다
  const strand = fbm(x / 620, y / 26, 90, 3) * .62 + fbm(x / 900, y / 90, 95, 2) * .38, tail = step(.32, .5, strand + (x - 560) / 900);
  const nx = -gx * 90, ny = gy * 90, front = (nx * .62 + ny * .62 + .5) / Math.sqrt(1 + nx * nx + ny * ny) * .74 + (h - .52) * 1.05 + .16 + .12 * step(260, 0, edge) - .2 * step(200, 700, back);
  const wake = .44 + gx * 60 - gy * 15 + (h - .55) * .5 + (strand - .5) * .55 + .16 * step(900, 1500, back), m = step(420, 760, back);
  let light = front * (1 - m) + wake * m;
  shade[y * W + x] = clamp(light);
  out[(y * W + x) * 4 + 3] = Math.round(255 * step(0, 5, edge) * tail);
}
// 잔주름을 바람 방향으로 뭉갠 뒤 단계 색을 입힌다
const smear = (from, n, dx, dy) => { const to = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let sum = 0; for (let k = -n; k <= n; k++) sum += from[clamp(y + k * dy, 0, H - 1) * W + clamp(x + k * dx, 0, W - 1)]; to[y * W + x] = sum / (2 * n + 1); } return to; };
const soft = smear(smear(smear(shade, 7, 1, 0), 3, 0, 1), 5, 1, 0);
soft.forEach((v, i) => { const light = v * (TONES.length - 1), k = Math.min(TONES.length - 2, Math.floor(light)), t = step(.2, .8, light - k); for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(TONES[k][c] * (1 - t) + TONES[k + 1][c] * t); });
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), page = await browser.newPage();
const url = await page.evaluate(async ([raw, w, h]) => {
  const data = Uint8ClampedArray.from(atob(raw), c => c.charCodeAt(0)), canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d").putImageData(new ImageData(data, w, h), 0, 0);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/webp", quality: .8 })).arrayBuffer());
  let text = ""; for (const b of bytes) text += String.fromCharCode(b); return btoa(text);
}, [out.toString("base64"), W, H]);
await browser.close();
writeFileSync(new URL("../assets/media/sandstorm.webp", import.meta.url), Buffer.from(url, "base64"));
