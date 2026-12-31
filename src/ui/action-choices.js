import { rememberTeam } from "./home.js";
import { RULES, applyStage, teamKey } from "../app/road.js";
import { presentRaidReward, scheduleRaidTurn, commitRaidActionPresentation } from "../features/boss-raid.js";
import { specIsHostMatch, specStartHostBroadcast } from '../features/spectators.js';
import { aiReason, maskedStateFor } from "../ai/search.js";
import { chooseAI } from "../ai/specialists.js";
import { forcedRuleAction, legalActions, prepareCurrentTurn, unitAt } from "../engine/actions.js";
import { attackNullified, findUnit, heal, nonAttackDamage, traitsActive } from "../engine/combat.js";
import { applyBloomAllocation, collectTargetEnergyEntries, previewNaturalGatherProposal } from "../engine/effects.js";
import { allEnergy, energyStore, gainEnergy, gainTraitEnergyNow, status, totalEnergy } from "../engine/energy.js";
import { card, cardHasCapability, newGame, skillOf } from "../engine/entities.js";
import { endTurn, execute } from "../engine/execution.js";
import { multiGatherCount, peekMultiGather } from "../engine/multi-gather.js";
import { removeDeepMindHalf } from "../features/character-rules.js";
import { timeAccelerationIsActive, timeMarkTimeline, timeOpenGatherOverflow, timePeekGather, state_features_timeora } from "../features/timeora.js";
import { state_online_commands } from "../online/commands.js";
import { broadcastOnlineState, cloneOnlineVisualEvents } from "../online/connection.js";
import { sendAuthoritativeOnlineState } from "../online/snapshots.js";
import { applyManualSummonAction, chooseSummonAIAction, normalizePendingSummonTurns, summonTeamLocallyControlled } from "../online/emotes.js";
import { randomId, stableOnlinePlayerId } from "../online/transport.js";
import { log } from "../presentation/audio.js";
import { systems } from "../runtime/systems.js";
import { openCustomNaturalGather, state_ui_action_panel } from "./action-panel.js";
import { clearLocalAutoTurnTimer, combatInt, scheduleLocalAutoTurnTimer, state_ui_battle_state } from "./battle-state.js";
import { escapeUIHTML } from "./cards.js";
import { startBgm, state_ui_deck } from "./deck.js";
import { deepMindChoice, render, residualEnergyEntries } from "./payment.js";
import { closeSheet, faceHTML, gemsHTML, hpText, openChoice, pickDiscard, pickEnergy, pickSplit, resultHTML, totalOf } from "./choice-window.js";
import { skillFaceHTML } from "./skill-tile.js";
import { state_ui_results } from "./results.js";
import { buildAIDeck } from "./setup.js";
import { state_ui_targeting } from "./targeting.js";
export function openTimeAccelerationGather(a, t, s, u) {
  const peek = timePeekGather(u, state_ui_battle_state.game, t);
  openChoice({
    title: "시간 가속",
    face: faceHTML(u),
    lead: "에너지 모으기",
    items: [
      { id: "timeGatherKeep", label: "이대로 받기", value: gemsHTML([{ c: peek.first, a: peek.amt }, { c: "random", a: .5 }]), fn: () => timeOpenGatherOverflow(a, "keep", peek) },
      { id: "timeGatherReroll", label: "다시 뽑기", value: gemsHTML([{ c: "random", a: peek.amt }]), fn: () => timeOpenGatherOverflow(a, "reroll", peek) }
    ]
  });
}
/* 한 번에 여러 에너지를 얻는 수급(시간 가속·다중 수급)의 공용 교환 창. 초과가 없으면 곧바로 실행한다. */
export function openGatherGainsOverflow(a, t, s, u, gains, {
  title,
  extra = {}
}) {
  const game = state_ui_battle_state.game,
    amount = gains.reduce((n, e) => n + e.a, 0),
    max = card(u).maxEnergy || 4,
    overflow = Math.max(0, totalEnergy(u) + amount - max);
  let submitted = false;
  const submit = more => {
    if (submitted) return;
    submitted = true;
    const ok = execute(game, t, s, {
      ...a,
      ...extra,
      ...more
    });
    if (ok) {
      state_ui_battle_state.$("#modal").classList.remove("open");
      afterAction();
      return;
    }
    submitted = false;
    const lead = state_ui_battle_state.$("#modalContent header p");
    if (lead) lead.textContent = "전투 상황이 바뀜. 닫고 다시 하기";
  };
  if (overflow <= .001) {
    submit({
      gatherKeepIndices: gains.map((_, index) => index)
    });
    return;
  }
  state_features_timeora.EnergyOverflowPresentationOwner.open({
    title,
    face: faceHTML(u),
    owned: energyStore(u),
    incoming: gains,
    max,
    onConfirm: ({
      keepIncomingIndices,
      discardCurrentIndices
    }) => {
      const more = {
        gatherKeepIndices: keepIncomingIndices
      };
      if (discardCurrentIndices.length) more.gatherReplaceIndices = discardCurrentIndices;
      submit(more);
    },
    onDropNew: () => submit({
      gatherDeclineOverflow: true
    })
  });
}
export function playerGather(a) {
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s),
    actor = a.actor || null;
  if (u && timeAccelerationIsActive(state_ui_battle_state.game, u)) return openTimeAccelerationGather(a, t, s, u);
  if (u && multiGatherCount(state_ui_battle_state.game, u)) {
    const peek = peekMultiGather(state_ui_battle_state.game, t, u);
    return openGatherGainsOverflow(a, t, s, u, peek.gains, {
      title: "에너지 가득 참",
      extra: {
        gatherPreviewState: peek.previewState
      }
    });
  }
  if (u && (cardHasCapability(u, "jungleMud") || cardHasCapability(u, "alternatingCharge"))) return openCustomNaturalGather(a, t, s, u);
  const store = energyStore(u, actor),
    amt = status(u, "slow") ? 0.5 : 1,
    existingHalf = amt === 0.5 ? store.find(e => e.a === 0.5) : null,
    proposal = previewNaturalGatherProposal(state_ui_battle_state.game, t, s, u, amt, actor, "natural-gather"),
    col = proposal?.color,
    max = card(u).maxEnergy || 4;
  if (!proposal || !col) return;
  a.gatherProposal = proposal;
  if (existingHalf) log(state_ui_battle_state.game, `${u.name}: 기존 ${col} 반에너지와 합치기 위해 자연 수급 색이 ${col}로 고정.`);
  if (totalEnergy(u, actor) + amt <= max + .001) {
    const executed = execute(state_ui_battle_state.game, t, s, a);
    if (executed) afterAction();
    return;
  }
  discardForGather(a, t, s, u, store, { c: col, a: amt }, max);
}
/** 모은 에너지가 넘칠 때: 가진 것과 새것 중 하나를 버린다 */
export function discardForGather(a, t, s, u, store, fresh, max) {
  const commit = () => {
    state_ui_battle_state.$("#modal").classList.remove("open");
    if (execute(state_ui_battle_state.game, t, s, a)) afterAction();
  };
  delete a.replaceIndices;
  pickDiscard({
    title: "에너지 가득 참",
    face: faceHTML(u),
    owned: store,
    incoming: [fresh],
    max,
    once: true,
    onConfirm({ discardCurrentIndices: [index] }) {
      a.replaceIndex = index;
      delete a.discardNew;
      commit();
    },
    onDropNew() {
      a.discardNew = true;
      delete a.replaceIndex;
      commit();
    }
  });
}
export function openMysticExtras(actions, plan) {
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s);
  pickEnergy({
    title: "미스틱버스트",
    face: skillFaceHTML(skillOf(u, actions[0].skill)),
    lead: "더 낼 에너지",
    empty: "더 낼 에너지가 없음",
    entries: residualEnergyEntries(u, actions[0]?.actor || null, plan).filter(e => e.a >= 1 - 1e-6),
    confirmId: "mysticConfirm",
    check(list) {
      const n = { R: 0, W: 0, B: 0 };
      for (const e of list) n[e.c]++;
      const match = actions.find(x => ["R", "W", "B"].every(c => x.extraColors[c] === n[c]));
      return {
        ok: !!match,
        label: match ? "사용" : "이만큼은 낼 수 없음",
        result: resultHTML(`{D:${100 + 30 * n.R}}${n.W ? ` {H:${50 * n.W}}` : ""}${n.B ? ` 무작위 상태이상 ${n.B}개` : ""}`),
        match
      };
    },
    onConfirm({ match }) {
      state_ui_battle_state.$("#modal").classList.remove("open");
      if (execute(state_ui_battle_state.game, t, s, match)) afterAction();
    }
  });
}
export function openTargetEnergyInteraction(actions, target) {
  const base = actions[0],
    [actorTeam, actorSlot] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    actor = unitAt(state_ui_battle_state.game, actorTeam, actorSlot),
    skill = skillOf(actor, base.skill),
    kind = skill?.interaction?.kind,
    transfer = kind === "targetEnergyTransfer",
    effect = skill?.effects?.find(e => e?.type === "mutualEnergyTrade") || {},
    picked = new Set(),
    entries = collectTargetEnergyEntries(target),
    maxPicks = transfer ? Math.max(1, Number(skill?.interaction?.count || 1)) : Infinity,
    commit = action => {
      state_ui_battle_state.$("#modal").classList.remove("open");
      const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn];
      if (execute(state_ui_battle_state.game, t, s, action)) afterAction();
    };
  // Nothing to pick from: the rest of the skill (damage etc.) still happens, so run it without an empty chooser.
  if (!entries.length) return commit({
    ...base,
    interactionAmount: 0,
    interactionPlan: []
  });
  pickEnergy({
    title: escapeUIHTML(skill?.name || "기술"),
    face: faceHTML(target),
    lead: `${target.name} 에너지 ${transfer ? "가져오기" : "없애기"}`,
    entries: entries.map(e => ({ ...e, group: e.actor === "beast" ? "빙마" : e.actor === "rider" ? "기수" : "" })),
    limit: maxPicks,
    confirmId: "interactionConfirm",
    check(list) {
      if (transfer) return { ok: list.length === maxPicks, label: list.length === maxPicks ? "가져오기" : `${maxPicks - list.length}개 고르기` };
      const n = totalOf(list),
        selfDamage = Number(effect.selfDamagePerEnergy ?? effect.perEnergyDamage ?? 0) * n,
        enemyDamage = attackNullified(target, state_ui_battle_state.game) ? 0 : Number(effect.perEnergyDamage ?? 0) * n;
      return { ok: true, label: "사용", result: resultHTML(`[상대] {D:${combatInt(enemyDamage)}} [자신] {D:${combatInt(selfDamage)}}`) };
    },
    onConfirm: (_, indices, list) => commit({
      ...base,
      interactionAmount: totalOf(list),
      interactionPlan: indices.map(i => ({
        ...entries[i]
      }))
    })
  });
}
export function playerChooseTarget(tar) {
  const feature = systems.__interactionChoiceR25;
  feature?.beforeTarget?.(tar);
  const result = state_ui_targeting.TargetSelectionApplication.choose(tar);
  feature?.afterTarget?.();
  return result;
}
export function processPendingTraitChoice() {
  const raidReward = state_ui_battle_state.game?.pendingTraitChoices?.[0];
  if (raidReward?.kind === "bossReward") return presentRaidReward(raidReward);
  if (!state_ui_battle_state.game?.pendingTraitChoices?.length) return false;
  const pending = state_ui_battle_state.game.pendingTraitChoices[0];
  if (pending?.kind === "deepMind") {
    state_ui_battle_state.game.pendingTraitChoices.shift();
    const source = findUnit(state_ui_battle_state.game, pending.sourceUid),
      targets = (pending.targetUids || []).map(uid => findUnit(state_ui_battle_state.game, uid)).filter(u => u && !u.dead && allEnergy(u) > .001);
    if (!source || source.dead || !traitsActive(source) || !targets.length) return processPendingTraitChoice();
    openChoice(deepMindChoice(source, targets, u => {
      removeDeepMindHalf(state_ui_battle_state.game, u, source);
      render();
      broadcastOnlineState();
      if (!processPendingTraitChoice()) scheduleAI();
    }));
    return true;
  }
  if (pending?.kind === "bloomHeal") {
    state_ui_battle_state.game.pendingTraitChoices.shift();
    openBloomHealSlider(pending);
    return true;
  }
  let q = state_ui_battle_state.game.pendingTraitChoices.shift(),
    u = findUnit(state_ui_battle_state.game, q.uid);
  if (!u || u.dead || !traitsActive(u)) return processPendingTraitChoice();
  if (q.kind === "yggLight") {
    let items = q.targetUids.map(uid => findUnit(state_ui_battle_state.game, uid)).filter(x => x && !x.dead).map(target => ({
      label: target.name,
      face: faceHTML(target),
      note: hpText(target),
      value: resultHTML(q.damage ? "{D:30}" : "{H:30}"),
      fn: () => {
        q.damage ? nonAttackDamage(state_ui_battle_state.game, target, 30, "치유의 빛") : heal(state_ui_battle_state.game, target, 30, u, {
          reason: "ygg-light",
          effectId: "yggLight"
        });
        render();
        if (!processPendingTraitChoice()) scheduleAI();
      }
    }));
    if (!items.length) return processPendingTraitChoice();
    openChoice({
      title: "치유의 빛",
      face: faceHTML(u),
      lead: q.damage ? "피해 줄 대상" : "회복할 대상",
      items,
      must: true
    });
    return true;
  }
  const store = energyStore(u),
    max = card(u).maxEnergy || 4,
    fresh = { c: q.col, a: q.amount },
    text = e => `${e.c}${e.a === 0.5 ? "½" : ""}`,
    next = () => {
      render();
      if (!processPendingTraitChoice()) scheduleAI();
    },
    reject = () => {
      log(state_ui_battle_state.game, `${u.name}: 에너지 직조 발동을 거절.`);
      next();
    },
    sheet = { title: "에너지 직조", face: faceHTML(u) };
  if (totalEnergy(u) + q.amount <= max + 0.001) openChoice({
    ...sheet,
    lead: q.reason,
    items: [{
      label: "받기",
      value: gemsHTML([fresh]),
      fn() {
        gainTraitEnergyNow(state_ui_battle_state.game, u, q.col, q.amount, q.reason);
        next();
      }
    }, { label: "받지 않기", fn: reject }]
  });
  else pickDiscard({
    ...sheet,
    owned: store,
    incoming: [fresh],
    max,
    once: true,
    onConfirm({ discardCurrentIndices: [i] }) {
      const old = text(store[i]);
      closeSheet();
      if (gainEnergy(state_ui_battle_state.game, u, q.col, q.amount, i)) log(state_ui_battle_state.game, `${u.name} 특성 · 에너지 직조: ${q.reason}, ${old} 하나 교체 후 ${text(fresh)} 획득.`);
      next();
    },
    onDropNew() {
      closeSheet();
      reject();
    }
  });
  return true;
}
export function openBloomHealSlider(q) {
  let units = q.targetUids.map(uid => findUnit(state_ui_battle_state.game, uid)).filter(x => x && !x.dead),
    pool = q.pool;
  if (units.length < 2) {
    applyBloomAllocation(state_ui_battle_state.game, units, pool, null, findUnit(state_ui_battle_state.game, q.uid), {
      reason: "blooming-life",
      effectId: "bloomingLife"
    });
    render();
    if (!processPendingTraitChoice()) scheduleAI();
    return;
  }
  pickSplit({
    title: "피어나는생명",
    face: faceHTML(findUnit(state_ui_battle_state.game, q.uid) || units[0]),
    units,
    pool,
    step: 10,
    must: true,
    onConfirm(left) {
      closeSheet();
      applyBloomAllocation(state_ui_battle_state.game, units, pool, left, findUnit(state_ui_battle_state.game, q.uid), {
        reason: "blooming-life",
        effectId: "bloomingLife"
      });
      render();
      if (!processPendingTraitChoice()) scheduleAI();
    }
  });
}
export function afterAction() {
  if (state_ui_battle_state.game?.bossRaid) return commitRaidActionPresentation();
  systems.__interactionChoiceR25?.clearTarget?.();
  if ((state_ui_battle_state.game?.mode === "online" || state_ui_battle_state.game?.bossRaid?.online) && state_ui_deck.p2p?.role === "guest" && state_online_commands.OnlineActionAdmissionOwner.hasPending()) {
    state_ui_battle_state.pendingSkill = null;
    systems.OnlineRuntime?.projection?.request?.("guest-command-pending", {
      phase: "IN_BATTLE",
      canonicalRevision: Number(state_ui_battle_state.game?.networkRevision || 0),
      surfaceIntent: "PRESERVE_LOCAL_INPUT"
    });
    return;
  }
  state_ui_battle_state.pendingSkill = null;
  if (state_ui_battle_state.game?.pendingClockTurnAdvance) {
    if (state_ui_battle_state.game.mode === "online" && state_ui_deck.p2p?.role === "host") {
      // Publish effects before local rendering drains them. The turn is still
      // awaiting its clock barrier; its single canonical revision follows later.
      sendAuthoritativeOnlineState(cloneOnlineVisualEvents(state_ui_battle_state.visualEvents), null, true);
    }
    render();
    return;
  }
  const onlineVisuals = state_ui_battle_state.game?.mode === "online" && state_ui_deck.p2p.role === "host" ? cloneOnlineVisualEvents(state_ui_battle_state.visualEvents) : [];
  if (state_ui_battle_state.game?.mode === "online" && state_ui_deck.p2p?.role === "host") {
    broadcastOnlineState(onlineVisuals);
    if (state_ui_battle_state.game.winner) systems.OnlineRuntime?.markBattleEnded?.({
      source: "host-terminal-action-commit",
      canonicalRevision: Number(state_ui_battle_state.game.networkRevision || 0)
    });else systems.OnlineRuntime?.projection?.request?.("host-action-commit", {
      phase: "IN_BATTLE",
      canonicalRevision: Number(state_ui_battle_state.game.networkRevision || 0)
    });
  } else render();
  if (!processPendingTraitChoice()) scheduleAI();
}
export function scheduleAI() {
  if (state_ui_battle_state.game?.bossRaid) return scheduleRaidTurn();
  if (state_features_timeora.timeInputLocked || state_ui_battle_state.game?.pendingClockTurnAdvance) return;
  if (state_ui_battle_state.game?._timeAwaitingNextAiAction) timeMarkTimeline(state_ui_battle_state.game, "aiPlanningStarted", {
    actorEntityId: state_ui_battle_state.game.activeEntityId || null
  });
  const pendingSummon = state_ui_battle_state.game && normalizePendingSummonTurns(state_ui_battle_state.game);
  if (pendingSummon) {
    if (state_ui_battle_state.game.winner || state_ui_battle_state.busy) return;
    if (summonTeamLocallyControlled(state_ui_battle_state.game, pendingSummon.q.team) && state_ui_battle_state.game.mode !== "aivai") return;
    if (state_ui_battle_state.game.mode === "online") return;
    state_ui_battle_state.busy = true;
    state_ui_action_panel.ActionPanelConvergenceOwner.request("automatic-start");
    const summonToken = state_ui_battle_state.game.token,
      summonUid = pendingSummon.u.uid;
    scheduleLocalAutoTurnTimer("manual-summon-ai", (Math.max(Number(state_ui_battle_state.$("#speed")?.value || 900), state_ui_battle_state.visualHoldMs)), () => {
      if (!state_ui_battle_state.game || state_ui_battle_state.game.token !== summonToken) {
        state_ui_battle_state.busy = false;
        return;
      }
      const live = normalizePendingSummonTurns(state_ui_battle_state.game);
      if (!live || live.u.uid !== summonUid) {
        state_ui_battle_state.busy = false;
        render();
        return;
      }
      const action = chooseSummonAIAction(state_ui_battle_state.game, live.q.team, live.u);
      if (!applyManualSummonAction(state_ui_battle_state.game, live.q.team, live.u.uid, action)) applyManualSummonAction(state_ui_battle_state.game, live.q.team, live.u.uid, {
        type: "summonGather"
      });
      state_ui_battle_state.busy = false;
      afterAction();
    });
    return;
  }
  if (!state_ui_battle_state.game || state_ui_battle_state.game.winner || state_ui_battle_state.busy || state_ui_battle_state.game.pendingTraitChoices?.length) return;
  if (state_ui_battle_state.game.mode === "online" && state_ui_deck.p2p?.role === "host" && (state_ui_deck.p2p.onlineStartPending || state_ui_deck.p2p.startCommitPacket && !state_ui_deck.p2p.startCommitAck)) {
    state_ui_battle_state.busy = true;
    systems.OnlineRuntime?.projection?.request?.("battle-start-commit-pending", {
      phase: "IN_BATTLE",
      canonicalRevision: Number(state_ui_battle_state.game.networkRevision || 0),
      surfaceIntent: "PRESERVE_LOCAL_INPUT"
    });
    return;
  }
  prepareCurrentTurn(state_ui_battle_state.game);
  let [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s),
    token = state_ui_battle_state.game.token,
    serial = state_ui_battle_state.game.turnSerial,
    actions = legalActions(state_ui_battle_state.game, t, s),
    noLegalActions = actions.length === 0,
    forcedAction = forcedRuleAction(actions),
    forced = !!forcedAction || noLegalActions;
  if (state_ui_battle_state.game.mode === "online") {
    // PvP automatic commands are game rules, not AI turns. The host alone executes them
    // and sends the resulting authoritative state to both clients.
    if (!forced || state_ui_deck.p2p?.role !== "host") return;
    if (state_ui_battle_state.onlineAutoCommandOwner) return;
    const automaticOwner = {
      game: state_ui_battle_state.game,
      token,
      serial,
      actionId: forcedAction?.actionId || `${state_ui_battle_state.game.battleId || state_ui_battle_state.game.matchId}:automatic:${serial}:${noLegalActions ? "no-legal-actions" : forcedAction?.type || "forced"}`
    };
    state_ui_battle_state.onlineAutoCommandOwner = automaticOwner;
    state_ui_battle_state.onlineAutoCommandActive = true;
    state_ui_battle_state.busy = true;
    systems.OnlineRuntime?.projection?.request?.("automatic-scheduled", {
      phase: "IN_BATTLE",
      canonicalRevision: Number(state_ui_battle_state.game.networkRevision || 0),
      surfaceIntent: "PRESERVE_LOCAL_INPUT"
    });
    const runAutomatic = () => {
      if (state_ui_battle_state.onlineAutoCommandOwner !== automaticOwner) return;
      automaticOwner.timerId = 0;
      if (!state_ui_battle_state.game || state_ui_battle_state.game.token !== token || state_ui_battle_state.game.turnSerial !== serial || state_ui_battle_state.game.winner) {
        state_ui_battle_state.onlineAutoCommandOwner = null;
        state_ui_battle_state.onlineAutoCommandActive = false;
        state_ui_battle_state.busy = false;
        systems.OnlineRuntime?.projection?.request?.("automatic-stale", {
          phase: "IN_BATTLE",
          canonicalRevision: Number(state_ui_battle_state.game.networkRevision || 0)
        });
        return;
      }
      let executed = false;
      try {
        const automaticAction = noLegalActions ? {
          type: "noLegalPass",
          actionId: automaticOwner.actionId,
          expectedTurnSerial: serial
        } : forcedAction;
        executed = !!execute(state_ui_battle_state.game, t, s, automaticAction, {
          admissionSource: "host-automatic"
        });
      } catch (error) {
        executed = false;
        systems.__megaRecordRecoveredError?.(error, "scheduleAI.online-automatic");
        if (systems.DEBUG_BATTLE_EVENTS) console.error("[online auto-command]", error);
      }
      if (state_ui_battle_state.onlineAutoCommandOwner !== automaticOwner) return;
      state_ui_battle_state.onlineAutoCommandOwner = null;
      state_ui_battle_state.onlineAutoCommandActive = false;
      state_ui_battle_state.busy = false;
      if (!executed) {
        systems.__megaRecordRecoveredError?.(new Error("ONLINE_AUTOMATIC_ACTION_REJECTED"), "scheduleAI.online-automatic");
        systems.OnlineRuntime?.projection?.request?.("automatic-rejected", {
          phase: "IN_BATTLE",
          canonicalRevision: Number(state_ui_battle_state.game.networkRevision || 0)
        });
        return;
      }
      afterAction();
    };
    const delay = (Math.max(Number(state_ui_battle_state.$("#speed")?.value || 900), state_ui_battle_state.visualHoldMs));
    const scope = systems.OnlineRuntime?.sessionScope;
    if (!scope || scope.closed) {
      state_ui_battle_state.onlineAutoCommandOwner = null;
      state_ui_battle_state.onlineAutoCommandActive = false;
      state_ui_battle_state.busy = false;
      return;
    }
    automaticOwner.timerId = scope.setTimeout(runAutomatic, delay, "pvp-online-automatic", {
      phase: "IN_BATTLE"
    });
    return;
  }
  if (t === "P" && state_ui_battle_state.game.mode === "human" && !forced) return;
  state_ui_battle_state.busy = true;
  state_ui_action_panel.ActionPanelConvergenceOwner.request("automatic-dispatch");
  scheduleLocalAutoTurnTimer(forced ? `scheduled:${forcedAction?.type || "forced"}` : "ai-turn", (Math.max(Number(state_ui_battle_state.$("#speed")?.value || 900), state_ui_battle_state.visualHoldMs)), () => {
    if (!state_ui_battle_state.game || state_ui_battle_state.game.token !== token || state_ui_battle_state.game.turnSerial !== serial) {
      state_ui_battle_state.busy = false;
      return;
    }
    if (state_ui_battle_state.game.winner) {
      state_ui_battle_state.busy = false;
      return;
    }
    let a = null,
      reason = "",
      executed = false;
    try {
      const view = maskedStateFor(state_ui_battle_state.game, t);
      a = noLegalActions ? null : forced ? forcedAction : chooseAI(view, t, s, false);
      reason = a && !forced ? aiReason(view, t, s, a) : "";
      if (noLegalActions) {
        log(state_ui_battle_state.game, `${u?.name || "빈 슬롯"}: 가능한 행동이 없어 턴을 자동으로 넘김.`, "turn");
        endTurn(state_ui_battle_state.game, t, s, false);
        executed = true;
      } else executed = a ? execute(state_ui_battle_state.game, t, s, a) : false;
      if (a && executed && reason) log(state_ui_battle_state.game, `AI 판단: ${reason}`, "aiwhy");
    } catch (error) {
      systems.__megaRecordRecoveredError?.(error, "scheduleAI.local-auto");
      if (systems.DEBUG_BATTLE_EVENTS) console.error("[local auto-turn]", error);
    }
    if (!executed) {
      try {
        const live = legalActions(state_ui_battle_state.game, t, s),
          fallback = live[0];
        if (fallback) executed = execute(state_ui_battle_state.game, t, s, fallback);
      } catch (error) {
        systems.__megaRecordRecoveredError?.(error, "scheduleAI.local-fallback");
      }
      if (!executed) {
        log(state_ui_battle_state.game, `${u?.name || "빈 슬롯"}: AI 행동 처리 실패, 턴을 안전하게 종료.`, "turn");
        endTurn(state_ui_battle_state.game, t, s, false);
      }
    }
    state_ui_battle_state.busy = false;
    render();
    try {
      if (!processPendingTraitChoice()) scheduleAI();
    } catch (error) {
      systems.__megaRecordRecoveredError?.(error, "scheduleAI.local-continuation");
      state_ui_battle_state.busy = false;
      state_ui_action_panel.ActionPanelConvergenceOwner.request("automatic-cleanup");
      scheduleAI();
    }
  });
}
export function startBattle(seedOverride, onlineConfig = null) {
  const isOnline = onlineConfig?.mode === "online";
  const onlineScope = isOnline ? String(onlineConfig?.matchId || state_ui_deck.p2p?.matchId || seedOverride || onlineConfig?.coinResult?.id || state_ui_deck.p2p?.roomCode || "online") : null;
  if (isOnline && state_ui_deck.p2p?.__startedOnlineScope === onlineScope && state_ui_battle_state.game?.mode === "online") {
    if (systems.DEBUG_BATTLE_EVENTS) console.warn("[online] duplicate start blocked", onlineScope);
    return state_ui_battle_state.game;
  }
  const sharedRules = isOnline ? {
    ...state_ui_deck.ONLINE_COMMON_RULES,
    ...(onlineConfig?.rules || state_ui_deck.p2p.rules || {}),
    variance: false,
    difficulty: "normal"
  } : null;
  const battleLeague = state_ui_deck.LeagueFormatOwner.normalizeLeague(isOnline ? sharedRules.league || state_ui_deck.leagueSelection : onlineConfig?.stage?.league || state_ui_deck.leagueSelection),
    fallbackComposition = battleLeague === "comprehensive" ? state_ui_deck.LeagueFormatOwner.normalizeComposition(isOnline ? state_ui_deck.p2p?.localComposition || sharedRules.composition || state_ui_deck.comprehensiveComposition : state_ui_deck.comprehensiveComposition) : state_ui_deck.comprehensiveComposition;
  let seed = seedOverride || state_ui_battle_state.$("#seedInput").value.trim() || String(Date.now()),
    pDeck = onlineConfig?.pDeck || [...state_ui_battle_state.selected],
    aDeck = onlineConfig?.aDeck || buildAIDeck(seed, battleLeague, fallbackComposition),
    battlePlusStar = onlineConfig?.plusStar || {
      P: state_ui_deck.plusStarSelection,
      A: onlineConfig?.remotePlusStar || null
    },
    stage = onlineConfig?.stage || null,
    battleCompositions = state_ui_deck.LeagueFormatOwner.normalizeTeamCompositions(battleLeague, onlineConfig?.leagueCompositions || onlineConfig?.compositions || sharedRules?.compositions || {
      P: fallbackComposition,
      A: isOnline ? state_ui_deck.p2p?.remoteComposition || null : fallbackComposition
    }, {
      P: pDeck,
      A: aDeck
    }, battlePlusStar),
    battleComposition = battleCompositions.P;
  if (!state_ui_deck.LeagueFormatOwner.completeValid(pDeck, battleLeague, battleCompositions.P, battlePlusStar?.P || null, "P") || !state_ui_deck.LeagueFormatOwner.completeValid(aDeck, battleLeague, battleCompositions.A, battlePlusStar?.A || null, "A")) return;
  clearLocalAutoTurnTimer("battle-start");
  state_ui_battle_state.localBackgroundAutoTurnOwner = null;
  state_ui_battle_state.localBattleBackgrounded = false;
  state_ui_battle_state.game = newGame(pDeck, aDeck, {
    seed,
    variance: isOnline ? false : state_ui_battle_state.$("#variance").checked,
    difficulty: isOnline || stage ? "normal" : state_ui_battle_state.$("#difficulty").value,
    mode: onlineConfig?.mode || state_ui_battle_state.$("#mode").value,
    league: battleLeague,
    leagueComposition: battleLeague === "comprehensive" ? battleComposition : null,
    leagueCompositions: battleCompositions,
    firstTeam: onlineConfig?.firstTeam || RULES[stage?.rule]?.firstTeam || null,
    onlineCoin: onlineConfig?.coinResult || null,
    plusStar: battlePlusStar
  });
  if (stage) applyStage(state_ui_battle_state.game, stage);
  if (isOnline && state_ui_battle_state.game?.mode === "online") {
    state_ui_deck.p2p.playerId ||= stableOnlinePlayerId();
    state_ui_deck.p2p.matchId ||= state_ui_battle_state.game.matchId || seedOverride || randomId("match");
    state_ui_battle_state.game.matchId = state_ui_deck.p2p.matchId;
    state_ui_battle_state.game.battleStarted = true;
    state_ui_battle_state.game.onlineMatchType = state_ui_deck.p2p.sessionMode || state_ui_deck.p2p.matchType || "roomCode";
    state_ui_deck.p2p.battleStarted = true;
    state_ui_deck.p2p.__startedOnlineScope = onlineScope;
    state_online_commands.onlineAuthoritativeRevision = 0;
    state_ui_deck.p2p.lastAuthoritativeRevision = 0;
    state_online_commands.OnlineActionAdmissionOwner.resetBattle();
    state_online_commands.OnlineActionAdmissionOwner.startProbe();
  }
  rememberTeam(isOnline && state_ui_deck.onlineSide === "A" ? aDeck : pDeck, isOnline ? null : stage ? teamKey(stage) : battleLeague);
  state_ui_battle_state.lastBattleConfig = {
    pDeck: [...pDeck],
    aDeck: [...aDeck],
    seed,
    league: battleLeague,
    leagueComposition: battleLeague === "comprehensive" ? battleComposition : null,
    leagueCompositions: battleCompositions,
    plusStar: {
      ...(state_ui_battle_state.game.teams ? {
        P: state_ui_battle_state.game.teams.P.plusStarSlotId,
        A: state_ui_battle_state.game.teams.A.plusStarSlotId
      } : {})
    }
  };
  state_ui_battle_state.game.token = ++state_ui_battle_state.battleToken;
  state_ui_battle_state.onlineAutoCommandOwner = null;
  state_ui_battle_state.onlineAutoCommandActive = false;
  state_ui_battle_state.busy = false;
  state_ui_battle_state.lastLog = 0;
  state_ui_battle_state.visualEvents = [];
  state_ui_battle_state.visualHoldMs = 0;
  state_ui_battle_state.$("#log").innerHTML = "";
  log(state_ui_battle_state.game, `${state_ui_battle_state.game.matchType} 시작. 피해 난수 ${state_ui_battle_state.game.variance ? "ON" : "OFF"}. 상대 후열은 미공개.`, "turn");
  state_ui_results.NavigationApplication.request("game");
  if (isOnline) {
    state_ui_battle_state.$("#modal")?.classList.remove("open", "online-room-r22", "online-room-closing");
    document.body.classList.remove("online-lobby-open");
  }
  render();
  startBgm();
  scheduleAI();
  if (typeof specIsHostMatch === "function" && specIsHostMatch()) {
    const timerId = systems.OnlineRuntime?.sessionScope?.setTimeout?.(specStartHostBroadcast, 120, "spectator-host-start-broadcast", {
      phase: "IN_BATTLE"
    });
  }
}
