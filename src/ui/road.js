import { STARTERS, collection } from "../app/collection.js";
import { RULES, STAGES, road } from "../app/road.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { state_ui_battle_state } from "./battle-state.js";
import { pictogramHTML, showCardTooltip } from "./cards.js";
import { setLeague, state_ui_deck } from "./deck.js";
import { fillSavedDeck, go, savedTeams, setupFor, syncWallet } from "./home.js";
import { LAYERS, firefliesHTML } from "./forest.js";
import { CHESTS, SIZE, SPOTS, WAIT, chestSVG, groundSVG, islesHTML, tileSVG } from "./road-art.js";
import { startStage } from "./stage-start.js";
import { characterTileClass, characterTileInner } from "./tiles.js";

const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id), owned = id => cardOf(id) && collection().owns(cardOf(id).formGroup || id);
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const at = ([x, y]) => `left:${x / SIZE.w * 100}%;top:${y / SIZE.h * 100}%`;
let root = null;

/** 가진 카드를 센 등급부터. 같은 등급이면 처음 받은 카드가 먼저다 */
const strongest = () => {
  const turn = id => (STARTERS.indexOf(id) + 1 || 99);
  return state_catalog_cards.CARDS.filter(c => owned(c.id)).sort((a, b) => Number.parseFloat(b.grade) - Number.parseFloat(a.grade) || turn(a.id) - turn(b.id)).map(c => c.id);
};
/** 이 판에 데려갈 덱. 같은 크기로 마지막에 쓴 덱, 없으면 센 카드부터 채운다. */
function teamFor(stage) {
  const rules = state_ui_deck.LeagueFormatOwner, size = rules.deckSize(stage.league), teams = savedTeams(), fits = d => d?.every(owned) && rules.completeValid(d, stage.league, null, null, "P");
  if (fits(teams[stage.league])) return teams[stage.league];
  const team = [];
  for (const id of [...(teams.last || []), ...strongest()])
    if (team.length < size && owned(id) && !team.some(t => t === id || cardOf(t).formGroup && cardOf(t).formGroup === cardOf(id).formGroup)) team.push(id);
  return team;
}
const faces = (ids, foe) => ids.map(id => { const c = cardOf(id); return `<div class="${characterTileClass(c).replace(foe ? "unowned" : "\0", "")}" data-card-id="${id}" role="button" tabindex="0" aria-label="${c.name} 정보">${characterTileInner(c, null)}</div>`; }).join("");
function openStage(stage) {
  const team = teamFor(stage), modal = document.getElementById("modal"), box = document.getElementById("modalContent");
  box.innerHTML = `<div class="stage-sheet"><h2>${stage.id}</h2>${stage.rule ? `<p class="stage-rule">${RULES[stage.rule].text}</p>` : ""}
<div class="stage-side foe"><h3>상대</h3><div>${faces(stage.foes, true)}</div></div><div class="stage-side"><h3>내 덱</h3><div>${faces(team)}</div></div>
<div class="stage-go"><button type="button" data-do="edit">덱 바꾸기</button><button type="button" class="primary" data-do="start">시작</button></div></div>`;
  for (const tile of box.querySelectorAll(".char-tile")) tile.onclick = () => showCardTooltip(tile, true);
  box.querySelector("[data-do=start]").onclick = () => { modal.classList.remove("open"); startStage(stage, team); };
  box.querySelector("[data-do=edit]").onclick = () => {
    modal.classList.remove("open");
    setLeague(stage.league);
    fillSavedDeck();
    if (!state_ui_battle_state.selected.length) state_ui_battle_state.selected = [...team];
    setLeague(stage.league, false);
    setupFor(stage);
    go("setup");
  };
  modal.classList.add("open");
}
function openChest(i, el) {
  if (!road().openChest(STAGES[i].id)) return;
  const tickets = STAGES[i].chest, stars = Math.min(5, tickets);
  collection().gain(tickets);
  el.innerHTML = chestSVG(true);
  el.disabled = true;
  el.classList.remove("ready");
  const wallet = document.querySelector("#wallet .ticket"), from = el.getBoundingClientRect(), to = wallet.getBoundingClientRect(), x = from.left + from.width / 2, y = from.top + from.height / 2;
  const got = Object.assign(document.createElement("b"), { className: "chest-got", textContent: `+${tickets}` });
  got.style.cssText = `left:${x}px;top:${y - 30}px`;
  document.body.append(got);
  got.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1, offset: .2 }, { opacity: 1, scale: 1, offset: .8 }, { opacity: 0, translate: "0 -14px" }], { duration: 1500, easing: "ease-out", fill: "both" }).finished.then(() => got.remove());
  if (calm()) return syncWallet();
  for (let n = 0; n < stars; n++) {
    const star = Object.assign(document.createElement("i"), { className: "chest-star" }), dx = to.left + 16 - x, dy = to.top + 14 - y, side = n - (stars - 1) / 2;
    star.style.cssText = `left:${x}px;top:${y}px`;
    document.body.append(star);
    star.animate([{ translate: "-50% -50%", scale: .3 }, { translate: `calc(-50% + ${side * 30}px) calc(-50% - ${70 - Math.abs(side) * 9}px)`, scale: 1.2, offset: .4, easing: "cubic-bezier(.5,0,.8,.4)" }, { translate: `calc(-50% + ${dx}px) calc(-50% + ${dy}px)`, scale: .7 }], { duration: 820, delay: n * 80, easing: "cubic-bezier(.2,.9,.3,1)", fill: "both" })
      .finished.then(() => { star.remove(); if (n === stars - 1) { syncWallet(); wallet.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], 260); } });
  }
}
const stateOf = (i, now) => i < now ? "done" : STAGES[i].boss ? "boss" : i === now ? "now" : "later";
function paint(now) {
  for (const el of root.querySelectorAll(".road-tile")) {
    const i = +el.dataset.i, kind = stateOf(i, now);
    el.innerHTML = tileSVG(kind, i < now ? "" : i === now || STAGES[i].boss ? null : STAGES[i].id.split("-")[1], STAGES[i].boss);   // 누가 서 있는 판의 번호는 머리 위에 띄운다
    el.className = `road-tile ${i < now ? "done" : i === now ? "now" : "later"}`;
    el.setAttribute("aria-label", `${STAGES[i].id}${i < now ? " 깸" : i > now ? " 잠김" : ""}`);
  }
  for (const el of root.querySelectorAll(".road-chest")) {
    const i = +el.dataset.i, opened = road().opened(STAGES[i].id);
    el.innerHTML = chestSVG(opened);
    el.disabled = opened;
    el.classList.toggle("ready", i < now && !opened);
  }
  const boss = root.querySelector(".road-boss");
  boss.hidden = now >= STAGES.length;
  boss.classList.toggle("now", now === 9);
  root.querySelector(".road-count").textContent = `${now} / ${STAGES.length}`;
}
function drift() {
  const left = root.scrollHeight - root.clientHeight - root.scrollTop;
  root.querySelectorAll(".road-scene i").forEach((el, i) => { el.style.transform = `translate3d(0,${(left * LAYERS[i][1]).toFixed(1)}px,0)`; });
}
const spotOf = i => i === 9 ? WAIT : SPOTS[Math.min(i, SPOTS.length - 1)];
const look = (i, smooth) => root.scrollTo({ top: root.querySelector(".road-map").offsetHeight * spotOf(i)[1] / SIZE.h - root.clientHeight * .56, behavior: smooth ? "smooth" : "instant" });
/** 깬 판에서 다음 판으로 뛰어간다 */
function hop(from, to) {
  const hero = root.querySelector(".road-hero"), map = root.querySelector(".road-map"), k = map.offsetWidth / SIZE.w, [x, y] = spotOf(from), [tx, ty] = spotOf(to), dx = (x - tx) * k, dy = (y - ty) * k;
  if (calm() || from === to) return;
  hero.animate([{ translate: `${dx}px ${dy}px`, scale: "1 1" }, { translate: `${dx}px ${dy}px`, scale: "1.12 .84", offset: .16, easing: "cubic-bezier(.3,.6,.5,1)" }, { translate: `${dx / 2}px ${Math.min(dy, 0) + dy / 2 - 58 * k}px`, scale: ".94 1.08", offset: .55, easing: "cubic-bezier(.5,0,.75,.5)" }, { translate: "0 0", scale: "1 1", offset: .84 }, { translate: "0 0", scale: "1.14 .82", offset: .9 }, { translate: "0 0", scale: "1 1" }], { duration: 900, delay: 420, fill: "backwards" });
  const tile = root.querySelector(`.road-tile[data-i="${from}"]`);
  tile?.animate([{ scale: .82 }, { scale: 1.1 }, { scale: 1 }], { duration: 460, easing: "ease-out" });
  look(to, true);
}
export function open(section) {
  root = section;
  road().reload();
  const now = road().at, hero = (savedTeams().last || []).find(owned) || strongest()[0];
  if (!root.firstChild) {
    root.innerHTML = `<header class="road-head"><button class="page-back" data-nav="home" aria-label="홈으로"><i></i></button><div><b>깊은 숲</b><span class="road-count"></span></div></header>
<div class="road-scene" aria-hidden="true"><div class="forest">${LAYERS.map(([n]) => `<i style="background-image:url(./assets/media/road/${n}.svg)"></i>`).join("")}${firefliesHTML()}</div></div>
<div class="road-map">${groundSVG()}${islesHTML()}<p class="road-soon">다음 지역 준비 중</p>${SPOTS.map((p, i) => `<button type="button" class="road-tile" data-i="${i}" style="${at(p)};--i:${i}"></button>`).reverse().join("")}
<div class="road-boss" style="${at(SPOTS[9])}">${pictogramHTML("default", STAGES[9].foes[0])}<b class="road-flag">${STAGES[9].id}</b></div>${Object.entries(CHESTS).map(([i, p]) => `<button type="button" class="road-chest" data-i="${i}" aria-label="뽑기권 상자" style="${at(p)}"></button>`).join("")}<div class="road-hero"></div></div>`;
    root.addEventListener("scroll", () => requestAnimationFrame(drift), { passive: true });
    root.querySelector(".page-back").onclick = () => go("home");
    root.querySelector(".road-map").onclick = event => {
      const hit = event.target, stop = i => root.querySelector(`.road-tile[data-i="${i}"]`), chest = hit.closest(".road-chest"), at = road().at;
      const tile = hit.closest(".road-tile") || (hit.closest(".road-boss") ? stop(9) : hit.closest(".road-hero") && stop(at));   // 발판 위에 선 것을 눌러도 그 발판을 누른 것이다
      const no = el => el.animate([0, -5, 5, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), 260);   // 자리는 translate 로 잡혀 있으므로 그것을 덮지 않는다
      if (chest) chest.classList.contains("ready") ? openChest(+chest.dataset.i, chest) : no(chest);
      else if (tile && +tile.dataset.i > at) { no(tile); if (tile === stop(9)) no(root.querySelector(".road-boss")); }
      else if (tile) openStage(STAGES[tile.dataset.i]);
    };
  }
  paint(now);
  const stand = root.querySelector(".road-hero");
  stand.innerHTML = `<div>${pictogramHTML("default", hero)}</div>${now < 9 ? `<b class="road-flag">${STAGES[now].id}</b>` : ""}`;
  stand.style.cssText = at(spotOf(now));
  const from = road().stood;
  if (from !== now) road().stand(now);
  look(from, false);
  drift();
  if (from !== now) requestAnimationFrame(() => hop(from, now));
}
