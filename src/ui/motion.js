import { state_ui_battle_state } from "./battle-state.js";
import { spinCard } from "./card-canvas.js";
// 화면이 움직이는 방식. 나타나는 것은 어디서 왔는지, 사라지는 것은 어디로 가는지 보인다.
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
export const SPRING = "cubic-bezier(.22,1.16,.36,1)", OUT = "cubic-bezier(.2,.8,.2,1)", IN = "cubic-bezier(.5,0,.8,.3)";
const byId = id => document.getElementById(id);
const play = (el, frames, duration, more = {}) => el && !calm() ? el.animate(frames, { duration, easing: OUT, fill: "backwards", ...more }) : null;
let tapped = null;

/** 여러 개가 차례로 떠오른다. 화면 안에 보이는 것만. */
export function rise(list, { y = 22, step = 26, delay = 0, max = 14, duration = 420, from = .96 } = {}) {
  let n = 0;
  for (const el of list) {
    const r = el.getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) continue;
    play(el, [{ opacity: 0, translate: `0 ${y}px`, scale: from }, { opacity: 1, translate: "0 0", scale: 1 }], duration, { delay: delay + Math.min(n++, max) * step, easing: SPRING });
  }
}
const tabs = () => Array.from(byId("tabs").children, tab => tab.dataset.nav);
/** 화면이 바뀐 바로 뒤. 탭끼리는 놓인 방향으로 스치고, 편성과 전투는 안쪽 것들이 자리를 잡는다. */
export function screenMotion(from, to) {
  if (from === to || calm()) return;
  const TABS = tabs(), next = byId(to), prev = byId(from), a = TABS.indexOf(from), b = TABS.indexOf(to);
  if (prev && a >= 0 && from !== "draw" && to !== "game") {
    prev.classList.add("leaving");
    const out = play(prev, [{ opacity: 1 }, { opacity: 0, translate: a >= 0 && b >= 0 ? `${a < b ? -36 : 36}px 0` : "0 0", scale: b < 0 ? .97 : 1 }], 200, { easing: "ease-out", fill: "both" });
    out.finished.catch(() => {}).then(() => { prev.classList.remove("leaving"); out.cancel(); });
  }
  if (b >= 0) play(next, [{ opacity: 0, translate: a >= 0 ? `${a < b ? 44 : -44}px 0` : "0 0" }, { opacity: 1, translate: "0 0" }], 360);
  if (to === "home") { rise(document.querySelectorAll(".play"), { step: 45, y: 30 }); }
  if (to === "quests") rise(next.querySelectorAll(".quest-line"), { delay: 40, step: 45, y: 16 });
  if (to === "collect") requestAnimationFrame(() => rise(document.querySelectorAll(".shelf"), { delay: 40, step: 60, y: 16 }));
  if (to === "setup") {
    play(next, [{ opacity: 0 }, { opacity: 1 }], 240);
    rise(document.querySelectorAll("#setup .page-head,#setup .league-select-shell,#setup .pool-tools"), { y: 14, step: 40 });
    rise(document.querySelectorAll("#deckCards .char-tile"), { y: 0, from: .92, delay: 90, step: 24 });   // 제자리에서 커진다. 올라오는 동안 누르면 모습 바꾸기 대신 카드가 눌린다
    const roster = document.querySelector(".roster");
    play(roster, [{ translate: "0 100%" }, { translate: "0 0" }], 460, { delay: 80, easing: SPRING });
  }
  if (to === "game") { if (state_ui_battle_state.skipIntro) state_ui_battle_state.skipIntro = false; else battleIntro(); }   // 이어서 하는 판은 바로 연다
}
/** 전투 시작: 두 팀이 마주 서고, 갈라지며 판이 드러난다. */
function battleIntro(tries = 0) {
  const cards = side => [...document.querySelectorAll(`#${side}Slots .field-card`)];
  if (!cards("player").length) return tries < 30 && setTimeout(battleIntro, 40, tries + 1);
  const row = side => cards(side).map(el => { const f = el.querySelector(".unit-stage :is(.char-emoji,.character-sprite)")?.outerHTML || ""; return `<div class="vs-card ${[...el.classList].filter(c => c.startsWith("grade-")).join(" ")}"><i>${f}</i><b>${el.querySelector(".unit-nameplate")?.textContent || ""}</b></div>`; }).join("");
  const veil = document.createElement("div");
  veil.className = "vs-veil"; veil.setAttribute("aria-hidden", "true");
  veil.innerHTML = `<div class="vs-half top"><u></u><div>${row("ai")}</div></div><div class="vs-half bottom"><u></u><div>${row("player")}</div></div><i class="vs-flash"></i><div class="vs-mark"><svg viewBox="0 0 120 80"><path d="M8 10h22l12 38 14-38h20L50 70H32z"/><path d="M112 22c-4-9-13-14-24-13-13 1-21 8-20 18 2 17 26 13 27 20 0 3-3 5-8 5-7 0-11-3-14-8l-12 10c5 9 14 14 26 13 15-1 24-9 23-20-2-18-27-13-28-20 0-3 3-4 7-4 5 0 8 2 11 6z"/></svg></div>`;
  document.body.append(veil);
  // 멀리서 달려와 가운데서 부딪치고, 충격으로 화면이 흔들린 뒤 갈라진다
  const [top, bottom] = veil.querySelectorAll(".vs-half"), mark = veil.querySelector(".vs-mark"), HIT = 520;
  for (const [half, dir] of [[top, -1], [bottom, 1]]) {
    const cards = half.querySelectorAll(".vs-card"), stage = half.querySelector("div");
    stage.style.setProperty("--n", cards.length);
    play(half, [{ translate: `0 ${dir * 100}%` }, { translate: "0 0" }], 300);
    cards.forEach((c, i) => play(c, [{ translate: `${-dir * -96}vw 0`, rotate: `${dir * 16}deg`, scale: .6 }, { translate: `${-dir * 7}vw 0`, rotate: `${dir * -5}deg`, scale: 1.1, offset: .72 }, { translate: "0 0", rotate: "0deg", scale: 1 }], 560, { delay: 90 + i * 70, easing: "cubic-bezier(.2,.8,.3,1)" }));
    half.querySelectorAll("b").forEach((n, i) => play(n, [{ opacity: 0, translate: `${dir * 40}px 0` }, { opacity: 1, translate: "0 0" }], 360, { delay: HIT + i * 60 }));
    stage.animate([{ scale: 1 }, { scale: 1.07 }], { duration: 1200, delay: HIT, fill: "both" });
  }
  play(mark, [{ opacity: 0, scale: 5, rotate: "-20deg" }, { opacity: 1, scale: .86, rotate: "4deg", offset: .6 }, { opacity: 1, scale: 1, rotate: "0deg" }], 340, { delay: HIT - 180, easing: "cubic-bezier(.3,0,.4,1)" });
  veil.querySelector(".vs-flash").animate([{ opacity: 0 }, { opacity: .95, offset: .12 }, { opacity: 0 }], { duration: 420, delay: HIT, fill: "backwards" });
  veil.animate([0, -9, 8, -6, 4, -2, 0].map((v, i) => ({ translate: `${v * (i % 2 ? .6 : 1)}px ${v}px` })), { duration: 380, delay: HIT });
  const done = { duration: 380, delay: 1560, easing: IN, fill: "forwards" };
  top.animate([{ translate: "0 0" }, { translate: "0 -101%" }], done); bottom.animate([{ translate: "0 0" }, { translate: "0 101%" }], done);
  mark.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.7 }], { ...done, duration: 260 }).finished.catch(() => {}).then(() => setTimeout(() => veil.remove(), 140));
  setTimeout(() => {
    play(byId("aiSlots"), [{ translate: "0 -40px", scale: .94, opacity: 0 }, { translate: "0 0", scale: 1, opacity: 1 }], 520, { easing: SPRING });
    play(byId("playerSlots"), [{ translate: "0 40px", scale: .94, opacity: 0 }, { translate: "0 0", scale: 1, opacity: 1 }], 520, { delay: 70, easing: SPRING });
    play(byId("playerBench"), [{ translate: "0 30px", opacity: 0 }, { translate: "0 0", opacity: 1 }], 420, { delay: 170, easing: SPRING });
    play(byId("actions"), [{ translate: "0 100%" }, { translate: "0 0" }], 480, { delay: 180, easing: SPRING });
  }, 1600);
}

/* ── 카드 정보: 누른 카드가 그대로 커지고, 닫으면 제자리로 돌아간다 ── */
const place = (from, to) => ({ translate: `${from.left + from.width / 2 - to.left - to.width / 2}px ${from.top + from.height / 2 - to.top - to.height / 2}px`, scale: from.width / to.width });
const seen = el => { const r = el?.isConnected && el.getBoundingClientRect(); return r && r.width && r.bottom > 0 && r.top < innerHeight ? r : null; };
export function openCardPage(tip, anchor, step = 0) {
  const card = tip.querySelector(".livecard-seat");
  if (!card || calm()) return;
  const to = card.getBoundingClientRect(), from = seen(anchor);
  if (step) play(card, [{ translate: `${step * 90}vw 0`, rotate: `${step * 16}deg` }, { translate: "0 0", rotate: "0deg" }], 460, { easing: SPRING });
  else if (from) {
    spinCard();
    const p = place(from, to), standing = anchor.matches(".stand");
    card.animate([{ ...p }, { translate: "0 0", scale: 1 }], { duration: 640, easing: "cubic-bezier(.25,.9,.25,1)", fill: "backwards" });
    if (!standing) anchor.animate([{ opacity: 0 }, { opacity: 0 }], 600);
    play(tip.querySelector(".info-scene"), [{ opacity: 0 }, { opacity: 1 }], 320);
  }
  rise(tip.querySelectorAll(".info-sheet > *,.info-sheet .card-info-sub"), { delay: step ? 80 : 260, step: 55, y: 26 });
  if (!step) play(tip.querySelector(".card-info-close"), [{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1 }], 360, { delay: 380, easing: SPRING });
}
export function closeCardPage(tip, anchor) {
  const seat = tip.querySelector(".livecard-seat");
  if (!seat || calm()) return;
  const now = seat.getBoundingClientRect(), ghost = document.createElement("div");
  ghost.className = "card-info-tooltip page open ghost"; ghost.setAttribute("aria-hidden", "true"); ghost.dataset.land = tip.dataset.land || "";
  const y = tip.scrollTop;
  ghost.append(...tip.childNodes);
  document.body.append(ghost); ghost.scrollTop = y;
  const to = seen(anchor), end = { duration: 300, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" };
  for (const s of [".info-scene", ".info-sheet", ".card-info-close"]) ghost.querySelector(s)?.animate([{ opacity: 1 }, { opacity: 0 }], { ...end, duration: 200 });
  const back = seat.animate(to ? [{ translate: "0 0", scale: 1 }, { ...place(to, now), opacity: anchor.matches(".stand") ? 0 : 1 }] : [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .9 }], end);
  back.finished.catch(() => {}).then(() => { ghost.remove(); if (to) play(anchor, [{ scale: 1.05 }, { scale: 1 }], 240, { easing: SPRING }); });
}

/* ── 창 ── */
function watchModal() {
  const modal = byId("modal"), box = modal.querySelector(".modalbox"), content = byId("modalContent");
  let open = false, title = "", height = 0;
  const name = () => content.querySelector(".pick")?.dataset.sheet || content.querySelector("h2,.victory-title,.boss-select-title")?.textContent || "";
  new MutationObserver(() => {
    const now = modal.classList.contains("open");
    if (now === open) return;
    open = now;
    if (!now || calm()) return;
    title = name();
    const card = tapped?.el?.closest?.(".play");
    modal.classList.toggle("from-card", !!card && performance.now() - tapped.at < 900);
    if (modal.classList.contains("from-card")) {   // 누른 모드 카드가 그대로 창으로 펼쳐진다
      const c = card.getBoundingClientRect(), b = box.getBoundingClientRect(), s = c.width / b.width;
      box.animate([{ transformOrigin: "0 0", transform: `translate(${c.left - b.left}px,${c.top - b.top}px) scale(${s})`, clipPath: `inset(0 0 ${Math.max(0, b.height - c.height / s)}px 0 round ${22 / s}px)` },
        { transformOrigin: "0 0", transform: "none", clipPath: "inset(0 0 0 0 round 26px)" }], { duration: 440, easing: "cubic-bezier(.25,.95,.3,1)" });
      card.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 520);
      rise(content.querySelectorAll(".boss-select-desc,.boss-mode-buttons > *,.online-league-chooser > *,.online-entry-actions > *,.choice-list > *"), { delay: 170, step: 34, y: 18 });
    } else if (content.querySelector(".victory-window")) rise(content.querySelectorAll(".victory-stats,.result-contribution,.victory-window .choice-list"), { delay: 520, step: 80, y: 30 });
    else { rise(content.querySelectorAll(".choice-list > *"), { delay: 60, step: 18, y: 12 }); rise(content.querySelectorAll(".char-tile"), { delay: 60, step: 18, y: 0, from: .92 }); }
    height = box.offsetHeight;
  }).observe(modal, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(() => {   // 열린 채 다른 내용으로 넘어가면 창이 새 크기로 늘거나 줄며 바뀐다
    if (!open || calm()) return;
    const next = name(), h = box.offsetHeight;
    if (next && next !== title && h && height) {
      if (Math.abs(h - height) > 4) box.animate([{ height: `${height}px`, overflow: "hidden" }, { height: `${h}px`, overflow: "hidden" }], { duration: 320, easing: OUT });
      play(content, [{ opacity: 0, translate: "18px 0" }, { opacity: 1, translate: "0 0" }], 300);
      rise(content.querySelectorAll(".char-tile"), { delay: 60, step: 14, y: 0, from: .92 });
    }
    title = next; height = h;
  }).observe(content, { childList: true });
}
/* ── 전투의 아래 칸과 차례 줄 ── */
function watchBattle() {
  const strip = byId("turnStrip"), buttons = byId("actionButtons");
  let first = "", who = "";
  new MutationObserver(() => {
    const now = strip.firstElementChild?.getAttribute("aria-label") || "";
    if (now === first) return;
    const had = first; first = now;
    if (had) [...strip.children].forEach((el, i) => play(el, [{ translate: "44px 0", scale: i ? 1 : .8 }, { translate: "0 0", scale: 1 }], 380, { easing: SPRING, delay: i * 22 }));
  }).observe(strip, { childList: true });
  new MutationObserver(() => {
    const now = byId("actionTitle").textContent + first + !!buttons.querySelector(".skill-tile");
    if (now === who || !buttons.children.length) return;
    who = now;
    [...buttons.children].forEach((el, i) => play(el, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], 340, { easing: SPRING, delay: i * 34 }));
  }).observe(buttons, { childList: true });
}
/** 새 내용이 들어올 때 숫자가 튄다 */
function watchWallet() {
  for (const id of ["ticketCount", "shardCount"]) new MutationObserver(() => play(byId(id).parentElement, [{ scale: 1.16 }, { scale: 1 }], 380, { easing: SPRING })).observe(byId(id), { childList: true, characterData: true, subtree: true });
}
export function installMotion() {
  addEventListener("pointerdown", e => { tapped = { el: e.target, at: performance.now() }; }, true);
  watchModal(); watchBattle(); watchWallet();
}
