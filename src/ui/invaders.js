import { ownsCard } from "../app/collection.js";
import { TimerManager } from "../runtime/timers.js";
// Owned mutable state. Imported by the subsystem and its explicit consumers.
import { state_catalog_cards } from "../catalog/cards.js";
import { systems } from "../runtime/systems.js";
import { costPipsHTML, state_ui_battle_state } from "./battle-state.js";
import { pictogramHTML } from "./cards.js";
import { renderSetup, state_ui_setup } from "./setup.js";
import { characterTileClass, characterTileInner, morphTile, syncTileGrid, tileStarsHTML } from "./tiles.js";
/* 포탈은 다른 선택 타일과 같은 정사각형 타일이다. 비어 있으면 포탈 문양, 침략자를 고르면 그 캐릭터가 같은 칸에 나타난다. */
function tileElement({
  buttonId,
  selectedId = null,
  slotIndex = -1,
  onOpen
}) {
  const card = selectedId ? state_catalog_cards.CARDS.find(c => c.id === selectedId) : null;
  const tile = document.createElement("div");
  tile.id = buttonId;
  tile.setAttribute("role", "button");
  tile.tabIndex = 0;
  tile.dataset.portalTile = "1";
  tile.dataset.tileKey = "__portal";
  tile.dataset.invader = card ? card.id : "";
  tile.dataset.cardId = card ? card.id : "";
  tile.title = card ? `초차원 포탈 · ${card.name}` : "초차원 포탈";
  tile.className = card ? characterTileClass(card, null, "portal-tile", "selected") : "char-tile portal-tile portal-empty";
  tile.innerHTML = card ? characterTileInner(card, null, {
    slotIndex
  }) : `<i class="tile-gold" aria-hidden="true"></i><div class="tile-art"><i class="portal-glyph"></i></div><span class="tile-stars"></span><i class="tile-order"></i><div class="tile-corner"></div><b class="tile-name">초차원 포탈</b>`;
  tile.onclick = onOpen || null;
  tile.onkeydown = event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      tile.onclick?.(event);
    }
  };
  return tile;
}
/** 격자 맨 앞의 초차원 포탈 칸. options 가 없으면 칸을 치운다 */
export function syncPortalTile(grid, options) {
  const old = grid.querySelector(":scope > [data-portal-tile]");
  if (!options) return old?.remove();
  const tile = tileElement(options);
  if (old) morphTile(old, tile);
  if (grid.firstElementChild !== old || !old) grid.prepend(old || tile);
}
function renderSelector({
  index = 0,
  selectedId = null,
  onIndex,
  onApply,
  onClear,
  onCancel,
  emptyButtonLabel = "대기실로 돌아가기"
}) {
  const list = invaderCards();
  const root = document.getElementById("modalContent");
  if (!root) return 0;
  if (!list.length) {
    root.innerHTML = `<div class="invader-selector"><div class="invader-selector-head"><h2>초차원 포탈</h2></div><p>현재 선택 가능한 침략자가 없습니다.</p><button id="invaderPortalEmptyBack">${emptyButtonLabel}</button></div>`;
    document.getElementById("invaderPortalEmptyBack").onclick = onCancel;
    return 0;
  }
  const normalized = (Number(index) % list.length + list.length) % list.length;
  const card = list[normalized];
  const chosen = String(selectedId || "") === card.id;
  const detailHTML = `<div class="invader-preview${chosen ? " portal-invader-selected" : ""}" data-card-id="${card.id}"><div class="invader-stage"><i class="portal-ring r1"></i><i class="portal-ring r2"></i><i class="portal-ring r3"></i><i class="portal-core"></i><div class="invader-art">${pictogramHTML("default", card.id)}</div></div><div class="invader-name"><h3>${card.name}</h3>${tileStarsHTML(card.grade)}<div class="invader-tag">${card.faction || "초차원의 침략자"}</div></div><div class="invader-preview-grid"><span><i>HP</i><b>${card.maxHp}</b></span><span><i>최대E</i><b>${card.maxEnergy}</b></span></div><section class="invader-sec"><h4>특성</h4><p>${card.trait || "없음"}</p></section><section class="invader-sec"><h4>기술</h4>${invaderSkillSummary(card)}</section></div>`;
  const actionsHTML = `<button id="invaderPortalApply" class="primary" type="button" ${ownsCard(card) ? "" : "disabled"}>${chosen ? "선택 유지" : "적용"}</button><button id="invaderPortalClear" type="button" ${selectedId ? "" : "disabled"}>선택 해제</button><button id="invaderPortalCancel" type="button">취소</button>`;
  const tiles = list.map((c, k) => {
    const tile = document.createElement("div");
    const applied = String(selectedId || "") === c.id;
    tile.className = characterTileClass(c, null, "invader-pick", applied ? "selected" : "", k === normalized ? "focused" : "");
    tile.dataset.tileKey = c.id;
    tile.dataset.cardId = c.id;
    tile.setAttribute("role", "button");
    tile.tabIndex = 0;
    tile.innerHTML = characterTileInner(c, null);
    tile.onclick = () => onIndex(k);
    tile.onkeydown = event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onIndex(k);
      }
    };
    return tile;
  });
  let shell = root.querySelector(".invader-selector:has(.invader-detail)");
  if (shell) {
    /* 같은 선택창이 열려 있으면 타일은 그대로 두고 상세·강조만 바꾼다. */
    syncTileGrid(shell.querySelector(".deck-grid"), tiles);
    shell.querySelector(".invader-detail").innerHTML = detailHTML;
    shell.querySelector(".invader-selector-actions").innerHTML = actionsHTML;
  } else {
    root.innerHTML = `<div class="invader-selector"><div class="invader-selector-head"><h2>초차원 포탈</h2><span class="invader-tag">침략자 ${list.length}명</span></div><div class="deck-grid"></div><div class="invader-detail">${detailHTML}</div><div class="invader-selector-actions">${actionsHTML}</div></div>`;
    shell = root.querySelector(".invader-selector");
    shell.querySelector(".deck-grid").replaceChildren(...tiles);
  }
  document.getElementById("invaderPortalApply").onclick = () => onApply(card.id, normalized);
  document.getElementById("invaderPortalClear").onclick = onClear;
  document.getElementById("invaderPortalCancel").onclick = onCancel;
  return normalized;
}
export function initializeUiInvaders() {
  (function startGenociderSeasonIntro() {
    const intro = document.getElementById("genociderSeasonIntro");
    if (!intro) return;
    if (systems.__genociderSeasonIntroPlayed) {
      intro.remove();
      return;
    }
    systems.__genociderSeasonIntroPlayed = true;
    TimerManager.requestAnimationFrame(() => TimerManager.requestAnimationFrame(() => intro.classList.add("intro-running")));
    const normalTimer = TimerManager.setTimeout(finishGenociderSeasonIntro, 5900);
    const safetyTimer = TimerManager.setTimeout(finishGenociderSeasonIntro, 8200);
    intro.addEventListener("transitionend", () => {
      if (intro.dataset.finished === "1") {
        TimerManager.clear(normalTimer);
        TimerManager.clear(safetyTimer);
      }
    }, {
      once: true
    });
  })();
  if (state_ui_battle_state.$("#setup")?.classList.contains("active")) renderSetup(false);
}
export function isInvaderCardId(id) {
  const c = state_catalog_cards.CARDS.find(x => x.id === id);
  return !!c?.tags?.includes("transdimensional-invader");
}
export function invaderCards() {
  return state_catalog_cards.CARDS.filter(c => c?.tags?.includes("transdimensional-invader"));
}
export function sanitizeSelectedInvaders() {
  return state_ui_setup.DeckDraftApplication.sanitizeInvaders();
}
export function currentSelectedInvader() {
  return state_ui_battle_state.selected.find(isInvaderCardId) || null;
}
function invaderSkillSummary(c) {
  return (c?.skills || []).map(s => `<div class="invader-skill-row"><b>${s.name}</b> ${costPipsHTML(s.cost)}<div class="tiny">${s.desc || ""}</div></div>`).join("");
}
/**
 * 침략자를 고르는 창. 리그전 편성 · 온라인 방 · 보스 편성이 같은 것을 쓴다.
 * members(): 지금 덱 · apply(id): { applied, needsReplacement } · replaceAt(i, id): 실패하면 false · clear()
 * done(): 덱을 고친 뒤 · back(): 고치지 않고 나갈 때
 */
export function openInvaderPortal({ members, apply, replaceAt, clear, done, back, backLabel = "대기실로 돌아가기" }) {
  const nameOf = id => state_catalog_cards.CARDS.find(c => c.id === id)?.name || id, selected = () => members().find(isInvaderCardId) || null;
  let index = Math.max(0, invaderCards().findIndex(c => c.id === selected()));
  const askReplace = id => {
    const root = document.getElementById("modalContent");
    root.innerHTML = `<div class="invader-selector"><h2>${nameOf(id)} 적용</h2><p>덱이 가득 찼습니다. 교체할 캐릭터를 선택하세요.</p><div class="invader-replace-list">${members().map((member, i) => `<button type="button" data-invader-replace="${i}">${nameOf(member)} 교체</button>`).join("")}</div><div class="invader-selector-actions"><button id="invaderPortalCancel" type="button">취소</button></div></div>`;
    root.querySelectorAll("[data-invader-replace]").forEach(button => button.onclick = () => {
      if (replaceAt(Number(button.dataset.invaderReplace), id) !== false) done();
    });
    document.getElementById("invaderPortalCancel").onclick = show;
  };
  const show = () => {
    index = renderSelector({
      index,
      selectedId: selected(),
      onIndex: next => {
        index = next;
        show();
      },
      onApply: id => {
        const result = apply(id);
        if (result?.applied) done();
        else if (result?.needsReplacement) askReplace(id);
      },
      onClear: () => {
        clear();
        done();
      },
      onCancel: back,
      emptyButtonLabel: backLabel
    });
  };
  show();
  document.getElementById("modal").classList.add("open");
}
export function createGenoSiphonParticles(host, power = 1, extraClass = "") {
  if (!host) return null;
  const wrap = document.createElement("div");
  wrap.className = extraClass || "geno-devour-absorb";
  wrap.style.setProperty("--geno-power", String(Math.max(0, Number(power) || 0)));
  const count = Math.max(7, 8 + Math.round((Number(power) || 0) * 5));
  for (let i = 0; i < count; i++) {
    const p = document.createElement("i");
    p.className = "geno-siphon-particle";
    p.style.setProperty("--p-angle", `${Math.round(360 / count * i + i % 3 * 9)}deg`);
    p.style.setProperty("--p-distance", `${34 + i % 4 * 9 + (Number(power) || 0) * 8}px`);
    p.style.setProperty("--p-delay", `${i % 5 * .025}s`);
    p.style.setProperty("--p-time", `${.48 + i % 4 * .055}s`);
    p.style.setProperty("--p-size", `${5 + i % 3 * 2}px`);
    wrap.appendChild(p);
  }
  host.appendChild(wrap);
  return wrap;
}
export function finishGenociderSeasonIntro() {
  const intro = document.getElementById("genociderSeasonIntro");
  if (!intro || intro.dataset.finished === "1") return;
  intro.dataset.finished = "1";
  intro.classList.add("intro-ending");
  TimerManager.setTimeout(() => intro.remove(), 1020);
}
