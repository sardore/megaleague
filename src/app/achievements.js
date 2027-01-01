import { battleAchievementMetrics } from "../engine/achievement-metrics.js";

// id, title, condition, goal, tickets, progress key. 그림은 assets/media/achievements/<id>.svg
export const ACHIEVEMENTS = Object.freeze([
  ["cards60", "수집가 60", "서로 다른 캐릭터 60종 보유", 60, 8, "cards"],
  ["hit150", "강타 입문", "타격 한 번에 150 피해", 150, 2, "maxHit"],
  ["hit300", "삼백의 일격", "타격 한 번에 300 피해", 300, 4, "maxHit"],
  ["cleave", "동시 타격", "한 행동으로 적 2명에게 피해", 2, 3, "maxTargets"],
  ["shield100", "철벽", "타격 한 번에 실드 100 제거", 100, 3, "maxShieldHit"],
  ["heal100", "응급 처치", "한 번에 아군 HP 100 회복", 100, 3, "maxHeal"],
  ["heal500", "전장의 의무관", "아군 HP 누적 500 회복", 500, 5, "healing"],
  ["damage1000", "전투 숙련", "누적 1,000 피해", 1000, 4, "damage"],
  ["damage5000", "전장의 포화", "누적 5,000 피해", 5000, 8, "damage"],
  ["status3", "상태이상 설계자", "한 판에 상태이상 3종 부여", 3, 4, "maxStatus"],
  ["fastWin", "전광석화", "12행동 안에 승리", 1, 3, "fastWin"],
  ["perfectWin", "전원 귀환", "아무도 쓰러지지 않고 승리", 1, 4, "perfectWin"],
  ["lastStand", "마지막 한 명", "혼자 남아 HP 25% 이하로 승리", 1, 5, "lastStand"],
  ["online1", "온라인 첫 승", "온라인 대전 1승", 1, 3, "onlineWins"],
  ["online5", "온라인 5승", "온라인 대전 누적 5승", 5, 6, "onlineWins"],
  ["cave5", "굴 입구 너머", "좀비굴 지하 5층 도달", 5, 3, "zombieDepth"],
  ["cave10", "지하 탐험가", "좀비굴 지하 10층 도달", 10, 5, "zombieDepth"],
  ["caveKills50", "좀비 사냥꾼", "좀비 누적 50마리 처치", 50, 5, "zombieKills"],
  ["caveKills100", "좀비 토벌대", "좀비 누적 100마리 처치", 100, 8, "zombieKills"],
  ["raid1", "붉은 시계의 끝", "붉은 타임오러 보스전 승리", 1, 8, "bossWins"]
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
