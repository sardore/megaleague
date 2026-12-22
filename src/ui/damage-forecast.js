// 예상 피해: 실제 엔진으로 기술을 한 번 써 보고, 대상 HP바에 깎일 만큼을 미리 보여 준다.
import { simExecute } from "../ai/search.js";
import { clone, RNG } from "../engine/entities.js";
import { endTurn } from "../engine/execution.js";
import { totalHpProtection } from "../features/elixian.js";
import { battlefieldCardForUid } from "../presentation/coordinates.js";
import { combatInt } from "./battle-state.js";

const bulk = u => ({ hp: u && !u.dead ? Math.max(0, Number(u.hp || 0)) : 0, guard: u && !u.dead ? Number(u.shield || 0) + totalHpProtection(u) : 0, dead: !u || !!u.dead });
const field = g => new Map(["P", "A"].flatMap(t => g.teams[t].field.filter(Boolean).map(u => [u.uid, bulk(u)])));
const everyone = g => new Map(["P", "A"].flatMap(t => [...g.teams[t].field, ...g.teams[t].bench].filter(Boolean).map(u => [u.uid, bulk(u)])));

/** 기술을 쓴 뒤의 판에서, 그냥 차례를 넘긴 판과 견줘 상대가 더 잃은 양. uid → { lo, hi, hpLo, hpHi, killLo, killHi } */
export function forecast(g, t, s, actions) {
  const foes = new Map([...field(g)].filter(([uid]) => g.teams[t === "P" ? "A" : "P"].field.some(u => u?.uid === uid && !u.dead)));
  if (!foes.size) return new Map();
  const idle = clone(g);
  idle.rng = new RNG(1); idle.logs = [];
  endTurn(idle, t, s, false);
  const rest = everyone(idle), out = new Map();
  for (const action of actions.slice(0, 24)) for (const edge of ["low", "high"]) {
    const start = clone(g);
    start.forecast = edge;
    const end = everyone(simExecute(start, t, s, action));
    const only = action.target && action.target.team !== t ? g.teams[action.target.team].field[action.target.slot]?.uid : null;
    for (const [uid, before] of foes) {
      if (only && uid !== only) continue;
      const after = end.get(uid) || { hp: 0, guard: 0, dead: true }, base = rest.get(uid) || before;
      const hp = Math.max(0, base.hp - after.hp), loss = hp + Math.max(0, base.guard - after.guard), kill = after.dead && !base.dead;
      const row = out.get(uid) || { lo: Infinity, hi: 0, hpLo: Infinity, hpHi: 0, killLo: true, killHi: false };
      row.lo = Math.min(row.lo, loss); row.hi = Math.max(row.hi, loss);
      row.hpLo = Math.min(row.hpLo, hp); row.hpHi = Math.max(row.hpHi, hp);
      row.killLo &&= kill; row.killHi ||= kill;
      out.set(uid, row);
    }
  }
  for (const [uid, row] of out) if (!(row.hi > 0)) out.delete(uid);
  return out;
}

export function clearForecast() {
  document.querySelectorAll(".forecast-bar,.forecast-chip").forEach(node => node.remove());
}
export function showForecast(g, t, s, actions) {
  clearForecast();
  let rows;
  try { rows = forecast(g, t, s, actions); } catch (error) { console.warn("예상 피해 계산 실패", error); return; }
  for (const [uid, row] of rows) {
    const card = battlefieldCardForUid(g, uid), bar = card?.querySelector(".hp-bar"), unit = [...g.teams.P.field, ...g.teams.A.field].find(u => u?.uid === uid);
    if (!bar || !unit) continue;
    const pct = n => Math.max(0, Math.min(100, n / unit.maxHp * 100));
    const now = pct(unit.hp), sure = pct(row.hpLo), maybe = pct(row.hpHi);
    bar.insertAdjacentHTML("beforeend", `<span class="forecast-bar maybe" style="left:${now - Math.min(now, maybe)}%;width:${Math.min(now, maybe)}%"></span><span class="forecast-bar sure" style="left:${now - Math.min(now, sure)}%;width:${Math.min(now, sure)}%"></span>`);
    const lo = combatInt(row.lo), hi = combatInt(row.hi), number = lo === hi ? hi : `${lo}~${hi}`;
    card.insertAdjacentHTML("beforeend", `<span class="forecast-chip${row.killLo ? " kill" : row.killHi ? " may-kill" : ""}">${row.killLo ? "처치" : `-${number}`}${!row.killLo && row.killHi ? "<b>처치 가능</b>" : ""}</span>`);
  }
}
