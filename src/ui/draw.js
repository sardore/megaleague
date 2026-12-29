import { GRADES, PITY, collection } from "../app/collection.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { sfxTone } from "../presentation/audio.js";
import { TONES, bakeActor } from "../presentation/actor-art.js";
import { onReturn } from "../presentation/redraw.js";
import { gradeTierClass } from "./cards.js";
import { itemArt, itemTileHTML, itemUseHTML, tileHTML } from "./collect.js";
import { createLakeShow } from "./draw-lake.js";
import { bindStands, syncWallet } from "./home.js";

/* 뽑기 화면. 몇 명을 뽑을지, 결과와 저장, 시간의 흐름을 맡고 보여 주는 일은 물수제비 장면(show)에 맡긴다.
   결과는 손을 댄 순간 정해져 저장되며, 어떻게 던지는지는 확률과 상관없다. */
const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);
/** 0~255 RGB 의 oklch 색상각 */
const hueOf = rgb => {
  const [r, g, b] = rgb.map(v => (v / 255) ** 2.2), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  return Math.atan2(.026 * l + .7828 * m - .8087 * s, 1.978 * l - 2.4286 * m + .4506 * s) * 180 / Math.PI;
};
const lerp = (a, b, t) => a + (b - a) * t, out = t => 1 - (1 - t) ** 3;

export function open(root) {
  const box = collection();
  root.innerHTML = `<canvas class="draw-stage" tabindex="0" role="button" aria-label="뽑기"></canvas><div class="draw-face" hidden></div>
    <div class="draw-dock"><div class="draw-count" role="group" aria-label="뽑을 수">${[1, 10].map(n => `<button data-n="${n}">${n}명</button>`).join("")}</div>
      <div class="pity"><span>4☆ 이상 확정까지</span><b></b><i><u></u></i></div></div>
    <div class="draw-sheet" data-land="water" hidden></div>`;
  const $ = s => root.querySelector(s), sheet = $(".draw-sheet"), dock = $(".draw-dock"), face = $(".draw-face"), canvas = $(".draw-stage");
  let count = box.tickets >= 10 ? 10 : 1, alive = true, last = 0, tweens = [], pulls = [], best = null, bake = null;

  const tween = (d, fn, ease = t => t) => new Promise(done => tweens.push({ t: 0, d: Math.max(.001, d), fn, ease, done }));
  const host = {
    mode: "ready", tween, wait: d => tween(d, () => {}), clear() { tweens = []; },
    to(target, values, d, ease = out) { const from = Object.fromEntries(Object.keys(values).map(k => [k, target[k]])); return tween(d, t => { for (const k in values) target[k] = lerp(from[k], values[k], t); }, ease); },
    calm: () => matchMedia("(prefers-reduced-motion:reduce)").matches,
    get able() { return box.tickets >= count; }, get count() { return count; }, get sheetHeight() { return sheet.offsetHeight; }, get solo() { return pulls.length === 1; },
    /** 뽑기권을 쓰고 결과를 정한다. 모자라면 false */
    commit() {
      if (host.mode !== "ready") return false;
      const got = box.draw(count);
      if (!got) { sfxTone(150, .12, { type: "square", volume: .05 }); return false; }
      pulls = got.sort((a, b) => b.grade - a.grade || b.isNew - a.isNew); best = pulls[0];
      host.mode = "fly";
      root.dataset.mode = document.body.dataset.drawing = "fly";
      root.classList.toggle("solo", pulls.length === 1);
      const actors = pulls.map(p => ({ p, k: GRADES.indexOf(p.grade), art: null, tone: TONES[GRADES.indexOf(p.grade)], squash: 0, halo: 0, white: 0 }));
      bake = () => Promise.all(actors.map(a => bakeActor(a.p.item ? itemArt(a.p) : a.p.card).catch(() => bakeActor("unknown")).then(art => { a.art = art; }).catch(() => {})));
      host.ready = bake();
      show.start(actors, GRADES.indexOf(best.grade));
      if (host.calm()) finish();
      return true;
    },
    reveal: result
  };
  function finish() { host.clear(); host.ready.then(() => { if (alive && host.mode === "fly") show.finish(); }); }
  function frame(now) {
    if (!alive) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (document.hidden || !canvas.clientWidth) return;
    const run = tweens; tweens = [];
    for (const w of run) { w.t += dt * show.pace; w.fn(w.ease(Math.min(1, w.t / w.d))); if (w.t >= w.d) w.done(); else tweens.push(w); }
    show.frame(dt);
  }

  const mark = p => p.isNew ? '<i class="mark new">새로</i>' : `<i class="mark shard"><i></i>${p.shards}</i>`;
  function result() {
    if (host.mode === "show") return;
    host.mode = "show";
    root.dataset.mode = document.body.dataset.drawing = "show";
    const c = cardOf(best.card), solo = host.solo, tier = best.grade;
    sheet.innerHTML = `<div class="draw-name ${gradeTierClass(c)}"><b>${best.item || c.name}</b><span class="grade-stars" aria-label="${tier}성">${"★".repeat(Math.floor(tier))}${tier % 1 ? '<i class="half">★</i>' : ""}</span>${solo ? mark(best) : ""}</div>${best.item ? itemUseHTML(best) : ""}${solo ? "" : `<div class="draw-grid">${pulls.map((p, i) => `<div class="draw-cell" style="--i:${i}">${(p.item ? itemTileHTML : tileHTML)(p, p.isNew ? "is-new" : "")}${mark(p)}</div>`).join("")}</div>`}
      <div class="draw-buttons"><button class="again" ${host.able ? "" : "disabled"}><span class="ticket"><i></i><b>${count}</b></span>다시 뽑기</button><button class="done">확인</button></div>`;
    sheet.style.setProperty("--h", hueOf(show.water));   // 결과 창은 지금 이 시각의 호수 속이다
    sheet.hidden = false;
    syncWallet();
    sheet.querySelector(".done").onclick = sheet.querySelector(".again").onclick = reset;
    sheet.querySelectorAll(".char-tile").forEach(t => t.onclick = () => import("./cards.js").then(m => m.showCardTooltip(t, true)));
    face.innerHTML = `<div class="stand" data-info-card="stand" data-card-id="${c.id}" role="button" tabindex="0" aria-label="${c.name} 정보"></div>`;
    bindStands(face);
    settle();
  }
  function settle() {   // 결과 창을 피해 자리를 잡고, 캐릭터 위에 정보로 가는 누를 곳을 겹친다
    const at = show.settle(best);
    for (const k of ["left", "top", "width", "height"]) face.style[k] = at[k] + "px";
    face.hidden = false;
  }
  function reset() {
    host.mode = "ready"; host.clear(); pulls = [];
    delete root.dataset.mode; delete document.body.dataset.drawing;
    root.classList.remove("solo");
    sheet.hidden = face.hidden = true; face.replaceChildren();
    if (box.tickets < count) count = 1;
    show.ready();
    sync();
  }
  function sync() {
    for (const b of dock.querySelectorAll("[data-n]")) { b.setAttribute("aria-pressed", String(+b.dataset.n === count)); b.disabled = box.tickets < +b.dataset.n; }
    dock.querySelector(".pity b").textContent = PITY - box.misses;
    dock.querySelector(".pity u").style.width = box.misses / (PITY - 1) * 100 + "%";
  }
  const show = createLakeShow(canvas, host);
  canvas.onpointerdown = e => { if (host.mode === "fly") finish(); else if (host.mode === "ready") { canvas.setPointerCapture(e.pointerId); show.down(e); } };
  canvas.onpointermove = e => show.move(e);
  canvas.onpointerup = e => show.up(e);
  canvas.onpointercancel = () => show.up(null);
  canvas.onkeydown = e => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); if (host.mode === "fly") finish(); else if (host.mode === "ready") show.go(); };
  dock.onclick = e => { const b = e.target.closest("[data-n]"); if (b && +b.dataset.n !== count) { count = +b.dataset.n; sync(); show.count(count); } };
  const watch = new ResizeObserver(() => { if (!canvas.clientWidth) return; show.resize(); if (host.mode === "show") settle(); show.frame(0); });   // 크기가 바뀌면 캔버스가 비므로 그 자리에서 다시 그린다
  show.resize(); reset();
  watch.observe(root);
  requestAnimationFrame(frame);
  const forget = onReturn(() => bake?.());
  return () => { alive = false; watch.disconnect(); forget(); delete document.body.dataset.drawing; delete root.dataset.mode; root.classList.remove("solo"); root.replaceChildren(); };
}
