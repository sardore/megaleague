import { battleAchievementMetrics } from "../engine/achievement-metrics.js";

// id, title, condition, goal, tickets, category, progress key
export const ACHIEVEMENTS = Object.freeze([
  ["hit150", "강타 입문", "한 번의 공격 타격으로 적에게 150 이상 피해", 150, 2, "battle", "maxHit"],
  ["hit300", "삼백의 일격", "한 번의 공격 타격으로 적에게 300 이상 피해", 300, 4, "battle", "maxHit"],
  ["cleave", "동시 타격", "한 행동의 공격으로 서로 다른 적 2명 이상에게 피해", 2, 3, "battle", "maxTargets"],
  ["shield100", "철벽", "공격 한 타격에서 실드 100 이상 소모", 100, 3, "battle", "maxShieldHit"],
  ["heal100", "응급 처치", "한 번에 아군 HP 100 이상 실제 회복", 100, 3, "battle", "maxHeal"],
  ["heal500", "전장의 의무관", "아군 HP 누적 500 회복", 500, 5, "battle", "healing"],
  ["damage1000", "전투 숙련", "적에게 누적 1,000 피해", 1000, 4, "battle", "damage"],
  ["damage5000", "전장의 포화", "적에게 누적 5,000 피해", 5000, 8, "battle", "damage"],
  ["status3", "상태이상 설계자", "한 전투에서 적에게 서로 다른 상태이상 3종 부여", 3, 4, "battle", "maxStatus"],
  ["lastStand", "마지막 한 명", "마지막 아군의 HP가 25% 이하인 채 승리", 1, 5, "battle", "lastStand"],
  ["fastWin", "전광석화", "12행동 이내에 대전 승리", 1, 3, "battle", "fastWin"],
  ["perfectWin", "전원 귀환", "아군이 한 명도 쓰러지지 않고 승리", 1, 4, "battle", "perfectWin"],
  ["cave5", "굴 입구 너머", "좀비굴 지하 5층 도달", 5, 3, "cave", "zombieDepth"],
  ["cave10", "지하 탐험가", "좀비굴 지하 10층 도달", 10, 5, "cave", "zombieDepth"],
  ["caveKills50", "좀비 사냥꾼", "좀비굴에서 좀비 누적 50마리 처치", 50, 5, "cave", "zombieKills"],
  ["caveKills100", "좀비 토벌대", "좀비굴에서 좀비 누적 100마리 처치", 100, 8, "cave", "zombieKills"],
  ["cards60", "수집가 60", "서로 다른 캐릭터 60종 보유", 60, 8, "growth", "cards"],
  ["online1", "온라인 첫 승", "온라인 대전 1승", 1, 3, "battle", "onlineWins"],
  ["online5", "온라인 5승", "온라인 대전 누적 5승", 5, 6, "battle", "onlineWins"],
  ["raid1", "붉은 시계의 끝", "붉은 타임오러 보스전 승리", 1, 8, "adventure", "bossWins"]
]);

const MAX_KEYS = ["maxHit", "maxHeal", "maxShieldHit", "maxTargets", "maxStatus", "lastStand", "fastWin", "perfectWin", "zombieDepth"];
const SUM_KEYS = ["damage", "healing", "zombieKills", "onlineWins", "bossWins"];
const num = n => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0;
export function achievementProgress(saved) {
  const progress = Object.fromEntries([...MAX_KEYS, ...SUM_KEYS].map(k => [k, num(saved?.[k])]));
  progress.zombieDepth = Math.min(10, progress.zombieDepth);
  return progress;
}

export function resultAchievementProgress(saved, g, side = "P", won = false) {
  const next = achievementProgress(saved), b = battleAchievementMetrics(g, side);
  for (const key of ["maxHit", "maxHeal", "maxShieldHit", "maxTargets"]) next[key] = Math.max(next[key], b[key]);
  next.maxStatus = Math.max(next.maxStatus, b.statusCount);
  next.damage += b.damage;
  next.healing += b.healing;
  const cave = g?.bossRaid?.kind === "zombie" ? g.bossRaid.cave : null;
  if (cave) {
    next.zombieDepth = Math.max(next.zombieDepth, Math.min(10, num(cave.depth)));
    next.zombieKills += num(cave.kills);
  }
  if (won && g?.teams?.[side]) {
    const team = g?.teams?.[side];
    const units = [...(team?.field || []), ...(team?.bench || [])].filter(Boolean);
    const alive = units.filter(u => !u.dead && num(u.hp) > 0);
    if (alive.length === 1 && num(alive[0].maxHp) > 0 && num(alive[0].hp) / num(alive[0].maxHp) <= .25) next.lastStand = 1;
    if (units.length >= 2 && alive.length === units.length && !num(team?.deathSerial) && !(team?.graveyard || []).some(u => u?.dead)) next.perfectWin = 1;
    if (num(g?.stats?.turns) >= 6 && num(g?.stats?.turns) <= 12) next.fastWin = 1;
    if (g?.mode === "online") next.onlineWins++;
    if (g?.bossRaid?.kind === "timeora") next.bossWins++;
  }
  return next;
}
