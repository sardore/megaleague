import test from "node:test";
import assert from "node:assert/strict";
import { initializeCatalogCards } from "../../src/catalog/cards.js";
import { initializeEngineEntities, newGame } from "../../src/engine/entities.js";
import { initializeEngineCombat } from "../../src/engine/combat.js";
import { initializeEngineEffects } from "../../src/engine/effects.js";
import { initializeEngineEnergy } from "../../src/engine/energy.js";
import { admitLegalAction, initializeEngineActions, legalActions, prepareCurrentTurn } from "../../src/engine/actions.js";
import { initializeUiDeck } from "../../src/ui/deck.js";
import { state_ui_battle_state as ui } from "../../src/ui/battle-state.js";

globalThis.document = { readyState: "loading", addEventListener() {}, querySelector: () => null,
  createElement: () => ({ dataset: {}, style: { setProperty() {} }, setAttribute() {} }) };
ui.$ = () => ({});
ui.$$ = () => [];
initializeCatalogCards();
initializeEngineEntities();
initializeEngineEnergy();
initializeEngineCombat();
initializeEngineEffects();
initializeEngineActions();
initializeUiDeck();

test("드래곤메모리는 낼 수 있는 에너지라면 어느 색을 골라도 받아들인다", () => {
  const g = newGame(["silvrae", "ruby", "grange", "dragonfish"], ["bee", "ruby", "grange", "jetski"], { variance: false, seed: "42", firstTeam: "P" });
  g.teams.P.field[0].energy = ["R", "W", "B"].map(c => ({ c, a: 1 }));
  prepareCurrentTurn(g);
  const memory = legalActions(g, "P", 0).find(a => a.copySkill);
  for (const color of "RWB") {
    const paymentPlan = { R: 0, W: 0, B: 0, [color]: 1 };
    assert.deepEqual(admitLegalAction(g, "P", 0, { ...memory, paymentPlan })?.paymentPlan, paymentPlan);
  }
  assert.deepEqual(admitLegalAction(g, "P", 0, { ...memory, paymentPlan: undefined })?.paymentPlan, memory.paymentPlan);
});
