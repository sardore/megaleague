/* 앱을 가렸다 돌아왔을 때 사라지는 그림이 없는지 본다. 폰이 하듯 가려진 사이 그래픽 메모리를 비우고, 돌아온 뒤 모든 그림판을 앞뒤로 견준다.
   그리고 크게 본 카드는 손대지 않으면 움직이지 않아야 한다. node tools/check-background-return.js [주소] */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
const PORT = 4397, URL = process.argv[2] || `http://127.0.0.1:${PORT}/`, server = process.argv[2] ? null : spawn("node", ["tools/serve.js"], { env: { ...process.env, PORT }, stdio: "ignore" });
await new Promise(r => setTimeout(r, server ? 900 : 0));
const launch = () => chromium.launch({ args: ["--enable-gpu", "--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--enable-accelerated-2d-canvas"] });
const failures = [];
const team = ["sweetna", "wayli", "toxious", "yggdrasil"], owned = [...team, "iruma", "brkeno", "ruby", "master"];
const press = (page, selector) => page.evaluate(s => document.querySelector(s).click(), selector), wait = (page, ms) => page.waitForTimeout(ms);
const league = async page => { await press(page, "#leagueBtn"); await wait(page, 900); await press(page, "#randomDeck"); await wait(page, 400); await press(page, "#startBtn"); await wait(page, 4200); };
const SCREENS = {
  title: null,
  draw: async page => { await page.evaluate(() => [...document.querySelectorAll("[data-nav=draw]")].find(e => e.offsetParent).click()); await wait(page, 1500); },
  card: async page => { await page.evaluate(() => [...document.querySelectorAll("[data-nav=collect]")].find(e => e.offsetParent).click()); await wait(page, 1200); await press(page, ".spot[data-card-id=wayli]"); await page.waitForSelector(".painted .lc-canvas"); await wait(page, 1500); },
  battle: league,
  reveal: async page => { await SCREENS.draw(page); await press(page, ".draw-stage"); await page.focus(".draw-stage"); await page.keyboard.press("Enter"); await wait(page, 700); await page.keyboard.press("Enter"); await wait(page, 2500); }
};
/** 그림판마다 24×24 로 줄여 칠해진 칸을 센다. 입체 카드는 그 순간만 읽히므로 사진으로 본다 */
const painted = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("canvas:not(.lc-canvas,.vfx-canvas,.vfx-ground)")].filter(c => c.width > 1 && c.offsetParent).map((c, i) => {
  const s = Object.assign(document.createElement("canvas"), { width: 24, height: 24 }), g = s.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0, 24, 24);
  return [c.dataset.layer || c.className || `canvas${i}`, g.getImageData(0, 0, 24, 24).data.filter((v, k) => k % 4 === 3 && v > 4).length];
})));
const photo = page => page.locator(".livecard").screenshot({ timeout: 5000 }).then(b => b.toString("base64"));
/** 두 사진에서 눈에 띄게 다른 점의 몫. 카드 뒤의 옅은 빛은 계속 흐르므로 작은 차이는 세지 않는다 */
const differ = (page, a, b) => page.evaluate(async shots => {
  const [x, y] = await Promise.all(shots.map(async s => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }));
  return x.reduce((n, v, i) => n + (Math.abs(v - y[i]) > 24), 0) / x.length;
}, [a, b]);
const away = async (page, gpu) => {
  await page.evaluate(() => { for (const [k, v] of [["visibilityState", "hidden"], ["hidden", true]]) Object.defineProperty(document, k, { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); });
  await gpu.send("Browser.crashGpuProcess").catch(() => {}); await wait(page, 1200);
  await page.evaluate(() => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); }); await wait(page, 1800);
};
/* 그래픽 메모리를 거듭 비우면 브라우저가 3D 를 아예 끄므로 화면마다 새로 연다 */
const check = async ([name, open]) => {
  const browser = await launch(), gpu = await browser.newBrowserCDPSession(), page = await browser.newPage({ viewport: { width: 360, height: 643 }, hasTouch: true, isMobile: true });
  page.on("pageerror", e => failures.push(`${name}: ${e}`));
  await page.addInitScript(([owned, team]) => { localStorage["megaleague.collection"] = JSON.stringify({ owned, tickets: 5, shards: 5, misses: 0, claimed: [], items: [] }); localStorage["megaleague.teams"] = JSON.stringify({ last: team, mega: team }); }, [owned, team]);
  await page.goto(URL); await wait(page, 900);
  if (open) { await page.touchscreen.tap(180, 400); await wait(page, 1500); await open(page); }
  const before = await painted(page), still = name === "card" && await photo(page);
  if (still) { await wait(page, 900); if (await differ(page, still, await photo(page)) > .001) failures.push("card: 손대지 않았는데 움직인다"); }
  await away(page, gpu);
  const after = await painted(page);
  for (const [layer, n] of Object.entries(before)) if (n && (after[layer] || 0) < n * .8) failures.push(`${name}: ${layer} ${n} → ${after[layer] || 0}`);
  if (still) { if (!await page.locator(".painted .lc-canvas").count()) failures.push("card: 입체 그림판이 돌아오지 않는다"); else if (await differ(page, still, await photo(page)) > .001) failures.push("card: 돌아온 뒤 그림이 다르다"); }
  console.log(name, JSON.stringify(before), "→", JSON.stringify(after));
  await browser.close();
};
const queue = Object.entries(SCREENS);
try { await Promise.all([0, 1].map(async () => { while (queue.length) await check(queue.shift()); })); } finally { server?.kill(); }
if (failures.length) { console.error("FAIL", failures); process.exit(1); }
console.log("PASS background return and still card");
