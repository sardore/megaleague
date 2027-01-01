import { STARTERS, collection, ownsCard } from "../app/collection.js";
import { REGIONS, RULES, STAGES, banText, regionAt, road, teamKey } from "../app/road.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { state_ui_battle_state } from "./battle-state.js";
import { pictogramHTML, showCardTooltip } from "./cards.js";
import { setLeague, state_ui_deck } from "./deck.js";
import { fillSavedDeck, go, savedTeams, setupFor, showTicketReward } from "./home.js";
import { LAYERS, firefliesHTML, schoolsHTML } from "./forest.js";
import { gateURL, LAYOUT, SIZE, chestSVG, groundSVG, islesHTML, tileSVG } from "./road-art.js";
import { startStage } from "./stage-start.js";
import { resolvePlusStarChoice } from "../engine/entities.js";
import { characterTileClass, characterTileInner } from "./tiles.js";

const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id), owned = id => cardOf(id) && ownsCard(cardOf(id));
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const at = ([x, y]) => `left:${x / SIZE.w * 100}%;top:${y / height() * 100}%`;
let root = null, view = -1;   // view: 보고 있는 지역
const land = () => REGIONS[view].key, layout = () => LAYOUT[land()], height = () => layout().height || SIZE.h;
const first = () => REGIONS[view].first, last = () => first() + layout().spots.length - 1;

/** 가진 카드를 센 등급부터. 같은 등급이면 처음 받은 카드가 먼저다 */
const strongest = () => {
  const turn = id => (STARTERS.indexOf(id) + 1 || 99);
  return state_catalog_cards.CARDS.filter(c => owned(c.id)).sort((a, b) => Number.parseFloat(b.grade) - Number.parseFloat(a.grade) || turn(a.id) - turn(b.id)).map(c => c.id);
};
/** 이 판에 데려갈 덱. 같은 크기로 마지막에 쓴 덱, 없으면 센 카드부터 채운다. */
function teamFor(stage) {
  const rules = state_ui_deck.LeagueFormatOwner, size = rules.deckSize(stage.league), teams = savedTeams(), ban = stage.ban || [], fits = d => d?.every(owned) && rules.completeValid(d, stage.league, null, null, "P") && !rules.banned(d, null, "P", ban);
  if (fits(teams[teamKey(stage)])) return teams[teamKey(stage)];
  const team = [];
  for (const id of [...(teams.last || []), ...strongest()])
    if (team.length < size && owned(id) && !ban.includes(cardOf(id).grade) && !team.some(t => t === id || cardOf(t).formGroup && cardOf(t).formGroup === cardOf(id).formGroup)) team.push(id);
  return team;
}
const faces = (ids, foe, plus) => ids.map(id => {
  const c = cardOf(id), view = state_catalog_cards.EffectiveCardPresentationOwner.resolve(c, { card: id, plusStar: id === plus });
  return `<div class="${characterTileClass(c, view).replace(foe ? "unowned" : "\0", "")}" data-card-id="${id}" data-info-surface="stage" data-plus="${view.plusStar}" role="button" tabindex="0" aria-label="${view.displayName} 정보">${characterTileInner(c, view)}</div>`;
}).join("");
function openStage(stage) {
  const team = teamFor(stage), modal = document.getElementById("modal"), box = document.getElementById("modalContent");
  const selected = resolvePlusStarChoice(state_ui_deck.plusStarSelection, team);
  const plus = state_ui_deck.LeagueFormatOwner.banned(team, selected, "P", stage.ban || []) ? null : selected;
  box.innerHTML = `<div class="stage-sheet"><h2>${stage.id}</h2>${[RULES[stage.rule]?.text, banText(stage), stage.id === "4-20" && "첫 승리 · 4☆ 황금 스카라베"].flat().filter(Boolean).map(text => `<p class="stage-rule">${text.split(/(?<=: )/).map(part => `<span>${part}</span>`).join("")}</p>`).join("")}
<div class="stage-side foe"><h3>상대</h3><div>${faces(stage.foes, true, stage.plus)}</div></div><div class="stage-side"><h3>내 덱</h3><div>${faces(team, false, plus?.cardId)}</div></div>
<div class="stage-go"><button type="button" data-do="edit">덱 바꾸기</button><button type="button" class="primary" data-do="start">시작</button></div></div>`;
  for (const tile of box.querySelectorAll(".char-tile")) tile.onclick = () => showCardTooltip(tile, true);
  box.querySelector("[data-do=start]").onclick = () => { modal.classList.remove("open"); startStage(stage, team, plus); };
  box.querySelector("[data-do=edit]").onclick = () => {
    modal.classList.remove("open");
    setupFor(stage);
    setLeague(stage.league);
    fillSavedDeck(teamKey(stage));
    if (!state_ui_battle_state.selected.length) state_ui_battle_state.selected = [...team];
    setLeague(stage.league, false);
    go("setup");
  };
  modal.classList.add("open");
}
function openChest(i, el) {
  if (!road().openChest(STAGES[i].id)) return;
  const tickets = STAGES[i].chest;
  collection().gain(tickets);
  el.innerHTML = chestSVG(true);
  el.disabled = true;
  el.classList.remove("ready");
  showTicketReward(el, tickets);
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
  for (const boss of root.querySelectorAll(".road-boss")) {
    boss.hidden = now > +boss.dataset.i;
    boss.classList.toggle("now", now === +boss.dataset.i);
  }
  const soon = root.querySelector(".road-soon");
  if (soon) soon.hidden = now <= last();
  root.querySelector(".road-gate")?.classList.toggle("open", now > last());
  const count = layout().spots.length;
  root.querySelector(".road-count").textContent = `${Math.min(count, Math.max(0, now - first()))}/${count}`;
  for (const el of root.querySelectorAll(".road-turn")) el.hidden = !reachable(view + +el.dataset.turn);
}
/** 앞 지역을 다 깨야 다음 지역이 열린다 */
const reachable = v => v >= 0 && v < REGIONS.length && REGIONS[v].first <= road().at;
let backgrounds = [];
function drift() {
  const h = root.clientHeight;
  if (!h) return;
  const top = root.scrollTop, left = root.scrollHeight - h - top;
  const scale = root.querySelector(".road-map").offsetWidth / SIZE.w;
  const focus = (top + h * .56) / scale;
  // 전환 구간에서만 두 배경이 필요하다. 위에서부터 계산해 가려진 배경을 멈춘다.
  let covered = false;
  for (const { scene, mid, offset, layers } of backgrounds) {
    const opacity = covered ? 0 : Math.max(0, Math.min(1, .5 + (mid - focus) / 160));
    if (scene.style.opacity !== String(opacity)) {
      scene.style.opacity = opacity;
      scene.classList.toggle("resting", opacity === 0);
    }
    if (!opacity) continue;
    covered = opacity === 1;
    const distance = Math.max(0, left - offset * scale);
    for (const [el, by] of layers) {
      el.style.transform = `translate3d(0,${((by < 0 ? top : distance) * by).toFixed(1)}px,0)`;
    }
  }
}
/** 길에 선 이의 자리. 우두머리 차례면 그 앞에서 기다리고, 다 깼으면 다음 지역의 문이나 마지막 판에 선다 */
const spotOf = i => { const { spots: list, waits, gate } = layout(), n = i - first(); return waits[n] || list[Math.max(0, n)] || gate || list.at(-1); };
const look = (i, smooth) => root.scrollTo({ top: root.querySelector(".road-map").offsetHeight * spotOf(i)[1] / height() - root.clientHeight * (land() === "sea" ? .42 : .56), behavior: smooth ? "smooth" : "instant" });
const place = i => { root.querySelector(".road-hero").style.cssText = at(spotOf(i)); };
/** 깬 판에서 다음 판으로 뛰어간다 */
function hop(from, to) {
  const hero = root.querySelector(".road-hero"), map = root.querySelector(".road-map"), k = map.offsetWidth / SIZE.w, [x, y] = spotOf(from), [tx, ty] = spotOf(to), dx = (x - tx) * k, dy = (y - ty) * k;
  if (calm() || from === to) return;
  hero.animate([{ translate: `${dx}px ${dy}px`, scale: "1 1" }, { translate: `${dx}px ${dy}px`, scale: "1.12 .84", offset: .16, easing: "cubic-bezier(.3,.6,.5,1)" }, { translate: `${dx / 2}px ${Math.min(dy, 0) + Math.max(dy, 0) / 2 - 58 * k}px`, scale: ".94 1.08", offset: .55, easing: "cubic-bezier(.5,0,.75,.5)" }, { translate: "0 0", scale: "1 1", offset: .84 }, { translate: "0 0", scale: "1.14 .82", offset: .9 }, { translate: "0 0", scale: "1 1" }], { duration: 900, delay: 420, fill: "backwards" });
  const tile = root.querySelector(`.road-tile[data-i="${from}"]`);
  tile?.animate([{ scale: .82 }, { scale: 1.1 }, { scale: 1 }], { duration: 460, easing: "ease-out" });
  look(to, true);
}
const HEAD = `<header class="road-head"><button class="page-back" aria-label="홈으로"><i></i></button><div><button type="button" class="road-turn" data-turn="-1"></button><b></b><span class="road-count"></span><button type="button" class="road-turn" data-turn="1"></button></div></header><div class="road-region"></div>`;
/** 한 지역을 펼친다 */
function show(v) {
  if (v === view) return;
  view = v;
  root.dataset.land = land();
  root.querySelector(".road-head b").textContent = REGIONS[v].name;
  for (const el of root.querySelectorAll(".road-turn")) el.setAttribute("aria-label", REGIONS[v + +el.dataset.turn]?.name || "");
  const { spots: list, chests, gate, waits } = layout(), next = REGIONS[v + 1];
  const theme = n => STAGES[first() + n].land || land();
  const scenes = list.map((_, n) => {
    const key = theme(n);
    if (n && key === theme(n - 1)) return "";
    return `<div class="forest" data-land="${key}" ${n ? `data-start="${n}"` : ""}>${LAYERS[key].map(([name, by]) => `<i class="${by < 0 ? "top" : ""}" style="background-image:url(./assets/media/road/${name}.svg)"></i>`).join("")}${key === "sea" ? schoolsHTML() : ""}${firefliesHTML(land() === "desert" ? 8 : undefined)}</div>`;
  }).join("");
  const bosses = Object.keys(waits).map(n => {
    const i = first() + +n, boss = STAGES[i];
    return `<div class="road-boss" data-i="${i}" style="${at(list[n])}">${pictogramHTML("default", boss.foes[0])}<b class="road-flag">${boss.id}</b></div>`;
  }).join("");
  root.querySelector(".road-region").innerHTML = `<div class="road-scene" aria-hidden="true">${scenes}</div>
<div class="road-map" style="aspect-ratio:${SIZE.w}/${height()}">${groundSVG(land())}${islesHTML(land())}
${gate ? `<button type="button" class="road-gate" aria-label="${next.name}" style="${at(gate)}"><img src="${gateURL(land())}" alt="" draggable="false"></button>` : `<p class="road-soon">다음 지역 준비 중</p>`}
${list.map((p, n) => `<button type="button" class="road-tile" data-land="${theme(n)}" data-i="${first() + n}" style="${at(p)};--i:${n}"></button>`).reverse().join("")}
${bosses}${Object.entries(chests).map(([n, p]) => `<button type="button" class="road-chest" data-land="${theme(+n)}" data-i="${first() + +n}" aria-label="뽑기권 상자" style="${at(p)}"></button>`).join("")}<div class="road-hero"></div></div>`;
  backgrounds = [...root.querySelectorAll(".road-scene .forest")].reverse().map(scene => {
    const n = +scene.dataset.start;
    const mid = n ? (list[n - 1][1] + list[n][1]) / 2 : Infinity;
    const offset = n ? height() - SIZE.h : 0;
    const layers = [...scene.querySelectorAll("i")].map((el, i) => [el, LAYERS[scene.dataset.land][i][1]]);
    return { scene, mid, offset, layers };
  });
}
/** 지금 지역을 그리고, 길에 선 이를 i 번째 판에 세운다 */
function settle(i) {
  const now = road().at, stand = root.querySelector(".road-hero"), id = (savedTeams().last || []).find(owned) || strongest()[0], here = regionAt(now) === view || i > last();
  paint(now);
  stand.hidden = !here;
  stand.innerHTML = `<div>${pictogramHTML("default", id)}</div>${i === now && i <= last() && !STAGES[i].boss ? `<b class="road-flag">${STAGES[now].id}</b>` : ""}`;
  place(i);
  look(here ? i : view < regionAt(now) ? last() : first(), false);
  drift();
}
let diving = false;
/** 물결 한 장이 화면을 쓸고 지나가는 사이에 지역을 바꾼다. 바다로 갈 때는 차오르고 숲으로 갈 때는 빠진다 */
async function dive(v) {
  if (diving || v === view || !reachable(v)) return;
  diving = true;
  const change = () => { show(v); settle(road().at); }, down = v > view;
  if (calm()) change();
  else {
    const water = Object.assign(document.createElement("div"), { className: `road-dive ${["", "", "molten", "sandy"][Math.max(v, view)]}`.trim() }), [a, b] = down ? ["118%", "-118%"] : ["-118%", "118%"], move = (p, q, easing) => water.animate([{ transform: `translateY(${p})` }, { transform: `translateY(${q})` }], { duration: 520, easing, fill: "both" }).finished;
    root.append(water);
    await move(a, "0%", "cubic-bezier(.3,.1,.3,1)");
    change();
    await Promise.all([...root.querySelectorAll(".road-scene i")].map(el => { const image = new Image(); image.src = el.style.backgroundImage.slice(5, -2); return image.decode().catch(() => {}); }));   // 새 배경이 준비된 뒤에 물을 걷는다
    if (regionAt(road().at) === v) root.querySelector(".road-hero").animate([{ translate: "0 -60vh", opacity: 0 }, { translate: "0 -30vh", opacity: 1, offset: .35 }, { translate: "0 0" }], { duration: 1100, easing: "cubic-bezier(.2,.7,.3,1)", fill: "backwards" });
    await move("0%", b, "cubic-bezier(.6,0,.7,.4)");
    water.remove();
  }
  diving = false;
}
function tap(event) {
  const hit = event.target, now = road().at, stop = i => root.querySelector(`.road-tile[data-i="${i}"]`), chest = hit.closest(".road-chest"), gate = hit.closest(".road-gate");
  const boss = hit.closest(".road-boss");
  const tile = hit.closest(".road-tile") || (boss ? stop(boss.dataset.i) : hit.closest(".road-hero") && stop(now));   // 발판 위에 선 것을 눌러도 그 발판을 누른 것이다
  const no = el => el.animate([0, -5, 5, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), 260);   // 자리는 translate 로 잡혀 있으므로 그것을 덮지 않는다
  if (gate) reachable(view + 1) ? dive(view + 1) : no(gate);
  else if (chest) chest.classList.contains("ready") ? openChest(+chest.dataset.i, chest) : no(chest);
  else if (tile && +tile.dataset.i > now) { no(tile); if (STAGES[tile.dataset.i].boss) no(root.querySelector(`.road-boss[data-i="${tile.dataset.i}"]`)); }
  else if (tile) openStage(STAGES[tile.dataset.i]);
}
export function open(section) {
  root = section;
  road().reload();
  const now = road().at, from = road().stood, region = i => regionAt(Math.min(i, STAGES.length - 1)), moved = from !== now;
  if (!root.firstChild) {
    root.innerHTML = HEAD;
    new ResizeObserver(drift).observe(root);
    root.addEventListener("scroll", drift, { passive: true });
    root.querySelector(".page-back").onclick = () => go("home");
    for (const el of root.querySelectorAll(".road-turn")) el.onclick = () => dive(view + +el.dataset.turn);
    root.querySelector(".road-region").onclick = tap;
  }
  const crossing = moved && region(from) !== region(now);
  show(moved || view < 0 ? region(from) : view);   // 깬 판을 다시 하고 왔으면 보던 지역 그대로
  settle(crossing ? last() + 1 : now);
  if (!moved) return;
  road().stand(now);
  look(from, false);
  drift();
  requestAnimationFrame(() => hop(from, crossing ? last() + 1 : now));
  if (crossing) setTimeout(() => document.body.dataset.screen === "road" && dive(region(now)), calm() ? 0 : 1500);
}
