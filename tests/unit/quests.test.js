import test from 'node:test';
import assert from 'node:assert/strict';
import { questDay, questLog, objectives } from '../../src/app/quests.js';
test('Korean midnight resets only daily progress and claims',()=>{
  const before = questDay(Date.parse('2026-12-31T14:59:59Z')), after = questDay(Date.parse('2026-12-31T15:00:00Z'));
  assert.equal(before,'2026-12-31');
  assert.equal(after,'2027-01-01');
  const old = {day:before,battles:3,wins:2,collected:[before+'/battles','life/1-3']};
  assert.equal(questLog(old,before).battles,3);
  const log = questLog(old,after);
  assert.equal(log.wins,0);
  assert.deepEqual(log.collected,['life/1-3']);
  const rows = objectives(log,{cleared:k=>k.startsWith('1-'),opened:()=>false},16);
  assert.deepEqual(rows.filter(q=>q.ready).map(q=>q.id),['life/1-10','life/cards16']);
});
test('사막을 다 건너면 퀘스트가 열린다',()=>{
  const rows = cleared => objectives(questLog(null,'2026-12-31'),{cleared,opened:()=>false},0).find(q=>q.id==='life/4-10');
  assert.deepEqual([rows(()=>false).ready,rows(k=>k==='4-10').ready,rows(()=>false).tickets],[false,true,10]);
});
test('피라미드까지 끝내면 퀘스트가 따로 열린다',()=>{
  const rows = cleared => objectives(questLog(null,'2026-12-31'),{cleared,opened:()=>false},0).find(q=>q.id==='life/4-20');
  assert.deepEqual([rows(k=>k==='4-10').ready,rows(k=>k==='4-20').ready,rows(()=>false).tickets],[false,true,12]);
});
