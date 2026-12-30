import { syncStageScene } from "../presentation/stage-scene.js";
import { state_runtime_presentation } from "../runtime/presentation.js";
import { state_runtime_state } from "../runtime/state.js";
import { paintChoiceTarget } from "./interactions.js";
import { timeClockVisualSaturation } from "../presentation/clock-saturation.js";
import { renderRaidBattleStatus } from "../features/boss-raid.js";
import { specDecorateBattle } from "../features/spectators.js";
import { syncOnlineChatUI } from "../online/chat.js";
import { ensureOnlineLeaveButton } from "../online/transport.js";
import { renderAromaField } from "../features/elixian.js";
import { renderSummonZones } from "../features/summons.js";
import { timeSyncSuppressionVisuals } from "../features/timeora.js";
import { state_engine_actions, other, unitAt } from "../engine/actions.js";
import { renderBattleBoard, grandVisualOwner } from "./setup.js";
import { activeAbigate, isNonAttackSkill, resolvedSkillForAction } from "../app/controls.js";
import { effectiveSkillCost, state_catalog_cards } from "../catalog/cards.js";
import { findUnit } from "../engine/combat.js";
import { collectTargetEnergyEntries, lifeRainHealPool } from "../engine/effects.js";
import { owedFor } from "../engine/neg-energy.js";
import { allEnergy, energyStore, findPaymentPlan, reqAcceptsCounts, spendPaymentPlan, switchCost, transformedSkillReq } from "../engine/energy.js";
import { actionSkillHasEffect, actionSkillHasTag, card, cardHasCapability, skillDefHasEffect, skillOf } from "../engine/entities.js";
import { execute } from "../engine/execution.js";
import { colorAmount, enumerateDiscardSpecs } from "../features/character-rules.js";
import { state_features_dragon_memory } from "../features/dragon-memory.js";
import { openFoxStrikeChoice } from "../features/foxious.js";
import { openGenociderDisplosion } from "../features/genocider.js";
import { normalizeGameNumberText } from "../presentation/audio.js";
import { systems } from "../runtime/systems.js";
import { saveBattleSoon, syncLeaveButton } from "./battle-save.js";
import { afterAction, openMysticExtras, openTargetEnergyInteraction } from "./action-choices.js";
import { combatInt, costPipsHTML, state_ui_battle_state } from "./battle-state.js";
import { bindSplit, countsOf, faceHTML, gemsHTML, hpText, needLabel, openChoice, openSheet, outcomesHTML, pickEnergy, pickSplit, resultHTML, splitHTML, totalOf } from "./choice-window.js";
import { skillFaceHTML } from "./skill-tile.js";
export function render() {
  const current = state_ui_battle_state.game;
  const previous = state_engine_actions.timeTraitGame;
  state_engine_actions.timeTraitGame = current;
  try {
    syncGrandFieldBackground(current);
    renderBattleBoard();
    syncStageScene();
    renderSummonZones();
    renderAromaField();
    ensureOnlineLeaveButton();
    timeSyncSuppressionVisuals(current);
    syncOnlineChatUI();
    if (current?.mode === "spectator") specDecorateBattle();
    renderRaidBattleStatus();
    timeClockVisualSaturation.sync();
    paintChoiceTarget();
    state_runtime_state.StateFactory.updateActive(current);
    state_runtime_presentation.BattleRenderer.decorateDom();
    syncLeaveButton();
    saveBattleSoon();
  } finally {
    state_engine_actions.timeTraitGame = previous;
  }
}
export function syncGrandFieldBackground(g) {
  let arena = document.querySelector(".arena");
  if (!arena) return;
  arena.classList.remove("grand-P", "grand-A");
  document.querySelector(".player-side")?.classList.remove("grand-benefit", "grand-penalty");
  document.querySelector(".ai-side")?.classList.remove("grand-benefit", "grand-penalty");
  arena.classList.toggle("no-field-motion", false);
  if (g?.fieldEffect?.type === "grand") {
    let visualOwner = grandVisualOwner(g);
    arena.classList.add(`grand-${visualOwner}`);
    let good = visualOwner === "P" ? ".player-side" : ".ai-side",
      bad = visualOwner === "P" ? ".ai-side" : ".player-side";
    document.querySelector(good)?.classList.add("grand-benefit");
    document.querySelector(bad)?.classList.add("grand-penalty");
  }
}
export function actionButton(box, label, fn, cls = "") {
  let b = document.createElement("button");
  b.textContent = normalizeGameNumberText(label) || "행동";
  if (cls) b.className = cls;
  b.onclick = fn;
  box.appendChild(b);
  return b;
}
export function paymentCostForAction(u, a) {
  let sk = card(u).skills.find(x => x.id === a.skill);
  return effectiveSkillCost(state_ui_battle_state.game, state_ui_battle_state.game?.order?.[state_ui_battle_state.game.turn]?.[0] || "P", u, sk, a.costOverride ?? (skillDefHasEffect(sk, "hurricaneDive") ? "W*" : sk?.cost || ""));
}
export function residualEnergyEntries(u, actor, plan) {
  let left = energyStore(u, actor).map((e, index) => ({
    ...e,
    index
  }));
  for (const c of "RWB") {
    let need = plan?.[c] || 0;
    for (let i = left.length - 1; i >= 0 && need > 0.001; i--) {
      if (left[i].c !== c) continue;
      let take = Math.min(left[i].a, need);
      left[i].a -= take;
      need -= take;
    }
  }
  return left.filter(e => e.a > 0.001);
}
export function residualDualEnergyEntries(u, baseActor, plan) {
  let out = [];
  for (const who of ["beast", "rider"]) {
    let left = energyStore(u, who).map((e, index) => ({
      ...e,
      index,
      actor: who
    }));
    if (who === baseActor) {
      for (const c of "RWB") {
        let need = plan?.[c] || 0;
        for (let i = left.length - 1; i >= 0 && need > 0.001; i--) {
          if (left[i].c !== c) continue;
          let take = Math.min(left[i].a, need);
          left[i].a -= take;
          need -= take;
        }
      }
    }
    out.push(...left.filter(e => e.a > 0.001));
  }
  return out;
}
/** 낼 수 있는 조합 중 개수가 가장 적은 것. 미리 골라 두고, 바꾸고 싶으면 그대로 눌러 고친다. */
function cheapestPick(store, ok) {
  const n = store.length;
  if (n > 14) return [];
  const picks = Array.from({ length: 1 << n }, (_, mask) => store.flatMap((_, i) => mask & 1 << i ? [i] : []));
  picks.sort((a, b) => a.length - b.length);
  return picks.find(pick => ok(pick.map(i => store[i]))) || [];
}
const skillFace = (u, a) => skillFaceHTML(resolvedSkillForAction(u, a));
/** outcome(낸 개수, 맞는 행동들): 낸 에너지에 따라 결과가 달라지는 기술만 넘긴다 */
export function openManualPayment(actions, done, title, { outcome } = {}) {
  if (!state_ui_battle_state.game || !Array.isArray(actions) || !actions.length) return;
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s),
    a0 = actions[0];
  if (!u) return;
  const store = energyStore(u, a0.actor || null);
  const requirements = actions.map(action => {
    const transformed = transformedSkillReq(state_ui_battle_state.game, t, u, paymentCostForAction(u, action));
    return {
      action,
      transformed,
      need: Object.values(transformed.req).reduce((n, x) => n + Number(x || 0), 0)
    };
  });
  const planMatches = (reqInfo, c) => {
    if (Math.abs(c.R + c.W + c.B - reqInfo.need) > .001) return false;
    if (!reqAcceptsCounts(reqInfo.transformed.req, c, u)) return false;
    const p = reqInfo.action.paymentPlan;
    return !p || ["R", "W", "B"].every(x => Math.abs(Number(p[x] || 0) - c[x]) <= .001);
  };
  const check = list => {
    const plan = countsOf(list), matching = requirements.filter(x => planMatches(x, plan)).map(x => x.action);
    return {
      ok: matching.length > 0,
      label: matching.length ? "사용" : needLabel(totalOf(list), requirements.map(x => x.need)),
      result: outcome?.(plan, matching),
      plan,
      matching
    };
  };
  pickEnergy({
    title,
    face: skillFace(u, a0),
    lead: [...new Set(requirements.map(x => x.transformed.tokens.join(" ")))].map(costPipsHTML).join("<span>또는</span>"),
    entries: store,
    start: cheapestPick(store, list => check(list).ok),
    boxClass: "manual-payment-energy",
    confirmId: "manualPaymentConfirm",
    check,
    onConfirm: ({ plan, matching }) => done(matching.map(a => ({
      ...a,
      paymentPlan: { ...plan }
    })), { ...plan })
  });
}
export function openExtraAnyEnergy(actions, plan) {
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s),
    base = actions[0],
    extraSkill = skillOf(u, base.skill),
    onlyColor = extraSkill?.extraEnergyColor || null,
    perWhite = extraSkill?.effects?.find(x => x.type === "holyLight")?.perWhite,
    entries = residualEnergyEntries(u, base.actor || null, plan || {
      R: 0,
      W: 0,
      B: 0
    }).filter(e => !onlyColor || e.c === onlyColor);
  pickEnergy({
    title: extraSkill?.name || "기술",
    face: skillFace(u, base),
    lead: `더 낼 에너지${onlyColor ? gemsHTML([{ c: onlyColor, a: 1 }]) : ""}`,
    empty: "더 낼 에너지가 없음",
    entries,
    confirmId: "variableExtraConfirm",
    check(list) {
      const amount = +totalOf(list).toFixed(1), match = actions.find(a => Math.abs(Number(a.extraEnergyAmount || 0) - amount) < 1e-6);
      return {
        ok: !!match,
        label: match ? "사용" : "이만큼은 낼 수 없음",
        result: resultHTML(perWhite ? `{D:${combatInt(amount * perWhite)}}` : `{H:${combatInt(amount * 30)}}`),
        match
      };
    },
    onConfirm({ match }, _, list) {
      state_ui_battle_state.$("#modal").classList.remove("open");
      executeChosenPlayerAction({
        ...match,
        paymentPlan: plan ? {
          ...plan
        } : null,
        extraEnergyPlan: list.map(e => ({
          c: e.c,
          a: e.a,
          actor: e.actor || null
        }))
      });
    }
  });
}
export function openRampageExtraPayment(actions, plan) {
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s),
    base = actions[0],
    entries = residualDualEnergyEntries(u, base.actor || "beast", plan),
    paidBase = "RWB".split("").reduce((n, c) => n + Number(plan?.[c] || 0), 0);
  pickEnergy({
    title: "날뛰기",
    face: skillFace(u, base),
    lead: "더 낼 에너지",
    empty: "더 낼 에너지가 없음",
    entries: entries.map(e => ({ ...e, group: e.actor === "beast" ? "빙마" : "기수" })),
    confirmId: "rampageExtraConfirm",
    check(list) {
      const n = +totalOf(list).toFixed(1), match = actions.find(a => Math.abs((a.extra || 0) - n) < 0.001);
      return {
        ok: !!match,
        label: match ? "사용" : "이만큼은 낼 수 없음",
        result: resultHTML(`{D:${combatInt((paidBase + n) * 10)}}`),
        match
      };
    },
    onConfirm: ({ match }, _, list) => executeChosenPlayerAction({
      ...match,
      paymentPlan: {
        ...plan
      },
      extraEnergyPlan: list.map(e => ({
        actor: e.actor,
        c: e.c,
        a: e.a
      }))
    })
  });
}
export function openSwitchPayment(a) {
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s),
    need = switchCost(u),
    next = state_ui_battle_state.game.teams[t].bench[a.bench];
  if (!need) {
    if (execute(state_ui_battle_state.game, t, s, a)) afterAction();
    return;
  }
  const store = energyStore(u, cardHasCapability(u, "dualActor") ? "beast" : null),
    check = list => {
      const plan = countsOf(list), total = totalOf(list),
        ok = Math.abs(total - need) < 0.001 && ["R", "W", "B"].reduce((n, c) => n + Math.floor(plan[c] + 0.001), 0) >= need;
      return {
        ok,
        label: ok ? "교체" : needLabel(total, [need]),
        plan
      };
    };
  pickEnergy({
    title: next ? `${next.name} 내보내기` : "교체",
    face: next ? faceHTML(next) : "",
    lead: costPipsHTML("*".repeat(need)),
    entries: store,
    start: cheapestPick(store, list => check(list).ok),
    confirmId: "switchPaymentConfirm",
    check,
    onConfirm({ plan }) {
      state_ui_battle_state.$("#modal").classList.remove("open");
      if (execute(state_ui_battle_state.game, t, s, {
        ...a,
        switchPaymentPlan: plan
      })) afterAction();
    }
  });
}
export function finalizeChosenPlayerAction(a) {
  const overflowIntercept = systems.__megaEnergyOverflowChoice?.interceptFinalize?.(a);
  if (overflowIntercept?.handled) return overflowIntercept.value;
  let [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn];
  state_ui_battle_state.$("#modal").classList.remove("open");
  if (execute(state_ui_battle_state.game, t, s, a)) afterAction();
}
export function openLifeRainSlider(a) {
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    actor = unitAt(state_ui_battle_state.game, t, s),
    units = state_ui_battle_state.game.teams[t].field.filter(u => u && !u.dead),
    total = lifeRainHealPool(state_ui_battle_state.game, actor, t);
  if (units.length < 2) {
    a.split = total;
    finalizeChosenPlayerAction(a);
    return;
  }
  pickSplit({
    title: "라이프레인",
    face: skillFace(actor, a),
    units,
    pool: total,
    onConfirm(left) {
      a.split = left;
      finalizeChosenPlayerAction(a);
    }
  });
}
export function executeChosenPlayerAction(a) {
  if (actionSkillHasEffect(a, "lifeRain")) return openLifeRainSlider(a);
  if (actionSkillHasEffect(a, "eternaHeal") && a.healSplitPct == null) return openEternaHealOptions(a);
  maybeChooseDeepMind(a, finalizeChosenPlayerAction);
}
export function openLightCandelabraResolution(actions, plan) {
  let first = actions[0],
    [t] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    target = unitAt(state_ui_battle_state.game, first.target.team, first.target.slot),
    paidW = Math.min(3, Math.floor((plan?.W || 0) + 0.001));
  if (!target || target.dead) return;
  if (first.target.team === t || paidW < 3) {
    executeChosenPlayerAction(first);
    return;
  }
  let choices = [],
    seen = new Set();
  for (const a of actions) {
    if (!a.sealedSkillId || seen.has(a.sealedSkillId)) continue;
    seen.add(a.sealedSkillId);
    let skill = card(target).skills.find(x => x.id === a.sealedSkillId);
    if (!skill) continue;
    choices.push({
      label: skill.name,
      face: skillFaceHTML(skill),
      fn: () => executeChosenPlayerAction(a)
    });
  }
  if (!choices.length) {
    executeChosenPlayerAction(first);
    return;
  }
  openChoice({
    title: "빛의촛대",
    face: faceHTML(target),
    lead: `봉인할 ${target.name} 기술`,
    items: choices
  });
}
export function openHolyFlameHealChoice(actions) {
  let choices = [],
    seen = new Set();
  for (const a of actions) {
    if (!a.healTargetUid || seen.has(a.healTargetUid)) continue;
    let target = findUnit(state_ui_battle_state.game, a.healTargetUid);
    if (!target || target.dead) continue;
    seen.add(a.healTargetUid);
    choices.push({
      label: target.name,
      face: faceHTML(target),
      note: hpText(target),
      fn: () => executeChosenPlayerAction(a)
    });
  }
  if (choices.length <= 1) {
    executeChosenPlayerAction(actions[0]);
    return;
  }
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    actor = unitAt(state_ui_battle_state.game, t, s);
  openChoice({
    title: resolvedSkillForAction(actor, actions[0])?.name || "회복",
    face: skillFace(actor, actions[0]),
    lead: "회복할 아군",
    items: choices
  });
}
export function openHurricaneExtraChoice(actions, plan) {
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s),
    base = actions[0],
    steps = [...new Set(actions.map(a => Number(a.extraW || 0)))].sort((a, b) => a - b);
  pickEnergy({
    title: "허리케인 다이브",
    face: skillFace(u, base),
    lead: `더 낼 에너지${gemsHTML([{ c: "W", a: 1 }])}`,
    empty: "더 낼 에너지가 없음",
    entries: residualEnergyEntries(u, base.actor || null, plan).filter(e => e.c === "W"),
    confirmId: "hurricaneExtraConfirm",
    check(list) {
      const n = +totalOf(list).toFixed(1), match = actions.find(a => Math.abs((a.extraW || 0) - n) < 0.001);
      return {
        ok: !!match,
        label: match ? "사용" : needLabel(n, steps),
        result: outcomesHTML(steps.map(x => [x ? `${combatInt(x)}턴 뒤` : "바로", `{D:${x ? combatInt(30 + 70 * x) : 30}}`, Math.abs(x - n) < .001])),
        match
      };
    },
    onConfirm: ({ match }) => executeChosenPlayerAction(match)
  });
}
export function simulatedResidualStore(u, plan = null, actor = null) {
  const copy = energyStore(u, actor).map(e => ({
    ...e
  }));
  const fake = {
    ...u
  };
  if (cardHasCapability(u, "dualActor")) {
    fake.beastEnergy = actor === "rider" ? (u.beastEnergy || []).map(e => ({
      ...e
    })) : copy;
    fake.riderEnergy = actor === "rider" ? copy : (u.riderEnergy || []).map(e => ({
      ...e
    }));
  } else fake.energy = copy;
  if (plan) spendPaymentPlan(fake, plan, actor);
  return energyStore(fake, actor).map(e => ({
    ...e
  }));
}
export function openEternaHealOptions(a) {
  const [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    actor = unitAt(state_ui_battle_state.game, t, s);
  const allies = state_ui_battle_state.game.teams[t].field.filter(u => u && !u.dead);
  if (!actor || !allies.length) return finalizeChosenPlayerAction(a);
  let chosenUid = allies.some(u => u.uid === actor.uid) ? actor.uid : allies[0].uid;
  let discardSpecs = [];
  const target = unitAt(state_ui_battle_state.game, a.target.team, a.target.slot);
  const pool = Math.max(0, Math.round(colorAmount(target, "R") * 60 / 2)), pair = allies.length > 1;
  const root = openSheet({
    title: "이터너힐",
    face: skillFace(actor, a),
    lead: pair ? "회복 나누기" : "",
    body: `${pair ? splitHTML(allies, pool) : ""}<h3>${gemsHTML([{ c: "R", a: 1 }])}받을 아군</h3><div class="pick-list across eterna-target"></div><div class="eterna-discard"></div>`,
    confirm: "사용",
    confirmId: "eternaHealConfirm"
  });
  const value = pair ? bindSplit(root, pool) : () => pool,
    targetBox = root.querySelector(".eterna-target"),
    discardBox = root.querySelector(".eterna-discard");
  const option = (box, html, chosen, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `pick-row${html.startsWith("<div") ? "" : " center"}${chosen ? " chosen" : ""}`;
    b.setAttribute("aria-pressed", String(chosen));
    b.innerHTML = html;
    b.onclick = () => {
      for (const x of box.children) {
        x.classList.toggle("chosen", x === b);
        x.setAttribute("aria-pressed", String(x === b));
      }
      fn();
    };
    box.appendChild(b);
  };
  const refreshDiscard = () => {
    const chosen = findUnit(state_ui_battle_state.game, chosenUid);
    discardSpecs = [];
    discardBox.innerHTML = "";
    if (!chosen) return;
    const entries = chosen.uid === actor.uid ? simulatedResidualStore(actor, a.paymentPlan || null) : energyStore(chosen).map(e => ({
      ...e
    }));
    const need = Math.max(0, entries.reduce((n, e) => n + e.a, 0) + 1 - (card(chosen).maxEnergy || 4));
    if (need <= .001) return;
    const opts = enumerateDiscardSpecs(entries.map(e => ({
      c: e.c,
      a: e.a
    })), need);
    if (!opts.length) {
      discardBox.innerHTML = "<p>자리가 없어 받지 못함</p>";
      return;
    }
    discardSpecs = opts[0].specs;
    discardBox.innerHTML = '<h3>자리가 없음 · 버릴 에너지</h3><div class="pick-list across"></div>';
    opts.slice(0, 8).forEach((op, i) => option(discardBox.lastElementChild, `<span class="pick-name">${gemsHTML(op.specs)}</span>`, i === 0, () => { discardSpecs = op.specs; }));
  };
  allies.forEach(u => option(targetBox, `${faceHTML(u)}<span class="pick-name"><b>${u.name}</b></span>`, u.uid === chosenUid, () => {
    chosenUid = u.uid;
    refreshDiscard();
  }));
  refreshDiscard();
  root.querySelector(".pick-go").onclick = () => finalizeChosenPlayerAction({
    ...a,
    healSplitPct: pair && pool > 0 ? value() / pool * 100 : 50,
    healSplitAmountPreview: value(),
    rTargetUid: chosenUid,
    rDiscardSpecs: discardSpecs
  });
}
export function openAbyssCannonChoice(actions) {
  return systems.__interactionChoiceR25?.openAbyssCannonChoice?.(actions);
}
export function openVortexEditor(actions, plan) {
  return systems.__interactionChoiceR25?.openVortexEditor?.(actions, plan);
}
export const deepMindChoice = (source, targets, fn) => ({
  title: "딥마인드",
  face: faceHTML(source),
  lead: "에너지 ½개를 없앨 상대",
  items: targets.map(u => ({
    label: u.name,
    face: faceHTML(u),
    value: gemsHTML(collectTargetEnergyEntries(u)),
    fn: () => fn(u)
  }))
});
export function maybeChooseDeepMind(a, next) {
  const [t] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    actor = unitAt(state_ui_battle_state.game, ...state_ui_battle_state.game.order[state_ui_battle_state.game.turn]),
    sk = resolvedSkillForAction(actor, a);
  const abi = activeAbigate(state_ui_battle_state.game, t);
  if (!abi || !isNonAttackSkill(sk) || a.deepMindTargetUid) return next(a);
  const targets = state_ui_battle_state.game.teams[other(t)].field.filter(u => u && !u.dead && allEnergy(u) > .001);
  if (!targets.length) return next(a);
  openChoice(deepMindChoice(abi, targets, u => next({
    ...a,
    deepMindTargetUid: u.uid
  })));
}
export function dispatchPlayerSkill(actions) {
  const firstAction = actions?.[0];
  if (!firstAction) return;
  if (actionSkillHasEffect(firstAction, "elixianShiningWind")) {
    const variants = [];
    for (const a of actions) {
      const actor = unitAt(state_ui_battle_state.game, ...state_ui_battle_state.game.order[state_ui_battle_state.game.turn]);
      const key = `${a.costOverride || paymentCostForAction(actor, a)}:${a.target?.team}:${a.target?.slot}`;
      if (!variants.some(x => `${x.costOverride || paymentCostForAction(actor, x)}:${x.target?.team}:${x.target?.slot}` === key)) variants.push(a);
    }
    return openManualPayment(variants, matching => executeChosenPlayerAction(matching[0]), "샤이닝윈드");
  }
  if (actionSkillHasEffect(firstAction, "genociderDisplosion")) return openGenociderDisplosion(actions);
  if (actionSkillHasTag(firstAction, "copy")) {
    if (!state_ui_battle_state.game || !actions.length) return;
    state_features_dragon_memory.dmPendingFlow = state_features_dragon_memory.dmPendingFlow || {
      actionId: firstAction.actionId,
      actorUid: unitAt(state_ui_battle_state.game, ...state_ui_battle_state.game.order[state_ui_battle_state.game.turn])?.uid,
      stage: "payment"
    };
    state_features_dragon_memory.dmPendingFlow.stage = "payment";
    const copiedName = state_catalog_cards.CARDS.find(c => c.id === firstAction.copyCard)?.skills.find(s => s.id === firstAction.copySkill)?.name || "복사 기술";
    return openManualPayment(actions, (matching, plan) => {
      const chosen = matching[0];
      if (!chosen || state_features_dragon_memory.dmPendingFlow?.executing) return;
      state_features_dragon_memory.dmPendingFlow.executing = true;
      executeChosenPlayerAction({
        ...chosen,
        paymentPlan: {
          ...plan
        },
        actionId: chosen.actionId || state_features_dragon_memory.dmPendingFlow.actionId
      });
    }, copiedName);
  }
  if (actionSkillHasEffect(firstAction, "foxStrike")) return openFoxStrikeChoice(actions);
  let [t, s] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn],
    u = unitAt(state_ui_battle_state.game, t, s),
    a = actions[0],
    transformed = transformedSkillReq(state_ui_battle_state.game, t, u, paymentCostForAction(u, a)),
    hasCost = transformed.tokens.length > 0;
  let continueWith = (variants, plan) => {
    let first = variants[0];
    if (skillOf(u, first.skill)?.extraAnyEnergy) return openExtraAnyEnergy(variants, plan);
    if (actionSkillHasEffect(first, "mysticBurst")) return openMysticExtras(variants, plan);
    if (["targetEnergyRemoval", "targetEnergyTransfer"].includes(skillOf(u, first.skill)?.interaction?.kind)) return openTargetEnergyInteraction(variants, unitAt(state_ui_battle_state.game, first.target.team, first.target.slot));
    if (actionSkillHasEffect(first, "hurricaneDive")) return openHurricaneExtraChoice(variants, plan);
    if (actionSkillHasEffect(first, "rampage")) return openRampageExtraPayment(variants, plan);
    if (actionSkillHasEffect(first, "lightCandelabra")) return openLightCandelabraResolution(variants, plan);
    if (actionSkillHasEffect(first, "holyFlame")) return openHolyFlameHealChoice(variants);
    if (actionSkillHasEffect(first, "abyssCannon")) return openAbyssCannonChoice(variants);
    if (actionSkillHasEffect(first, "abyssVortex")) return openVortexEditor(variants, plan || {
      R: 0,
      W: 0,
      B: 0
    });
    executeChosenPlayerAction(first);
  };
  if (!hasCost || owedFor(state_ui_battle_state.game, t, u, paymentCostForAction(u, a), a.actor || null) > 0) {
    continueWith(actions, a.paymentPlan || null);   // 음에너지를 지는 지불은 가진 에너지를 전부 쓰므로 고를 것이 없다
    return;
  }
  let needsColorChoice = transformed.req.any > 0 || transformed.req.wb > 0 || transformed.req.rb > 0;
  if (needsColorChoice) {
    openManualPayment(actions, continueWith, card(u).skills.find(x => x.id === a.skill)?.name || "기술");
    return;
  }
  let autoPlan = findPaymentPlan(state_ui_battle_state.game, t, u, paymentCostForAction(u, a), a.actor || null);
  continueWith(actions, autoPlan);
}
