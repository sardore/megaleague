import test from "node:test";
import assert from "node:assert/strict";
import { initializeCatalogCards } from "../../src/catalog/cards.js";
import { initializeEngineEntities, newGame } from "../../src/engine/entities.js";
import { initializeEngineCombat } from "../../src/engine/combat.js";
import { initializeEngineEffects } from "../../src/engine/effects.js";
import { initializeEngineEnergy } from "../../src/engine/energy.js";
import { initializeEngineActions, legalActions, prepareCurrentTurn } from "../../src/engine/actions.js";
import { runCanonicalBattleAction } from "../../src/engine/execution.js";
import { initializeEngineEnergyNormalization } from "../../src/engine/energy-normalization.js";
import { initializeFeaturesSpectators } from "../../src/features/spectators.js";
import { initializeUiEnergyOverflow } from "../../src/ui/energy-overflow.js";
import { initializeUiDeck } from "../../src/ui/deck.js";
import { state_ui_battle_state as ui } from "../../src/ui/battle-state.js";
import { renderBaseActions } from "../../src/ui/action-panel.js";

globalThis.document = { readyState: "loading", addEventListener() {}, querySelector: () => null,
  createElement: () => ({ dataset: {}, style: { setProperty() {} }, setAttribute() {} }) };
const nodes = {};
ui.$ = key => nodes[key] ??= {};
ui.$$ = () => [];
initializeCatalogCards();
initializeEngineEntities();
initializeEngineEnergy();
initializeEngineCombat();
initializeEngineEffects();
initializeEngineActions();
initializeUiDeck();
initializeFeaturesSpectators();
initializeUiEnergyOverflow();
initializeEngineEnergyNormalization();

function duel(id = "grange") {
  const g = newGame([id, "bee", "turtle"], ["elixian", "frog", "snail"],
    { league: "duel", firstTeam: "P", variance: false, seed: "42" });
  const u = g.teams.P.field[0];
  u.statuses.paralyze = 1;
  u.energy = [{ c: "W", a: 1 }];
  prepareCurrentTurn(g);
  return { g, u, actions: () => legalActions(g, "P", 0) };
}

test("마비로 교체만 가능하면 턴 넘기기를 한 번만 표시하고 교체 비용 없이 턴을 끝낸다", () => {
  const { g, u, actions } = duel();
  const buttons = [];
  nodes["#actionButtons"] = { dataset: {}, appendChild: b => buttons.push(b) };
  ui.game = g;
  renderBaseActions({ actor: u, actorTeam: "P", actorSlot: 0,
    projection: { ownsCurrentActor: true, canAct: true, actions: actions() } });
  ui.game = null;
  assert.deepEqual(buttons.filter(b => b.dataset.command).map(b => b.dataset.command),
    ["turnPass", "switch", "switch"]);
  assert.equal(buttons.find(b => b.dataset.command === "turnPass").textContent, "턴 넘기기");
  assert.equal(runCanonicalBattleAction(g, "P", 0, { type: "turnPass" }), true);
  assert.equal(g.order[g.turn][0], "A");
  assert.equal(g.teams.P.field[0], u);
  assert.equal(g.teams.P.switchUses, 0);
  assert.deepEqual(u.energy, [{ c: "W", a: 1 }]);
  assert.equal(u.statuses.paralyze, undefined);
  assert.equal(u.lastAction, "pass");
});

test("마비 중에도 기술이 가능하거나 마비가 풀리면 이전 턴 넘기기 요청을 거부한다", () => {
  const { g, u, actions } = duel();
  const pass = actions().find(a => a.type === "turnPass");
  assert.ok(pass);
  u.energy.push({ c: "B", a: 1 });
  assert.ok(actions().some(a => a.type === "skill"));
  assert.equal(runCanonicalBattleAction(g, "P", 0, pass), false);
  u.energy.pop();
  delete u.statuses.paralyze;
  assert.ok(actions().some(a => a.type === "gather"));
  assert.equal(runCanonicalBattleAction(g, "P", 0, pass), false);
  assert.equal(g.order[g.turn][0], "P");
});

test("교체도 불가능하면 자동 넘기기를 유지하고 빙마기수의 행동 넘기기와 중복하지 않는다", () => {
  const { g, actions } = duel();
  g.teams.P.switchUses = 3;
  assert.deepEqual(actions(), []);
  assert.equal(runCanonicalBattleAction(g, "P", 0, { type: "noLegalPass" }), true);
  const dual = duel("iceknight").actions();
  assert.ok(dual.some(a => a.type === "dualPass"));
  assert.ok(!dual.some(a => a.type === "turnPass"));
});
