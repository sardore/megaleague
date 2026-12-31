import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeCatalogCards, state_catalog_cards } from '../../src/catalog/cards.js';
import { initializeEngineEntities, makeUnit } from '../../src/engine/entities.js';
import { attackEvaded, attackEvasionChance, initializeEngineCombat } from '../../src/engine/combat.js';
import { initializeEngineEffects } from '../../src/engine/effects.js';
import { mirageTaken, weatherRoundEnded, weatherTurnEnded } from '../../src/engine/weather.js';
import { planVisuals, STORM_HIT_MS } from '../../src/presentation/visual-plan.js';
import { STAGES, applyStage, banText, teamKey } from '../../src/app/road.js';
import { state_ui_battle_state } from '../../src/ui/battle-state.js';
import { initializeUiDeck, state_ui_deck } from '../../src/ui/deck.js';

initializeCatalogCards();
initializeEngineEntities();
initializeEngineCombat();
initializeEngineEffects();

const game = weather => {
  const team = (...ids) => { const units = ids.map((id, i) => makeUnit(id, ids[0] + i)); return { field: units.slice(0, 2), bench: units.slice(2), graveyard: [], traps: [null, null], switchUses: 0 }; };
  const g = { teams: { P: team('yggdrasil', 'master', 'turtle', 'bee'), A: team('dragonfish', 'eterna', 'wayli', 'plesio') }, logs: [], stats: {}, revealed: { P: [], A: [] }, publicHistory: [], round: 1, turn: 0, order: [['P', 0], ['A', 0], ['P', 1], ['A', 1]], rng: { next: () => .4 } };
  if (weather) g.weather = { ...weather, left: weather.every };
  return g;
};
const hp = units => units.map(u => u.hp);

test('모래바람은 정한 라운드마다 플레이어의 필드만 때린다', () => {
  const g = game({ name: '모래바람', every: 2, damage: 20 }), before = [hp(g.teams.P.field), hp(g.teams.P.bench), hp(g.teams.A.field)];
  weatherRoundEnded(g);
  assert.deepEqual([hp(g.teams.P.field), g.weather.left], [before[0], 1]);
  weatherRoundEnded(g);
  assert.deepEqual([hp(g.teams.P.field), hp(g.teams.P.bench), hp(g.teams.A.field)], [before[0].map(n => n - 20), before[1], before[2]]);
  assert.equal(g.weather.left, 2);
});
test('모래폭풍은 에너지도 하나 날린다', () => {
  const g = game({ name: '모래폭풍', every: 1, damage: 10, energy: 1 });
  g.teams.P.field[0].energy = [{ c: 'R', a: 1 }, { c: 'W', a: 1 }];
  weatherRoundEnded(g);
  assert.equal(g.teams.P.field[0].energy.reduce((n, e) => n + e.a, 0), 1);
});
test('돌풍은 필드와 후열을 맞바꾸고 교체 횟수를 쓰지 않는다', () => {
  const g = game({ name: '돌풍', every: 1, swap: true }), names = list => list.map(u => u.card).sort();
  const [field, bench] = [names(g.teams.P.field), names(g.teams.P.bench)];
  weatherRoundEnded(g);
  assert.deepEqual([names(g.teams.P.field), names(g.teams.P.bench), g.teams.P.switchUses], [bench, field, 0]);
});
test('폭염은 기술을 쓰지 않은 플레이어 차례에만 든다', () => {
  const g = game({ name: '폭염', idle: 10 }), [mine] = g.teams.P.field, [foe] = g.teams.A.field, start = [mine.hp, foe.hp];
  weatherTurnEnded(g, 'P', mine, true); weatherTurnEnded(g, 'A', foe, false);
  assert.deepEqual([mine.hp, foe.hp], start);
  weatherTurnEnded(g, 'P', mine, false);
  assert.equal(mine.hp, start[0] - 10);
});
test('날씨가 없는 판에서는 아무 일도 없다', () => {
  const g = game(), before = JSON.stringify(g.teams);
  weatherRoundEnded(g); weatherTurnEnded(g, 'P', g.teams.P.field[0], false);
  assert.equal(JSON.stringify(g.teams), before);
});
test('신기루는 첫 공격 한 번만 흘린다', () => {
  const g = game(), [target] = g.teams.A.field;
  target.mirage = true;
  assert.equal(attackEvasionChance(target, g), 1);
  assert.equal(attackEvaded(g, target, true), true);
  assert.equal(mirageTaken(g, target, true), false);
});
test('바람은 때린 뒤에 불고, 피해 숫자는 모래벽이 덮었을 때 뜬다', () => {
  const plan = planVisuals([{ type: 'damage', uid: 'a' }, { type: 'weatherFx', uid: 'p' }, { type: 'damage', uid: 'p' }, { type: 'damage', uid: 'q' }]), at = plan.map(x => x.delay);
  assert.ok(at[1] >= at[0]);
  assert.deepEqual([at[2] - at[1], at[3] - at[2]], [STORM_HIT_MS, 130]);
});
test('등급 제한은 플레이어의 덱에만 걸리고, 플러스스타로 오른 등급도 센다', () => {
  state_ui_battle_state.$ = () => null;
  globalThis.document = { addEventListener() {} };
  initializeUiDeck();
  delete globalThis.document;
  const rules = state_ui_deck.LeagueFormatOwner, high = ['huve', 'sweetna', 'angel', 'master'], low = ['sweetna', 'angel', 'plesio', 'master'];
  state_ui_deck.stageBan = ['4.5☆'];
  assert.deepEqual([rules.completeValid(high, 'mega'), rules.completeValid(low, 'mega'), rules.completeValid(high, 'mega', null, null, 'A')], [false, true, true]);
  assert.equal(rules.cardAllowed('huve', 'mega'), false);
  assert.ok(!rules.setupPool('mega', null, []).includes('huve'));
  state_ui_deck.stageBan = ['4☆'];
  assert.equal(rules.completeValid(low, 'mega', null, { slotIndex: 0, cardId: 'sweetna' }), false);
  state_ui_deck.stageBan = [];
  assert.equal(rules.completeValid(high, 'mega'), true);
});
test('등급을 막은 판은 덱을 따로 기억하고, 상대도 규칙대로 채운다', () => {
  const banned = STAGES.filter(s => s.ban);
  assert.ok(banned.length);
  for (const s of banned) {
    assert.ok(banText(s).endsWith('불가'));
    assert.notEqual(teamKey(s), s.league);
    assert.ok(s.ban.every(grade => state_catalog_cards.CARDS.some(c => c.grade === grade)), s.id);
  }
  assert.equal(teamKey({ league: 'mega' }), 'mega');
});
