/* 모험: 스테이지 길. 상대 덱과 판마다 하나씩인 규칙, 어디까지 깼는지를 맡는다. 화면은 ui/road.js. */
const KEY = "megaleague.road";
export const CHEST_TICKETS = 3;
/* duel 은 세 장으로 한 칸, mega 는 네 장으로 두 칸 싸움이다. 처음 네 판은 한 칸이라 볼 것이 적다. */
export const STAGES = [
  { id: "1-1", league: "duel", foes: ["snail", "frog", "ember"] },
  { id: "1-2", league: "duel", foes: ["turtle", "bee", "tail"] },
  { id: "1-3", league: "duel", foes: ["mole", "boar", "birdKnight"], rule: "charged", chest: true },
  { id: "1-4", league: "duel", foes: ["magSnail", "frost", "cherryberry"] },
  { id: "1-5", league: "mega", foes: ["cherryberry", "snail", "magSnail", "bee"] },
  { id: "1-6", league: "mega", foes: ["flameflower", "axshrimp", "mantis", "birdKnight"], rule: "half", chest: true },
  { id: "1-7", league: "mega", foes: ["silvrae", "turtle", "magSnail", "mushroom"] },
  { id: "1-8", league: "mega", foes: ["flameflower", "cherryberry", "grange", "sunflower"], rule: "charged" },
  { id: "1-9", league: "mega", foes: ["silvrae", "birdKnight", "flappis", "cloud"], rule: "ambush" },
  { id: "1-10", league: "mega", foes: ["yggdrasil", "jungles", "flameflower", "cherryberry"], rule: "giant", chest: true, boss: true }
];
const everyone = g => ["P", "A"].flatMap(t => [...g.teams[t].field, ...g.teams[t].bench]).filter(Boolean);
const scaleHp = (u, by) => { u.maxHp = Math.round(u.maxHp * by); u.hp = Math.min(u.maxHp, Math.round(u.hp * by)); };
export const RULES = {
  charged: { text: "모두 에너지 2개로 시작", apply: g => { for (const u of everyone(g)) u.energy = [0, 1].map(() => ({ c: "RWB"[Math.floor(g.rng.next() * 3)], a: 1 })); } },
  half: { text: "모두 HP 절반", apply: g => { for (const u of everyone(g)) scaleHp(u, .5); } },
  ambush: { text: "상대가 먼저 시작", firstTeam: "A" },
  giant: { text: "이그드라실 HP 1.5배", apply: g => scaleHp(g.teams.A.field[0], 1.5) }
};
export const stageOf = id => STAGES.find(s => s.id === id) || null;
export function applyStage(g, stage) {
  g.stage = stage.id;
  RULES[stage.rule]?.apply?.(g);
}
export function createRoad(storage) {
  const read = () => {
    try {
      const s = JSON.parse(storage.getItem(KEY)), ids = list => Array.isArray(list) ? list.filter(stageOf) : [];
      return { clear: ids(s?.clear), chests: ids(s?.chests), stood: Number.isInteger(s?.stood) ? s.stood : 0 };
    } catch { return { clear: [], chests: [], stood: 0 }; }
  };
  let state = read();
  const save = () => { try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* 저장이 막히면 이번 접속 동안만 이어진다 */ } };
  const add = (list, id) => {
    state = read();
    if (state[list].includes(id)) return false;
    state[list].push(id);
    save();
    return true;
  };
  return {
    reload() { state = read(); },
    cleared: id => state.clear.includes(id),
    opened: id => state.chests.includes(id),
    /** 다음에 할 판. 다 깼으면 STAGES.length */
    get at() { const i = STAGES.findIndex(s => !state.clear.includes(s.id)); return i < 0 ? STAGES.length : i; },
    /** 길에 마지막으로 서 있던 자리. 이기고 돌아오면 여기서 다음 판으로 뛴다 */
    get stood() { return Math.min(state.stood, this.at); },
    stand(i) { state = read(); state.stood = i; save(); },
    win: id => !!stageOf(id) && add("clear", id),
    openChest(id) { return !!stageOf(id)?.chest && state.clear.includes(id) && add("chests", id); }
  };
}
let shared = null;
export const road = () => shared ??= createRoad((() => { try { return globalThis.localStorage; } catch { return null; } })());
