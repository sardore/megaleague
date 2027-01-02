import { state_runtime_execute } from "../runtime/execute.js";
// Owned mutable state. Imported by the subsystem and its explicit consumers.
export const state_online_commands = {
  ONLINE_TURN_SYNC_VERSION: undefined,
  onlineAuthoritativeRevision: undefined,
  OnlineActionAdmissionOwner: undefined
};
import { unitAt } from "../engine/actions.js";
import { execute } from "../engine/execution.js";
import { applyManualSummonAction, normalizePendingSummonTurns } from "./emotes.js";
import { applyAuthoritativeOnlineState, sendAuthoritativeOnlineState, stateOnTheWay } from "./snapshots.js";
import { Pace, backlog, lineOf } from "./pace.js";
import { sessionRuntime } from "./session-model.js";
import { onlineStartIdentity, scheduleOnlineStartCommittedRetry, sendOnlineStartCommitted } from "./start.js";
import { systems } from "../runtime/systems.js";
import { afterAction, scheduleAI } from "../ui/action-choices.js";
import { state_ui_battle_state } from "../ui/battle-state.js";
import { state_ui_deck } from "../ui/deck.js";
export function initializeOnlineCommands() {
  state_online_commands.ONLINE_TURN_SYNC_VERSION = "mega-online-turn-sync-r7";
  state_online_commands.onlineAuthoritativeRevision = 0;
  state_online_commands.OnlineActionAdmissionOwner = (() => {
    let pending = null;
    let retryTimer = 0;
    let stateProbeTimer = 0;
    let commandSerial = 0;
    const pace = new Pace({ most: 8000 });
    const line = () => lineOf(sessionRuntime.activeSession);
    const hostResults = new Map();
    const resolutionTrace = [];
    const sessionScope = () => systems.OnlineRuntime?.sessionScope || null;
    const cancelTimer = timerId => {
      if (!timerId) return false;
      return sessionScope()?.cancel?.(timerId) === true;
    };
    const clearRetry = () => {
      if (retryTimer) cancelTimer(retryTimer);
      retryTimer = 0;
    };
    const immutablePending = () => pending ? Object.freeze({
      actionId: String(pending.packet.actionId || ""),
      expectedTurnSerial: Number(pending.packet.expectedTurnSerial ?? -1),
      attempts: Number(pending.attempts || 0),
      acked: !!pending.acked,
      suspended: !!pending.suspendedAt,
      createdAt: Number(pending.createdAt || 0)
    }) : null;
    const view = () => Object.freeze({
      pending: immutablePending(),
      pendingActionId: String(pending?.packet?.actionId || "") || null,
      hostCommandResults: hostResults.size,
      hostResolutionTrace: Object.freeze([...hostResults.entries()].slice(-40).map(([actionId, result]) => Object.freeze({
        actionId,
        ...result
      }))),
      authoritativeRevision: Number(state_online_commands.onlineAuthoritativeRevision || 0),
      stateProbeActive: !!stateProbeTimer,
      resolutionTrace: Object.freeze(resolutionTrace.slice(-40).map(row => Object.freeze({
        ...row
      })))
    });
    const hasPending = () => !!pending;
    const pendingActionId = () => String(pending?.packet?.actionId || "") || null;
    const clearPending = ({
      unlock = true,
      resolution = "cleared"
    } = {}) => {
      const previous = pending;
      clearRetry();
      pace.clear();
      pending = null;
      if (previous) {
        resolutionTrace.push(Object.freeze({
          at: Date.now(),
          actionId: previous.packet?.actionId || null,
          expectedTurnSerial: Number(previous.packet?.expectedTurnSerial ?? -1),
          resolution: String(resolution || "cleared"),
          attempts: Number(previous.attempts || 0)
        }));
        if (resolutionTrace.length > 160) resolutionTrace.splice(0, resolutionTrace.length - 96);
      }
      if (unlock && (state_ui_battle_state.game?.mode === "online" || state_ui_battle_state.game?.bossRaid?.online) && !state_ui_battle_state.game?.paused && !state_ui_battle_state.game?.winner) {
        state_ui_battle_state.busy = false;
        systems.OnlineRuntime?.projection?.request?.(`online-action-settled:${resolution}`, {
          phase: "IN_BATTLE",
          canonicalRevision: Number(state_ui_battle_state.game?.networkRevision || 0)
        });
      }
      return !!previous;
    };
    const sendPending = () => {
      if (!pending || !state_ui_deck.p2p?.connected || pending.suspendedAt) return false;
      if (pace.waiting(line()) || pending.attempts && backlog(sessionRuntime.activeSession) > 0) return false;
      pace.sent(pending.acked ? "state" : "action", line());
      pending.attempts++;
      pending.lastSentAt = Date.now();
      if (!pending.acked) return onlineSafeSend(pending.packet);
      return onlineSafeSend({
        type: "stateRequest",
        protocol: state_online_commands.ONLINE_TURN_SYNC_VERSION,
        mode: pending.packet.mode || "PVP",
        matchId: pending.packet.matchId,
        actionId: pending.packet.actionId,
        knownTurnSerial: Number(state_ui_battle_state.game?.turnSerial ?? -1),
        knownRevision: Number(state_ui_deck.p2p?.lastAuthoritativeRevision || state_ui_battle_state.game?.networkRevision || 0)
      });
    };
    const queue = packet => {
      const scope = sessionScope();
      if (pending || !scope || scope.closed) return false;
      const frozenPacket = Object.freeze({
        ...packet,
        action: Object.freeze(JSON.parse(JSON.stringify(packet.action || {})))
      });
      pending = {
        packet: frozenPacket,
        attempts: 0,
        acked: false,
        createdAt: Date.now(),
        lastSentAt: 0,
        suspendedAt: 0
      };
      state_ui_battle_state.busy = true;
      systems.OnlineRuntime?.projection?.request?.("online-action-pending", {
        phase: "IN_BATTLE",
        canonicalRevision: Number(state_ui_battle_state.game?.networkRevision || 0),
        surfaceIntent: "PRESERVE_LOCAL_INPUT"
      });
      sendPending();
      retryTimer = scope.setInterval(sendPending, 650, "online-action-command-retry", {
        phase: "SESSION"
      });
      return true;
    };
    const nextActionId = g => {
      const generation = Number(systems.OnlineRuntime?.identity?.().generation || 0);
      return `${onlineCurrentMatchId()}:generation:${generation}:turn:${Number(g?.turnSerial || 0)}:command:${++commandSerial}`;
    };
    const guestOwns = (g, t, s) => {
      if (!g || g !== state_ui_battle_state.game || state_ui_deck.p2p?.role !== "guest") return false;
      const active = g.order?.[g.turn] || [];
      if (active[0] !== t || Number(active[1]) !== Number(s)) return false;
      if (g?.bossRaid?.online) {
        if (t !== "P" || !systems.__redTimeoraBossRaid?.localControlsCurrent?.(g)) return false;
        const unit = unitAt(g, t, s);
        return unit ? unit.bossOwner === "guest" : g.bossRaid.slotOwners?.[s] === "guest";
      }
      return g.mode === "online" && t === state_ui_deck.onlineSide;
    };
    const requestAction = (g, t, s, action) => {
      if (!guestOwns(g, t, s)) return false;
      const actionId = String(action?.actionId || nextActionId(g));
      return queue({
        type: "actionRequest",
        protocol: state_online_commands.ONLINE_TURN_SYNC_VERSION,
        mode: g?.bossRaid?.online ? "BOSS_COOP" : "PVP",
        matchId: onlineCurrentMatchId(),
        actionId,
        expectedTurnSerial: Number(g.turnSerial || 0),
        expectedTurn: Number(g.turn || 0),
        team: t,
        slot: Number(s),
        action: {
          ...(action || {}),
          actionId
        }
      });
    };
    const admit = function (g, t, s, action, opt = {}) {
      const live = !opt?.sim && g && (g === state_ui_battle_state.game || opt?.r48Live === true);
      if (!live) return state_runtime_execute.CanonicalActionTransactionOwner.execute(g, t, s, action, opt);
      const online = g === state_ui_battle_state.game && (g?.mode === "online" || g?.bossRaid?.online);
      if (online && g.bossRaid?.online && (g.pendingTraitChoices?.length || normalizePendingSummonTurns(g))) return false;
      if (online && state_ui_deck.p2p?.role === "guest") return guestOwns(g, t, s) ? requestAction(g, t, s, action) : false;
      if (online && state_ui_deck.p2p?.role !== "host") return false;
      if (online) {
        const current = g.order?.[g.turn] || [],
          source = String(opt?.admissionSource || "local-input");
        if (current[0] !== t || Number(current[1]) !== Number(s)) return false;
        if (source === "host-automatic") {
          // 협동전의 적은 호스트가 조종하는 AI다. PVP와 아군의 자동 행동은 기존 강제 행동만 허용한다.
          const raidAI = g.bossRaid?.online && t === "A";
          const forced = ["scheduled", "sequence", "speedDelay", "noLegalPass", "bossPassEmpty"].includes(action?.type);
          if (!forced && !(raidAI && ["gather", "skill", "dualPass", "deploy"].includes(action?.type))) return false;
        }
        if (source === "local-input") {
          if (g?.bossRaid?.online) {
            const unit = unitAt(g, t, s);
            if (t !== "P" || (unit ? unit.bossOwner !== "host" : g.bossRaid.slotOwners?.[s] !== "host")) return false;
          } else if (t !== state_ui_deck.onlineSide) return false;
        } else if (!['host-remote', 'host-automatic'].includes(source)) return false;
      }
      return state_runtime_execute.CanonicalActionTransactionOwner.execute(g, t, s, action, opt);
    };
    const submitManualSummon = (g, q, u, owner, action) => {
      if (!g || !q || !u || !owner || !action) return false;
      const canonicalAction = {
        ...action,
        actionId: q.actionId,
        transactionId: q.transactionId,
        sourceInstanceId: u.uid
      };
      const coop = !!g.bossRaid?.online;
      if (g.mode === "spectator" || g.bossRaid && (q.team !== "P" || g.pendingTraitChoices?.length)) return false;
      if (coop && owner.bossOwner !== state_ui_deck.p2p?.role) return false;
      if ((coop || g.mode === "online") && state_ui_deck.p2p?.role === "guest") {
        if ((!coop && q.team !== state_ui_deck.onlineSide) || hasPending()) return false;
        return queue({
          type: "actionRequest",
          protocol: state_online_commands.ONLINE_TURN_SYNC_VERSION,
          mode: coop ? "BOSS_COOP" : "PVP",
          commandKind: "summon",
          matchId: onlineCurrentMatchId(),
          actionId: q.actionId,
          transactionId: q.transactionId,
          expectedTurnSerial: Number(g.turnSerial || 0),
          expectedTurn: Number(g.turn || 0),
          team: q.team,
          summonUid: u.uid,
          ownerUid: owner.uid,
          action: canonicalAction
        });
      }
      if ((coop || g.mode === "online") && state_ui_deck.p2p?.role !== "host") return false;
      if (g.mode === "online" && q.team !== state_ui_deck.onlineSide) return false;
      const ownerSlot = Math.max(0, Number(g.teams?.[q.team]?.field?.findIndex(unit => unit?.uid === owner.uid) ?? 0));
      const accepted = systems.CanonicalActionTransactionOwner.execute(g, q.team, ownerSlot, canonicalAction, {
        admissionSource: "manual-summon"
      }, (state, team, slot, admitted) => applyManualSummonAction(state, team, u.uid, admitted));
      if (accepted) afterAction();else systems.OnlineRuntime?.projection?.request?.("manual-summon-rejected", {
        phase: "IN_BATTLE",
        canonicalRevision: Number(g.networkRevision || 0),
        surfaceIntent: "PRESERVE_LOCAL_INPUT"
      });
      return !!accepted;
    };
    const cacheResult = (actionId, accepted, reason) => {
      hostResults.set(actionId, Object.freeze({
        accepted: !!accepted,
        reason: String(reason || "")
      }));
      if (hostResults.size > 256) hostResults.delete(hostResults.keys().next().value);
    };
    const resolutionFor = actionId => {
      const id = String(actionId || ""),
        cached = id ? hostResults.get(id) : null;
      return id ? {
        actionId: id,
        status: cached ? cached.accepted ? "accepted" : "rejected" : "unknown",
        reason: cached ? cached.reason || (cached.accepted ? "accepted-by-authority" : "rejected-by-authority") : "not-observed-by-authority"
      } : null;
    };
    /** 행동은 받았지만 시계 연출이 끝나야 차례가 넘어간다. 그 전에 끝났다고 답하면 참가자의 버튼이 먼저 켜지고, 그때 누른 것은 버려진다 */
    const committing = actionId => !!actionId && !!state_ui_battle_state.game?.pendingClockTurnAdvance && state_ui_deck.p2p?.__pendingAuthoritativeAck === actionId;
    /** 되물음에 답한다. 그 답이 담긴 판이 이미 가는 중이면 또 보내지 않는다 */
    const answer = actionId => {
      const id = committing(actionId) ? "" : String(actionId || ""),
        cached = id ? hostResults.get(id) : null;
      if (stateOnTheWay(id)) return false;
      return sendAuthoritativeOnlineState([], cached?.accepted ? id : null, true, resolutionFor(id));
    };
    const receiveActionRequest = msg => {
      const bossMode = !!state_ui_battle_state.game?.bossRaid?.online,
        expectedMode = bossMode ? "BOSS_COOP" : "PVP";
      if (msg?.mode !== expectedMode || state_ui_deck.p2p?.role !== "host" || !state_ui_battle_state.game || !(state_ui_battle_state.game.mode === "online" || bossMode)) return false;
      const actionId = String(msg?.actionId || ""),
        localMatch = onlineCurrentMatchId(),
        incomingMatch = String(msg?.matchId || "");
      if (!actionId || incomingMatch && incomingMatch !== localMatch) return false;
      const cached = hostResults.get(actionId);
      if (cached) {
        onlineSafeSend({
          type: "commandAck",
          protocol: state_online_commands.ONLINE_TURN_SYNC_VERSION,
          mode: expectedMode,
          matchId: localMatch,
          actionId,
          accepted: cached.accepted,
          reason: cached.reason || "duplicate",
          turnSerial: state_ui_battle_state.game.turnSerial
        });
        answer(actionId);
        return true;
      }
      const current = state_ui_battle_state.game.order?.[state_ui_battle_state.game.turn] || [];
      let valid = Number(msg.expectedTurnSerial) === Number(state_ui_battle_state.game.turnSerial) && Number(msg.expectedTurn) === Number(state_ui_battle_state.game.turn);
      let summon = null;
      if (msg.commandKind === "summon") {
        summon = normalizePendingSummonTurns(state_ui_battle_state.game);
        const owned = bossMode ? summon?.q.team === "P" && summon.owner.bossOwner === "guest" && !state_ui_battle_state.game.pendingTraitChoices?.length : summon?.q.team === "A";
        valid = valid && owned && msg.team === summon.q.team && summon.u.uid === msg.summonUid && summon.owner.uid === msg.ownerUid && actionId === summon.q.actionId && msg.transactionId === summon.q.transactionId;
      } else if (bossMode) {
        const currentUnit = unitAt(state_ui_battle_state.game, current[0], current[1]);
        const guestOwnsSlot = currentUnit?.bossOwner === "guest" || !currentUnit && state_ui_battle_state.game.bossRaid?.slotOwners?.[current[1]] === "guest";
        valid = valid && current[0] === "P" && msg.team === "P" && Number(current[1]) === Number(msg.slot) && guestOwnsSlot;
      } else valid = valid && msg.team === "A" && current[0] === "A" && Number(current[1]) === Number(msg.slot);
      if (!valid) {
        cacheResult(actionId, false, "stale-turn");
        onlineSafeSend({
          type: "commandAck",
          protocol: state_online_commands.ONLINE_TURN_SYNC_VERSION,
          mode: expectedMode,
          matchId: localMatch,
          actionId,
          accepted: false,
          reason: "stale-turn",
          turnSerial: state_ui_battle_state.game.turnSerial
        });
        sendAuthoritativeOnlineState([], null, true, resolutionFor(actionId));
        return false;
      }
      const admittedAction = {
        ...(msg.action || {}),
        actionId
      };
      let accepted = false,
        rejectionReason = "invalid-action";
      try {
        accepted = summon ? !!systems.CanonicalActionTransactionOwner.execute(state_ui_battle_state.game, msg.team, Number(current[1] || 0), admittedAction, {
          admissionSource: "host-remote"
        }, (state, team, slot, a) => applyManualSummonAction(state, team, summon.u.uid, a)) : !!execute(state_ui_battle_state.game, msg.team, Number(msg.slot), admittedAction, {
          admissionSource: "host-remote"
        });
      } catch (error) {
        rejectionReason = `execution-error:${error?.name || "Error"}:${error?.message || String(error)}`;
        systems.__megaRecordRecoveredError?.(error, "online-action-admission.receive");
        accepted = false;
      }
      cacheResult(actionId, accepted, accepted ? "" : rejectionReason);
      if (accepted) {
        state_ui_deck.p2p.__pendingAuthoritativeAck = actionId;
        afterAction();
      } else sendAuthoritativeOnlineState([], null, true, resolutionFor(actionId));
      onlineSafeSend({
        type: "commandAck",
        protocol: state_online_commands.ONLINE_TURN_SYNC_VERSION,
        mode: expectedMode,
        matchId: localMatch,
        actionId,
        accepted,
        reason: accepted ? "" : rejectionReason,
        turnSerial: state_ui_battle_state.game.turnSerial
      });
      return accepted;
    };
    const settle = msg => {
      if (!pending) return Object.freeze({
        settled: false,
        status: "none"
      });
      const actionId = String(pending.packet.actionId || ""),
        resolution = msg?.actionResolution || null;
      let status = "pending";
      if (actionId && String(msg?.ackActionId || "") === actionId) status = "accepted";else if (actionId && String(resolution?.actionId || "") === actionId && ["accepted", "rejected", "unknown"].includes(String(resolution?.status || ""))) status = String(resolution.status);else if (Number(msg?.turnSerial) !== Number(pending.packet.expectedTurnSerial)) status = "superseded";
      if (status === "pending") return Object.freeze({
        settled: false,
        status,
        actionId
      });
      clearPending({
        unlock: false,
        resolution: `authority:${status}`
      });
      state_ui_battle_state.busy = false;
      if (status !== "accepted") state_ui_battle_state.actionNotice = { turnSerial: Number(state_ui_battle_state.game?.turnSerial || 0), text: "행동이 전해지지 않음. 다시 고르기" };
      return Object.freeze({
        settled: true,
        status,
        actionId
      });
    };
    const requestResolution = (reason = "authoritative-resume") => {
      if (!pending || !state_ui_deck.p2p?.connected || pace.waiting(line())) return false;
      pace.sent("resume", line());
      pending.reconciliationRequestedAt = Date.now();
      pending.reconciliationReason = String(reason);
      return !!systems.OnlineRuntime?.sendControl?.({
        type: "stateRequest",
        protocol: state_online_commands.ONLINE_TURN_SYNC_VERSION,
        mode: pending.packet.mode || "PVP",
        matchId: pending.packet.matchId || onlineCurrentMatchId(),
        actionId: pending.packet.actionId,
        knownTurnSerial: Number(state_ui_battle_state.game?.turnSerial ?? -1),
        knownRevision: Number(state_ui_deck.p2p?.lastAuthoritativeRevision || state_ui_battle_state.game?.networkRevision || 0),
        resumeReason: String(reason)
      });
    };
    const startProbe = () => {
      if (stateProbeTimer) cancelTimer(stateProbeTimer);
      stateProbeTimer = 0;
      const scope = sessionScope();
      if (!scope || scope.closed) return false;
      stateProbeTimer = scope.setInterval(() => {
        const bossOnline = !!state_ui_battle_state.game?.bossRaid?.online;
        if (!state_ui_deck.p2p?.connected || !state_ui_battle_state.game || !(state_ui_battle_state.game.mode === "online" || bossOnline) || state_ui_deck.p2p.role !== "guest") return;
        onlineSafeSend({
          type: "syncProbe",
          protocol: state_online_commands.ONLINE_TURN_SYNC_VERSION,
          mode: bossOnline ? "BOSS_COOP" : "PVP",
          matchId: onlineCurrentMatchId(),
          turnSerial: state_ui_battle_state.game.turnSerial,
          revision: state_ui_deck.p2p.lastAuthoritativeRevision || 0,
          pendingActionId: pendingActionId(),
          awaitingStartCommitIdentity: state_ui_deck.p2p?.guestStartAwaitingHostCommit?.identity || null
        });
      }, 2500, "battle-authoritative-state-probe", {
        phase: "IN_BATTLE"
      });
      return true;
    };
    const receive = msg => {
      const expectedMode = state_ui_deck.p2p?.sessionMode === "bossRaid" || !!state_ui_battle_state.game?.bossRaid?.online ? "BOSS_COOP" : "PVP";
      const incomingMatch = String(msg?.matchId || ""),
        localMatch = String(state_ui_deck.p2p?.matchId || state_ui_battle_state.game?.matchId || "");
      if (msg?.protocol !== state_online_commands.ONLINE_TURN_SYNC_VERSION || msg?.mode !== expectedMode || !incomingMatch || !localMatch || incomingMatch !== localMatch) return false;
      if (msg.type === "actionRequest") return receiveActionRequest(msg);
      if (msg.type === "commandAck" && state_ui_deck.p2p?.role === "guest") {
        if (!pending || msg.actionId !== pending.packet.actionId) return false;
        pending.acked = true;
        pending.ackAt = Date.now();
        pending.ackRejected = msg.accepted !== true;
        pace.answered();
        if (pending.ackRejected) return sendPending();
        pace.sent("state", line());   // 방장이 받았으니 판이 곧 온다. 기다려도 안 올 때만 묻는다
        return true;
      }
      if (msg.type === "authoritativeState") return applyAuthoritativeOnlineState(msg);
      if (msg.type === "stateRequest" && state_ui_deck.p2p?.role === "host") {
        answer(msg.actionId);
        return true;
      }
      if (msg.type === "syncProbe" && state_ui_deck.p2p?.role === "host" && (state_ui_battle_state.game?.mode === "online" || state_ui_battle_state.game?.bossRaid?.online)) {
        const awaitingIdentity = String(msg.awaitingStartCommitIdentity || "");
        if (awaitingIdentity && state_ui_deck.p2p?.startCommitPacket && onlineStartIdentity(state_ui_deck.p2p.startCommitPacket) === awaitingIdentity) {
          sendOnlineStartCommitted(state_ui_deck.p2p.startCommitPacket, "guest-sync-probe-awaiting-commit");
          scheduleOnlineStartCommittedRetry(state_ui_deck.p2p.startCommitPacket, 1);
        }
        const differs = Number(msg.turnSerial) !== Number(state_ui_battle_state.game.turnSerial) || Number(msg.revision || 0) !== Number(state_online_commands.onlineAuthoritativeRevision || 0) || !!msg.pendingActionId || !!awaitingIdentity;
        if (differs) answer(msg.pendingActionId);
        return true;
      }
      return false;
    };
    const suspendSession = (reason = "background") => {
      clearRetry();
      if (stateProbeTimer) cancelTimer(stateProbeTimer);
      stateProbeTimer = 0;
      if (pending) {
        pending.suspendedAt = Date.now();
        pending.suspendReason = String(reason);
      }
      return !!pending;
    };
    const resumeSession = (reason = "foreground") => {
      const active = !!state_ui_battle_state.game && (state_ui_battle_state.game.mode === "online" || !!state_ui_battle_state.game?.bossRaid?.online);
      if (!active) return false;
      if (pending) {
        const scope = sessionScope();
        if (!scope || scope.closed) return false;
        pending.suspendedAt ||= Date.now();
        pace.clear();
        requestResolution(`resume:${reason}`);
        retryTimer = scope.setInterval(() => requestResolution(`resume-retry:${reason}`), 650, "online-action-resolution-retry", {
          phase: "SESSION"
        });
      }
      if (state_ui_battle_state.game.mode === "online" && state_ui_deck.p2p?.role === "host" && state_ui_battle_state.onlineAutoCommandOwner) {
        const owner = state_ui_battle_state.onlineAutoCommandOwner,
          same = owner.game === state_ui_battle_state.game && owner.token === state_ui_battle_state.game.token && owner.serial === state_ui_battle_state.game.turnSerial;
        if (owner.timerId) sessionScope()?.cancel?.(owner.timerId);
        state_ui_battle_state.onlineAutoCommandOwner = null;
        state_ui_battle_state.onlineAutoCommandActive = false;
        if (same) {
          state_ui_battle_state.busy = false;
          systems.OnlineRuntime?.projection?.request?.("online-auto-resume", {
            phase: "IN_BATTLE",
            canonicalRevision: Number(state_ui_battle_state.game.networkRevision || 0)
          });
          scheduleAI();
        }
      }
      return true;
    };
    const closeSession = () => {
      clearPending({
        unlock: false,
        resolution: "session-close"
      });
      if (stateProbeTimer) cancelTimer(stateProbeTimer);
      stateProbeTimer = 0;
      hostResults.clear();
      state_online_commands.onlineAuthoritativeRevision = 0;
      commandSerial = 0;
      if (state_ui_deck.p2p) {
        state_ui_deck.p2p.lastAuthoritativeRevision = 0;
        state_ui_deck.p2p.lastVisualPacketId = null;
        state_ui_deck.p2p.visualDelivery = null;
      }
      return view();
    };
    /** 상대가 돌아왔다. 늘어난 기다림을 접고 바로 다시 보낸다 */
    const hurry = () => {
      pace.clear();
      return pending?.suspendedAt ? requestResolution("peer-returned") : sendPending();
    };
    const resetBattle = () => {
      closeSession();
      return true;
    };
    return Object.freeze({
      execute: admit,
      submitManualSummon,
      receive,
      settle,
      startProbe,
      suspendSession,
      resumeSession,
      closeSession,
      resetBattle,
      hurry,
      clearPending,
      hasPending,
      pendingActionId,
      resolutionFor,
      view,
      debug: view
    });
  })();
}
export function onlineSafeSend(packet) {
  try {
    const conn = state_ui_deck.p2p?.conn;
    if (!conn?.open) return false;
    return conn.send(packet) !== false;
  } catch (error) {
    if (systems.DEBUG_BATTLE_EVENTS) console.warn("[online] send failed", packet?.type, error);
    return false;
  }
}
export function onlineCurrentMatchId() {
  return String(state_ui_deck.p2p?.matchId || state_ui_battle_state.game?.matchId || state_ui_deck.p2p?.roomCode || "online");
}
