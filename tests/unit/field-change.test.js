import test from "node:test";
import assert from "node:assert/strict";
import { initializeCatalogCards } from "../../src/catalog/cards.js";
import { initializeEngineEntities, makeUnit, card } from "../../src/engine/entities.js";
import { initializeEngineCombat, combatStats, healingPlan } from "../../src/engine/combat.js";
import { initializeEngineEffects, effectApply } from "../../src/engine/effects.js";
import { transformedSkillReq } from "../../src/engine/energy.js";
import { initializeFeaturesElixian, totalHpProtection } from "../../src/features/elixian.js";
import { initializeFeaturesTimeora } from "../../src/features/timeora.js";
import { state_ui_deck } from "../../src/ui/deck.js";
import { initializeUiBattleState, state_ui_battle_state as ui } from "../../src/ui/battle-state.js";
import { initializeUiActionPanel, renderBaseActions } from "../../src/ui/action-panel.js";
import { unitHTML } from "../../src/ui/cards.js";

initializeCatalogCards();
initializeEngineEntities();
initializeEngineCombat();
initializeEngineEffects();
initializeFeaturesElixian();
initializeUiActionPanel();
globalThis.document = { addEventListener() {} };
initializeFeaturesTimeora();
delete globalThis.document;
initializeUiBattleState();

function duel() {
  const grange = makeUnit("grange", "p1"), elixian = makeUnit("elixian", "a1");
  const team = u => ({ field: [u], bench: [], graveyard: [] });
  const g = { league: "duel", mode: "online", teams: { P: team(grange), A: team(elixian) }, logs: [], stats: {} };
  return { g, grange, elixian };
}

test("그랜드 → 아로마 → 그랜드 전환 시 코스트, 방어, 회복만 교체하고 지급한 보호막은 유지", () => {
  const { g, grange, elixian } = duel();
  const cast = (side, unit, id) => {
    const skill = card(unit).skills.find(s => s.id === id);
    effectApply(g, unit, elixian, skill.effects[0], skill, {team: side, sim: true});
  };
  cast("P", grange, "grandField");
  assert.equal(transformedSkillReq(g, "P", grange, "WBWB").text, "****");
  assert.equal(transformedSkillReq(g, "A", elixian, "*").text, "WorB");
  cast("A", elixian, "aromaField");
  assert.equal(transformedSkillReq(g, "P", grange, "WBWB").text, "WBWB");
  assert.equal(transformedSkillReq(g, "A", elixian, "*").text, "*");
  assert.equal(combatStats(g, grange).defense, -10);
  assert.equal(healingPlan(g, grange, 20).adjusted, 10);
  assert.equal(healingPlan(g, elixian, 20).adjusted, 30);
  assert.equal(totalHpProtection(grange), 120);
  cast("P", grange, "grandField");
  assert.equal(combatStats(g, grange).defense, 0);
  assert.equal(healingPlan(g, elixian, 20).adjusted, 20);
  assert.equal(transformedSkillReq(g, "P", grange, "WBWB").text, "****");
});

test("행동 패널만 다시 그려도 접속자 기준으로 현재 필드를 표시", () => {
  const { g, grange } = duel();
  const nodes = {};
  ui.$ = key => nodes[key] ??= {};
  ui.game = g;
  state_ui_deck.onlineSide = "A";
  const hint = () => {
    renderBaseActions({ actor: grange, actorTeam: "P", actorSlot: 0,
      projection: { ownsCurrentActor: false, canAct: false, actions: [{ type: "gather" }] } });
    return nodes["#actionHint"].textContent;
  };
  g.fieldEffect = {type: "aroma", team: "A"};
  assert.match(hint(), /아로마필드.*내 진영/);
  state_ui_deck.onlineSide = "P";
  assert.match(hint(), /아로마필드.*상대 진영/);
  g.fieldEffect = {type: "grand", team: "A"};
  assert.match(hint(), /그랜드필드.*상대 진영/);
  g.fieldEffect = null;
  assert.equal(hint(), "");
});

test("싱글 리그 전장 카드도 그랜드필드 해제 전후의 코스트를 표시", () => {
  const { g, grange, elixian } = duel();
  ui.game = g;
  g.fieldEffect = {type: "grand", team: "P"};
  assert.match(unitHTML(elixian, "A", 0), /아로마필드<\/b><span class="cost" aria-label="코스트 WorB"/);
  assert.match(unitHTML(grange, "P", 0), /코스트 \*\*\*\*/);
  g.fieldEffect = {type: "aroma", team: "A"};
  assert.match(unitHTML(grange, "P", 0), /코스트 WBWB/);
  assert.match(unitHTML(elixian, "A", 0), /아로마필드<\/b><span class="cost" aria-label="코스트 \*"/);
});
