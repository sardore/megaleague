/* 음에너지: 에너지가 모자란 채로 코스트를 치러 생긴 빚. 어느 캐릭터든 같은 규칙을 따른다.
   - 보유 수당 공격 -10 (combatStats의 공격 수치에 들어간다)
   - 새로 얻는 에너지는 음에너지부터 갚는다 (triggerEnergyGainResult 경로에서 정산)
   - 음에너지를 남긴 채 쓰러지면 상대가 그 수만큼 W 에너지를 얻는다
   빚을 질 수 있는지는 카드 능력(negEnergyPay)이 정한다. */
import { other } from "./actions.js";
import { teamOf, traitsActive } from "./combat.js";
import { energyStore, gainEnergy, reqGap, totalEnergy, transformedSkillReq } from "./energy.js";
import { cardHasCapability } from "./entities.js";
import { log } from "../presentation/audio.js";
import { energyAmountText } from "../ui/battle-state.js";

export const NEG_ENERGY_ATTACK_PENALTY = 10;
export function negEnergy(u) {
  return Math.max(0, Number(u?.negEnergy || 0));
}
export function negEnergyAttackPenalty(u) {
  return Math.round(negEnergy(u) * NEG_ENERGY_ATTACK_PENALTY);
}
/* 에너지가 모자라도 코스트를 치르고 모자란 만큼 음에너지를 지는가 */
export function canOweEnergy(u) {
  return !!u && !u.dead && cardHasCapability(u, "negEnergyPay") && traitsActive(u);
}
/* 이 코스트를 지금 치르면 생길 음에너지(0이면 빚 없이 치를 수 있음) */
export function owedFor(g, t, u, cost, actor = null) {
  return canOweEnergy(u) ? Math.max(0, reqGap(u, transformedSkillReq(g, t, u, cost).req, actor)) : 0;
}
export function addNegEnergy(g, u, amount, reason = "코스트 부족") {
  const n = Math.max(0, Number(amount) || 0);
  if (!u || n < 0.001) return 0;
  u.negEnergy = negEnergy(u) + n;
  log(g, `${u.name}: ${reason} · 음에너지 ${energyAmountText(n)} (보유 ${energyAmountText(u.negEnergy)}, 공격 -${negEnergyAttackPenalty(u)}).`);
  return n;
}
/* 새로 들어온 에너지로 음에너지를 갚는다. 가장 최근에 들어온 에너지부터 쓴다. */
export function settleNegEnergy(g, u, actor = null) {
  if (!u || negEnergy(u) < 0.001) return 0;
  const store = energyStore(u, actor);
  let due = Math.min(negEnergy(u), totalEnergy(u, actor)),
    paid = 0;
  for (let i = store.length - 1; i >= 0 && due > 1e-6; i--) {
    const take = Math.min(Number(store[i].a || 0), due);
    store[i].a -= take;
    due -= take;
    paid += take;
    if (store[i].a < 0.01) store.splice(i, 1);
  }
  if (paid < 0.001) return 0;
  u.negEnergy = Math.max(0, negEnergy(u) - paid);
  if (u.negEnergy < 0.001) u.negEnergy = 0;
  log(g, `${u.name}: 얻은 에너지 ${energyAmountText(paid)}로 음에너지 상환 (남은 음에너지 ${energyAmountText(u.negEnergy)}).`);
  return paid;
}
/* 음에너지를 남기고 쓰러졌다: 상대(쓰러뜨린 적, 없으면 상대 필드의 첫 캐릭터)가 그 수만큼 W를 얻는다 */
export function payNegEnergyOnDeath(g, u, killer = null) {
  const owed = negEnergy(u);
  if (!g || !u || owed < 0.001) return 0;
  u.negEnergy = 0;
  const team = teamOf(g, u),
    foes = team ? g.teams[other(team)].field.filter(x => x && !x.dead) : [],
    to = killer && !killer.dead && foes.includes(killer) ? killer : foes[0];
  if (!to) return 0;
  let got = 0;
  for (let left = owed; left > 1e-6; left -= 1) {
    const a = Math.min(1, left);
    if (gainEnergy(g, to, "W", a)) got += a;
  }
  log(g, `${u.name}: 음에너지 ${energyAmountText(owed)}를 남기고 쓰러짐 · ${to.name} W ${energyAmountText(got)} 획득.`);
  return got;
}
