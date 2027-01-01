import { installQuests, syncQuests } from "./quests.js";
import { installMotion } from "./motion.js";
import { collection, ownsCard } from "../app/collection.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { state_ui_battle_state } from "./battle-state.js";
import { showCardTooltip } from "./cards.js";
import { state_ui_deck } from "./deck.js";
import { modeSceneHTML } from "./mode-scenes.js";
import { REGIONS, STAGES, landOf, regionAt, road } from "../app/road.js";
import { bannerSVG } from "./road-art.js";
import { state_ui_results } from "./results.js";
import { renderSetup, state_ui_setup } from "./setup.js";

/* 화면의 뼈대: 홈 · 모음 · 뽑기 · 퀘스트는 아래 탭으로 오가고, 덱 편성은 홈에서 리그전을 골라야 나온다.
   보스전과 온라인 대전은 홈 위에 창으로 뜬다. */
const TEAM_KEY = "megaleague.teams";
const byId = id => document.getElementById(id), cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);
let leave = null, visit = 0;

export function savedTeams() {
  try { return JSON.parse(localStorage.getItem(TEAM_KEY)) || {}; } catch { return {}; }
}
/** 마지막으로 쓴 덱. 다음 편성 때 그대로 채워지고, 첫 카드가 길 위에 선다. */
export function rememberTeam(deck, league = null) {
  const ids = (deck || []).filter(id => cardOf(id) && ownsCard(cardOf(id)));
  if (!ids.length) return;
  const teams = { ...savedTeams(), last: ids, ...(league ? { [league]: [...deck] } : {}) };
  try { localStorage.setItem(TEAM_KEY, JSON.stringify(teams)); } catch { /* 저장이 막히면 이번 판만 쓰고 잊는다 */ }
}
/** 지금 화면이 놓인 장소. 탭·지갑·판의 색과 땅이 여기서 나온다(lands.css). 전투는 상대에 따라 다르다. */
export const setLand = land => { document.body.dataset.land = land; };
/** 모드에서 연 창은 닫거나 다른 화면으로 갈 때까지 그 모드의 땅이다. 이름은 모드 그림과 같다. */
export const setModalLand = scene => { byId("modal").dataset.land = scene; };
const LANDS = { home: "meadow", road: "meadow", collect: "meadow", draw: "shore", quests: "meadow", setup: "turf", game: "arena" };
/** 서 있는 캐릭터는 짧게 눌러도 정보가 열린다 */
export function bindStands(root) {
  for (const el of root.querySelectorAll(".stand")) {
    el.onclick = () => showCardTooltip(el, true);
    el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.onclick(); } };
  }
}
export function syncWallet() {
  syncQuests();
  byId("ticketCount").textContent = collection().tickets;
  byId("shardCount").textContent = collection().shards;
  byId("tabs").children[1].classList.toggle("has-new", collection().arrivals.length > 0 || collection().usable);
}
function renderHome() {
  road().reload();
  const at = Math.min(road().at, STAGES.length - 1), art = byId("roadBanner");
  byId("roadNext").textContent = STAGES[at].id;
  const region = REGIONS[regionAt(at)];
  art.dataset.land = landOf(STAGES[at].id);
  if (art.clientHeight) art.innerHTML = bannerSVG(at - region.first, art.clientWidth / art.clientHeight, region.key, n => road().opened(STAGES[region.first + n].id));
}
/* 모음과 뽑기는 나눠 받는다. 받아 둔 뒤에는 화면이 바뀌는 그 자리에서 채워 빈 장면이 끼지 않는다. */
const SCREENS = { collect: () => import("./collect.js"), draw: () => import("./draw.js"), road: () => import("./road.js") }, ready = {};
const load = async id => ready[id] ||= await SCREENS[id]();
/** 화면이 바뀔 때마다 한 번. 화면을 켜고 끄는 일은 NavigationApplication 이 한다. 이미 있는 화면으로는 다시 들어가지 않는다. */
export async function enterScreen(id) {
  delete byId("modal").dataset.land;
  if (document.body.dataset.screen === id) return;
  document.body.dataset.screen = id;
  const now = ++visit;
  if (LANDS[id]) setLand(LANDS[id]);
  for (const tab of byId("tabs").children) tab.setAttribute("aria-current", String(tab.dataset.nav === id));
  leave?.();
  leave = null;
  if (id !== "setup") state_ui_deck.stageBan = [];
  if (id === "game") return;
  collection().reload();
  syncWallet();
  if (id === "home") renderHome();
  if (SCREENS[id]) {
    const module = ready[id] || await load(id);
    if (now === visit) leave = module.open(byId(id));
  }
}
/** 편성 화면은 리그전과 스테이지가 함께 쓴다. 스테이지에서는 리그와 전투 설정이 정해져 있으므로 감춘다. */
export function setupFor(stage) {
  const setup = byId("setup");
  setup.dataset.stage = stage?.id || "";
  state_ui_deck.stageBan = stage?.ban || [];
  byId("setupTitle").textContent = stage ? `${stage.id} 덱 편성` : "리그전";
  setup.querySelector(".page-back").dataset.nav = stage ? "road" : "home";
}
export const go = id => state_ui_results.NavigationApplication.request(id);

function openLeague() {
  setupFor(null);
  if (!state_ui_battle_state.selected.length) fillSavedDeck();
  renderSetup(false);   // 그사이 뽑은 캐릭터가 보이도록 열 때마다 다시 그린다
  go("setup");
}
/** 리그마다 마지막 덱을 기억해, 규칙과 보유 상태에 아직 맞으면 채워 둔다. */
export function fillSavedDeck(key = state_ui_deck.leagueSelection) {
  const mode = state_ui_deck.leagueSelection, deck = savedTeams()[key], rules = state_ui_deck.LeagueFormatOwner;
  if (!deck?.every(id => cardOf(id) && ownsCard(cardOf(id))) || !rules.completeValid(deck, mode, state_ui_deck.comprehensiveComposition, null, "P")) return;
  for (const c of deck.map(cardOf)) if (c.formGroup) state_ui_setup.DeckDraftApplication.changeForm(c.formGroup, c.id);
  state_ui_setup.DeckDraftApplication.commit(deck, null);
}
/** 전투 결과에 붙는 뽑기권. 같은 판은 한 번만 준다. */
export function rewardHTML(game, won, side = "P") {
  const n = collection().reward(game, won, side);
  return n ? `<div class="reward" aria-label="뽑기권 ${n}장 획득"><span class="ticket"><i></i><b>+${n}</b></span></div>` : "";
}
export function showTicketReward(el, tickets) {
  const stars = Math.min(5, tickets);
  const wallet = document.querySelector("#wallet .ticket"), from = el.getBoundingClientRect(), to = wallet.getBoundingClientRect(), x = from.left + from.width / 2, y = from.top + from.height / 2;
  const got = Object.assign(document.createElement("b"), { className: "chest-got", textContent: `+${tickets}` });
  got.style.cssText = `left:${x}px;top:${y - 30}px`;
  document.body.append(got);
  got.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1, offset: .2 }, { opacity: 1, scale: 1, offset: .8 }, { opacity: 0, translate: "0 -14px" }], { duration: 1500, easing: "ease-out", fill: "both" }).finished.then(() => got.remove());
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return syncWallet();
  for (let n = 0; n < stars; n++) {
    const star = Object.assign(document.createElement("i"), { className: "chest-star" }), dx = to.left + 16 - x, dy = to.top + 14 - y, side = n - (stars - 1) / 2;
    star.style.cssText = `left:${x}px;top:${y}px`;
    document.body.append(star);
    star.animate([{ translate: "-50% -50%", scale: .3 }, { translate: `calc(-50% + ${side * 30}px) calc(-50% - ${70 - Math.abs(side) * 9}px)`, scale: 1.2, offset: .4, easing: "cubic-bezier(.5,0,.8,.4)" }, { translate: `calc(-50% + ${dx}px) calc(-50% + ${dy}px)`, scale: .7 }], { duration: 820, delay: n * 80, easing: "cubic-bezier(.2,.9,.3,1)", fill: "both" })
      .finished.then(() => { star.remove(); if (n === stars - 1) { syncWallet(); wallet.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], 260); } });
  }
}
export function initializeHome() {
  installQuests(syncWallet, showTicketReward);
  for (const art of document.querySelectorAll("[data-scene]")) art.innerHTML = modeSceneHTML(art.dataset.scene);
  new ResizeObserver(renderHome).observe(byId("roadBanner"));   // 화면을 돌리면 그림을 새 자리에 맞춘다
  byId("leagueBtn").onclick = openLeague;
  byId("roadBtn").onclick = () => go("road");
  byId("wallet").querySelector(".ticket").onclick = () => go("draw");
  /* 아직 없는 캐릭터의 타일은 어느 편성 창에서든 모음으로 데려간다. 창마다 따로 막지 않는다. */
  const toCollect = event => {
    const tile = event.target.closest?.(".char-tile.unowned");
    if (!tile || tile.closest("#collect,#draw") || event.target.closest(".form-toggle") || (event.type === "keydown" && event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (tile.closest("#setup")) {
      sessionStorage.setItem("megaleague.wanted", tile.dataset.cardId);
      go("collect");
    } else showCardTooltip(tile, true);   // 방에 들어와 있을 때는 자리를 뜨지 않고 정보만 연다
  };
  document.addEventListener("click", toCollect, true);
  document.addEventListener("keydown", toCollect, true);
  installMotion();
  go("home");
  for (const id in SCREENS) load(id).catch(() => {});   // 시작 화면을 보는 동안 미리 받는다
}
