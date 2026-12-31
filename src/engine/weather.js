/* 모험 스테이지의 날씨. 스테이지 규칙이 g.weather 를 심어 두면 라운드가 끝날 때와 차례가 끝날 때 여기로 들어온다.
   g.weather 가 없는 판(리그·온라인·레이드)에서는 아무 일도 하지 않는다. 피해를 받는 쪽은 늘 플레이어다. */
import { checkWinner, switchCharacter } from "./execution.js";
import { nonAttackDamage, queueVisual, removeEnergy } from "./combat.js";
import { log, queueCombatNotice } from "../presentation/audio.js";

const alive = list => list.filter(u => u && !u.dead);
/** 필드의 캐릭터가 저마다 후열의 다른 캐릭터와 자리를 바꾼다. 후열이 모자라면 바꿀 수 있는 만큼만 */
function swapField(g, team) {
  const fresh = alive(team.bench), out = team.field.map((u, slot) => ({ u, slot })).filter(({ u }) => u && !u.dead);
  while (fresh.length && out.length) {
    const { u, slot } = out.splice(Math.floor(g.rng.next() * out.length), 1)[0], next = fresh.splice(Math.floor(g.rng.next() * fresh.length), 1)[0];
    switchCharacter(g, "P", slot, team.bench.indexOf(next));
    queueCombatNotice(g, next, `${u.name}와 교체`, "effect");
  }
}
/** 모두 한 번씩 움직여 라운드가 끝났다 */
export function weatherRoundEnded(g) {
  const w = g.weather;
  if (!w?.every || g.winner) return;
  if (--w.left > 0) return;
  w.left = w.every;
  const team = g.teams.P;
  log(g, `${w.name} 불어닥침.`, "turn");
  queueVisual(g, { type: "weatherFx", uid: alive(team.field)[0]?.uid || "weather", name: w.name });
  for (const u of alive(team.field)) {
    if (w.energy) removeEnergy(g, u, w.energy);
    if (w.damage) nonAttackDamage(g, u, w.damage, w.name);
  }
  if (w.swap) swapField(g, team);
  checkWinner(g);
}
/** 기술을 쓰지 않고 차례를 마친 플레이어 캐릭터. 화상과 같은 때에 들어온다 */
export function weatherTurnEnded(g, t, u, usedSkill) {
  if (g.weather?.idle && t === "P" && !usedSkill) nonAttackDamage(g, u, g.weather.idle, g.weather.name);
}
/** 신기루: 처음 받는 공격 한 번이 빗나간다 */
export function mirageTaken(g, target, sim) {
  if (!target.mirage) return false;
  target.mirage = false;
  log(g, `${target.name}: 신기루였다. 공격이 빗나감.`);
  if (!sim) queueVisual(g, { type: "marineSkillFx", uid: target.uid, targetUid: target.uid, theme: "shuviDodge", phase: "impact", skillName: "신기루" });
  return true;
}
