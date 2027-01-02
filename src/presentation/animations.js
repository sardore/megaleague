import { timePlayClockRotationOverlay } from "./clock-mirror.js";
import { bossPlayTimeStrikeFx } from "../features/boss-raid.js";
import { TimerManager } from "../runtime/timers.js";
import { playWellerVisual, wellerVisualHold } from './weller.js';
import { planVisuals, splitVisuals } from "./visual-plan.js";
import { playSkill } from "./skill-fx.js";
import { playSignature } from "./signature-fx.js";
import { playStorm, stormComing } from "./sandstorm.js";
import { actionSkillHasEffect } from "../engine/entities.js";
import { playFoxStrikeVisual } from "../features/foxious.js";
import { playGenociderVisual } from "../features/genocider.js";
import { playJcVisual } from "../features/summons.js";
import { timeCommitPendingTurnAdvance, timeMarkTimeline, timePlayHyperVisual, timePlayRecallVisual, timeSetInputLock, timeTrackVisualTimers, state_features_timeora } from "../features/timeora.js";
import { playInstantUnitPopup, showCombatNotice } from "./coordinates.js";
import { systems } from "../runtime/systems.js";
import { afterAction, scheduleAI } from "../ui/action-choices.js";
import { state_ui_battle_state } from "../ui/battle-state.js";
import { render } from "../ui/payment.js";
// How long the battle flow waits for the long, screen-wide effects (ms).
const VISUAL_HOLD_MS = {
  mutualEnergyTrade: 2300,
  eruptionFx: 2200,
  huveEarthquake: 2100,
  weatherFx: 2600,
  mysticBurst: 1900
};
export function playVisualsCoreBase() {
  if (typeof systems.ActionFaultInjector === "object") {
    try {
      systems.ActionFaultInjector.hit("vfx-before");
    } catch (error) {
      systems.PresentationFailureChannel?.emit?.({
        surface: "vfx",
        phase: "vfx-before",
        error: String(error),
        battleId: state_ui_battle_state.game?.battleId || state_ui_battle_state.game?.matchId || null,
        revision: Number(state_ui_battle_state.game?.networkRevision || 0)
      });
      queueMicrotask(() => systems.LifecycleManager?.continuity?.authoritativeSettled?.({
        reason: "presentation-failure",
        surface: "vfx"
      }));
      throw error;
    }
  }
  const events = state_ui_battle_state.visualEvents.splice(0);
  state_ui_battle_state.visualHoldMs = events.reduce((hold, v) => Math.max(hold, VISUAL_HOLD_MS[v.type] || 0), 0);
  const plan = planVisuals(events), gust = plan.find(({event}) => event.type === "weatherFx");
  if (gust) stormComing(gust.delay);
  plan.forEach(({event:v, delay, associated}) => TimerManager.setTimeout(() => {
    let arena = document.querySelector(".arena");
    if (v.type === "combatNotice") {
      showCombatNotice(v);
      return;
    }
    if (v.type === "weatherFx") return playStorm(arena);
    if (playSignature(arena, v, associated)) return;
    if (v.type === "skillFx" || v.type === "marineSkillFx") {
      playSkill(arena, v);
      return;
    }
    playInstantUnitPopup(v);
  }, delay));
}
/** 차례를 쥐고 있는 연출은 정해진 시간을 넘기지 못한다. 앱을 오가다 끊긴 연출을 기다리면 판이 멈춘다 */
const within = (work, ms = 9000) => Promise.race([work, new Promise(resolve => TimerManager.native.setTimeout(resolve, ms))]);
export function playVisuals() {
  const visualGame = state_ui_battle_state.game;
  const {raidStrikes, clocks, hypers, recalls, geno, weller, elixian, fox, jc, rest} =
    splitVisuals(state_ui_battle_state.visualEvents, actionSkillHasEffect);
  state_ui_battle_state.visualEvents = rest;
  raidStrikes.forEach((v, i) => TimerManager.setTimeout(() => bossPlayTimeStrikeFx(v), i * 100));
  if (clocks.length) timeSetInputLock(true, true);
  const tracked = timeTrackVisualTimers(() => {
    geno.forEach((v, i) => TimerManager.setTimeout(() => playGenociderVisual(v), i * 90));
    for (const e of elixian) {
      const fx = document.createElement("div");
      fx.className = "elixian-pulse-fx";
      document.body.appendChild(fx);
      TimerManager.setTimeout(() => fx.remove(), 760);
    }
    fox.forEach((v, i) => TimerManager.setTimeout(() => playFoxStrikeVisual(v), i * 70));
    jc.forEach((v, i) => TimerManager.setTimeout(() => playJcVisual(v), i * 70));
    const r = playVisualsCoreBase();
    weller.forEach((event, i) => TimerManager.setTimeout(() => playWellerVisual(event), i * 100));
    if (weller.length) state_ui_battle_state.visualHoldMs = Math.max(state_ui_battle_state.visualHoldMs, wellerVisualHold(weller));
    if (geno.length) state_ui_battle_state.visualHoldMs = Math.max(state_ui_battle_state.visualHoldMs, 1050);
    if (fox.length) state_ui_battle_state.visualHoldMs = Math.max(state_ui_battle_state.visualHoldMs, 1100);
    if (jc.some(v => v.type === "groundZeroDelayed")) state_ui_battle_state.visualHoldMs = Math.max(state_ui_battle_state.visualHoldMs, 2100);else if (jc.length) state_ui_battle_state.visualHoldMs = Math.max(state_ui_battle_state.visualHoldMs, 1250);
    const extras = [...hypers.map(timePlayHyperVisual), ...recalls.map(timePlayRecallVisual)];
    return {
      r,
      extras
    };
  });
  const extras = tracked.result?.extras || [];
  if (clocks.length) {
    state_ui_battle_state.visualHoldMs = Math.max(state_ui_battle_state.visualHoldMs, 4200);
    state_features_timeora.timeVisualChain = state_features_timeora.timeVisualChain.then(() => within(Promise.allSettled([tracked.done, ...extras]))).then(() => {
      if (state_ui_battle_state.game?.battleId !== visualGame?.battleId) return;
      timeSetInputLock(true, true);
      return within(timePlayClockRotationOverlay(clocks));
    }).finally(() => {
      document.querySelectorAll(".time-clock-action-overlay").forEach(overlay => overlay.remove());   // 기다리다 그만둔 시계가 화면을 덮은 채 남지 않게
      if (state_ui_battle_state.game?.battleId !== visualGame?.battleId) return;
      timeSetInputLock(false);
      timeMarkTimeline(state_ui_battle_state.game, "clockLockReleased");
      const advanced = state_ui_battle_state.game === visualGame && timeCommitPendingTurnAdvance(visualGame);
      try {
        if (advanced && typeof afterAction === "function") afterAction();else render();
      } catch (error) {
        systems.__megaRecordRecoveredError(error, "playVisuals.clock-finalize");
      }
      if (!advanced) {
        try {
          scheduleAI();
        } catch (error) {
          systems.__megaRecordRecoveredError(error, "playVisuals.scheduleAI");
        }
      }
    });
  }
  if (raidStrikes.length) state_ui_battle_state.visualHoldMs = Math.max(state_ui_battle_state.visualHoldMs, 620);
  return tracked.result?.r;
}
