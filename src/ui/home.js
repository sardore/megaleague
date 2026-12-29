import { installMotion } from "./motion.js";
import { collection } from "../app/collection.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { SCENERY_BY_GRADE, mountScenery } from "../presentation/scenery.js";
import { state_ui_battle_state } from "./battle-state.js";
import { gradeTierClass, pictogramHTML, showCardTooltip } from "./cards.js";
import { state_ui_deck } from "./deck.js";
import { modeSceneHTML } from "./mode-scenes.js";
import { STAGES, road } from "../app/road.js";
import { bannerSVG } from "./road-art.js";
import { state_ui_results } from "./results.js";
import { renderSetup, state_ui_setup } from "./setup.js";

/* 화면의 뼈대: 홈 · 모음 · 뽑기는 아래 탭으로 오가고, 덱 편성은 홈에서 리그전을 골라야 나온다.
   보스전과 온라인 대전은 홈 위에 창으로 뜬다. */
const TEAM_KEY = "megaleague.teams", FIRST_TEAM = ["wayli", "sweetna", "angel", "master"];
const byId = id => document.getElementById(id), cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);
let leave = null, visit = 0;

export function savedTeams() {
  try { return JSON.parse(localStorage.getItem(TEAM_KEY)) || {}; } catch { return {}; }
}
/** 마지막으로 쓴 덱. 홈에 서 있고, 다음 편성 때 그대로 채워진다. */
export function rememberTeam(deck, league = null) {
  const ids = (deck || []).filter(id => cardOf(id) && collection().owns(cardOf(id).formGroup || id));
  if (!ids.length) return;
  const teams = { ...savedTeams(), last: ids, ...(league ? { [league]: [...deck] } : {}) };
  try { localStorage.setItem(TEAM_KEY, JSON.stringify(teams)); } catch { /* 저장이 막히면 기본 팀이 선다 */ }
}
/** 지금 화면이 놓인 장소. 탭·지갑·판의 색과 땅이 여기서 나온다(lands.css). 전투는 상대에 따라 다르다. */
export const setLand = land => { document.body.dataset.land = land; };
/** 모드에서 연 창은 닫거나 다른 화면으로 갈 때까지 그 모드의 땅이다. 이름은 모드 그림과 같다. */
export const setModalLand = scene => { byId("modal").dataset.land = scene; };
const LANDS = { road: "meadow", draw: "shore", setup: "turf", game: "arena" };   // 홈은 팀을, 모음은 지금 보이는 땅을 따른다
const homeTeam = () => (savedTeams().last || FIRST_TEAM).filter(cardOf).slice(0, 4);

export const standHTML = (c, extra = "") => `<div class="stand ${gradeTierClass(c)}" ${extra} data-info-card="stand" data-card-id="${c.id}" role="button" tabindex="0" aria-label="${c.name} 정보">${pictogramHTML("default", c.id)}</div>`;
/** 서 있는 캐릭터는 짧게 눌러도 정보가 열린다 */
export function bindStands(root) {
  for (const el of root.querySelectorAll(".stand")) {
    el.onclick = () => showCardTooltip(el, true);
    el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.onclick(); } };
  }
}
export function syncWallet() {
  byId("ticketCount").textContent = collection().tickets;
  byId("shardCount").textContent = collection().shards;
}
function renderHome() {
  const team = homeTeam(), best = team.map(cardOf).sort((a, b) => parseFloat(b.grade) - parseFloat(a.grade))[0], tier = gradeTierClass(best), view = byId("homeView");
  const scenery = SCENERY_BY_GRADE[tier] || "meadow";
  setLand(scenery);
  if (view.dataset.scenery !== scenery) {
    view.dataset.scenery = scenery;
    byId("home").className = `screen info-scene ${tier}${byId("home").classList.contains("active") ? " active" : ""}`;
    mountScenery(view);
  }
  road().reload();
  const at = road().at, next = STAGES[Math.min(at, STAGES.length - 1)], short = s => s ? s.id.split("-")[1] : "";
  byId("roadNext").textContent = at ? next.id : "1-1";
  byId("roadBanner").innerHTML = bannerSVG({ now: short(next), after: short(STAGES[at + 1]) });
  const root = byId("homeTeam"), key = team.join();
  if (root.dataset.team === key) return;
  root.dataset.team = key;
  root.innerHTML = team.map((id, i) => standHTML(cardOf(id), `style="--i:${i}"`)).join("");
  bindStands(root);
  root.classList.add("arriving");   // 새로 짠 팀이 처음 설 때만 뛰어 들어온다. 화면을 오갈 때마다 되풀이하지 않는다
  return () => root.classList.remove("arriving");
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
  if (id === "game") return;
  collection().reload();
  syncWallet();
  if (id === "home") leave = renderHome();
  if (SCREENS[id]) {
    const module = ready[id] || await load(id);
    if (now === visit) leave = module.open(byId(id));
  }
}
/** 편성 화면은 리그전과 스테이지가 함께 쓴다. 스테이지에서는 리그와 전투 설정이 정해져 있으므로 감춘다. */
export function setupFor(stage) {
  const setup = byId("setup");
  setup.dataset.stage = stage?.id || "";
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
export function fillSavedDeck() {
  const mode = state_ui_deck.leagueSelection, deck = savedTeams()[mode], rules = state_ui_deck.LeagueFormatOwner;
  if (!deck?.every(id => cardOf(id) && collection().owns(cardOf(id).formGroup || id)) || !rules.completeValid(deck, mode, state_ui_deck.comprehensiveComposition, null, "P")) return;
  for (const c of deck.map(cardOf)) if (c.formGroup) state_ui_setup.DeckDraftApplication.changeForm(c.formGroup, c.id);
  state_ui_setup.DeckDraftApplication.commit(deck, null);
}
/** 전투 결과에 붙는 뽑기권. 같은 판은 한 번만 준다. */
export function rewardHTML(game, won) {
  const n = collection().reward(game, won);
  return n ? `<div class="reward" aria-label="뽑기권 ${n}장 획득"><span class="ticket"><i></i><b>+${n}</b></span></div>` : "";
}
export function initializeHome() {
  for (const art of document.querySelectorAll("[data-scene]")) art.innerHTML = modeSceneHTML(art.dataset.scene);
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
