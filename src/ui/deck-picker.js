import { state_catalog_cards } from "../catalog/cards.js";
import { state_engine_entities } from "../engine/entities.js";
import { state_ui_battle_state } from "./battle-state.js";
import { nextLeagueFormId, state_ui_deck } from "./deck.js";
import { syncPortalTile } from "./invaders.js";
import { characterTileClass, characterTileInner, syncTileGrid, tileKeyAttr } from "./tiles.js";

/* 덱을 고르는 격자. 리그전 편성 · 온라인 방 · 보스/좀비굴 편성이 모두 이것으로 그리고 누른다.
   화면마다 다른 것은 rules(어떤 덱을 어떤 규칙으로 고치는가)뿐이다. */
const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);

/** 리그 규칙을 따르는 덱(리그전 · 온라인 방) */
export function leagueDeckRules({ mode, composition, team = "P" }) {
  const rules = state_ui_deck.LeagueFormatOwner, deck = state_ui_battle_state.selected, plusStar = state_ui_deck.plusStarSelection;
  return {
    team,
    deck,
    plusStar,
    ids: rules.setupPool(mode, composition, deck, plusStar, team),
    capacity: rules.deckSize(mode),
    blocked: id => !rules.admit(deck, id, mode, composition, plusStar, team).ok,
    nextForm: c => nextLeagueFormId(c.formGroup, c.id, deck, mode, composition, plusStar, team),
    validate: (proposal, choice) => rules.partialValid(proposal, mode, composition, choice, team)
  };
}
function tileHTML(id, { deck, plusStar, team, surface, blocked, nextForm }) {
  const c = cardOf(id);
  if (!c) return "";
  const slotIndex = deck.indexOf(id), chosen = slotIndex >= 0, closed = !chosen && blocked(id);
  const view = state_catalog_cards.EffectiveCardPresentationOwner.resolve(c, null, { deck, plusStarChoice: plusStar, team, slotIndex, surface });
  const next = c.formGroup ? nextForm(c) : null;
  const form = next && next !== id ? `<button type="button" class="form-toggle" data-form-toggle="${c.formGroup}" title="${c.name} → ${cardOf(next)?.name || c.name}">⇄</button>` : "";
  const plus = state_catalog_cards.PLUS_STAR_ELIGIBLE.has(id) ? `<button type="button" class="plusstar-toggle${view.plusStar ? " active" : ""}" data-action="toggle-plusstar" data-plusstar-card="${id}" aria-pressed="${view.plusStar}">★</button>` : "";
  return `<div class="card deck-tile ${characterTileClass(c, view, view.visualModifiers.glowClass, chosen ? "selected" : "", closed ? "league-slot-blocked" : "")}"${tileKeyAttr(c)} role="button" tabindex="0" aria-pressed="${chosen}" aria-disabled="${closed}" data-info-card="setup" data-info-surface="${surface}" data-info-team="P" data-info-slot-index="${slotIndex}" data-card-id="${id}">${characterTileInner(c, view, { slotIndex, toggles: form + plus })}</div>`;
}
/**
 * rules: leagueDeckRules 가 주는 것과 같은 꼴
 * surface: 정보창이 어느 덱인지 아는 이름 · scope: 플러스스타 연출을 구분하는 이름
 * toggle(id) · changeForm(group, next) · commit(deck, plusStar): 덱을 고친다. toggle 과 changeForm 은 실패하면 false
 * changed(): 덱이 바뀐 뒤 · portal: 초차원 포탈 칸 { buttonId, selectedId, onOpen }, 없으면 칸을 두지 않는다
 */
export function renderDeckPicker(grid, { rules, surface, scope, toggle, changeForm, commit, changed, feedback, portal }) {
  if (!grid) return;
  const { deck, plusStar, team, capacity, validate, nextForm } = rules, owner = state_engine_entities, context = { surface, scope, team };
  syncTileGrid(grid, rules.ids.map(id => tileHTML(id, { ...rules, surface })).join(""));
  const press = event => {
    const button = event.target.closest("button"), tile = event.target.closest(".deck-tile");
    if (!tile || button?.matches(".plusstar-toggle")) return;
    if (button?.matches(".form-toggle")) {
      const next = nextForm(cardOf(tile.dataset.cardId));
      if (next && next !== tile.dataset.cardId && changeForm(button.dataset.formToggle, next) !== false) changed();
    } else if (tile.getAttribute("aria-disabled") !== "true" && toggle(tile.dataset.cardId) !== false) changed();
  };
  grid.onclick = press;
  grid.onkeydown = event => {
    if ((event.key !== "Enter" && event.key !== " ") || !event.target.matches(".deck-tile")) return;
    event.preventDefault();
    press(event);
  };
  owner.PlusStarBannerPresentationOwner.bind(grid, button => {
    if (owner.PlusStarInteractionOwner.apply({ ...context, deck, currentChoice: plusStar, cardId: button.dataset.plusstarCard, capacity, validate, commit, feedback }).ok) changed();
  });
  owner.PlusStarBannerPresentationOwner.sync(grid, context, deck, plusStar);
  syncPortalTile(grid, portal && { ...portal, slotIndex: deck.indexOf(portal.selectedId) });
}
