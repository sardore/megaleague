import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES, STAGES, applyStage, createRoad, stageOf } from '../../src/app/road.js';
const box = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
test('every stage has a full line-up of different cards and a known rule', () => {
  assert.equal(new Set(STAGES.map(s => s.id)).size, STAGES.length);
  for (const s of STAGES) {
    assert.equal(new Set(s.foes).size, s.league === 'duel' ? 3 : 4, s.id);
    if (s.rule) assert.ok(RULES[s.rule], s.id);
  }
  assert.ok(STAGES.at(-1).boss);
});
test('progress moves one stage at a time and survives a reload', () => {
  const store = box(), road = createRoad(store);
  assert.equal(road.at, 0);
  assert.equal(road.win('1-1'), true);
  assert.equal(road.win('1-1'), false);
  assert.equal(road.win('9-9'), false);
  assert.equal(createRoad(store).at, 1);
  assert.equal(createRoad(store).stood, 0);
  road.stand(1);
  assert.equal(createRoad(store).stood, 1);
  assert.equal(createRoad(store).at, 1);
  for (const s of STAGES) road.win(s.id);
  assert.equal(road.at, STAGES.length);
});
test('a chest opens once, and only after its stage is cleared', () => {
  const road = createRoad(box());
  assert.equal(road.openChest('1-3'), false);
  road.win('1-3'); road.win('1-1');
  assert.equal(road.openChest('1-1'), false);
  assert.equal(road.openChest('1-3'), true);
  assert.equal(road.openChest('1-3'), false);
});
test('every chest holds tickets', () => {
  const chests = STAGES.filter(s => s.chest);
  assert.ok(chests.length);
  for (const s of chests) assert.ok(Number.isInteger(s.chest) && s.chest > 0, s.id);
});
test('broken saves start over instead of failing', () => {
  assert.equal(createRoad(box({ 'megaleague.road': '{' })).at, 0);
  assert.equal(createRoad(box({ 'megaleague.road': '{"clear":["1-1",7,"x"],"chests":3}' })).at, 1);
  assert.equal(createRoad(null).win('1-1'), true);
});
test('stage rules change the units they name', () => {
  const unit = hp => ({ hp, maxHp: hp, energy: [] }), game = () => ({ rng: { next: () => .5 }, teams: { P: { field: [unit(100)], bench: [unit(75)] }, A: { field: [unit(200)], bench: [unit(90)] } } });
  const half = game(); applyStage(half, stageOf('1-6'));
  assert.deepEqual([half.stage, half.teams.P.bench[0].hp, half.teams.A.field[0].maxHp], ['1-6', 38, 100]);
  const giant = game(); applyStage(giant, stageOf('1-10'));
  assert.deepEqual([giant.teams.A.field[0].hp, giant.teams.A.bench[0].hp, giant.teams.P.field[0].hp], [300, 90, 100]);
  const charged = game(); applyStage(charged, stageOf('1-3'));
  assert.deepEqual(charged.teams.P.bench[0].energy, [{ c: 'W', a: 1 }, { c: 'W', a: 1 }]);
});
