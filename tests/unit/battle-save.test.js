import { test } from "node:test";
import assert from "node:assert/strict";
import { packBattle, readBattle } from "../../src/ui/battle-save.js";

const game = (over = {}) => ({ mode: "human", token: 7, seed: "a", rng: { s: 42 }, winner: null, logs: Array.from({ length: 900 }, (_, i) => i), eventLog: [], teams: { P: { field: [] }, A: { field: [] } }, ...over });
test("a solo battle is saved without its live token and with only recent logs", () => {
  const { game: g } = readBattle(packBattle(game()));
  assert.equal(g.token, undefined);
  assert.equal(g.rng.s, 42);
  assert.equal(g.logs.at(-1), 899);
  assert.ok(g.logs.length < 900);
});
test("finished, online, old or broken saves are ignored", () => {
  assert.equal(readBattle(packBattle(game({ winner: "P" }))), null);
  assert.equal(readBattle(packBattle(game({ mode: "online" }))), null);
  assert.equal(readBattle(packBattle(game(), null, Date.now() - 4 * 3600e3)), null);
  assert.equal(readBattle("{"), null);
  assert.equal(readBattle(null), null);
});
