import { createDynamicSkillVfxPresentation } from "./dynamic-skills.js";
import { createHorizonStrikeSequence } from "./horizon-strike.js";
import { timePlayClockRotationOverlay } from "./clock-mirror.js";
import { bossPlayTimeStrikeFx } from "../features/boss-raid.js";
import { TimerManager } from "../runtime/timers.js";
import { playWellerVisual, wellerVisualHold } from './weller.js';

// Owned mutable state. Imported by the subsystem and its explicit consumers.
export const state_presentation_animations = {
  HorizonStrikeSequenceOwner: undefined,
  DynamicSkillVfxPresentationOwner: undefined
};
import { planVisuals, splitVisuals } from "./visual-plan.js";
import { playSkill } from "./skill-fx.js";
import { actionSkillHasEffect } from "../engine/entities.js";
import { playFoxStrikeVisual } from "../features/foxious.js";
import { playGenociderVisual } from "../features/genocider.js";
import { playJcVisual } from "../features/summons.js";
import { timeCommitPendingTurnAdvance, timeMarkTimeline, timePlayHyperVisual, timePlayRecallVisual, timeSetInputLock, timeTrackVisualTimers, state_features_timeora } from "../features/timeora.js";
import { battlefieldCardForUid, playInstantUnitPopup, positionFx, showCombatNotice, visualNode, state_presentation_coordinates } from "./coordinates.js";
import { systems } from "../runtime/systems.js";
import { afterAction, scheduleAI } from "../ui/action-choices.js";
import { combatInt, state_ui_battle_state } from "../ui/battle-state.js";
import { render } from "../ui/payment.js";
export function initializePresentationAnimations() {
  state_presentation_animations.HorizonStrikeSequenceOwner = createHorizonStrikeSequence();
  state_presentation_animations.DynamicSkillVfxPresentationOwner = createDynamicSkillVfxPresentation();
}
// How long the battle flow waits for the long, screen-wide effects (ms).
const VISUAL_HOLD_MS = {
  mutualEnergyTrade: 2300,
  eruptionFx: 2200,
  huveEarthquake: 2100,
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
  planVisuals(events).forEach(({event:v, delay, associated}) => TimerManager.setTimeout(() => {
    let arena = document.querySelector(".arena");
    if (v.type === "combatNotice") {
      showCombatNotice(v);
      return;
    }
    if (v.type === "horizonStrike") {
      state_presentation_animations.HorizonStrikeSequenceOwner.play(v, associated);
      return;
    }
    if (["lunaShard", "sugarSwamp", "leafBlade", "orbVolley"].includes(v.type)) {
      state_presentation_animations.DynamicSkillVfxPresentationOwner.play(v);
      return;
    }
    if (v.type === "eruptionFx") {
      const actorEl = state_presentation_coordinates.battleEntityElement(v.uid),
        targetEl = v.targetUid ? state_presentation_coordinates.battleEntityElement(v.targetUid) : actorEl;
      if (!arena || !actorEl || !targetEl) return;
      const from = state_presentation_coordinates.VfxCoordinateOwner.point(arena, actorEl),
        to = state_presentation_coordinates.VfxCoordinateOwner.point(arena, targetEl);
      arena.classList.remove("eruption-shake");
      void arena.offsetWidth;
      arena.classList.add("eruption-shake");
      TimerManager.setTimeout(() => arena.classList.remove("eruption-shake"), 1250);
      let label = visualNode(arena, "skill-fx-label eruption-label", v.skillName, 1250);
      positionFx(label, from);
      label?.style.setProperty("--fx-color", v.boosted ? "#fff06a" : "#ff6a24");
      let cast = visualNode(arena, "eruption-cast", "", 1150);
      positionFx(cast, from);
      let flash = visualNode(arena, `eruption-screen-flash${v.boosted ? " boosted" : ""}`, "", 1250);
      let fissure = visualNode(arena, `eruption-fissure${v.boosted ? " boosted" : ""}`, "", 1850);
      positionFx(fissure, to);
      let shock = visualNode(arena, "eruption-shockwave", "", 1200);
      positionFx(shock, to);
      const columns = v.boosted ? [-78, -50, -23, 0, 24, 51, 78] : [-62, -31, 0, 32, 63];
      columns.forEach((offset, k) => {
        let col = visualNode(arena, `eruption-column${k === Math.floor(columns.length / 2) ? " main" : ""}`, "", 2050);
        positionFx(col, to);
        col?.style.setProperty("--column-x", `${offset}px`);
        col?.style.setProperty("--column-h", `${150 + k % 3 * 42 + (v.boosted ? 35 : 0)}px`);
        col?.style.setProperty("--column-w", `${42 + k % 2 * 18}px`);
        col?.style.setProperty("--column-lean", `${(k - columns.length / 2) * 4}deg`);
        if (col) col.style.animationDelay = `${170 + k * 55}ms`;
      });
      const rockCount = v.boosted ? 20 : 14;
      for (let k = 0; k < rockCount; k++) {
        let rock = visualNode(arena, "eruption-rock", "", 1900);
        positionFx(rock, to);
        const side = k % 2 ? 1 : -1;
        rock?.style.setProperty("--rock-size", `${8 + k % 4 * 4}px`);
        rock?.style.setProperty("--rock-dx", `${side * (48 + k * 19 % 105)}px`);
        rock?.style.setProperty("--rock-dy", `${-95 - k * 23 % 125}px`);
        rock?.style.setProperty("--rock-spin", `${side * (180 + k * 41)}deg`);
        if (rock) rock.style.animationDelay = `${230 + k * 34}ms`;
      }
      const ashCount = v.boosted ? 11 : 8;
      for (let k = 0; k < ashCount; k++) {
        let ash = visualNode(arena, "eruption-ash", "", 2250);
        positionFx(ash, to);
        ash?.style.setProperty("--ash-x", `${(k % 2 ? 1 : -1) * (18 + k * 27 % 82)}px`);
        ash?.style.setProperty("--ash-y", `${-55 - k * 31 % 95}px`);
        ash?.style.setProperty("--ash-size", `${38 + k % 4 * 15}px`);
        if (ash) ash.style.animationDelay = `${420 + k * 75}ms`;
      }
      if (v.boosted) {
        TimerManager.setTimeout(() => {
          let surge = visualNode(arena, "eruption-surge", "", 1050);
          positionFx(surge, to);
        }, 500);
      }
      return;
    }
    if (v.type === "marineSkillFx") {
      const actorEl = state_presentation_coordinates.battleEntityElement(v.uid),
        targetEl = v.targetUid ? state_presentation_coordinates.battleEntityElement(v.targetUid) : actorEl;
      if (!arena || !actorEl) return;
      const from = state_presentation_coordinates.VfxCoordinateOwner.point(arena, actorEl),
        to = state_presentation_coordinates.VfxCoordinateOwner.point(arena, targetEl || actorEl);
      if (!from || !to) return;
      const theme = String(v.theme || "waterSplash"),
        water = /jetski|water|whirlpool|wave|aqua|towering|captain/i.test(theme),
        ice = /ice|freeze/i.test(theme),
        poison = /poison|blood|shuvi/i.test(theme),
        wind = /gale|glide|dodge/i.test(theme),
        axe = /axe/i.test(theme),
        critical = /critical/i.test(theme);
      const color = critical ? "#ffe56f" : ice ? "#9ff6ff" : poison ? theme === "bloodSuck" ? "#ff4b77" : "#9dff69" : wind ? "#d9fff2" : axe ? "#ffb85f" : "#5fdcff";
      const point = v.phase === "impact" ? to : from;
      const label = visualNode(arena, "marine-fx-label", v.skillName || "", 980);
      positionFx(label, point);
      label?.style.setProperty("--marine-color", color);
      const core = visualNode(arena, "marine-fx-core", "", 880);
      positionFx(core, point);
      core?.style.setProperty("--marine-color", color);
      const ringCount = /whirlpool|aquaTornado|jetskiDive|glide|dodge|irumaHealingSplash|critical/i.test(theme) ? 3 : 1;
      for (let r = 0; r < ringCount; r++) {
        const ring = visualNode(arena, "marine-fx-ring", "", 1050);
        positionFx(ring, point);
        ring?.style.setProperty("--marine-color", color);
        if (ring) ring.style.animationDelay = `${r * 95}ms`;
      }
      const shouldBeam = /jetskiBoost|waterBite|waterSplash|waveRide|captainSurf|freezeBeam|bloodSuck/i.test(theme) && v.phase !== "impact";
      if (shouldBeam) {
        const dx = to.x - from.x,
          dy = to.y - from.y,
          beam = visualNode(arena, "marine-fx-beam", "", 850);
        beam?.style.setProperty("--from-x", `${from.x}px`);
        beam?.style.setProperty("--from-y", `${from.y}px`);
        beam?.style.setProperty("--beam-length", `${Math.max(28, Math.hypot(dx, dy))}px`);
        beam?.style.setProperty("--beam-angle", `${Math.atan2(dy, dx)}rad`);
        beam?.style.setProperty("--marine-color", color);
      }
      if (/galeSlash|poisonTail|axeChop|galeGlide|shuviGlide|critical/i.test(theme)) {
        for (const angle of axe ? [-58, 58] : [-28, 24]) {
          const cut = visualNode(arena, "marine-fx-slice", "", 760);
          positionFx(cut, to);
          cut?.style.setProperty("--slice-angle", `${angle}deg`);
          cut?.style.setProperty("--marine-color", color);
        }
      }
      if (/toweringSplash|aquaTornado/i.test(theme) || v.phase === "impact" && /jetskiDive/i.test(theme)) {
        const column = visualNode(arena, "marine-fx-column", "", 1050);
        positionFx(column, to);
        column?.style.setProperty("--marine-color", color);
      }
      const particles = /towering|aquaTornado|whirlpool/.test(theme) ? 18 : /freeze|ice/.test(theme) ? 14 : 10;
      for (let k = 0; k < particles; k++) {
        const p = visualNode(arena, "marine-fx-particle", "", 1150);
        positionFx(p, point);
        p?.style.setProperty("--marine-color", color);
        p?.style.setProperty("--particle-size", `${5 + k % 4 * 3}px`);
        const ang = Math.PI * 2 * k / particles + k % 3 * .17,
          rad = 38 + k % 5 * 14;
        p?.style.setProperty("--particle-x", `${Math.cos(ang) * rad}px`);
        p?.style.setProperty("--particle-y", `${Math.sin(ang) * rad - 28}px`);
        p?.style.setProperty("--particle-delay", `${k * 28}ms`);
      }
      return;
    }
    if (v.type === "skillFx") {
      playSkill(arena, v, state_presentation_coordinates.VfxCoordinateOwner.resolveEvent(v));
      return;
    }
    if (v.type === "lifeRainFx") {
      if (!arena) return;
      const curtain = visualNode(arena, "liferain-curtain", "", 1700);
      visualNode(curtain, "liferain-mist", "", 1650);
      for (let k = 0; k < 28; k++) {
        const drop = visualNode(curtain, "liferain-drop", "", 1750);
        drop?.style.setProperty("--drop-x", `${3 + k * 37 % 94}%`);
        drop?.style.setProperty("--drop-len", `${34 + k % 5 * 13}px`);
        drop?.style.setProperty("--drop-time", `${620 + k % 6 * 85}ms`);
        drop?.style.setProperty("--drop-lean", `${-14 + k % 4 * 4}deg`);
        drop?.style.setProperty("--delay", `${k % 9 * 55}ms`);
      }
      for (const uid of v.allyUids || []) {
        const el = state_presentation_coordinates.battleEntityElement(uid);
        if (!el) continue;
        const pt = state_presentation_coordinates.VfxCoordinateOwner.point(arena, el),
          pulse = visualNode(arena, "liferain-pulse", "", 1250);
        positionFx(pulse, pt);
        pulse?.style.setProperty("--rain-color", "#65efbd");
      }
      for (const uid of v.enemyUids || []) {
        const el = state_presentation_coordinates.battleEntityElement(uid);
        if (!el) continue;
        const pt = state_presentation_coordinates.VfxCoordinateOwner.point(arena, el),
          pulse = visualNode(arena, "liferain-pulse", "", 1250);
        positionFx(pulse, pt);
        pulse?.style.setProperty("--rain-color", "#527eae");
        pulse?.style.setProperty("--delay", "120ms");
      }
      return;
    }
    if (["deepTrioFx", "deepMindChip", "vortexSwapFx"].includes(v.type)) {
      const actorEl = state_presentation_coordinates.battleEntityElement(v.uid),
        targetEl = v.targetUid ? state_presentation_coordinates.battleEntityElement(v.targetUid) : actorEl;
      if (!arena || !actorEl) return;
      const from = state_presentation_coordinates.VfxCoordinateOwner.point(arena, actorEl),
        to = state_presentation_coordinates.VfxCoordinateOwner.point(arena, targetEl || actorEl);
      if (v.type === "deepMindChip") {
        let chip = visualNode(arena, "abigate-energy-chip", `${v.color || ""}½`, 900);
        positionFx(chip, to);
        return;
      }
      if (v.type === "vortexSwapFx") {
        let sw = visualNode(arena, "abigate-vortex-fx", "", 1200);
        positionFx(sw, from);
        return;
      }
      if (actionSkillHasEffect(v, "eternaHeal")) {
        for (let k = 0; k < 10; k++) {
          const mote = visualNode(arena, "eterna-gather-mote", "", 1100);
          positionFx(mote, to);
          const ang = Math.PI * 2 * k / 10 + k % 2 * .18,
            rad = 48 + k % 4 * 16;
          mote?.style.setProperty("--mote-x", `${Math.cos(ang) * rad}px`);
          mote?.style.setProperty("--mote-y", `${Math.sin(ang) * rad}px`);
          mote?.style.setProperty("--mote-size", `${7 + k % 3 * 3}px`);
          mote?.style.setProperty("--delay", `${k * 32}ms`);
        }
        TimerManager.setTimeout(() => {
          const core = visualNode(arena, "eterna-burst-core", "", 1050);
          positionFx(core, to);
          const ring = visualNode(arena, "eterna-burst-ring", "", 1050);
          positionFx(ring, to);
        }, 420);
        TimerManager.setTimeout(() => {
          for (const result of v.healResults || []) {
            const allyEl = state_presentation_coordinates.battleEntityElement(result.uid);
            if (!allyEl) continue;
            const dest = state_presentation_coordinates.VfxCoordinateOwner.point(arena, allyEl),
              count = Math.max(2, Math.min(6, Math.ceil((result.amount || 1) / 18)));
            for (let q = 0; q < count; q++) {
              const stream = visualNode(arena, "eterna-heal-stream", "", 1450);
              stream?.style.setProperty("--from-x", `${to.x}px`);
              stream?.style.setProperty("--from-y", `${to.y}px`);
              stream?.style.setProperty("--to-x", `${dest.x + (q - (count - 1) / 2) * 8}px`);
              stream?.style.setProperty("--to-y", `${dest.y + (q % 2 ? 7 : -7)}px`);
              stream?.style.setProperty("--delay", `${q * 65}ms`);
              stream?.style.setProperty("--travel-time", `${650 + q * 40}ms`);
            }
            TimerManager.setTimeout(() => {
              const arr = visualNode(arena, "eterna-heal-arrival", "", 900);
              positionFx(arr, dest);
            }, 620);
          }
          if (v.rTargetUid) {
            const rEl = state_presentation_coordinates.battleEntityElement(v.rTargetUid);
            if (rEl) TimerManager.setTimeout(() => visualNode(rEl, "float-num status-pop", "R +1", 900), 780);
          }
        }, 520);
        return;
      }
      if (actionSkillHasEffect(v, "abyssCannon")) {
        arena.classList.remove("abigate-infrasound-shake");
        void arena.offsetWidth;
        arena.classList.add("abigate-infrasound-shake");
        targetEl?.classList.remove("abigate-target-vibrate");
        void targetEl?.offsetWidth;
        targetEl?.classList.add("abigate-target-vibrate");
        TimerManager.setTimeout(() => {
          arena.classList.remove("abigate-infrasound-shake");
          targetEl?.classList.remove("abigate-target-vibrate");
        }, 900);
        const core = visualNode(arena, "abigate-low-core", "", 1200);
        positionFx(core, to);
        const dx = to.x - from.x,
          dy = to.y - from.y,
          len = Math.max(1, Math.hypot(dx, dy)),
          ang = Math.atan2(dy, dx),
          waves = 5 + Math.max(0, Number(v.n) || 0);
        for (let w = 0; w < waves; w++) {
          const wave = visualNode(arena, "abigate-wave-path", "", 1450);
          wave?.style.setProperty("--from-x", `${from.x}px`);
          wave?.style.setProperty("--from-y", `${from.y - 12 + w * 3}px`);
          wave?.style.setProperty("--beam-length", `${len}px`);
          wave?.style.setProperty("--beam-angle", `${ang}rad`);
          wave?.style.setProperty("--wave-height", `${15 + w * 4}px`);
          wave?.style.setProperty("--wave-width", `${1 + w % 3}px`);
          wave?.style.setProperty("--wave-blur", `${w % 2}px`);
          wave?.style.setProperty("--wave-time", `${560 + w * 42}ms`);
          wave?.style.setProperty("--delay", `${w * 42}ms`);
        }
        if (v.poison) {
          const colors = ["#ff405c", "#ecf4ff", "#151515"];
          colors.forEach((c, k) => {
            const m = visualNode(arena, "abigate-rwb-mote", "", 900);
            positionFx(m, to);
            m?.style.setProperty("--mote-color", c);
            m?.style.setProperty("--mote-x", `${(k - 1) * 48}px`);
            m?.style.setProperty("--mote-y", `${k === 1 ? -42 : 26}px`);
            m?.style.setProperty("--delay", `${240 + k * 50}ms`);
          });
          TimerManager.setTimeout(() => {
            const ring = visualNode(arena, "abigate-poison-ring", "", 1250);
            positionFx(ring, to);
          }, 520);
        }
        return;
      }
      const cls = `deeptrio-fx ${v.skill || ""}`;
      let node = visualNode(arena, cls, "", 1400);
      positionFx(node, to);
      if (actionSkillHasEffect(v, "suctionPad")) {
        let r = visualNode(arena, "eterna-r-rise", "R", 1000);
        positionFx(r, to);
      }
      return;
    }
    if (v.type === "grandWave") {
      visualNode(arena, "grand-wave", "", 950);
      return;
    }
    if (v.type === "bloomField") {
      let fx = document.createElement("div");
      fx.className = "bloom-field-fx";
      arena?.appendChild(fx);
      TimerManager.setTimeout(() => fx.remove(), 1100);
      return;
    }
    if (v.type === "huveEarthquake") {
      arena?.classList.remove("hube-quake-shake");
      void arena?.offsetWidth;
      arena?.classList.add("hube-quake-shake");
      for (let k = 0; k < 22; k++) {
        let dust = visualNode(arena, "hube-quake-dust", "", 2200);
        dust?.style.setProperty("--dust-x", `${k * 31 % 94}%`);
        dust?.style.setProperty("--dust-size", `${85 + k % 4 * 28}px`);
        dust?.style.setProperty("--dust-drift", `${(k % 2 ? -1 : 1) * (18 + k)}px`);
        if (dust) dust.style.animationDelay = `${k * 45}ms`;
      }
      for (const x of v.removed || []) {
        let el = document.querySelector(`.card[data-uid="${x.uid}"]`);
        let collapse = visualNode(arena, "hube-energy-collapse", "", 1600);
        positionFx(collapse, state_presentation_coordinates.VfxCoordinateOwner.point(arena, el));
        if (x.amount > 0) visualNode(el, "float-num energy-break", `E -${x.amount}`, 900);
      }
      return;
    }
    if (["damage", "directHp"].includes(v.type)) {
      playInstantUnitPopup(v);
      return;
    }
    let el = battlefieldCardForUid(state_ui_battle_state.game, v.recipientEntityId || v.uid),
      target = v.targetUid && battlefieldCardForUid(state_ui_battle_state.game, v.targetUid),
      actorPoint = state_presentation_coordinates.VfxCoordinateOwner.point(arena, el),
      targetPoint = target ? state_presentation_coordinates.VfxCoordinateOwner.point(arena, target) : actorPoint;
    if (!actorPoint || !targetPoint) return;
    if (v.type === "mysticBurst") {
      let core = visualNode(arena, "hube-mystic-core", "", 1500);
      positionFx(core, actorPoint);
      let colors = ["R", "W", "B"];
      for (let n = 0; n < (v.extraR || 0); n++) colors.push("R");
      for (let n = 0; n < (v.extraW || 0); n++) colors.push("W");
      for (let n = 0; n < (v.extraB || 0); n++) colors.push("B");
      colors.forEach((color, k) => {
        let cloud = visualNode(arena, `hube-mystic-cloud ${color}`, "", 2100);
        positionFx(cloud, targetPoint);
        cloud?.style.setProperty("--cloud-x", `${(k % 3 - 1) * 34}px`);
        cloud?.style.setProperty("--cloud-y", `${(k % 2 ? 1 : -1) * 18}px`);
        cloud?.style.setProperty("--cloud-rot", `${k * 29 - 40}deg`);
        if (cloud) cloud.style.animationDelay = `${k * 95}ms`;
      });
      return;
    }
    if (v.type === "mutualEnergyTrade") {
      let targetRocks = Math.max(3, 3 + Math.ceil(v.amount * 2)),
        selfRocks = Math.ceil(v.amount * 1.5),
        dropRocks = (point, count, offset = 0) => {
          for (let k = 0; k < count; k++) {
            let rock = visualNode(arena, "hube-smack-rock", "", 2400);
            rock?.style.setProperty("--rock-x", `${point.left + 10 + (k * 37 + offset) % Math.max(30, point.width - 36)}px`);
            rock?.style.setProperty("--rock-y", `${point.y}px`);
            rock?.style.setProperty("--rock-size", `${64 + k % 3 * 20}px`);
            rock?.style.setProperty("--rock-rot", `${k * 31 - 25}deg`);
            if (rock) rock.style.animationDelay = `${k * 145}ms`;
          }
        };
      dropRocks(targetPoint, targetRocks);
      dropRocks(actorPoint, selfRocks, 17);
      if (v.amount > 0) visualNode(target, "float-num energy-break", `E -${v.amount}`, 1000);
      TimerManager.setTimeout(() => {
        let crackAt = point => {
          let crack = visualNode(arena, "hube-smack-hp-crack", "", 900);
          crack?.style.setProperty("--fx-left", `${point.left}px`);
          crack?.style.setProperty("--fx-width", `${point.width}px`);
          crack?.style.setProperty("--fx-y", `${point.y - 45}px`);
        };
        if (v.selfLoss) crackAt(actorPoint);
        if (v.enemyLoss) crackAt(targetPoint);
        if (Number(v.selfTotal || 0) > 0) visualNode(el, "float-num damage", `-${combatInt(v.selfTotal)}`, 900);
        if (Number(v.enemyTotal || 0) > 0) visualNode(target, "float-num damage", `-${combatInt(v.enemyTotal)}`, 900);
      }, 180);
      return;
    }
    if (!el) return;
    if (v.type === "bloomHalf" || v.type === "bloomBurst") {
      let f = document.createElement("span");
      f.className = `flower-hit ${v.type === "bloomBurst" ? "burst" : ""}`;
      f.textContent = "✿";
      el.appendChild(f);
      if (v.type === "bloomBurst") {
        el.classList.remove("hit-flash");
        void el.offsetWidth;
        el.classList.add("hit-flash");
      }
      TimerManager.setTimeout(() => f.remove(), 1000);
      return;
    }
    playInstantUnitPopup(v);
  }, delay));
}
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
    state_features_timeora.timeVisualChain = state_features_timeora.timeVisualChain.then(() => Promise.allSettled([tracked.done, ...extras])).then(() => {
      if (state_ui_battle_state.game?.battleId !== visualGame?.battleId) return;
      timeSetInputLock(true, true);
      return timePlayClockRotationOverlay(clocks);
    }).finally(() => {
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
