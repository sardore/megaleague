import { GRADES, PITY, collection } from "../app/collection.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { sfxNoise, sfxTone } from "../presentation/audio.js";
import { mountScenery, preloadScenery } from "../presentation/scenery.js";
import { gradeTierClass } from "./cards.js";
import { tileHTML } from "./collect.js";
import { bindStands, standHTML, syncWallet } from "./home.js";

/* 별 물수제비. 별을 당겼다 놓으면 호수를 튀기며 다음 땅으로 넘어가고, 가라앉은 땅이 곧 등급이다.
   결과는 던지는 순간 정해져 저장되며, 당기는 세기나 방향은 확률과 상관없다.
   풍경은 정보 화면과 같은 그림(DOM 층)이고, 그 위의 별·물·구름만 캔버스에 그린다. */
const TAU = Math.PI * 2, LAKE = .56, LAKE_DEPTH = .45, HOP = 1.02, READY = -.16;
const LANDS = [
  { grade: 2, name: "meadow", tier: "", water: [180, 157], star: "#dfe6ff", cloud: ["#ffffff", "#c9d3f7", "#93a9ea"] },
  { grade: 3, name: "dunes", tier: "grade-t30", water: [180, 163], star: "#ffd23f", cloud: ["#fff4d0", "#ffdc8c", "#f7b552"] },
  { grade: 3.5, name: "glacier", tier: "grade-t35", water: [180, 166], star: "#62ccff", cloud: ["#dcf6ff", "#8fd2f2", "#4a9fd6"] },
  { grade: 4, name: "canyon", tier: "grade-t40", water: [176, 166], star: "#ff8f33", cloud: ["#ffd9bd", "#ff9f86", "#d9566a"] },
  { grade: 4.5, name: "crystal", tier: "grade-t45", water: [180, 164], star: "#b47bff", cloud: ["#d9c4ff", "#8a68e0", "#4a2fae"] }
];
const NOTES = [523, 659, 784, 988, 1319];
/* 멀리 있는 층일수록 덜 움직인다 */
const DEPTH = { sky: 0, stars: .04, aurora: .08, halo: .05, rays: .05, disc: .05, clouds: .16, birds: .2, isles: .3, land: LAKE_DEPTH, glint: LAKE_DEPTH, flow: LAKE_DEPTH, mist: LAKE_DEPTH, fall: LAKE_DEPTH, gleam: .6, palms: .7, floes: .85, shade: .9, front: .95, grass: .98 };
const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - t) ** 3;
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

export function open(root) {
  const box = collection();
  root.innerHTML = `<div class="draw-world">${LANDS.map(l => `<div class="draw-land info-scene ${l.tier}" data-scenery="${l.name}"></div>`).join("")}</div>
    <i class="rays draw-rays" hidden></i><canvas class="draw-fx" tabindex="0" role="button" aria-label="별 던지기"></canvas><div class="draw-hero"></div>
    <div class="draw-dock"><div class="draw-count" role="group" aria-label="던질 별"><button data-n="1">별 1개</button><button data-n="10">별 10개</button></div>
      <div class="pity"><span>4☆ 이상 확정까지</span><b></b><i><u></u></i></div></div>
    <div class="draw-sheet" hidden></div>`;
  const $ = s => root.querySelector(s), canvas = $(".draw-fx"), g = canvas.getContext("2d"), views = [...root.querySelectorAll(".draw-land")], hero = $(".draw-hero"), sheet = $(".draw-sheet"), rays = $(".draw-rays"), dock = $(".draw-dock");
  let vw = 0, vh = 0, W = 0, H = 0, range = 0, wide = false, rest = { x: 0, y: 0 }, unit = 30;
  let mode = "ready", count = box.tickets >= 10 ? 10 : 1, u = READY, land = 0, last = 0, clock = 0, alive = true, slow = 1, after = 0, shown = -1;
  let pull = null, stars = [], drops = [], rings = [], beams = [], pulls = [], best = null, wiped = -1;
  const ready = LANDS.map(() => null), layers = LANDS.map(() => []);

  /* ── 풍경 ─────────────────────────────────────── */
  function mount(i) {
    return ready[i] ??= mountScenery(views[i]).then(() => {
      layers[i] = [...views[i].querySelectorAll(".scenery > *")].map(el => {
        const name = el.getAttribute("class").replace(/^next /, "").replace(/^l-/, "").split(" ")[0];
        return { el, depth: name === "land" && el.style.getPropertyValue("--n") === "2" ? .9 : DEPTH[name] ?? LAKE_DEPTH };
      });
      ready[i].done = true;
      shown = -1;
    });
  }
  function measure() {
    vw = root.clientWidth; vh = root.clientHeight; wide = vw > vh;
    // 호수(그림의 세로 65%)가 화면의 LAKE 높이에 오고, 아래는 빈틈 없이 덮인다
    H = Math.max(vh * (1 - LAKE) / .35, vw * 1.5 / 1.5); W = H * 1.5; range = (W - vw) / 2;
    unit = clamp(Math.min(vw, vh) * .058, 19, 34);
    root.style.setProperty("--stage", W + "px");
    root.style.setProperty("--stage-top", LAKE * vh - .65 * H + "px");
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = vw * dpr; canvas.height = vh * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const top = dock.offsetTop;
    rest = wide ? { x: vw * .3, y: vh * .76 } : { x: vw * .34, y: Math.min(top - unit * 2.1, vh * .74) };
    shown = -1;
  }
  const lakeX = () => vw / 2 + (LANDS[land].water[0] - 180) / 360 * W - (u - land) * 2 * range * LAKE_DEPTH;
  // 땅이 바뀌는 구름 속에서 물 높이도 다음 땅으로 넘어간다
  const waterY = k => LAKE * vh + (LANDS[clamp(k, 0, 4)].water[1] / 240 - .65) * H, lakeY = () => waterY(land);
  function placeWorld() {
    if (land !== shown) {
      views.forEach((v, i) => v.classList.toggle("on", i === land));
      shown = land;
    }
    const c = (u - land) * 2;
    for (const { el, depth } of layers[land]) el.style.translate = `${(-c * range * depth).toFixed(1)}px`;
  }

  /* ── 그리기 ───────────────────────────────────── */
  function star(x, y, r, turn, color, a = 1) {
    const light = mix(color, "#ffffff", .62), dark = mix(color, "#3a1d6e", .3), pt = i => { const R = i % 2 ? r * .52 : r, t = turn - Math.PI / 2 + i * Math.PI / 5; return [x + Math.cos(t) * R, y + Math.sin(t) * R]; };
    g.globalAlpha = a; g.lineJoin = "round";
    // 둥근 몸통을 먼저 깔고, 꼭짓점마다 밝은 면과 어두운 면을 나눠 접힌 종이별처럼 만든다
    g.fillStyle = g.strokeStyle = dark; g.lineWidth = r * .3; g.beginPath();
    for (let i = 0; i < 10; i++) g.lineTo(...pt(i));
    g.closePath(); g.stroke(); g.fill();
    for (let i = 0; i < 10; i++) {
      const [ax, ay] = pt(i), [bx, by] = pt(i + 1), lit = (Math.sin(turn - Math.PI / 2 + (i + .5) * Math.PI / 5 + 2.4) + 1) / 2;
      g.fillStyle = g.strokeStyle = i % 2 ? mix(dark, color, .35 + lit * .65) : mix(color, light, lit); g.lineWidth = .8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(ax, ay); g.lineTo(bx, by); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = "#fff"; g.globalAlpha = a * .9; g.beginPath(); g.ellipse(x - r * .24, y - r * .3, r * .17, r * .1, -.6, 0, TAU); g.fill();
    g.globalAlpha = 1;
  }
  /** 물가의 납작한 바위. 윗면·옆면·물에 비친 그늘을 따로 칠한다 */
  function rock(x, y, s) {
    const f = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([a, b]) => g.lineTo(x + a * s, y + b * s)); g.closePath(); g.fill(); };
    g.fillStyle = "#1b255a59"; g.beginPath(); g.ellipse(x + s * .1, y + s * .86, s * 2.5, s * .3, 0, 0, TAU); g.fill();
    f("#33417f", [-2, .06], [-1.72, .62], [-.8, .9], [.7, .94], [1.72, .66], [2.1, .1]);
    f("#4b5ca3", [-2, .06], [-1.72, .62], [-.8, .9], [-.5, .34]);
    f("#26336b", [.9, .3], [.7, .94], [1.72, .66], [2.1, .1]);
    f("#a9b9f0", [-2, .06], [-1.3, -.24], [.2, -.32], [1.5, -.2], [2.1, .1], [.9, .3], [-.5, .34]);
    f("#c7d3fb", [-1.3, -.24], [.2, -.32], [.66, .02], [-.6, .1]);
    f("#7e92d6", [-.8, .9], [-.5, .34], [-.2, .42], [-.36, .9]);
    f("#8fbf9f", [-2, .06], [-1.3, -.24], [-.9, -.2], [-1.2, .02], [-1.56, .2]);
  }
  /** 다음 땅으로 넘어가는 자리를 덮는 구름 벽. 뭉게구름을 뒤에서 앞으로 여섯 겹 쌓아 한 번만 그려 두고 옮긴다 */
  const banks = {};
  function cloudBank(w, i) {
    const key = [i, vw, vh].join(), wide2 = vw * 1.62, pad = Math.min(vw, vh) * .3, full = wide2 + pad * 2;
    if (banks.key !== key) {
      const c = banks.canvas ??= document.createElement("canvas"), q = c.getContext("2d"), [hi, mid, low] = LANDS[i].cloud, rows = 7, gap = vh / (rows - 1.5), scale = Math.min(1.5, devicePixelRatio || 1);
      banks.key = key;
      c.width = full * scale; c.height = vh * scale; q.setTransform(scale, 0, 0, scale, 0, 0);
      let n = 17 + i * 31; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
      for (let r = 0; r < rows; r++) {
        const y = r * gap - gap * .2, t = r / (rows - 1), body = mix(mix(low, mid, .5), mid, t), lit = mix(mid, hi, .35 + t * .65), inset = (r % 2) * pad * .5, puffs = [];
        for (let x = inset; x < full - inset;) { const R = gap * (.42 + rnd() * .38); puffs.push([x + R * .7, y + gap * .18 - (rnd() - .4) * gap * .2, R]); x += R * 1.15; }
        const blob = (dx, dy, k, color, floor) => { q.fillStyle = color; q.beginPath(); for (const [x, py, R] of puffs) { q.moveTo(x + dx + R * k, py + dy); q.arc(x + dx, py + dy, R * k, 0, TAU); } q.fill(); if (floor) q.fillRect(puffs[0][0], y + gap * .1, puffs.at(-1)[0] - puffs[0][0], gap * 1.3); };
        blob(0, -gap * .05, 1, lit); blob(gap * .07, gap * .08, .98, body, true);   // 윗면이 빛을 받고 아래는 그늘진다
        q.fillStyle = mix(body, low, .45);
        for (const [x, py, R] of puffs) if (rnd() > .45) { q.beginPath(); q.ellipse(x, py + R * .9, R * .95, R * .12, 0, 0, TAU); q.fill(); }
      }
    }
    g.drawImage(banks.canvas, vw / 2 - w * (vw * 1.31 + pad) - full / 2, 0, full, vh);
  }
  function ring(x, y, r, a, color, w = 2) { g.globalAlpha = clamp(a, 0, 1); g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r * .24, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }

  /* ── 물 ───────────────────────────────────────── */
  // 물 위의 것들은 호수와 함께 흐른다: 자리는 호수 가운데에서 떨어진 거리로 적는다
  function splash(dx, color, power) {
    for (let i = 0; i < 3; i++) rings.push({ dx, t: -i * .11, life: .8 + power * .25, r: unit * (1.9 + power * 1.5), color: i ? "#ffffff" : color });
    for (let i = 0, n = Math.round(7 + power * 9); i < n; i++) {
      const a = -Math.PI / 2 + (i / (n - 1) - .5) * 1.7, v = unit * (5.5 + (i * 7 % 5) * 1.5) * (.7 + power * .5);
      drops.push({ dx, x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.25, t: 0, life: 1, r: unit * (.1 + (i * 3 % 4) * .035), color: i % 3 ? "#ffffff" : color });
    }
  }
  function drawWater(dt) {
    const x0 = lakeX(), y0 = lakeY();
    for (const b of beams) {   // 가라앉은 자리의 빛기둥
      b.t += dt;
      const a = b.t < .12 ? b.t / .12 : Math.max(.24, 1 - (b.t - .12) / .7), h = vh * .5 * ease(clamp(b.t / .25, 0, 1)) * (b.t > .3 ? Math.max(.34, 1 - (b.t - .3) * .9) : 1), w = unit * (b.big ? 1.5 : .8), x = x0 + b.dx;
      const fill = g.createLinearGradient(0, y0, 0, y0 - h); fill.addColorStop(0, b.color); fill.addColorStop(1, b.color + "00");
      g.globalAlpha = a * .8; g.fillStyle = fill;
      g.beginPath(); g.moveTo(x - w * .5, y0); g.lineTo(x - w * 1.25, y0 - h); g.lineTo(x + w * 1.25, y0 - h); g.lineTo(x + w * .5, y0); g.fill();
      g.globalAlpha = a; g.fillStyle = mix(b.color, "#ffffff", .6); g.beginPath(); g.moveTo(x - w * .16, y0); g.lineTo(x - w * .3, y0 - h * .8); g.lineTo(x + w * .3, y0 - h * .8); g.lineTo(x + w * .16, y0); g.fill();
      g.globalAlpha = 1; ring(x, y0, w * (1.3 + .15 * Math.sin(clock * 5 + b.dx)), a, mix(b.color, "#ffffff", .4), 2.5);
    }
    rings = rings.filter(r => (r.t += dt) < r.life);
    for (const r of rings) if (r.t > 0) { const p = r.t / r.life; ring(x0 + r.dx, y0, r.r * ease(p) + 3, (1 - p) * .95, r.color, 3.4 * (1 - p) + .6); }
    drops = drops.filter(d => (d.t += dt) < d.life && d.y < unit * .2);
    for (const d of drops) {
      d.x += d.vx * dt; d.y += d.vy * dt; d.vy += unit * 34 * dt;
      const a = Math.atan2(d.vy, d.vx), x = x0 + d.dx + d.x, y = y0 + d.y;
      g.fillStyle = d.color; g.beginPath(); g.ellipse(x, y, d.r * 1.7, d.r, a, 0, TAU); g.fill();
    }
  }

  /* ── 별 ───────────────────────────────────────── */
  const seat = i => count === 1 && mode !== "fly" || stars.length === 1 ? [0, -.86] : [[-1.32, -.62], [-.44, -.74], [.44, -.72], [1.3, -.6], [-.9, -1.36], [0, -1.48], [.88, -1.34], [-.46, -2.08], [.46, -2.08], [0, -2.78]][i];
  function makeStars(n) { return Array.from({ length: n }, (_, i) => ({ i, spin: i * 1.3, color: LANDS[0].star, trail: [], hop: 0, sunk: false, x: 0, y: 0 })); }
  const waterAt = v => { const k = Math.floor(clamp(v, 0, 4)), f = clamp(v, 0, 4) - k, a = LANDS[k].water[0], b = LANDS[Math.min(4, k + 1)].water[0]; return a + (b - a) * f; };
  const slot = s => (s.i - (stars.length - 1) / 2) * Math.min(unit * 1.06, vw * .062);
  /** 던지기 전: 바위 위의 별과 당긴 만큼 길어지는 튀는 길 */
  function drawReady(dt) {
    const broke = box.tickets < count, idle = !pull && !broke && !calm() ? Math.max(0, Math.sin((clock % 3.6) / 3.6 * TAU * 1.0 - .9)) ** 3 * .55 : 0;
    const dx = pull ? pull.x : -idle * unit * 1.9, dy = pull ? pull.y : idle * unit * 1.1, force = clamp(Math.hypot(dx, dy) / (unit * 3), 0, 1);
    rock(rest.x, rest.y, unit * 1.25);
    if (force > .06) {   // 물 위를 튀는 점선
      const target = lakeX(), y = lakeY(), sx = rest.x, sy = rest.y - unit;
      const hops = [[sx, sy, target, y, vh * .15], [target, y, target + vw * .34, y - unit * .3, vh * .1], [target + vw * .34, y - unit * .3, target + vw * .6, y - unit * .5, vh * .06]];
      const total = 27, on = Math.round(total * force);
      for (let i = 1; i < on; i++) {
        const k = Math.floor(i / 9), t = (i % 9 + (clock * 2.4) % 1) / 9, [ax, ay, bx, by, h] = hops[k];
        g.globalAlpha = (1 - i / total) * .95; g.fillStyle = "#fff"; g.beginPath(); g.arc(ax + (bx - ax) * t, ay + (by - ay) * t - h * 4 * t * (1 - t), unit * .17 * (1 - i / total * .5), 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      if (force > .34) ring(target, y, unit * (1 + .3 * Math.sin(clock * 6)), force, "#ffffff", 2);
    }
    const n = count, size = n === 1 ? unit * 1.15 : unit * .62, sq = 1 + force * .12, shake = force > .85 ? Math.sin(clock * 70) * 1.3 : 0;
    for (let i = 0; i < n; i++) {
      const [px, py] = seat(i), bob = Math.sin(clock * 2.2 + i * .9) * unit * .045, k = 1 - (n > 1 ? (i % 4) * .05 : 0);
      if (!pull && !idle && py > -.9) { g.fillStyle = "#26336b4d"; g.beginPath(); g.ellipse(rest.x + px * unit, rest.y - unit * .04, size * .7, size * .15, 0, 0, TAU); g.fill(); }
      star(rest.x + px * unit * (n === 1 ? 1 : sq) + dx * k + shake, rest.y + py * unit + dy * k + bob, size, Math.sin(clock * 1.4 + i) * .08 - dx / unit * .06, LANDS[0].star, broke ? .35 : 1);
    }
  }
  function trail(s, size) {
    const cam = u * 2 * range, pts = s.trail;
    pts.push([s.x + cam * .55, s.y, clock]); while (clock - pts[0][2] > .3) pts.shift();
    if (pts.length < 3) return;
    for (const [k, color] of [[1, mix(s.color, "#ffffff", .15)], [.45, "#ffffff"]]) {
      g.fillStyle = color; g.globalAlpha = k === 1 ? .72 : .9; g.beginPath();
      const at = i => pts[i][0] - cam * .55, w = i => size * .62 * k * (i / (pts.length - 1)) ** 1.4;
      pts.forEach((p, i) => g.lineTo(at(i), p[1] - w(i)));
      for (let i = pts.length - 1; i >= 0; i--) g.lineTo(at(i), pts[i][1] + w(i));
      g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }
  function touch(s, k) {   // k 번째 호수에 닿은 순간. 가라앉거나, 튀어서 다음 땅으로 간다
    s.hop = k + 1;
    const dx = s.x - lakeX(), sinks = GRADES[k] === pulls[s.i].grade;
    if (sinks) {
      s.sunk = true;
      s.color = LANDS[k].star;
      splash(dx, s.color, k * .3 + .5);
      beams.push({ dx, t: 0, color: LANDS[k].star, big: s.i === stars.length - 1 });
      sfxTone(NOTES[k] / 2, .3, { type: "sine", endFreq: NOTES[k] / 4, volume: .2 });
      sfxNoise(.22, { frequency: 700, volume: .12 });
      if (k >= 3) sfxTone(NOTES[k], .7, { type: "triangle", volume: .14, delay: .05 });
      if (s.i === stars.length - 1) after = .42 + k * .05;
    } else {
      s.color = LANDS[k + 1].star;
      splash(dx, s.color, .15);
      sfxTone(NOTES[k], .16, { type: "triangle", endFreq: NOTES[k] * 1.5, volume: .15 });
      sfxNoise(.08, { filterType: "highpass", frequency: 2600, volume: .06 });
      if (s.i === stars.length - 1) navigator.vibrate?.(8);
    }
  }
  function drawFlight() {
    const lag = stars.length > 1 ? .02 : 0, size = stars.length === 1 ? unit * 1.05 : unit * .62;
    for (const s of stars) {
      if (s.sunk) continue;
      const us = u - s.i * lag, k = Math.ceil(us), f = us < 0 ? clamp((us - READY) / -READY, 0, 1) : us - Math.floor(us), y0 = lakeY(), goal = vw / 2 + slot(s) + (waterAt(us) - 180) / 360 * W;
      if (us < 0) {   // 바위에서 첫 호수까지
        const [px, py] = seat(s.i), ax = rest.x + px * unit + s.dx, ay = rest.y + py * unit + s.dy;
        s.x = ax + (goal - ax) * f; s.y = ay + (y0 - ay) * f - vh * .2 * 4 * f * (1 - f);
      } else { const a = waterY(Math.floor(us)), b = waterY(Math.floor(us) + 1); s.x = goal; s.y = a + (b - a) * f - vh * (.27 + Math.min(k, 4) * .012) * 4 * f * (1 - f); }
      if (us >= s.hop) { s.y = y0; touch(s, s.hop); if (s.sunk) continue; }
      s.spin += .16 * slow;
      trail(s, size);
      star(s.x, s.y, size, s.spin, s.color);
      // 물에 가까워지면 비친 빛이 커진다
      const near = clamp(1 - (y0 - s.y) / (vh * .2), 0, 1);
      if (near > 0 && Math.abs(us - Math.round(us)) < .3) { g.globalAlpha = near * .5; g.fillStyle = mix(s.color, "#ffffff", .5); g.beginPath(); g.ellipse(s.x, y0 + 2, size * (.4 + near), size * .16, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
    }
  }

  /* ── 한 박자 ──────────────────────────────────── */
  function advance(dt) {
    const end = GRADES.indexOf(best.grade), stop = end + (stars.length - 1) * (stars.length > 1 ? .02 : 0) + .0001;
    // 물에 닿기 직전마다 숨을 멈춘다. 끝나는 땅에서만 느려지면 들키므로 어디서나 같다
    const f = u - Math.floor(u), land1 = u > 0;
    slow = land1 && f > .8 ? .4 : u < 0 ? .34 : 1;
    let next = u + dt / HOP * slow * (u > end ? .5 : 1);
    const edge = land + .5;
    if (u < edge && next >= edge && land < end) {   // 구름 속에서 다음 땅으로
      if (ready[land + 1]?.done) { land++; rings = []; drops = []; beams = []; } else next = edge - .0001;
    }
    u = Math.min(next, stop);
    if (after > 0 && (after -= dt) <= 0) reveal();
  }
  function frame(now) {
    if (!alive) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.034, (now - last) / 1000 || .016);
    last = now;
    if (document.hidden) return;
    clock += dt;
    if (mode === "fly") advance(dt);
    if (mode === "show") u += (land - u) * Math.min(1, dt * 7);   // 여러 개를 던지면 조금 지나쳐 멈추므로, 설 자리가 가운데 오게 되돌린다
    placeWorld();
    g.clearRect(0, 0, vw, vh);
    if (mode === "ready") drawReady(dt);
    if (mode === "fly") {
      const away = (u - READY) * 2 * range * 1.1;
      if (land === 0 && rest.x - away > -unit * 3) rock(rest.x - away, rest.y, unit * 1.25);
    }
    if (mode !== "ready") drawWater(dt);
    const w = (u - Math.floor(u) - .5) / .2, far = Math.floor(u) + 1;
    if (mode === "fly") {
      if (Math.abs(w) < 1 && u > 0 && far <= GRADES.indexOf(best.grade)) {
        if (wiped !== far) { wiped = far; sfxNoise(.5, { frequency: 520, volume: .07 }); }
        cloudBank(w, far);
      }
      drawFlight();
    }
  }

  /* ── 조작 ─────────────────────────────────────── */
  function throwStars() {
    if (mode !== "ready") return;
    const got = box.draw(count);
    if (!got) { sfxTone(160, .12, { type: "square", volume: .05 }); pull = null; return; }
    pulls = got.sort((a, b) => a.grade - b.grade || a.isNew - b.isNew);
    best = pulls.at(-1);
    stars = makeStars(count);
    for (const s of stars) { s.dx = pull?.x || 0; s.dy = pull?.y || 0; }
    pull = null; rings = []; drops = []; beams = []; after = 0; wiped = -1;
    for (let i = 1; i <= GRADES.indexOf(best.grade); i++) mount(i);
    mode = "fly";
    root.dataset.mode = document.body.dataset.drawing = "fly";
    sfxNoise(.3, { filterType: "bandpass", frequency: 1100, volume: .13 });
    sfxTone(300, .26, { type: "triangle", endFreq: 900, volume: .1 });
    if (calm()) skip();
  }
  function skip() {
    if (mode !== "fly") return;
    const end = GRADES.indexOf(best.grade);
    Promise.resolve(mount(end)).then(() => {
      if (mode !== "fly" || !alive) return;
      land = end; u = end + .0001;
      rings = []; drops = []; beams = [];
      splash(0, LANDS[end].star, .8);
      beams.push({ dx: 0, t: 0, color: LANDS[end].star, big: true });
      sfxTone(NOTES[end], .4, { type: "triangle", volume: .16 });
      reveal();
    });
  }
  /** 물속에서 캐릭터가 뛰어올라 물가에 선다 */
  function reveal() {
    if (mode !== "fly") return;
    after = 0;
    mode = "show";
    root.dataset.mode = document.body.dataset.drawing = "show";
    const c = cardOf(best.card), k = GRADES.indexOf(best.grade), solo = pulls.length === 1;
    const from = stars.at(-1).sunk ? stars.at(-1).x : lakeX();
    stars.forEach(s => s.sunk = true);
    root.classList.toggle("solo", solo);
    root.style.setProperty("--tone", LANDS[k].star);
    hero.innerHTML = standHTML(c);
    bindStands(hero);
    const el = hero.firstElementChild, box2 = hero.getBoundingClientRect(), base = root.getBoundingClientRect(), dx = from - (box2.left - base.left), dy = lakeY() - (box2.top - base.top);
    rays.hidden = k < 1;
    splash(from - lakeX(), LANDS[k].star, 1 + k * .2);
    const up = -vh * .2, a = el.animate([
      { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: 0, easing: "cubic-bezier(.2,.7,.4,1)" },
      { transform: `translate(${dx * .5}px,${Math.min(dy, 0) + up}px) scale(.8,.9) rotate(-8deg)`, opacity: 1, offset: .48, easing: "cubic-bezier(.6,0,.9,.6)" },
      { transform: "translate(0,0) scale(1.18,.8)", offset: .74 }, { transform: "translate(0,-9px) scale(.95,1.06)", offset: .87 }, { transform: "none" }
    ], { duration: calm() ? 1 : 760 });
    for (const [i, d] of [[0, 0], [2, .06], [4, .12]]) sfxTone(NOTES[k] * [1, 0, 1.25, 0, 1.5][i], .3, { type: "triangle", volume: .13, delay: d });
    a.finished.then(() => {
      if (!alive || mode !== "show") return;
      sfxNoise(.1, { frequency: 260, volume: .16 });
      if (k >= 3) [1, 1.25, 1.5, 2].forEach((m, i) => sfxTone(NOTES[k] * m / 2, .8, { type: "triangle", volume: .1, delay: i * .06 }));
      result(c, solo);
    }).catch(() => {});
  }
  const mark = p => p.isNew ? '<i class="mark new">새로</i>' : `<i class="mark shard"><i></i>${p.shards}</i>`;
  function result(c, solo) {
    const again = box.tickets >= count, tier = best.grade;
    const name = `<div class="draw-name ${gradeTierClass(c)}"><b>${c.name}</b><span class="grade-stars" aria-label="${tier}성">${"★".repeat(Math.floor(tier))}${tier % 1 ? '<i class="half">★</i>' : ""}</span>${solo ? mark(best) : ""}</div>`;
    sheet.innerHTML = `${name}${solo ? "" : `<div class="draw-grid">${pulls.slice().reverse().map((p, i) => `<div class="draw-cell" style="--i:${i}">${tileHTML(p, p.isNew ? "is-new" : "", "")}${mark(p)}</div>`).join("")}</div>`}
      <div class="draw-buttons"><button class="again" ${again ? "" : "disabled"}><span class="ticket"><i></i><b>${count}</b></span>다시 던지기</button><button class="done">확인</button></div>`;
    sheet.hidden = false;
    syncWallet();
    sheet.querySelector(".done").onclick = reset;
    sheet.querySelector(".again").onclick = reset;
    sheet.querySelectorAll(".char-tile").forEach(t => t.onclick = () => import("./cards.js").then(m => m.showCardTooltip(t, true)));
  }
  function reset() {
    mode = "ready";
    delete root.dataset.mode; delete document.body.dataset.drawing;
    root.classList.remove("solo");
    sheet.hidden = true; rays.hidden = true; hero.replaceChildren();
    rings = []; drops = []; beams = []; stars = []; u = READY; land = 0;
    if (box.tickets < count) count = 1;
    syncDock();
  }
  function syncDock() {
    for (const b of dock.querySelectorAll("[data-n]")) {
      b.setAttribute("aria-pressed", String(+b.dataset.n === count));
      b.disabled = box.tickets < +b.dataset.n;
    }
    const left = PITY - box.misses;
    dock.querySelector(".pity b").textContent = left;
    dock.querySelector(".pity u").style.width = box.misses / (PITY - 1) * 100 + "%";
    measure();
  }
  dock.onclick = e => { const b = e.target.closest("[data-n]"); if (b) { count = +b.dataset.n; syncDock(); } };
  canvas.onpointerdown = e => {
    if (mode === "fly") return skip();
    if (mode !== "ready" || box.tickets < count) return;
    canvas.setPointerCapture(e.pointerId);
    pull = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: 0, y: 0, tick: 0 };
  };
  canvas.onpointermove = e => {
    if (!pull || e.pointerId !== pull.id) return;
    const dx = e.clientX - pull.sx, dy = e.clientY - pull.sy, d = Math.hypot(dx, dy) || 1, max = unit * 3.1, k = max * (1 - Math.exp(-d / max)) / d;   // 멀리 끌수록 뻑뻑해진다
    pull.x = dx * k; pull.y = dy * k;
    const step = Math.floor(d / (unit * .7));
    if (step > pull.tick && step < 9) sfxTone(220 + step * 38, .05, { type: "triangle", volume: .07 });
    pull.tick = step;
  };
  canvas.onpointerup = e => {
    if (!pull || e.pointerId !== pull.id) return;
    const d = Math.hypot(e.clientX - pull.sx, e.clientY - pull.sy), near = Math.hypot(e.clientX - rest.x - canvas.getBoundingClientRect().left, e.clientY - rest.y + unit) < unit * 3.4;
    if (d > unit * .9 || near) throwStars();
    pull = null;
  };
  canvas.onpointercancel = () => { pull = null; };
  canvas.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mode === "fly" ? skip() : throwStars(); } };
  const watch = new ResizeObserver(measure);
  watch.observe(root);
  syncDock();
  mount(0);
  LANDS.slice(1).forEach(l => preloadScenery(l.name).catch(() => {}));
  requestAnimationFrame(frame);
  return () => { alive = false; watch.disconnect(); delete document.body.dataset.drawing; delete root.dataset.mode; root.classList.remove("solo"); root.replaceChildren(); };
}
