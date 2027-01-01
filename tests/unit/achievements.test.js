import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { ACHIEVEMENTS, achievementProgress, resultAchievementProgress } from "../../src/app/achievements.js";
import { objectives, questLog } from "../../src/app/quests.js";
import { createCollection } from "../../src/app/collection.js";
import { recordAchievementEvent, recordAchievementStatus, battleAchievementMetrics } from "../../src/engine/achievement-metrics.js";
import { initializeCatalogCards } from "../../src/catalog/cards.js";
import { initializeEngineEntities, makeUnit } from "../../src/engine/entities.js";
import { initializeEngineEnergy } from "../../src/engine/energy.js";
import { initializeEngineCombat, dealDamage, heal, applyStatus } from "../../src/engine/combat.js";
import { initializeRuntimeConfig } from "../../src/runtime/config.js";
import { initializeRuntimeEntities, state_runtime_entities } from "../../src/runtime/entities.js";
import { systems } from "../../src/runtime/systems.js";

const unit = (uid, hp = 100) => ({ uid, entityId: uid, hp, maxHp: hp, dead: false });
const team = (...field) => ({ field, bench: [], graveyard: [], summons: [] });
const game = () => ({ matchId: "test", battleId: "test", mode: "human", logs: [], stats: { turns: 10 },
  teams: { P: team(unit("p"), unit("p2")), A: team(unit("a", 800), unit("a2", 500)) } });
const damage = (g, source, target, value, extra = {}) => recordAchievementEvent(g, {
  type: "DAMAGE_APPLIED", sourceEntityId: source, recipientEntityId: target,
  payload: { damageType: "attack", actualAppliedAmount: value, ...extra }
});
const healing = (g, source, target, value) => recordAchievementEvent(g, {
  type: "HEAL_APPLIED", sourceEntityId: source, recipientEntityId: target, payload: { actualAppliedAmount: value }
});
const store = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, String(value)) };
};
const cards = () => Array.from({ length: 70 }, (_, i) => ({ id: "c" + i, grade: 2 }));

test("업적 ID와 보상은 중복되지 않고 기존 업적과 충돌하지 않는다", () => {
  assert.equal(ACHIEVEMENTS.length, 20);
  assert.equal(new Set(ACHIEVEMENTS.map(x => x[0])).size, ACHIEVEMENTS.length);
  for (const [, , , goal, tickets] of ACHIEVEMENTS) assert.ok(goal > 0 && tickets > 0);
  const rows = objectives(questLog(null), { cleared: () => false, opened: () => false }, 11);
  assert.equal(new Set(rows.map(x => x.id)).size, rows.length);
  assert.equal(rows.length, 34); // 4 daily, 10 original lifetime, 20 new
});

test("한 타격과 다단 공격을 구분하고 아군/자해/무효 피해는 제외한다", () => {
  const g = game();
  damage(g, "p", "a", 180, { actionId: "one", shieldDamage: 100 });
  damage(g, "p", "a", 160, { actionId: "one" });
  damage(g, "p", "a2", 40, { actionId: "one" });
  damage(g, "p", "a", 310, { actionId: "two" });
  damage(g, "p", "p2", 500, { actionId: "three" });
  damage(g, "p", "a", 0);
  damage(g, "a", "p", 90, { actionId: "four" });
  assert.deepEqual(battleAchievementMetrics(g, "P"), {
    maxHit: 310, damage: 690, maxHeal: 0, healing: 0, maxShieldHit: 100, maxTargets: 2, statusCount: 0
  });
  assert.equal(battleAchievementMetrics(g, "A").damage, 90);
});

test("서로 다른 행동의 공격이나 비공격 피해는 동시 타격에 합치지 않는다", () => {
  const g = game();
  damage(g, "p", "a", 80, { actionId: "one" });
  damage(g, "p", "a2", 90, { actionId: "two" });
  damage(g, "p", "a", 500, { actionId: "two", damageType: "nonAttack" });
  assert.equal(battleAchievementMetrics(g).maxTargets, 1);
  assert.equal(battleAchievementMetrics(g).maxHit, 90);
  assert.equal(battleAchievementMetrics(g).damage, 670);
});

test("회복은 실제 아군 회복만, 상태이상은 적에게 부여한 서로 다른 종류만 집계한다", () => {
  const g = game();
  healing(g, "p", "p2", 105);
  healing(g, "p", "p", 20);
  healing(g, "p", "a", 900);
  healing(g, null, "p", 500);
  for (const s of ["poison", "slow", "burn", "poison", "unknown"]) recordAchievementStatus(g, g.teams.P.field[0], g.teams.A.field[0], s);
  recordAchievementStatus(g, "a", g.teams.A.field[1], "freeze");
  const p = battleAchievementMetrics(g);
  assert.deepEqual([p.maxHeal, p.healing, p.statusCount], [105, 125, 3]);
  assert.equal(battleAchievementMetrics(g, "A").statusCount, 0);
});

test("스냅샷 복원은 전투 지표도 되돌린다", () => {
  let g = game();
  damage(g, "p", "a", 100, { actionId: "one" });
  const snapshot = JSON.stringify(g);
  damage(g, "p", "a", 400, { actionId: "two" });
  g = JSON.parse(snapshot);
  assert.equal(battleAchievementMetrics(g).maxHit, 100);
  assert.equal(battleAchievementMetrics(g).damage, 100);
});

test("결과 반영, 승리 조건, 좀비굴 조건과 온라인 진영 구분", () => {
  const g = game();
  g.mode = "online";
  g.teams.A.field[0].hp = 100;
  g.teams.A.field[1].dead = true;
  damage(g, "a", "p", 320, { actionId: "a1" });
  let p = resultAchievementProgress(null, g, "A", true);
  assert.deepEqual([p.maxHit, p.damage, p.onlineWins, p.lastStand, p.fastWin, p.perfectWin], [320, 320, 1, 1, 1, 0]);
  const cave = { ...game(), bossRaid: { kind: "zombie", cave: { depth: 30, kills: 110 } } };
  p = resultAchievementProgress(p, cave, "P", false);
  assert.deepEqual([p.zombieDepth, p.zombieKills, p.onlineWins], [10, 110, 1]);
  p = resultAchievementProgress(p, { ...game(), bossRaid: { kind: "timeora" } }, "P", true);
  assert.equal(p.bossWins, 1);
  assert.equal(p.perfectWin, 1);
});

test("6행동 미만·관전·자동 대전은 제외하고 같은 결과는 한 번만 반영한다", () => {
  const disk = store(), c = createCollection(cards, disk);
  const g = game();
  g.bossRaid = { kind: "zombie", cave: { depth: 10, kills: 30 } };
  assert.equal(c.reward({ ...g, stats: { turns: 5 } }, false), 0);
  assert.equal(c.reward({ ...g, mode: "spectator" }, false), 0);
  assert.equal(c.reward({ ...g, mode: "aivai" }, false), 0);
  assert.ok(c.reward(g, false) > 0);
  assert.equal(c.reward(g, false), 0);
  const rows = c.missions();
  assert.equal(rows.find(x => x.id === "life/cave10").ready, true);
  assert.equal(rows.find(x => x.id === "life/caveKills50").current, 30);
  assert.ok(c.claimQuest("life/cave10") > 0);
  assert.equal(createCollection(cards, disk).claimQuest("life/cave10"), 0);
});

test("날짜 변경에도 업적과 수령 상태를 유지하고 이전 좀비굴 기록을 가져온다", () => {
  const old = questLog({ day: "2026-12-31", wins: 3, progress: { maxHit: 305 }, collected: ["life/hit300"] }, "2027-01-01");
  assert.equal(old.wins, 0);
  assert.equal(old.progress.maxHit, 305);
  assert.deepEqual(old.collected, ["life/hit300"]);
  assert.equal(achievementProgress({ damage: -5, healing: "bad" }).damage, 0);
  const disk = store({ "megaleague.zombieCave.bestDepth": "20" }), c = createCollection(cards, disk);
  assert.equal(c.missions().find(x => x.id === "life/cave10").ready, true);
  assert.ok(c.claimQuest("life/cave10") > 0);
  assert.equal(createCollection(cards, disk).missions().find(x => x.id === "life/cave10").done, true);
  assert.equal(achievementProgress({ zombieDepth: 30 }).zombieDepth, 10);
});

test("기존 모험·수집 업적과 신규 업적은 같은 화면에서 수령한다", () => {
  const disk = store({ "megaleague.road": JSON.stringify({ clear: [], stood: 0 }) });
  const c = createCollection(cards, disk);
  assert.equal(c.missions().find(x => x.id === "life/cards60").ready, false);
  const ids = c.missions().map(x => x.id);
  for (const removed of ["hit500", "cave20", "cave30", "caveRun12", "allStages"]) {
    assert.ok(!ids.includes("life/" + removed), removed);
  }
  assert.equal(ids.filter(id => id === "life/4-20").length, 1);
  // 수집가는 수가 커지는 순서로 붙어 있다
  const at = ids.indexOf("life/cards16");
  assert.deepEqual(ids.slice(at, at + 4), [16, 30, 50, 60].map(n => "life/cards" + n));
});

test("업적마다 서로 다른 제 그림이 있다", () => {
  const ids = ["cards16", "cards30", "cards50", ...ACHIEVEMENTS.map(x => x[0])];
  const art = ids.map(id => readFileSync(new URL(`../../assets/media/achievements/${id}.svg`, import.meta.url), "utf8"));
  for (const svg of art) assert.match(svg, /^<svg [^>]*viewBox="0 0 96 96">/);
  assert.equal(new Set(art).size, ids.length);
});

// Exercise the real damage/heal/status paths through the runtime event emitter.
initializeCatalogCards();
initializeEngineEntities();
initializeEngineEnergy();
initializeEngineCombat();
initializeRuntimeConfig();
initializeRuntimeEntities();
Object.defineProperty(systems, "BattleEventEngine", { value: state_runtime_entities.BattleEventEngine, configurable: true });

test("실제 전투 타격·회복·상태 적용이 런타임 업적 지표에 연결된다", () => {
  const p = makeUnit("boar", "p"), ally = makeUnit("turtle", "p2"), a = makeUnit("boar", "a");
  const g = { ...game(), variance: false, rng: { next: () => .99 }, teams: { P: team(p, ally), A: team(a) },
    pendingTransaction: { actionId: "action-1", teamId: "P" } };
  a.hp = a.maxHp = 500;
  a.shield = 110;
  dealDamage(g, p, a, { amount: 300 }, { id: "test", name: "test" });
  ally.hp = 30;
  heal(g, ally, 100, p);
  applyStatus(g, a, "poison", 2, p);
  const m = battleAchievementMetrics(g, "P");
  assert.equal(m.maxHit, 110); // normal shield discards overflow
  assert.equal(m.maxShieldHit, 110);
  assert.equal(m.maxHeal, 100);
  assert.equal(m.statusCount, 1);
  // A single actual hit, not the sum of hits or the pre-shield damage.
  g.pendingTransaction.actionId = "action-2";
  dealDamage(g, p, a, { amount: 300 }, { id: "test", name: "test" });
  assert.equal(battleAchievementMetrics(g, "P").maxHit, 300);
});

test("좀비 처치는 한 탐험 조건 없이 완료한 여러 탐험의 합계로 반영한다", () => {
  const c = createCollection(cards, store());
  for (const id of ["cave-a", "cave-b", "cave-c"]) {
    const g = { ...game(), matchId: id, bossRaid: { kind: "zombie", cave: { depth: 4, kills: 20 } } };
    assert.ok(c.reward(g, false) > 0);
    assert.equal(c.reward(g, false), 0);
  }
  const rows = c.missions();
  assert.equal(rows.find(x => x.id === "life/caveKills50").ready, true);
  assert.equal(rows.find(x => x.id === "life/caveKills100").current, 60);
});
