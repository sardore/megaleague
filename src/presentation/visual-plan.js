import { skillContactTime } from './skill-catalog.js';

/** 모래벽 앞머리가 필드 한가운데를 덮기까지. 날씨 피해 숫자는 그때부터 뜬다 */
export const STORM_HIT_MS = 430;

// Each event has one renderer. Only the ground-zero variant needs a new event.
const groups = new Map(Object.entries({
  raidStrikes: ['bossTimeStrikeFx'],
  clocks: ['timeClockRotationFx'],
  hypers: ['hyperClockFx'],
  recalls: ['timeRecallFx'],
  geno: ['genociderAbsorbFx', 'genociderClawFx', 'genociderExplosionFx'],
  weller: ['wellerFx'],
  elixian: ['elixianPulseFx'],
  fox: ['foxStrikeFx'],
  jc: ['jcVineFx', 'jcSummonFx', 'jcSummonAction', 'circuitRoundFx', 'circuitArmsFx',
    'voltagePrepareFx', 'voltageFailFx', 'voltageBurstFx']
}).flatMap(([group, types]) => types.map(type => [type, group])));

export function splitVisuals(events, hasEffect) {
  const batch = {raidStrikes: [], clocks: [], hypers: [], recalls: [], geno: [],
    weller: [], elixian: [], fox: [], jc: [], rest: []};
  for (const event of events) {
    if (!event) continue;
    if (event.type === 'skillFx' && ['하이퍼클락', '타임리콜'].includes(event.skillName)) continue;
    if (event.type === 'deepTrioFx' && hasEffect(event, 'groundZero')) {
      batch.jc.push({...event, type: 'groundZeroDelayed'});
    } else {
      batch[groups.get(event.type) ?? 'rest'].push(event);
    }
  }
  return batch;
}

export const contactTime = skillContactTime;
const startsSkill = e => ['skillFx', 'eruptionFx', 'leafBlade', 'orbVolley'].includes(e.type) || (e.type === 'marineSkillFx' && e.phase === 'cast');

// Keep the original 130 ms beat. A linked popup cannot precede contact.
// Horizon owns its hits, even if they precede the strike in a remote batch.
export function planVisuals(events) {
  const sequences = new Map();
  for (const e of events) {
    if (e.type === 'horizonStrike' && e.vfxSequenceId) sequences.set(e.vfxSequenceId, []);
  }
  const plan = [];
  let contact = 0, target, offset = 0;
  events.forEach((event, index) => {
    const associated = sequences.get(event.vfxSequenceId);
    if (associated && event.type !== 'horizonStrike') {
      associated.push(event);
      return;
    }
    let delay = index * 130 + offset;
    if (startsSkill(event)) {
      target = event.targetUid || event.uid;
      contact = delay + contactTime(event);
    } else if (event.type === 'weatherFx') {   // 때린 뒤에 불어오고, 뒤의 피해는 벽이 덮었을 때 뜬다
      delay = Math.max(delay, contact + 260);
      offset = delay + STORM_HIT_MS - (index + 1) * 130;
      target = undefined;
    } else if (target && (event.recipientEntityId || event.uid) === target &&
        ['damage','directHp','heal'].includes(event.type) && delay < contact) {
      offset += contact - delay;
      delay = contact;
    }
    plan.push({event, delay, associated: associated || []});
  });
  return plan;
}
