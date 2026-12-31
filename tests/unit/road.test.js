import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT } from "../../src/ui/road-art.js";
import { REGIONS, RULES, STAGES, applyStage, createRoad, landOf, regionAt, stageOf } from '../../src/app/road.js';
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
test('stage order, boss and chest locations match each continuous map', () => {
  assert.deepEqual(REGIONS.map(r => r.first), [0, 10, 20, 30]);
  for (const [i, region] of REGIONS.entries()) {
    const stages = STAGES.slice(region.first, REGIONS[i + 1]?.first);
    const map = LAYOUT[region.key];
    assert.equal(map.spots.length, stages.length);
    assert.equal(!!map.gate, i < REGIONS.length - 1);
    stages.forEach((stage, n) => {
      assert.equal(stage.id, `${i + 1}-${n + 1}`);
      assert.equal(regionAt(region.first + n), i);
      assert.equal(!!stage.boss, !!map.waits[n], stage.id);
      assert.equal(!!stage.chest, !!map.chests[n], stage.id);
    });
  }
});
test('old saves open the sea', () => {
  assert.deepEqual([landOf('1-10'), landOf('2-1'), landOf(undefined), regionAt(9), regionAt(10), regionAt(STAGES.length)], ['forest', 'sea', '', 0, 1, REGIONS.length - 1]);
  const old = createRoad(box({ 'megaleague.road': JSON.stringify({ clear: STAGES.slice(0, 10).map(s => s.id), chests: ['1-3', '1-6', '1-10'], stood: 10 }) }));
  assert.deepEqual([old.at, old.stood, STAGES[old.at].id], [10, 10, '2-1']);
});
test('sea rules only strengthen the other side', () => {
  const unit = hp => ({ hp, maxHp: hp, shield: 0, energy: [] }), game = () => ({ rng: { next: () => .5 }, teams: { P: { field: [unit(100)], bench: [unit(75)] }, A: { field: [unit(200)], bench: [unit(90)] } } });
  const shell = game(); applyStage(shell, stageOf('2-4'));
  assert.deepEqual([shell.teams.A.field[0].shield, shell.teams.A.bench[0].shield, shell.teams.P.field[0].shield], [50, 50, 0]);
  const tide = game(); applyStage(tide, stageOf('2-2'));
  assert.deepEqual([tide.teams.A.bench[0].energy.length, tide.teams.P.field[0].energy.length], [2, 0]);
  const whale = game(); applyStage(whale, stageOf('2-10'));
  assert.deepEqual([whale.teams.A.field[0].hp, whale.teams.A.bench[0].hp], [300, 90]);
});

test('old sea saves continue to the volcano and its boss starts without bonus energy', () => {
  const progress = createRoad(box({ 'megaleague.road': JSON.stringify({ clear: STAGES.slice(0,20).map(s => s.id), stood:20 }) }));
  assert.equal(STAGES[progress.at].id, '3-1');
  assert.equal(landOf('3-10'), 'volcano');
  assert.equal(STAGES.slice(20,29).filter(s=>s.foes.includes('bkeno')).length,8);
  const side = () => ({field: [{hp:170,maxHp:170,energy:[]},{energy:[{c:'B',a:1}]}],bench:[{shield:10}]});
  const g = {teams:{P:side(),A:side()}};
  applyStage(g,stageOf('3-10'));
  assert.deepEqual(g.teams.A.field[0],{hp:255,maxHp:255,energy:[]});
  assert.equal(g.teams.P.field[0].hp,170);
  applyStage(g,stageOf('3-2'));
  applyStage(g,stageOf('3-8'));
  for (const team of Object.values(g.teams)) {
    assert.deepEqual(team.field[1].energy.map(e=>e.c),['B','R']);
    assert.equal(team.bench[0].shield,60);
  }
});

test('old volcano saves continue to the desert, and its weather is planted before the first turn', () => {
  const progress = createRoad(box({ 'megaleague.road': JSON.stringify({ clear: STAGES.slice(0, 30).map(s => s.id), stood: 30 }) }));
  assert.deepEqual([STAGES[progress.at].id, landOf('4-1'), landOf('4-10'), REGIONS.at(-1).key], ['4-1', 'desert', 'desert', 'desert']);
  const unit = hp => ({ hp, maxHp: hp, energy: [] }), game = () => ({ rng: { next: () => .25 }, teams: { P: { field: [unit(100)], bench: [unit(80)] }, A: { field: [unit(200)], bench: [unit(90)] } } });
  for (const s of STAGES.slice(30)) {
    const g = game(); applyStage(g, s);
    delete g.rng; assert.deepEqual(JSON.parse(JSON.stringify(g)), g, s.id);                       // 저장했다 이어도 그대로다
    if (g.weather?.every) { assert.equal(g.weather.left, g.weather.every, s.id); assert.ok([RULES[s.rule].text].flat().some(t => t.includes(`전원 ${g.weather.every}번 행동마다 ${g.weather.name}`)), s.id); }
    if (g.weather?.damage || g.weather?.idle) assert.ok([RULES[s.rule].text].flat().join().includes(`${g.weather.damage || g.weather.idle} 피해`), s.id);
  }
  const boss = game(); applyStage(boss, stageOf('4-10'));
  assert.deepEqual([boss.teams.A.field[0].hp, boss.teams.A.bench[0].hp, boss.teams.P.field[0].hp], [300, 90, 100]);
});

test('4-10 클리어 기록은 피라미드로 이어지고 열 판 모두 고등급을 막는다', () => {
  const store = box({ 'megaleague.road': JSON.stringify({ clear: STAGES.slice(0,40).map(s=>s.id), stood:39 }) });
  const route = createRoad(store);
  assert.equal(regionAt(route.stood), regionAt(route.at));
  assert.equal(landOf(STAGES[route.stood].id), 'desert');
  for (let n = 11; n <= 20; n++) {
    const stage = STAGES[route.at];
    assert.equal(stage.id, `4-${n}`);
    assert.equal(landOf(stage.id), 'pyramid');
    assert.deepEqual(stage.ban, ['4☆','4.5☆']);
    assert.ok(stage.foes.includes(stage.plus));
    assert.equal(stage.difficulty, 'hard');
    route.win(stage.id);
  }
  assert.equal(route.at, 50);
  assert.equal(stageOf('4-20').plus, 'rakeph');
  assert.equal(stageOf('4-14').plus, 'antlion');
  assert.equal(stageOf('4-16').plus, 'tumbleweed');
  assert.ok(STAGES.every(s => s.plus !== 'oasisCamel'));
});
