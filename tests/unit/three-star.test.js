import { test } from "node:test";
import assert from "node:assert/strict";
import { initializeCatalogCards, state_catalog_cards } from "../../src/catalog/cards.js";
import { createCollection, unitsOf } from "../../src/app/collection.js";
import { hasNote } from "../../src/ui/skill-notes.js";
import { SKILL_ICONS } from "../../src/presentation/skill-icons.js";
import { acts } from "../../src/presentation/skill-acts.js";

test("새 3성 네 장은 각각 뽑아 보관할 수 있고 모든 기술에 그림과 연출이 있다", () => {
  initializeCatalogCards();
  const cards = state_catalog_cards.CARDS;
  const units = unitsOf(cards);
  const pool = units.filter(u => u.grade === 3);
  const data = new Map();
  const storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  for (const id of ["ringaroo", "paperCrane", "anchorCrab", "lampBug"]) {
    const index = pool.findIndex(u => u.id === id);
    assert.ok(index >= 0);
    const rolls = [.7, (index + .5) / pool.length];
    const box = createCollection(() => units, storage, () => rolls.shift());
    const [drawn] = box.draw(1);
    assert.equal(drawn.id, id);
    assert.ok(drawn.isNew && createCollection(() => units, storage).owns(id));
    const card = cards.find(c => c.id === id);
    assert.equal(card.grade, "3☆");
    for (const skill of card.skills) {
      assert.ok(hasNote(skill.desc), skill.id);
      assert.ok(SKILL_ICONS.has(skill.id), skill.id);
      assert.equal(typeof acts[skill.id], "function", skill.id);
    }
  }
});
