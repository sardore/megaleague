import { test } from "node:test";
import assert from "node:assert/strict";
import { initializeCatalogCards } from "../../src/catalog/cards.js";
import { initializeEngineEntities, makeUnit, card } from "../../src/engine/entities.js";
import { initializeEngineCombat } from "../../src/engine/combat.js";
import { initializeEngineEffects, effectApply } from "../../src/engine/effects.js";
import { hasNote } from "../../src/ui/skill-notes.js";

initializeCatalogCards();
initializeEngineEntities();
initializeEngineCombat();
initializeEngineEffects();

for (const [id, damage, healing] of [["lifeBurst", 60, 0], ["firstBurst", 100, 50]]) {
  test(`이그드라실 ${id} · 현재 HP 150, 최대 HP 250일 때의 피해와 회복`, () => {
    const actor = makeUnit("yggdrasil", "p1"), ally = makeUnit("master", "p2");
    const target = makeUnit("dragonfish", "a1");
    const team = (...field) => ({ field, bench: [], graveyard: [] });
    const game = { teams: { P: team(actor, ally), A: team(target, null) }, logs: [], stats: {} };
    actor.hp = 150;
    ally.hp = 60;
    Object.assign(target, { hp: 150, maxHp: 250, shield: 0 });
    const skill = card(actor).skills.find(s => s.id === id);
    assert.match(skill.desc, /40%/);
    assert.ok(hasNote(skill.desc));
    const dealt = effectApply(game, actor, target, skill.effects[0], skill, { team: "P", sim: true });
    assert.equal(dealt, damage);
    assert.equal(target.hp, 150 - damage);
    assert.deepEqual([actor.hp, ally.hp], [150 + healing, 60 + healing]);
  });
}
