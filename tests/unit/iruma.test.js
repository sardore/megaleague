import { test } from "node:test";
import assert from "node:assert/strict";
import { initializeCatalogCards } from "../../src/catalog/cards.js";
import { initializeEngineEntities, makeUnit, card } from "../../src/engine/entities.js";
import { initializeEngineCombat, applyStatus } from "../../src/engine/combat.js";
import { initializeEngineEffects, lifeRain, lifeRainHealPool } from "../../src/engine/effects.js";
import { hasNote } from "../../src/ui/skill-notes.js";

initializeCatalogCards();
initializeEngineEntities();
initializeEngineCombat();
initializeEngineEffects();

function battle() {
  const iruma = makeUnit("iruma", "p1"), ally = makeUnit("turtle", "p2");
  const team = (...field) => ({ field, bench: [], graveyard: [] });
  const game = { teams: { P: team(iruma, ally), A: team(makeUnit("mole", "a1"), null) }, logs: [], stats: {} };
  iruma.hp = 80;
  ally.hp -= 60;
  return { game, iruma, ally };
}

test("이루마 즉시 치료는 상태이상에 걸린 아군만 20 회복한다", () => {
  const { game, iruma, ally } = battle();
  applyStatus(game, ally, "poison", 2);
  assert.ok(!ally.statuses.poison);
  assert.equal(ally.hp, ally.maxHp - 40);
  assert.equal(iruma.hp, 80);
  assert.ok(hasNote(card(iruma).trait));
});

test("라이프레인은 사용 전 현재 HP의 1/2를 반올림해 나눠 회복한다", () => {
  const { game, iruma, ally } = battle();
  const skill = card(iruma).skills.find(s => s.id === "liferain");
  assert.match(skill.desc, /1\/2/);
  assert.ok(hasNote(skill.desc));
  for (const [hp, pool] of [[150, 75], [82, 41], [81, 41], [80, 40]]) {
    iruma.hp = hp;
    assert.equal(lifeRainHealPool(game, iruma, "P"), pool);
  }
  lifeRain(game, iruma, "P", 5, true);
  assert.equal(iruma.hp, 85);
  assert.equal(ally.hp, ally.maxHp - 25);
});
