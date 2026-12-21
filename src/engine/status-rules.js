import { card, state_engine_entities } from './entities.js';

export function isZombie(unit) {
  return !!unit && (!!unit.zombified || !!card(unit).tags?.includes('zombie'));
}
export function undeadPreventsDeath(unit) {
  return isZombie(unit) && Number(unit.statuses?.undead || 0) > 0;
}
export function healingBecomesDamage(unit) {
  return !isZombie(unit) && Number(unit?.statuses?.undead || 0) > 0;
}
export function healingCapacity(unit) {
  if (!unit || unit.dead || unit.statuses?.healSeal > 0) return 0;
  return healingBecomesDamage(unit) ? Infinity : Math.max(0, unit.maxHp - unit.hp);
}
export function fillFreezeActive(unit, id = 'freeze') {
  return id === 'freeze' && !!unit?.fillFreeze && Number(unit.statuses?.freeze || 0) > 0;
}
export function statusTicksThisTurn(g, unit, id) {
  // Energy-bound freeze does not count down; it ends when the unit's energy is full.
  if (fillFreezeActive(unit, id)) return false;
  // A self-inflicted effect gets its full duration starting next turn.
  const applied = unit.statusAppliedTurnSerial?.[id];
  return applied == null || applied !== g.turnSerial;
}
export function statusLabel(unit, id, value = unit?.statuses?.[id]) {
  const name = state_engine_entities.STATUS[id] || id;
  return fillFreezeActive(unit, id) ? `${name} : 에너지를 다 채우기까지` : `${name} ${value}턴`;
}

const restrictions = {
  paralyze: '직접 에너지 모으기 불가',
  freeze: '기술 사용과 교체 불가',
  slow: '기본 에너지 수급량 0.5',
  poison: '기술 비용에 에너지 1개 추가(비용 변경 무시 특성 제외)',
  burn: '기술을 쓰지 않은 턴 종료 시 기본 피해 30',
  traitSeal: '특성 비활성화',
  skillSeal: '기술 사용 불가',
  healSeal: 'HP 회복 불가'
};

export function statusDescription(unit, id) {
  const rule = id === 'undead'
    ? (isZombie(unit) ? 'HP가 0이 되어도 생존' : '회복량만큼 피해')
    : restrictions[id];
  const label = statusLabel(unit, id);
  return rule ? label + ' · ' + rule : label;
}
