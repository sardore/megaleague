import test from 'node:test';
import assert from 'node:assert/strict';
import { GRADES, ODDS, PITY, SHARDS, START_TICKETS, createCollection, oddsAt, priceOf, unitsOf } from '../../src/app/collection.js';

const cards = [2, 3, 3.5, 4, 4.5].flatMap(g => [0, 1, 2].map(i => ({ id: `c${g}-${i}`, grade: `${g}☆` }))).concat([{ id: 'low', grade: '4☆', formGroup: 'fam' }, { id: 'top', grade: '4.5☆', formGroup: 'fam' }]);
const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const seeded = (s = 7) => () => (s = s * 16807 % 2147483647) / 2147483647;
const all = () => unitsOf(cards);
const KEY = 'megaleague.collection';
const rich = { [KEY]: JSON.stringify({ owned: [], tickets: 1e6, shards: 0, misses: 0, claimed: [] }) };

test('odds always add up to one and are certain at the pity draw', () => {
  for (let m = 0; m < PITY; m++) assert.ok(Math.abs(Object.values(oddsAt(m)).reduce((a, b) => a + b) - 1) < 1e-9);
  assert.deepEqual(oddsAt(0), oddsAt(29));
  assert.equal(Math.round((oddsAt(PITY - 1)[4] + oddsAt(PITY - 1)[4.5]) * 1e6), 1e6);
  assert.ok(Math.abs(Object.values(ODDS).reduce((a, b) => a + b) - 1) < 1e-9);
});
test('real draws never go past the pity and keep the lower grades close to the shown odds', () => {
  const c = createCollection(all, memory(rich), seeded()), seen = {};
  let gap = 0, worst = 0;
  for (let i = 0; i < 4000; i++) for (const u of c.draw(10)) {
    seen[u.grade] = (seen[u.grade] || 0) + 1;
    gap = u.grade >= 4 ? 0 : gap + 1; worst = Math.max(worst, gap);
  }
  assert.ok(worst < PITY, `longest gap ${worst}`);
  const high = (seen[4] + seen[4.5]) / 40000;
  assert.ok(high >= .035 && high < .055, `4☆+ rate ${high}`);
  assert.ok(Math.abs(seen[2] / seen[3] - ODDS[2] / ODDS[3]) < .12);
});
test('a form family is one unit graded by its best form', () => {
  assert.deepEqual(unitsOf(cards).find(u => u.id === 'fam'), { id: 'fam', card: 'top', grade: 4.5 });
});
test('duplicates pay shards, and shards buy exactly the chosen character', () => {
  const store = memory(rich), c = createCollection(all, store, seeded(3));
  const got = c.draw(300);
  assert.equal(c.shards, got.filter(u => !u.isNew).reduce((n, u) => n + SHARDS[u.grade], 0));
  assert.equal(new Set(got.filter(u => u.isNew).map(u => u.id)).size, c.size);
  const poor = createCollection(all, memory({ [KEY]: JSON.stringify({ owned: [], tickets: 0, shards: priceOf(4), misses: 0 }) }));
  assert.equal(poor.draw(1), null);
  assert.equal(poor.buy('c4.5-0'), false);
  assert.equal(poor.buy('c4-0'), true);
  assert.equal(poor.buy('c4-0'), false);
  assert.equal(poor.shards, 0);
});
test('results are saved before they are shown, and broken or blocked storage still works', () => {
  const store = memory(), a = createCollection(all, store, seeded());
  a.draw(START_TICKETS);
  assert.equal(createCollection(all, store).tickets, 0);
  assert.equal(createCollection(all, memory({ [KEY]: '{oops' })).tickets, START_TICKETS);
  const blocked = createCollection(all, { getItem() { throw Error('x'); }, setItem() { throw Error('x'); } }, seeded());
  assert.equal(blocked.draw(START_TICKETS).length, START_TICKETS);
});
test('one battle pays once, short or watched battles pay nothing, deeper caves pay more', () => {
  const c = createCollection(all, memory()), g = (o = {}) => ({ matchId: 'm' + Math.random(), mode: 'human', stats: { turns: 20 }, ...o }), one = g();
  assert.equal(c.reward(one, true), 2);
  assert.equal(c.reward(one, true), 0);
  assert.equal(c.reward(g(), false), 1);
  assert.equal(c.reward(g({ stats: { turns: 2 } }), false), 0);
  assert.equal(c.reward(g({ mode: 'aivai' }), true), 0);
  assert.equal(c.reward(g({ bossRaid: { cave: { depth: 12 } } }), false), 3);
  assert.equal(c.tickets, START_TICKETS + 6);
  assert.equal(GRADES.length, 5);
});

/* 재료로 여는 폼 */
const withItem = [...cards, { id: 'base', grade: '4☆', formGroup: 'base' }, { id: 'bloom', grade: '4.5☆', formGroup: 'base', formItem: '꽃봉오리' }];
const units = () => unitsOf(withItem);
const save = extra => ({ [KEY]: JSON.stringify({ owned: [], tickets: 0, shards: priceOf(4.5) + priceOf(4), misses: 0, claimed: [], items: [], ...extra }) });
test('확정 영입은 등급별 가격을 정확히 차감하고 별조각이 모자라면 거절한다', () => {
  assert.deepEqual(GRADES.map(grade => SHARDS[grade]), [1, 2, 4, 8, 20]);
  for (const [id, price] of [['c2-0', 10], ['c3-0', 20], ['c3.5-0', 40], ['c4-0', 80], ['c4.5-0', 200], ['bloom', 200]]) {
    const short = createCollection(units, memory(save({ shards: price - 1 })));
    assert.equal(short.buy(id), false, id);
    assert.equal(short.shards, price - 1);
    const store = memory(save({ shards: price }));
    assert.equal(createCollection(units, store).buy(id), true, id);
    assert.equal(createCollection(units, store).shards, 0, id);
  }
});
test('a form opened by an item is its own slot, and its family slot stays with the base', () => {
  assert.deepEqual(units().find(u => u.id === 'bloom'), { id: 'bloom', card: 'bloom', grade: 4.5, item: '꽃봉오리', base: 'base' });
  assert.deepEqual(units().find(u => u.id === 'base'), { id: 'base', card: 'base', grade: 4 });
});
test('getting that slot gives the item, and the form opens only with the base and only once', () => {
  const c = createCollection(units, memory(save()));
  assert.equal(c.buy('bloom'), true);
  assert.deepEqual([c.holds('bloom'), c.owns('bloom'), c.usable], [true, false, false]);
  assert.equal(c.buy('bloom'), false);
  assert.equal(c.use('bloom'), false);
  assert.equal(c.buy('base'), true);
  assert.equal(c.usable, true);
  assert.equal(c.use('bloom'), true);
  assert.deepEqual([c.holds('bloom'), c.owns('bloom'), c.usable, c.use('bloom')], [false, true, false, false]);
});
test('drawing the same item again pays shards whether it was used or not', () => {
  const only = () => units().filter(u => u.id === 'bloom').flatMap(u => GRADES.map(grade => ({ ...u, grade }))), c = createCollection(only, memory(save({ tickets: 3, shards: 0 })), seeded());
  assert.equal(c.draw(1)[0].isNew, true);
  const again = c.draw(1)[0];
  assert.equal(again.isNew, false);
  assert.equal(c.shards, SHARDS[again.grade]);
});
test('accounts from before the items keep the forms they already had, and only once', () => {
  const old = memory({ [KEY]: JSON.stringify({ owned: ['iruma'], tickets: 5, shards: 0, misses: 0, claimed: [] }) }), c = createCollection(units, old);
  assert.deepEqual([c.owns('iruma'), c.owns('awakenedIruma'), c.owns('huve')], [true, true, false]);
  c.gain(1);
  const now = memory({ [KEY]: JSON.stringify({ owned: ['iruma'], tickets: 5, shards: 0, misses: 0, claimed: [], items: [] }) });
  assert.equal(createCollection(units, now).owns('awakenedIruma'), false);
});

test('daily missions use rewarded matches, not repeat renders, short battles or failed draws', () => {
  const disk = memory(), c = createCollection(all, disk, seeded());
  const match = {battleId:'1',mode:'human',stage:'1-1',stats:{turns:9}};
  c.reward({...match,mode:'aivai'},true);
  c.reward({...match,stats:{turns:2}},true);
  assert.equal(c.draw(20),null);
  assert.equal(c.claimQuest('all'),0);
  c.reward(match,true); c.reward(match,true);
  assert.deepEqual(c.missions().filter(q=>q.daily).map(q=>q.current),[1,1,1,0]);
  const id = c.missions()[0].id;
  assert.equal(c.claimQuest(id),1);
  assert.equal(createCollection(all,disk).claimQuest(id),0);
  c.reward({...match,battleId:'2'},true);
  c.reward({...match,battleId:'3'},true);
  c.draw(1);
  assert.equal(c.claimQuest('all'),5);
  assert.equal(c.claimQuest('all'),0);
  assert.equal(createCollection(all,disk).tickets,START_TICKETS+6+6-1);
});

test('4-20 스카라베는 뽑기·교환 제외, 한 번만 지급하고 메가윙 보유 시 사용', () => {
  const units = unitsOf([...cards, { id: 'megaWing', grade: '2☆', formGroup: 'megaWing' },
    { id: 'rakeph', grade: '4☆', formGroup: 'megaWing', formItem: '황금 스카라베', rewardStage: '4-20' }]);
  const store = memory({'megaleague.collection': JSON.stringify({ owned: [], items: [], tickets: 10, shards: 300 })});
  const box = createCollection(() => units, store, () => .98);
  assert.equal(box.buy('rakeph'), false);
  assert.equal(box.shards, 300);
  assert.equal(box.draw(10).some(u => u.id === 'rakeph'), false);
  assert.equal(box.stagePrize('4-20'), null);
  store.setItem('megaleague.road', JSON.stringify({ clear: ['4-20'] }));
  assert.equal(box.stagePrize('4-19'), null);
  assert.equal(box.stagePrize('4-20').item, '황금 스카라베');
  assert.equal(box.stagePrize('4-20'), null);
  assert.equal(box.use('rakeph'), false);
  assert.equal(box.buy('megaWing'), true);
  assert.equal(box.use('rakeph'), true);
  const saved = createCollection(() => units, store);
  assert.equal(saved.owns('rakeph'), true);
  assert.equal(saved.holds('rakeph'), false);
  assert.equal(saved.stagePrize('4-20'), null);
});
