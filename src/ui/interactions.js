import { TimerManager } from "../runtime/timers.js";
import { unitAt } from "../engine/actions.js";
import { energyStore } from "../engine/energy.js";
import { vortexEnergySlots } from "../features/summons.js";
import { systems } from "../runtime/systems.js";
import { resolvedSkillForAction } from "../app/controls.js";
import { state_ui_battle_state } from "./battle-state.js";
import { countsOf, faceHTML, gemsHTML, needLabel, openSheet, outcomesHTML, pickEnergy, totalOf } from "./choice-window.js";
import { skillFaceHTML } from "./skill-tile.js";
import { state_ui_deck } from "./deck.js";
import { executeChosenPlayerAction } from "./payment.js";
export function initializeUiInteractions() {
  VERSION = "requested-interaction-fix-r25";
  countsEqual = (left, right) => ["R", "W", "B"].every(color => Math.abs(Number(left?.[color] || 0) - Number(right?.[color] || 0)) < .001);
  activeChoiceTarget = null;
  systems.__interactionChoiceR25 = Object.freeze({
    openAbyssCannonChoice: openAbyssCannonChoiceR25,
    openVortexEditor: openVortexEditorR25,
    beforeTarget(targetRef) {
      activeChoiceTarget = targetRef ? {
        ...targetRef
      } : null;
    },
    afterTarget() {
      paintChoiceTarget();
      TimerManager.requestAnimationFrame(paintChoiceTarget);
    },
    clearTarget: clearChoiceTarget
  });
  new MutationObserver(() => {
    const modal = document.getElementById("modal");
    if (modal && !modal.classList.contains("open")) clearChoiceTarget();
  }).observe(document.getElementById("modal"), {
    attributes: true,
    attributeFilter: ["class"]
  });
  onlineLobbyScrollMemory = new Map();
  onlineLobbyFullRenderUntil = 0;
  onlineLobbyRestoreSerial = 0;
  document.addEventListener("scroll", event => {
    const target = event.target,
      mode = target?.id === "onlineRoomDeck" ? "standard" : target?.id === "bossDeckGrid" && state_ui_deck.p2p?.sessionMode === "bossRaid" ? "boss" : onlineLobbyPickerMode();
    if (!mode) return;
    const memory = onlineLobbyMemory(mode);
    if (target?.id === "onlineRoomDeck" || target?.id === "bossDeckGrid") memory.grid = Math.max(0, Number(target.scrollTop) || 0);else if (target?.classList?.contains("modalbox")) memory.modal = Math.max(0, Number(target.scrollTop) || 0);else if (target?.id === "modalContent") memory.content = Math.max(0, Number(target.scrollTop) || 0);
  }, {
    capture: true,
    passive: true
  });
  document.addEventListener("click", event => {
    if (event.target?.closest?.("#onlineRoomDeck .form-toggle")) {
      captureOnlineLobbyScroll("standard");
      onlineLobbyFullRenderUntil = performance.now() + 700;
    }
  }, true);
  document.getElementById("closeModal")?.addEventListener("click", event => {
    const back = document.querySelector("#modalContent :is(#invaderPortalCancel,#invaderPortalEmptyBack)");
    if (!back) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const mode = state_ui_deck.p2p?.sessionMode === "bossRaid" ? "boss" : "standard", snapshot = captureOnlineLobbyScroll(mode) || onlineLobbyMemory(mode);
    back.click();   // 포탈 창의 닫기는 편성으로 돌아가는 것이다
    restoreOnlineLobbyScroll(mode, snapshot);
  }, true);
}
let VERSION;
let countsEqual;
function openAbyssCannonChoiceR25(actions) {
  const [team, slot] = state_ui_battle_state.game.order[state_ui_battle_state.game.turn];
  const actor = unitAt(state_ui_battle_state.game, team, slot);
  if (!actor || !actions?.length) return;
  const power = n => Math.max(0, 100 - 40 * (4 - n)), store = energyStore(actor, actions[0].actor || null);
  pickEnergy({
    title: "초저주포",
    face: skillFaceHTML(resolvedSkillForAction(actor, actions[0])),
    lead: "낼 에너지",
    entries: store,
    confirmId: "abyssDirectConfirm",
    check(list) {
      const plan = countsOf(list), total = totalOf(list);
      const match = actions.find(action => Math.abs(Number(action.baseCostCount || 0) - total) < .001 && countsEqual(action.paymentPlan, plan));
      return {
        ok: !!match,
        label: match ? total ? "사용" : "안 내고 사용" : needLabel(total, actions.map(action => Number(action.baseCostCount || 0))),
        result: `<span class="pick-steps">${outcomesHTML([1, 2, 3, 4].map(n => [`${n}개`, `{D:${power(n)}}`, !!match && Math.floor(total + .001) === n]))}</span>${outcomesHTML([["{R}{W}{B} 모두", "{poison}", plan.R > 0 && plan.W > 0 && plan.B > 0]])}`,
        match,
        plan
      };
    },
    onConfirm: ({ match, plan }) => executeChosenPlayerAction({
      ...match,
      paymentPlan: plan
    })
  });
}
/** 색 바꾸기: 한 캐릭터의 에너지와 다른 캐릭터의 에너지를 차례로 누르면 색이 서로 바뀐다. 바뀐 것을 다시 누르면 되돌린다. */
function openVortexEditorR25(actions, plan) {
  const pairKey = (a, b) => [a, b].sort().join("/"), pairActions = new Map();
  for (const action of actions || []) {
    const key = (action.vortexTargets || []).slice().sort().join("/");
    if (key && !pairActions.has(key)) pairActions.set(key, action);
  }
  const { game } = state_ui_battle_state, actingUnit = unitAt(game, ...game.order[game.turn]);
  const units = [...game.teams.A.field, ...game.teams.P.field].filter(unit => unit && !unit.dead);
  const slots = new Map(units.map(unit => [unit.uid, vortexEnergySlots(unit, actingUnit, plan)]));
  const swaps = [];
  let held = null;   // 먼저 누른 에너지
  const root = openSheet({
    title: "심해의 소용돌이",
    face: skillFaceHTML(resolvedSkillForAction(actingUnit, actions[0])),
    lead: "색을 바꿀 에너지 두 개",
    body: '<div class="pick-energy vortex"></div>',
    confirm: "사용",
    confirmId: "vortexDone"
  });
  const box = root.querySelector(".pick-energy"), go = root.querySelector(".pick-go");
  const swapOf = slot => swaps.find(pair => pair.includes(slot));
  const usable = slot => {
    if (swapOf(slot)) return true;
    if (swaps.length && !swaps[0].some(x => x.uid === slot.uid)) return false;   // 한 번에 두 캐릭터끼리만 바꾼다
    return !held || held.uid === slot.uid || held.c !== slot.c && pairActions.has(pairKey(held.uid, slot.uid));
  };
  const trade = ([a, b]) => { [a.c, b.c] = [b.c, a.c]; };
  const tap = slot => {
    const done = swapOf(slot);
    if (done) {
      trade(done);
      swaps.splice(swaps.indexOf(done), 1);
      held = null;
    } else if (held && held.uid !== slot.uid) {
      swaps.push([held, slot]);
      trade([held, slot]);
      held = null;
    } else held = held === slot ? null : slot;
    draw();
  };
  function draw() {
    box.innerHTML = "";
    for (const unit of units) {
      const row = document.createElement("div");
      row.innerHTML = faceHTML(unit);
      row.querySelector(".pick-face").setAttribute("aria-label", unit.name);
      for (const slot of slots.get(unit.uid)) {
        const b = document.createElement("button"), n = swaps.indexOf(swapOf(slot)) + 1;
        b.type = "button";
        b.className = `pick-gem${held === slot ? " chosen" : ""}${n ? " paired" : ""}`;
        b.innerHTML = gemsHTML([slot]);
        if (n) b.dataset.pair = n;
        b.disabled = !usable(slot);
        b.setAttribute("aria-pressed", String(held === slot || n > 0));
        b.onclick = () => tap(slot);
        row.append(b);
      }
      if (!slots.get(unit.uid).length) row.insertAdjacentHTML("beforeend", "<p>에너지 없음</p>");
      box.append(row);
    }
    go.textContent = swaps.length ? "사용" : "바꾸지 않고 사용";
  }
  go.onclick = () => {
    const action = swaps.length ? pairActions.get(pairKey(swaps[0][0].uid, swaps[0][1].uid)) : actions[0];
    if (!action) return;
    executeChosenPlayerAction({
      ...action,
      paymentPlan: {
        ...(plan || action.paymentPlan || {
          R: 0,
          W: 0,
          B: 0
        })
      },
      vortexTargets: swaps.length ? [swaps[0][0].uid, swaps[0][1].uid] : action.vortexTargets,
      vortexSwaps: swaps.map(pair => pair.map(({ uid, actor, index }) => ({
        uid,
        actor: actor || null,
        index
      })))
    });
  };
  draw();
}
let activeChoiceTarget;
let onlineLobbyScrollMemory;
let onlineLobbyFullRenderUntil;
let onlineLobbyRestoreSerial;
function onlineLobbySessionKey(mode) {
  const id = state_ui_deck.p2p?.matchId || state_ui_deck.p2p?.roomCode || state_ui_deck.p2p?.queueEntryId || state_ui_deck.p2p?.playerId || "pending";
  return `${mode}:${String(id)}`;
}
function onlineLobbyMemory(mode) {
  const key = onlineLobbySessionKey(mode);
  if (!onlineLobbyScrollMemory.has(key)) onlineLobbyScrollMemory.set(key, {
    grid: 0,
    modal: 0,
    content: 0
  });
  return onlineLobbyScrollMemory.get(key);
}
function onlineLobbyPickerMode() {
  if (document.getElementById("onlineRoomDeck")) return "standard";
  if (document.getElementById("bossDeckGrid") && state_ui_deck.p2p?.sessionMode === "bossRaid") return "boss";
  return null;
}
function onlineLobbyGrid(mode) {
  return document.getElementById(mode === "boss" ? "bossDeckGrid" : "onlineRoomDeck");
}
export function captureOnlineLobbyScroll(mode = onlineLobbyPickerMode()) {
  if (!mode) return null;
  const memory = onlineLobbyMemory(mode),
    grid = onlineLobbyGrid(mode),
    modalBox = document.querySelector("#modal .modalbox"),
    content = document.getElementById("modalContent");
  if (grid?.isConnected) memory.grid = Math.max(0, Number(grid.scrollTop) || 0);
  if (modalBox?.isConnected) memory.modal = Math.max(0, Number(modalBox.scrollTop) || 0);
  if (content?.isConnected) memory.content = Math.max(0, Number(content.scrollTop) || 0);
  return {
    ...memory
  };
}
export function restoreOnlineLobbyScroll(mode, snapshot = null) {
  if (!mode) return false;
  const memory = snapshot || onlineLobbyMemory(mode),
    token = ++onlineLobbyRestoreSerial;
  const apply = () => {
    if (token !== onlineLobbyRestoreSerial || onlineLobbyPickerMode() !== mode) return false;
    const grid = onlineLobbyGrid(mode),
      modalBox = document.querySelector("#modal .modalbox"),
      content = document.getElementById("modalContent");
    if (grid) grid.scrollTop = Math.min(Number(memory.grid) || 0, Math.max(0, grid.scrollHeight - grid.clientHeight));
    if (modalBox) modalBox.scrollTop = Math.min(Number(memory.modal) || 0, Math.max(0, modalBox.scrollHeight - modalBox.clientHeight));
    if (content) content.scrollTop = Math.min(Number(memory.content) || 0, Math.max(0, content.scrollHeight - content.clientHeight));
    return true;
  };
  apply();
  TimerManager.requestAnimationFrame(() => {
    apply();
    TimerManager.requestAnimationFrame(apply);
  });
  return true;
}
export function paintChoiceTarget() {
  document.querySelectorAll(".choice-target-selected").forEach(node => node.classList.remove("choice-target-selected"));
  const modal = document.getElementById("modal");
  if (!activeChoiceTarget || !modal?.classList.contains("open")) return;
  const ref = activeChoiceTarget;
  const uid = ref.uid != null && systems.CSS?.escape ? CSS.escape(String(ref.uid)) : null;
  let target = uid ? document.querySelector(`.battle-unit-card[data-uid="${uid}"],.summon-card[data-uid="${uid}"]`) : null;
  if (!target && ref.team != null && ref.slot != null) {
    target = document.querySelector(`.battle-unit-card[data-zone="field"][data-team="${ref.team}"][data-slot="${ref.slot}"]`) || document.querySelector(`.slot[data-slotteam="${ref.team}"][data-slotindex="${ref.slot}"]`);
  }
  target?.classList.add("choice-target-selected");
}
export function clearChoiceTarget() {
  activeChoiceTarget = null;
  document.querySelectorAll(".choice-target-selected").forEach(node => node.classList.remove("choice-target-selected"));
}
