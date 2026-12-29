import { state_catalog_cards } from "../catalog/cards.js";

/* 뽑기와 모음. 폼이 있는 캐릭터는 가족이 한 칸이고, 등급은 가장 높은 폼을 따른다.
   여기에는 그림이 없다. 화면은 ui/draw.js 가 맡는다. */
export const GRADES = [2, 3, 3.5, 4, 4.5];
export const ODDS = { 2: .6, 3: .27, 3.5: .1, 4: .025, 4.5: .005 };
export const SHARDS = { 2: 1, 3: 2, 3.5: 4, 4: 8, 4.5: 20 };   // 겹쳤을 때 받는 별조각
export const priceOf = grade => SHARDS[grade] * 5;
export const HIGH = 4, STEADY = 30, PITY = 40;                 // 30번까지는 그대로, 그 뒤로 고르게 올라 40번째에는 반드시 4☆ 이상
export const START_TICKETS = 10;                               // 나머지는 길의 상자에 들어 있다(app/road.js)
/** 처음부터 가진 카드. 2☆ 열 장과 3☆ 두 장뿐이고, 그보다 센 카드는 뽑아서 얻는다. 앞의 네 장이 첫 덱이 된다 */
export const STARTERS = ["master", "heroncaptain", "turtle", "bee", "hermit", "mole", "boar", "ember", "frog", "cloud", "tail", "snail"];
const KEY = "megaleague.collection", MIN_TURNS = 6;

export function unitsOf(cards) {
  const units = new Map();
  for (const c of cards) {
    const id = c.formGroup || c.id, grade = Number.parseFloat(c.grade), unit = units.get(id);
    if (!unit) units.set(id, { id, card: c.id, grade });
    else if (grade > unit.grade) Object.assign(unit, { card: c.id, grade });
  }
  return [...units.values()].filter(unit => GRADES.includes(unit.grade));
}
/** 4☆ 이상이 나오지 않은 횟수에 따른 이번 확률 */
export function oddsAt(misses) {
  const base = ODDS[4] + ODDS[4.5], high = base + (1 - base) * Math.min(1, Math.max(0, misses + 1 - STEADY) / (PITY - STEADY));
  return Object.fromEntries(GRADES.map(g => [g, g >= HIGH ? ODDS[g] / base * high : ODDS[g] / (1 - base) * (1 - high)]));
}
export function rollGrade(misses, random) {
  const odds = oddsAt(misses);
  let left = random();
  for (const g of GRADES) if ((left -= odds[g]) < 0) return g;
  return HIGH;
}
export function rewardFor(game, won) {
  if (game.bossRaid?.cave) return 1 + Math.floor(game.bossRaid.cave.depth / 5);
  return won ? 2 : 1;
}
/** list: 캐릭터 칸을 돌려주는 함수. 카드는 시작하는 동안 나눠 등록되므로 쓸 때마다 묻는다 */
export function createCollection(list, storage, random = Math.random) {
  const fresh = () => ({ owned: [...STARTERS], tickets: START_TICKETS, shards: 0, misses: 0, claimed: [], shelved: [...STARTERS] });
  const count = n => Math.max(0, Math.floor(Number(n) || 0));
  const read = () => {
    try {
      const s = JSON.parse(storage.getItem(KEY));
      if (!Array.isArray(s?.owned)) return fresh();
      return { owned: s.owned, tickets: count(s.tickets), shards: count(s.shards), misses: count(s.misses), claimed: Array.isArray(s.claimed) ? s.claimed : [], shelved: Array.isArray(s.shelved) ? s.shelved : [...s.owned] };
    } catch { return fresh(); }
  };
  let state = read();
  const save = () => { try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* 저장이 막힌 브라우저에서는 이번 접속 동안만 이어진다 */ } };
  const owns = id => state.owned.includes(id);
  return {
    get units() { return list(); },
    owns,
    reload() { state = read(); },   // 다른 탭에서 쓴 만큼을 맞춘다
    get tickets() { return state.tickets; },
    get shards() { return state.shards; },
    get misses() { return state.misses; },
    get size() { return list().filter(u => owns(u.id)).length; },
    draw(n) {
      state = read();
      if (state.tickets < n) return null;
      state.tickets -= n;
      const got = Array.from({ length: n }, () => {
        const grade = rollGrade(state.misses, random), pool = list().filter(u => u.grade === grade), unit = pool[Math.floor(random() * pool.length)];
        state.misses = grade >= HIGH ? 0 : state.misses + 1;
        const isNew = !owns(unit.id), shards = isNew ? 0 : SHARDS[grade];
        if (isNew) state.owned.push(unit.id);
        state.shards += shards;
        return { ...unit, isNew, shards };
      });
      save();   // 연출 전에 확정한다. 도중에 새로고침해도 결과는 남는다
      return got;
    },
    buy(id) {
      state = read();
      const unit = list().find(u => u.id === id);
      if (!unit || owns(id) || state.shards < priceOf(unit.grade)) return false;
      state.shards -= priceOf(unit.grade);
      state.owned.push(id);
      save();
      return true;
    },
    /** 얻었지만 아직 수납장에 꽂히지 않은 카드 */
    get arrivals() { return state.owned.filter(id => !state.shelved.includes(id)); },
    shelve(id) { state = read(); if (!state.shelved.includes(id)) state.shelved.push(id); save(); },
    /** 길 위의 상자처럼 판 밖에서 얻는 뽑기권 */
    gain(n) { state = read(); state.tickets += count(n); save(); },
    /** 한 판에 한 번만. 받은 장수를 돌려준다 */
    reward(game, won) {
      const id = String(game?.matchId || game?.battleId || "");
      state = read();
      if (!id || game.mode === "aivai" || game.mode === "spectator" || (game.stats?.turns || 0) < MIN_TURNS || state.claimed.includes(id)) return 0;
      const n = rewardFor(game, won);
      state.tickets += n;
      state.claimed = [...state.claimed, id].slice(-30);
      save();
      return n;
    }
  };
}
let shared = null, units = [], counted = 0;
const allUnits = () => {
  if (counted !== state_catalog_cards.CARDS.length) { counted = state_catalog_cards.CARDS.length; units = unitsOf(state_catalog_cards.CARDS); }
  return units;
};
/** 저장소를 아예 못 쓰는 브라우저에서도 게임은 열려야 한다 */
const storage = () => { try { return globalThis.localStorage; } catch { return null; } };
export const collection = () => shared ??= createCollection(allUnits, storage());
export const ownsCard = c => !c || collection().owns(c.formGroup || c.id);
