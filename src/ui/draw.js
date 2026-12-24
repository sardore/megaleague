import { GRADES, PITY, collection } from "../app/collection.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { sfxTone } from "../presentation/audio.js";
import { TONES, bakeActor } from "../presentation/actor-art.js";
import { gradeTierClass } from "./cards.js";
import { tileHTML } from "./collect.js";
import { createLakeShow } from "./draw-lake.js";
import { createStadiumShow } from "./draw-stadium.js";
import { bindStands, syncWallet } from "./home.js";

/* 뽑기 화면. 몇 명을 뽑을지, 결과와 저장, 시간의 흐름을 맡고 보여 주는 일은 장면(show)에 맡긴다.
   결과는 손을 댄 순간 정해져 저장되며, 어떻게 끌거나 던지는지는 확률과 상관없다.
   장면은 { resize, ready, frame, down, move, up, go, start, finish, settle } 을 갖춘다. */
const SHOWS = { lake: ["호수", createLakeShow], stadium: ["경기장", createStadiumShow] }, PLACE = "megaleague.drawPlace";
const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);
const lerp = (a, b, t) => a + (b - a) * t, out = t => 1 - (1 - t) ** 3;
const remember = v => { try { return v ? localStorage.setItem(PLACE, v) : localStorage.getItem(PLACE); } catch { return null; } };

export function open(root) {
  const box = collection();
  root.innerHTML = `<canvas class="draw-stage" tabindex="0" role="button" aria-label="뽑기"></canvas><div class="draw-face" hidden></div>
    <div class="draw-place" role="group" aria-label="장소">${Object.entries(SHOWS).map(([id, [name]]) => `<button data-place="${id}">${name}</button>`).join("")}</div>
    <div class="draw-dock"><div class="draw-count" role="group" aria-label="뽑을 수">${[1, 10].map(n => `<button data-n="${n}">${n}명</button>`).join("")}</div>
      <div class="pity"><span>4☆ 이상 확정까지</span><b></b><i><u></u></i></div></div>
    <div class="draw-sheet" hidden></div>`;
  const $ = s => root.querySelector(s), sheet = $(".draw-sheet"), dock = $(".draw-dock"), face = $(".draw-face"), places = $(".draw-place");
  let canvas = $(".draw-stage"), count = box.tickets >= 10 ? 10 : 1, alive = true, last = 0, tweens = [], pulls = [], best = null, show = null;

  const tween = (d, fn, ease = t => t) => new Promise(done => tweens.push({ t: 0, d: Math.max(.001, d), fn, ease, done }));
  const host = {
    mode: "ready", tween, wait: d => tween(d, () => {}), clear() { tweens = []; },
    to(target, values, d, ease = out) { const from = Object.fromEntries(Object.keys(values).map(k => [k, target[k]])); return tween(d, t => { for (const k in values) target[k] = lerp(from[k], values[k], t); }, ease); },
    calm: () => matchMedia("(prefers-reduced-motion:reduce)").matches,
    get able() { return box.tickets >= count; }, get alive() { return alive; }, get sheetHeight() { return sheet.offsetHeight; }, get solo() { return pulls.length === 1; },
    /** 뽑기권을 쓰고 결과를 정한다. 모자라면 false */
    commit() {
      if (host.mode !== "ready") return false;
      const got = box.draw(count);
      if (!got) { sfxTone(150, .12, { type: "square", volume: .05 }); return false; }
      pulls = got.sort((a, b) => b.grade - a.grade || b.isNew - a.isNew); best = pulls[0];
      host.mode = "fly";
      root.dataset.mode = document.body.dataset.drawing = "fly";
      root.classList.toggle("solo", pulls.length === 1);
      const actors = pulls.map(p => ({ p, k: GRADES.indexOf(p.grade), art: null, tone: TONES[GRADES.indexOf(p.grade)], hop: 0, squash: 0, lit: 0, rim: 1, halo: 0, white: 0, alpha: 1 }));
      host.loaded = false;
      host.ready = Promise.all(actors.map(a => bakeActor(a.p.card).catch(() => bakeActor("unknown")).then(art => { a.art = art; }).catch(() => {}))).then(() => { host.loaded = true; });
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
    if (document.hidden || !show || !canvas.clientWidth) return;
    const run = tweens; tweens = [];
    for (const w of run) { w.t += dt * (show.pace ?? 1); w.fn(w.ease(Math.min(1, w.t / w.d))); if (w.t >= w.d) w.done(); else tweens.push(w); }
    show.frame(dt);
  }

  const mark = p => p.isNew ? '<i class="mark new">새로</i>' : `<i class="mark shard"><i></i>${p.shards}</i>`;
  function result() {
    if (host.mode === "show") return;
    host.mode = "show";
    root.dataset.mode = document.body.dataset.drawing = "show";
    const c = cardOf(best.card), solo = host.solo, tier = best.grade;
    sheet.innerHTML = `<div class="draw-name ${gradeTierClass(c)}"><b>${c.name}</b><span class="grade-stars" aria-label="${tier}성">${"★".repeat(Math.floor(tier))}${tier % 1 ? '<i class="half">★</i>' : ""}</span>${solo ? mark(best) : ""}</div>${solo ? "" : `<div class="draw-grid">${pulls.map((p, i) => `<div class="draw-cell" style="--i:${i}">${tileHTML(p, p.isNew ? "is-new" : "", "")}${mark(p)}</div>`).join("")}</div>`}
      <div class="draw-buttons"><button class="again" ${host.able ? "" : "disabled"}><span class="ticket"><i></i><b>${count}</b></span>다시 뽑기</button><button class="done">확인</button></div>`;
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
  function move(id) {   // 장소를 바꾼다
    const next = canvas.cloneNode(); canvas.replaceWith(next); canvas = next;
    show = SHOWS[id][1](canvas, host); show.resize(); reset();
    for (const b of places.children) b.setAttribute("aria-pressed", String(b.dataset.place === id));
    canvas.onpointerdown = e => { if (host.mode === "fly" && !show.held) return finish(); if (host.mode !== "show") { canvas.setPointerCapture(e.pointerId); show.down(e); } };
    canvas.onpointermove = e => show.move(e);
    canvas.onpointerup = e => show.up(e);
    canvas.onpointercancel = () => show.up(null);
    canvas.onkeydown = e => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); if (host.mode === "fly" && !show.held) finish(); else if (host.mode !== "show") show.go(); };
  }
  dock.onclick = e => { const b = e.target.closest("[data-n]"); if (b) { count = +b.dataset.n; sync(); show.count?.(count); } };
  places.onclick = e => { const b = e.target.closest("[data-place]"); if (b) { remember(b.dataset.place); move(b.dataset.place); } };
  Object.defineProperty(host, "count", { get: () => count });
  const watch = new ResizeObserver(() => { if (!canvas.clientWidth) return; show.resize(); if (host.mode === "show") settle(); });
  move(SHOWS[remember()] ? remember() : "lake");
  watch.observe(root);
  requestAnimationFrame(frame);
  return () => { alive = false; watch.disconnect(); delete document.body.dataset.drawing; delete root.dataset.mode; root.classList.remove("solo"); root.replaceChildren(); };
}
