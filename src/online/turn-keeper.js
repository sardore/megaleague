import { forcedRuleAction, legalActions } from "../engine/actions.js";
import { timeCommitPendingTurnAdvance, timeSetInputLock } from "../features/timeora.js";
import { state_runtime_input } from "../runtime/input.js";
import { systems } from "../runtime/systems.js";
import { afterAction, scheduleAI } from "../ui/action-choices.js";
import { state_ui_action_panel } from "../ui/action-panel.js";
import { state_ui_battle_state } from "../ui/battle-state.js";
import { state_ui_deck } from "../ui/deck.js";
import { state_online_commands } from "./commands.js";
import { normalizePendingSummonTurns } from "./emotes.js";
import { sessionRuntime } from "./session-model.js";

/* 차례는 타이머와 연출이 끝나면서 넘어간다. 앱을 오가거나 연결이 바뀌는 틈에 그것이 사라지면 판이 영영 멈춘다.
   그래서 1초마다 살펴, 넘길 것이 남았는데 아무것도 예약돼 있지 않은 차례를 다시 굴린다. */
const QUIET = 3500, CLOCK = 20000;   // 정상이면 이 안에 반드시 무언가 바뀐다
let seen = "", since = 0;

const automaticDue = () => Number(state_ui_battle_state.onlineAutoCommandOwner?.dueAt || 0);
function stuck(quiet) {
  const ui = state_ui_battle_state, g = ui.game, host = state_ui_deck.p2p?.role === "host";
  if (g.pendingClockTurnAdvance) return host && quiet > CLOCK ? "clock" : null;
  if (quiet < QUIET || g.pendingTraitChoices?.length || ui.pendingSkill || document.querySelector("#modal.open") || state_online_commands.OnlineActionAdmissionOwner.hasPending()) return null;
  if (host && (state_ui_deck.p2p.onlineStartPending || state_ui_deck.p2p.startCommitPacket && !state_ui_deck.p2p.startCommitAck)) return null;
  const summon = normalizePendingSummonTurns(g);
  if (summon) return summon.q.team === state_ui_deck.onlineSide && ui.busy ? "buttons" : null;
  const [team, slot] = g.order?.[g.turn] || [], actions = legalActions(g, team, slot);
  if (!actions.length || forcedRuleAction(actions)) return host && Date.now() > automaticDue() + QUIET ? "automatic" : null;
  return team === state_ui_deck.onlineSide && (ui.busy || !document.querySelector("#actionButtons button:not([disabled])")) ? "buttons" : null;
}
export function keepTurn(now = Date.now()) {
  const g = state_ui_battle_state.game, session = sessionRuntime.activeSession;
  if (!g || g.mode !== "online" || g.winner || g.paused || document.hidden || !session?.routesReady || session.machine.state !== "IN_BATTLE") { seen = ""; return null; }
  const key = [g.battleId, g.turnSerial, g.networkRevision].join();
  if (key !== seen) { seen = key; since = now; return null; }
  const why = stuck(now - since);
  if (!why) return null;
  since = now;
  systems.__megaRecordRecoveredError?.(new Error(`TURN_REVIVED:${why}`), "online.turn-keeper");
  if (why === "clock") {
    timeSetInputLock(false);
    if (timeCommitPendingTurnAdvance(g)) afterAction();
    return why;
  }
  state_runtime_input.InputLockManager.reconcileLegacyClock("turn-keeper");
  state_ui_battle_state.onlineAutoCommandOwner = null;
  state_ui_battle_state.onlineAutoCommandActive = false;
  state_ui_battle_state.busy = false;
  state_ui_action_panel.ActionPanelConvergenceOwner.request(`turn-keeper:${why}`, { force: true });
  scheduleAI();
  return why;
}
export function startTurnKeeper(scope) {
  return scope?.setInterval(() => keepTurn(), 1000, "online-turn-keeper", { phase: "SESSION" }) || 0;
}
