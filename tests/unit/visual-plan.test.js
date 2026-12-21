import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactTime, planVisuals, splitVisuals} from '../../src/presentation/visual-plan.js';

test('route specialist effects once without rewriting network events', () => {
  const ground = Object.freeze({type:'deepTrioFx', skill:'groundZero'});
  const cast = {type:'skillFx',skillName:'물총세례'};
  const pulse = {type:'elixianPulseFx'};
  const clock = {type:'hyperClockFx'};
  const vine = {type:'jcVineFx'};
  const batch = splitVisuals([cast, pulse, ground, vine, clock,
    {type:'skillFx',skillName:'하이퍼클락'}], (v,k)=>v.skill===k);
  assert.deepEqual(batch.rest, [cast]);
  assert.deepEqual(batch.elixian,[pulse]);
  assert.deepEqual(batch.jc,[{...ground,type:'groundZeroDelayed'},vine]);
  assert.deepEqual(batch.hypers,[clock]);
  assert.equal(Object.values(batch).flat().length,5);
});

test('horizon owns hits before and after the strike, other sequences stay independent', () => {
  const before = {type:'damage',vfxSequenceId:'a'};
  const strike = {type:'horizonStrike',vfxSequenceId:'a'};
  const after = {type:'combatNotice',vfxSequenceId:'a'};
  const solo = {type:'damage',vfxSequenceId:'b'};
  const result = planVisuals([before,strike,solo,after]);
  assert.deepEqual(result.map(x=>x.event),[strike,solo]);
  assert.deepEqual(result[0].associated,[before,after]);
  assert.deepEqual(result.map(x=>x.delay),[130,260]);
});

test('a projectile arrives before its damage, preserving multi-hit spacing', () => {
  const cast = {type:'skillFx',uid:'a',targetUid:'b',kind:'projectile'};
  const hit = {type:'damage',recipientEntityId:'b'};
  const at = contactTime(cast);
  assert.deepEqual(planVisuals([cast,hit,hit]).map(x=>x.delay), [0,at,at+130]);
  assert.equal(planVisuals([cast,{...hit,recipientEntityId:'c'}])[1].delay,130);
  assert.equal(contactTime({...cast,kind:'magic',targetUid:'a'}),130);
  assert.deepEqual(planVisuals([]),[]);
});
