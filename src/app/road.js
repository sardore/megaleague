/* 모험: 스테이지 길. 상대 덱과 판마다 하나씩인 규칙, 어디까지 깼는지를 맡는다. 화면은 ui/road.js. */
const KEY = "megaleague.road";
/* duel 은 세 장으로 한 칸, mega 는 네 장으로 두 칸 싸움이다. 처음 네 판은 한 칸이라 볼 것이 적다. chest 는 상자에 든 뽑기권 수, ban 은 내 덱에 못 넣는 등급이다. */
const pyramid = (n, foes, plus, rule, options = {}) => ({
  id: `4-${n}`, land: "pyramid", league: "mega", difficulty: "hard", ban: ["4☆", "4.5☆"], foes, plus, rule, ...options
});
export const STAGES = [
  { id: "1-1", league: "duel", foes: ["snail", "frog", "ember"] },
  { id: "1-2", league: "duel", foes: ["turtle", "bee", "tail"] },
  { id: "1-3", league: "duel", foes: ["mole", "boar", "birdKnight"], rule: "charged", chest: 6 },
  { id: "1-4", league: "duel", foes: ["ruby", "magSnail", "cherryberry"] },
  { id: "1-5", league: "mega", foes: ["cherryberry", "sunflower", "magSnail", "birdKnight"] },
  { id: "1-6", league: "mega", foes: ["flameflower", "axshrimp", "mantis", "birdKnight"], rule: "half", chest: 10 },
  { id: "1-7", league: "mega", foes: ["silvrae", "turtle", "magSnail", "mushroom"] },
  { id: "1-8", league: "mega", foes: ["flameflower", "cherryberry", "grange", "sunflower"], rule: "charged" },
  { id: "1-9", league: "mega", foes: ["silvrae", "shuvi", "magSnail", "turtle"], rule: "ambush" },
  { id: "1-10", league: "mega", foes: ["yggdrasil", "jungles", "flameflower", "cherryberry"], rule: "giant", chest: 13, boss: true },
  { id: "2-1", league: "mega", foes: ["mantaRay", "angler", "abigate", "phantomMuner"] },
  { id: "2-2", league: "mega", foes: ["aquamarine", "pearlClam", "eterna", "jetski"], rule: "tide" },
  { id: "2-3", league: "mega", foes: ["dragonfish", "hornSeahorse", "phantomMuner", "angler"], rule: "tide", chest: 6 },
  { id: "2-4", league: "mega", foes: ["kingprawn", "mantaRay", "abigate", "plesio"], rule: "shell" },
  { id: "2-5", league: "mega", foes: ["kingprawn", "dragonfish", "abigate", "aquamarine"] },
  { id: "2-6", league: "mega", foes: ["plesio", "wayli", "mantaRay", "phantomMuner"], rule: "half", chest: 10 },
  { id: "2-7", league: "mega", foes: ["dragonfish", "aquamarine", "heroncaptain", "abigate"], rule: "shell" },
  { id: "2-8", league: "mega", foes: ["eterna", "kingprawn", "wayli", "axshrimp"], rule: "tide" },
  { id: "2-9", league: "mega", foes: ["dragonfish", "plesio", "abigate", "wayli"], rule: "shell" },
  { id: "2-10", league: "mega", foes: ["wayli", "dragonfish", "plesio", "phantomMuner"], rule: "whale", chest: 13, boss: true },
  { id: "3-1", league: "mega", foes: ["ember", "bkeno", "ruby", "magSnail"] },
  { id: "3-2", league: "mega", foes: ["bkeno", "flameflower", "fang", "frog"], rule: "spark" },
  { id: "3-3", league: "mega", foes: ["ruby", "axshrimp", "bkeno", "sweetna"], rule: "charged", chest: 6 },
  { id: "3-4", league: "mega", foes: ["silvrae", "bkeno", "flappis", "ember"], rule: "ambush" },
  { id: "3-5", league: "mega", foes: ["huve", "ruby", "grange", "axshrimp"] },
  { id: "3-6", league: "mega", foes: ["bkeno", "wayli", "flameflower", "birdKnight"], rule: "half", chest: 10 },
  { id: "3-7", league: "mega", foes: ["bkeno", "eterna", "sweetna", "grange"], rule: "spark" },
  { id: "3-8", league: "mega", foes: ["toxious", "ruby", "bkeno", "silvrae"], rule: "crust" },
  { id: "3-9", league: "mega", foes: ["foxious", "bkeno", "elixian", "flappis"], rule: "spark" },
  { id: "3-10", league: "mega", foes: ["toxious", "foxious", "silvrae", "dragonfish"], rule: "caldera", chest: 13, boss: true },
  { id: "4-1", league: "mega", foes: ["antlion", "silvrae", "glassScorpion", "bkeno"], rule: "storm" },
  { id: "4-2", league: "mega", foes: ["circuit", "angel", "foxious", "silvrae"], rule: "mirage" },
  { id: "4-3", league: "mega", foes: ["timeora", "circuit", "wayli", "antlion"], ban: ["4☆"], chest: 6 },
  { id: "4-4", league: "mega", foes: ["eterna", "sweetna", "toxious", "antlion"], rule: "gale" },
  { id: "4-5", league: "mega", foes: ["antlion", "huve", "wayli", "dragonfish"], ban: ["4.5☆"], rule: "dust" },
  { id: "4-6", league: "mega", foes: ["huve", "genocider", "flappis", "antlion"], rule: "heat", chest: 10 },
  { id: "4-7", league: "mega", foes: ["silvrae", "ruby", "antlion", "bkeno"], ban: ["4☆", "4.5☆"] },
  { id: "4-8", league: "mega", foes: ["silvrae", "antlion", "glassScorpion", "toxious"], rule: "tempest" },
  { id: "4-9", league: "mega", foes: ["awakenedIruma", "huve", "timeora", "circuit"], ban: ["4.5☆"], rule: "mirage" },
  { id: "4-10", league: "mega", foes: ["antlion", "huve", "timeora", "awakenedIruma"], rule: "pit", chest: 13, boss: true },
  pyramid(11, ["antlion", "tumbleweed", "mantis", "sandcastle"], "tumbleweed", "pit"),
  pyramid(12, ["tumbleweed", "toxious", "glassScorpion", "snakeArmor"], "tumbleweed", "pursuit"),
  pyramid(13, ["glassScorpion", "antlion", "silvrae", "turtle"], "glassScorpion", "armory", { chest: 8 }),
  pyramid(14, ["antlion", "ember", "glassScorpion", "phantomMuner"], "antlion", "heat"),
  pyramid(15, ["antlion", "twinRam", "oasisCamel", "sandcastle"], "antlion", "tempest"),
  pyramid(16, ["tumbleweed", "antlion", "circuit", "phantomMuner"], "tumbleweed", "mirage", { chest: 12 }),
  pyramid(17, ["glassScorpion", "silvrae", "foxious", "snakeArmor"], "glassScorpion", "vault"),
  pyramid(18, ["rakeph", "antlion", "oasisCamel", "sandcastle"], "antlion", "dust"),
  pyramid(19, ["antlion", "glassScorpion", "toxious", "tumbleweed"], "antlion", "gale"),
  pyramid(20, ["rakeph", "oasisCamel", "tumbleweed", "sandcastle"], "rakeph", "throne", { chest: 15, boss: true })
];
/* 지도는 장 번호로 구분한다. 같은 장 안에서도 배경과 전투 장소는 달라질 수 있다. */
export const REGIONS = [
  { key: "forest", name: "깊은 숲" }, { key: "sea", name: "산호 바다" },
  { key: "volcano", name: "잿불 화산" }, { key: "desert", name: "신기루 사막" }
].map((region, i) => ({ ...region, first: STAGES.findIndex(s => s.id === `${i + 1}-1`) }));
export const regionAt = i => REGIONS.findLastIndex(r => r.first <= Math.max(0, i));
const side = (g, t) => [...g.teams[t].field, ...g.teams[t].bench].filter(Boolean), everyone = g => [...side(g, "P"), ...side(g, "A")];
const charge = (g, units) => { for (const u of units) u.energy = [0, 1].map(() => ({ c: "RWB"[Math.floor(g.rng.next() * 3)], a: 1 })); };
const scaleHp = (u, by) => { u.maxHp = Math.round(u.maxHp * by); u.hp = Math.min(u.maxHp, Math.round(u.hp * by)); };
/** 라운드마다, 차례마다 되풀이되는 규칙. 실제로 부는 일은 engine/weather.js 가 맡는다 */
const weather = w => g => { g.weather = { ...w, left: w.every || 0 }; };
export const RULES = {
  pursuit: { text: "상대 선공 · 회전초 HP 1.5배", firstTeam: "A", apply: g => scaleHp(g.teams.A.field[0], 1.5) },
  armory: { text: "상대 후열 실드 +60", apply: g => {
    for (const u of g.teams.A.bench) if (u) u.shield = (u.shield || 0) + 60;
  } },
  vault: { text: "상대 선봉 실드 +40", apply: g => {
    for (const u of g.teams.A.field) if (u) u.shield = (u.shield || 0) + 40;
  } },
  throne: { text: ["라케프 HP 1.5배 · 에너지 2개로 시작", "전원 3번 행동마다 모래바람: 내 필드 20 피해"], apply: g => {
    const boss = g.teams.A.field[0];
    scaleHp(boss, 1.5);
    charge(g, [boss]);
    weather({ name: "모래바람", every: 3, damage: 20 })(g);
  } },
  storm: { text: "전원 2번 행동마다 모래바람: 내 필드 20 피해", apply: weather({ name: "모래바람", every: 2, damage: 20 }) },
  mirage: { text: "신기루: 상대는 첫 공격을 피함", apply: g => { for (const u of side(g, "A")) u.mirage = true; } },
  heat: { text: "폭염: 기술을 안 쓰고 차례를 마치면 10 피해", apply: weather({ name: "폭염", idle: 10 }) },
  gale: { text: "전원 3번 행동마다 돌풍: 내 필드 20 피해, 후열과 자리 바꿈", apply: weather({ name: "돌풍", every: 3, damage: 20, swap: true }) },
  dust: { text: "전원 4번 행동마다 모래먼지: 내 필드 에너지 1개 제거", apply: weather({ name: "모래먼지", every: 4, energy: 1 }) },
  tempest: { text: "전원 4번 행동마다 모래폭풍: 내 필드 20 피해, 에너지 1개 제거", apply: weather({ name: "모래폭풍", every: 4, damage: 20, energy: 1 }) },
  pit: { text: ["모래지옥 HP 1.5배", "전원 3번 행동마다 모래바람: 내 필드 20 피해"], apply: g => { scaleHp(g.teams.A.field[0], 1.5); weather({ name: "모래바람", every: 3, damage: 20 })(g); } },
  spark: { text: "양쪽 선봉 모두 R 1개 추가", apply: g => {
    for (const t of ["P", "A"]) for (const u of g.teams[t].field) if (u) u.energy.push({ c: "R", a: 1 });
  } },
  crust: { text: "양쪽 후열 실드 +50", apply: g => {
    for (const t of ["P", "A"]) for (const u of g.teams[t].bench) if (u) u.shield = (u.shield || 0) + 50;
  } },
  caldera: { text: "톡시어스 HP 1.5배", apply: g => scaleHp(g.teams.A.field[0], 1.5) },
  charged: { text: "모두 에너지 2개로 시작", apply: g => charge(g, everyone(g)) },
  half: { text: "모두 HP 절반", apply: g => { for (const u of everyone(g)) scaleHp(u, .5); } },
  ambush: { text: "상대가 먼저 시작", firstTeam: "A" },
  shell: { text: "상대 실드 +50", apply: g => { for (const u of side(g, "A")) u.shield = (u.shield || 0) + 50; } },
  tide: { text: "상대 에너지 2개로 시작", apply: g => charge(g, side(g, "A")) },
  giant: { text: "이그드라실 HP 1.5배", apply: g => scaleHp(g.teams.A.field[0], 1.5) },
  whale: { text: "웨이리 HP 1.5배", apply: g => scaleHp(g.teams.A.field[0], 1.5) }
};
/** 그 판의 덱을 기억하는 자리. 등급을 막은 판의 덱이 평소 덱을 덮지 않게 따로 둔다 */
export const teamKey = stage => [stage.league, ...(stage.ban || [])].join("/");
/** 못 데려가는 등급 */
export const banText = stage => stage?.ban?.length ? stage.ban.join("·") + " 불가" : "";
export const stageOf = id => STAGES.find(s => s.id === id) || null;
/** 그 판이 벌어지는 땅. 모험이 아니면 빈 글자 */
export const landOf = id => { const i = STAGES.findIndex(s => s.id === id); return i < 0 ? "" : STAGES[i].land || REGIONS[regionAt(i)].key; };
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
