import { TimerManager } from "../runtime/timers.js";
// Owned mutable state. Imported by the subsystem and its explicit consumers.
export const state_ui_battle_state = {
  $: undefined,
  $$: undefined,
  selected: undefined,
  game: undefined,
  busy: undefined,
  onlineAutoCommandActive: undefined,
  onlineAutoCommandOwner: undefined,
  localAutoTurnTimerId: undefined,
  localAutoTurnOwner: undefined,
  localBackgroundAutoTurnOwner: undefined,
  localBattleBackgrounded: undefined,
  pendingSkill: undefined,
  lastLog: undefined,
  battleToken: undefined,
  visualEvents: undefined,
  visualHoldMs: undefined,
  lastBattleConfig: undefined,
  CombatStatPresentationOwner: undefined
};
import { state_engine_actions } from "../engine/actions.js";
import { attackStatOf, combatStats, eclipseBlocks, traitsActive } from "../engine/combat.js";
import { energyStore } from "../engine/energy.js";
import { card, cardHasCapability, firstSkillByEffect, firstSkillByTag, skillIdByEffect } from "../engine/entities.js";
import { fillFreezeActive, statusDescription } from "../engine/status-rules.js";
import { foxSingleCost } from "../features/foxious.js";
import { reactiveEnergyAmount, reactiveEnergyRule } from "../features/genocider.js";
import { fragmentDefense } from "../features/summons.js";
import { timeSetInputLock, state_features_timeora } from "../features/timeora.js";
import { showEnd } from "../online/connection.js";
import { systems } from "../runtime/systems.js";
import { processPendingTraitChoice, scheduleAI } from "./action-choices.js";
import { state_ui_action_panel } from "./action-panel.js";
import { escapeUIHTML } from "./cards.js";
import { render } from "./payment.js";
import { draw } from "./skill-notes.js";
export function initializeUiBattleState() {
  state_ui_battle_state.$ = s => document.querySelector(s);
  state_ui_battle_state.$$ = s => [...document.querySelectorAll(s)];
  state_ui_battle_state.selected = [];
  state_ui_battle_state.game = null;
  state_ui_battle_state.busy = false;
  state_ui_battle_state.onlineAutoCommandActive = false;
  state_ui_battle_state.onlineAutoCommandOwner = null;
  state_ui_battle_state.localAutoTurnTimerId = 0;
  state_ui_battle_state.localAutoTurnOwner = null;
  state_ui_battle_state.localBackgroundAutoTurnOwner = null;
  state_ui_battle_state.localBattleBackgrounded = false;
  state_ui_battle_state.pendingSkill = null;
  state_ui_battle_state.lastLog = 0;
  state_ui_battle_state.battleToken = 0;
  state_ui_battle_state.visualEvents = [];
  state_ui_battle_state.visualHoldMs = 0;
  state_ui_battle_state.lastBattleConfig = null;
  state_ui_battle_state.CombatStatPresentationOwner = (() => {
    const signed = value => `${value > 0 ? "+" : ""}${combatInt(value)}`;
    const project = unit => Object.freeze([Object.freeze({
      key: "attack",
      label: "공격",
      value: combatInt(attackStatOf(unit)),
      effectiveValue: combatInt(attackStatOf(unit))
    }), Object.freeze({
      key: "defense",
      label: "방어",
      value: combatInt(visibleDefense(unit) - appliedTraitDefense(unit)),
      effectiveValue: visibleDefense(unit)
    })].filter(item => item.value !== 0 || item.key === "defense" && item.effectiveValue !== 0));
    const render = (unit, options = {}) => {
      const className = String(options.className || "combat-stat-chip");
      return project(unit).map(item => {
        const title = item.key === "defense" ? `${item.label} 변화 ${signed(item.value)} · 현재 방어 ${combatInt(item.effectiveValue)}` : `${item.label} 변화 ${signed(item.value)}`;
        const value = item.key === "defense" && item.value === 0 ? combatInt(item.effectiveValue) : signed(item.value);
        return `<span class="${escapeUIHTML(className)}" data-combat-stat-key="${item.key}" data-combat-stat-value="${item.value}" title="${escapeUIHTML(title)}">${item.label} ${value}</span>`;
      }).join("");
    };
    return Object.freeze({
      project,
      render
    });
  })();
}
export function clearLocalAutoTurnTimer(reason = "clear") {
  if (state_ui_battle_state.localAutoTurnTimerId) TimerManager.clear(state_ui_battle_state.localAutoTurnTimerId);
  state_ui_battle_state.localAutoTurnTimerId = 0;
  if (state_ui_battle_state.localAutoTurnOwner) state_ui_battle_state.localAutoTurnOwner.clearedReason = String(reason);
  state_ui_battle_state.localAutoTurnOwner = null;
  return true;
}
export function scheduleLocalAutoTurnTimer(kind, delay, callback) {
  clearLocalAutoTurnTimer("replace");
  const owner = {
    gameRef: state_ui_battle_state.game,
    token: state_ui_battle_state.game?.token,
    serial: state_ui_battle_state.game?.turnSerial,
    battleId: state_ui_battle_state.game?.battleId || null,
    kind: String(kind || "automatic-turn"),
    scheduledAt: Date.now()
  };
  state_ui_battle_state.localAutoTurnOwner = owner;
  state_ui_battle_state.localAutoTurnTimerId = TimerManager.setTimeout(() => {
    if (state_ui_battle_state.localAutoTurnOwner !== owner) return;
    state_ui_battle_state.localAutoTurnTimerId = 0;
    state_ui_battle_state.localAutoTurnOwner = null;
    callback(owner);
  }, Math.max(0, Number(delay) || 0));
  return owner;
}
export function markLocalBattleBackground(reason = "background") {
  if (!state_ui_battle_state.game || state_ui_battle_state.game.mode === "online" || state_ui_battle_state.game?.bossRaid?.online || state_ui_battle_state.game.winner && !state_ui_battle_state.game?.bossRaid) return false;
  state_ui_battle_state.localBattleBackgrounded = true;
  state_ui_battle_state.localBackgroundAutoTurnOwner = state_ui_battle_state.localAutoTurnOwner || state_ui_battle_state.localBackgroundAutoTurnOwner;
  if (state_ui_battle_state.localAutoTurnOwner) state_ui_battle_state.localAutoTurnOwner.backgroundReason = String(reason);
  systems.AnimationEngine?.settleInterrupted?.(`local-background:${reason}`, state_ui_battle_state.game?.battleId || null);
  return true;
}
export function recoverLocalBattleAfterResume(reason = "foreground") {
  if (!state_ui_battle_state.localBattleBackgrounded) return false;
  state_ui_battle_state.localBattleBackgrounded = false;
  if (!state_ui_battle_state.game || state_ui_battle_state.game.mode === "online" || state_ui_battle_state.game?.bossRaid?.online) return false;
  if (state_ui_battle_state.game?.bossRaid && state_ui_battle_state.game.winner) {
    showEnd();
    return true;
  }
  if (state_ui_battle_state.game?.bossRaid && state_ui_battle_state.game.pendingTraitChoices?.[0]?.kind === "bossReward") {
    state_ui_battle_state.busy = false;
    processPendingTraitChoice();
    return true;
  }
  const owner = state_ui_battle_state.localAutoTurnOwner || state_ui_battle_state.localBackgroundAutoTurnOwner;
  state_ui_battle_state.localBackgroundAutoTurnOwner = null;
  const gameAtResume = state_ui_battle_state.game;
  const tokenAtResume = state_ui_battle_state.game.token;
  systems.AnimationEngine?.settleInterrupted?.(`local-resume:${reason}`, state_ui_battle_state.game.battleId || null);
  systems.AnimationEngine?.clearViewportFx?.();
  if (owner) {
    const sameTurn = owner.gameRef === state_ui_battle_state.game && owner.token === state_ui_battle_state.game.token && owner.serial === state_ui_battle_state.game.turnSerial;
    clearLocalAutoTurnTimer(`resume:${reason}`);
    if (sameTurn) {
      state_ui_battle_state.busy = false;
      state_ui_action_panel.ActionPanelConvergenceOwner.request(`local-resume:${reason}`);
      scheduleAI();
      return true;
    }
  }
  Promise.resolve().then(() => {
    if (state_ui_battle_state.game !== gameAtResume || state_ui_battle_state.game?.token !== tokenAtResume || state_ui_battle_state.game?.winner) return;
    if (typeof timeSetInputLock === "function" && state_features_timeora.timeInputLocked && !state_ui_battle_state.game?.pendingClockTurnAdvance) timeSetInputLock(false, false);
    if (!state_ui_battle_state.game?.pendingAnimation && !state_ui_battle_state.game?.pendingClockTurnAdvance) state_ui_battle_state.busy = false;
    render();
    if (!state_ui_battle_state.game?.pendingTraitChoices?.length && !state_ui_battle_state.pendingSkill) scheduleAI();
  });
  return true;
}
export function combatInt(value) {
  let n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
}
export function energyAmountText(value) {
  let halves = Math.max(0, Math.round(Number(value || 0) * 2)),
    whole = Math.floor(halves / 2),
    half = halves % 2;
  return `${whole || ""}${half ? "½" : ""}` || "0";
}
/** 코스트 문자열(예: "B *", "RRW")을 에너지 색 칩으로. 모르는 글자는 글자 그대로 둔다 */
export function costPipsHTML(text) {
  const t = String(text || "").replace(/없음/g, "").trim();
  if (!t) return `<span class="cost free">무료</span>`;
  // WorB처럼 둘 중 하나로 내는 코스트는 두 색을 반씩 칠한 한 칸이다
  const pip = x => /^[RWB]/.test(x) ? `<i class="pip ${x}" aria-hidden="true"></i>` : x === "*" ? `<i class="pip any" aria-hidden="true"></i>` : `<span>${x}</span>`;
  return `<span class="cost" aria-label="코스트 ${t}">${(t.match(/[RWB]or[RWB]|\S/g) || []).map(pip).join("")}</span>`;
}
/** arrivals[i]: 방금 들어온 칸의 움직임 { how: "gain" | "join", age: ms } */
export function storeHTML(store, arrivals = []) {
  return store.length ? store.map((e, i) => {
    const half = e.a === 0.5, now = arrivals[i];
    return `<span class="e ${e.c}${half ? " half" : ""}${now ? ` ${now.how}` : ""}"${now ? ` style="--age:${-now.age}ms"` : ""}>${e.c}${half ? "½" : ""}</span>`;
  }).join("") : '<span class="muted">없음</span>';
}
export function energyHTML(u, actor = null) {
  return storeHTML(energyStore(u, actor));
}
export function visibleDefense(u) {
  return combatInt(combatStats(state_ui_battle_state.game, u).defense);
}
/* 방어 '변화' 표시의 기준: 지금 적용 중인 방어 특성(특성 정지로 빠졌으면 0). */
export function appliedTraitDefense(u) {
  return combatInt(combatStats(state_ui_battle_state.game, u).traitDefense);
}
/** 카드 설명 맨 위: 지금 걸린 것들. 기술 설명과 같은 그림 메모로 그린다(왼쪽은 이름, 오른쪽은 내용). */
export function effectsHTML(u, scheduled = "") {
  const g = state_engine_actions.timeTraitGame || state_ui_battle_state.game || null, rows = [], statuses = [];
  const KEY = { paralyze: "para", freeze: "freeze", slow: "slow", poison: "poison", burn: "burn", traitSeal: "tseal", skillSeal: "sseal", healSeal: "hseal" };
  for (const [id, turns] of Object.entries(u.statuses || {})) {
    if (fillFreezeActive(u, id)) rows.push("{freeze} ? 에너지를 다 채울 때까지");
    else if (KEY[id]) statuses.push(`{${KEY[id]}:${combatInt(turns)}}`);
    else rows.push(statusDescription(u, id).replace(" · ", " ? "));
  }
  if (statuses.length) rows.unshift(statuses.join(" "));
  for (const [sid, d] of Object.entries(u.skillSeals || {})) rows.push(`${card(u).skills.find(x => x.id === sid)?.name || sid} ? {sseal:${d}}`);
  if (scheduled) rows.push(scheduled);
  if (u.graveUpConsumed) rows.push("그레이브업 ? 이미 씀");
  const gold = (u.hpProtectionBarriers || []).reduce((sum, x) => sum + (x.kind === "gold" ? x.amount : 0), 0);
  if (gold) rows.push(`사금 보호막 ? {B:${gold}} 자기 차례 끝에 20 감소`);
  const graveBarrier = (u.hpProtectionBarriers || []).find(x => x.healOnDecay === "graveUp" && x.amount > 0);
  if (graveBarrier) rows.push(`그레이브업 ? {B:${combatInt(graveBarrier.amount)}} 자기 차례마다 ${combatInt(graveBarrier.decayPerTurn)} 줄고 그만큼 HP 회복`);
  if (u.speedDelayTurns > 0) rows.push(`출전 지연 ? ${u.speedDelayTurns}턴`);
  if (u.hideHits) rows.push(`모래숨기 ? 다음 타격 ${u.hideHits}회 피해 -30`);
  if (u.queuedHeals?.length) rows.push(`예약 회복 ? ${u.queuedHeals.map(x => `{H:${combatInt(x.amount)}} ×${combatInt(x.remaining)}`).join(", ")}`);
  if (u.fireWingUntil != null) rows.push("화염날개 ? 다음 자기 차례 전까지 공격 피해 무효");
  if (u.fullInvulnerableUntilOwnTurn) rows.push("{inv} ? 다음 자기 차례 전까지");
  if (u.scheduledAction?.kind === "bloom") rows.push("피어나는생명 ? 대기 중 CC 무효");
  if (u.queuedSkillCostReduction) rows.push(`다음 자기 차례 ? 기술 코스트 -${u.queuedSkillCostReduction}`);
  if (u.turnSkillCostReduction) rows.push(`이번 자기 차례 ? 기술 코스트 -${u.turnSkillCostReduction}`);
  if (cardHasCapability(u, "eclipse") && eclipseBlocks(u)) rows.push("이클립스 ? 공격기술 피해 무효");
  if (cardHasCapability(u, "fragmentTrait")) {
    rows.push(`프레그먼트 ? {def:+${fragmentDefense(u)}}`);
    if (u.circuitLastGatherColor) rows.push(`직전에 모은 색 ? {${u.circuitLastGatherColor}}`);
    if (u.scheduledAction?.kind === "voltageBurst") rows.push(`볼티지버스트 ? 준비 ${u.scheduledAction.initialN - u.scheduledAction.remaining}/${u.scheduledAction.initialN}`);
  }
  if (firstSkillByEffect(u, "junglesVineWhip")) rows.push(`덩굴휩 첫 강탈 ? ${u.vineWhipFirstUsed ? "이미 씀" : "아직 안 씀"}`);
  if (cardHasCapability(u, "thresholdEnergy")) rows.push(`생명의 문턱 ? ${u.lifeThresholdUses || 0}/2번 씀`);
  if (firstSkillByEffect(u, "foxStrike")) rows.push(`스트라이크 요구색 ? ${gemToken(foxSingleCost(u))}`);
  if (firstSkillByTag(u, "copy") && u.memoryStrikeUses) rows.push(`메모리 스트라이크 코스트 ? ${gemToken(u.memoryStrikeSingleColor)} {any}`);
  if (u?.elixianResonance) rows.push("잔향 ? 자기 차례 시작마다 {H:10}");
  if (reactiveEnergyRule(u)) rows.push(`어둠 포식 ? {B} ${energyAmountText(reactiveEnergyAmount(u))}개 → 최대 HP +${traitsActive(u) ? combatInt(reactiveEnergyAmount(u) * 60) : 0}`);
  if (cardHasCapability(u, "timeControl")) {
    if (!traitsActive(u, g)) rows.push("타임프로텍트 ? 정지");
    rows.push(`타임리콜 ? ${u.usedOnce?.[skillIdByEffect(u, "timeRecall")] ? "이미 씀" : "아직 안 씀"}`);
  }
  return rows.length ? `<div class="now-list note">${draw(rows.join("\n"))}</div>` : "";
}
const gemToken = c => /^[RWB]$/.test(c || "") ? `{${c}}` : "{any}";
