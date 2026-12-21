import { other } from "../engine/actions.js";
import { findUnit, teamOf } from "../engine/combat.js";
import { positionFx, visualNode, state_presentation_coordinates } from "./coordinates.js";
import { systems } from "../runtime/systems.js";
import { state_ui_battle_state } from "../ui/battle-state.js";

export function createDynamicSkillVfxPresentation() {
  const fail = (event, reason, code = "VFX_ANCHOR_RESOLUTION_FAILED") => {
    const failure = {
      code,
      reason,
      type: event?.type || null,
      sequenceId: event?.vfxSequenceId || null,
      sourceInstanceId: event?.sourceInstanceId || event?.uid || null,
      targetInstanceIds: [...(event?.targetUids || [event?.targetInstanceId || event?.targetUid]).filter(Boolean)]
    };
    systems.PresentationFailureChannel?.emit?.({
      surface: "vfx",
      phase: code,
      error: reason,
      battleId: state_ui_battle_state.game?.battleId || state_ui_battle_state.game?.matchId || null,
      revision: Number(state_ui_battle_state.game?.networkRevision || 0),
      ...failure
    });
    return false;
  };
  const resolve = (event, {
    requireSource = true
  } = {}) => {
    const overlay = document.querySelector(".arena"),
      snapshot = state_presentation_coordinates.VfxCoordinateOwner.resolveEvent(event, {
        requireSource
      });
    return overlay && snapshot && (!requireSource || snapshot.source) ? {
      overlay,
      snapshot
    } : null;
  };
  const playLunaShard = (event, overlay, snapshot) => {
    const targetTeam = event.targetTeam || other(event.sourceTeam || teamOf(state_ui_battle_state.game, findUnit(state_ui_battle_state.game, event.sourceInstanceId || event.uid)) || "P"),
      field = state_presentation_coordinates.VfxCoordinateOwner.field(overlay, targetTeam);
    if (!field) return fail(event, "canonical target field unavailable", "LUNARSHARD_TARGET_FIELD_RESOLUTION_FAILED");
    const bounds = field.bounds,
      targetIds = (event.targetUids || []).map(String),
      width = Math.max(1, bounds.width),
      height = Math.max(1, bounds.height),
      viewportWidth = Number(snapshot.viewport?.width || window.innerWidth || 360);
    const shardCount = Math.max(12, Math.min(36, Math.round(12 + (Math.min(1280, viewportWidth) - 320) / 48 + targetIds.length * 2)));
    const layer = visualNode(overlay, "lunar-field-vfx", "", 1500);
    if (!layer) return false;
    layer.dataset.vfxSequenceId = event.vfxSequenceId || "";
    layer.dataset.targetTeam = targetTeam;
    layer.style.left = `${bounds.left}px`;
    layer.style.top = `${bounds.top}px`;
    layer.style.width = `${width}px`;
    layer.style.height = `${height}px`;
    const gradient = document.createElement("span");
    gradient.className = "lunar-field-gradient";
    layer.appendChild(gradient);
    let impactCount = 0;
    for (let i = 0; i < shardCount; i++) {
      const shard = document.createElement("i");
      shard.className = "lunar-rain-shard";
      const x = (i * 37 + i % 5 * 11) % 101 / 100 * width,
        startY = -18 - i % 4 * 11,
        fall = height + 45 + i % 5 * 18;
      shard.style.left = `${x}px`;
      shard.style.top = `${startY}px`;
      shard.style.setProperty("--fall-distance", `${fall}px`);
      shard.style.setProperty("--shard-delay", `${180 + i % 8 * 34}ms`);
      shard.style.setProperty("--shard-rotate", `${120 + i * 29}deg`);
      shard.style.setProperty("--shard-scale", `${.68 + i % 5 * .12}`);
      layer.appendChild(shard);
    }
    for (const uid of targetIds) {
      const target = snapshot.targets?.[uid];
      if (!target) continue;
      const localX = target.x - bounds.left,
        localY = target.y - bounds.top;
      const impact = document.createElement("span");
      impact.className = "lunar-target-impact";
      impact.dataset.targetInstanceId = uid;
      impact.style.left = `${localX}px`;
      impact.style.top = `${localY}px`;
      for (let k = 0; k < 3; k++) {
        const piece = document.createElement("i");
        piece.style.setProperty("--impact-angle", `${-28 + k * 28}deg`);
        impact.appendChild(piece);
      }
      layer.appendChild(impact);
      impactCount++;
    }
    return impactCount === targetIds.length && shardCount > 0;
  };
  const playSugarSwamp = (event, overlay, snapshot) => {
    let nodeCount = 0;
    for (const uid of event.targetUids || []) {
      const target = snapshot.targets?.[String(uid)];
      if (!target) continue;
      const swirl = visualNode(overlay, "sugar-swamp-fx", "", 950);
      if (!swirl) continue;
      positionFx(swirl, target);
      swirl.dataset.vfxSequenceId = event.vfxSequenceId || "";
      swirl.dataset.targetInstanceId = String(uid);
      for (let k = 0; k < 8; k++) {
        const spark = document.createElement("span");
        spark.className = "sugar-swamp-spark";
        spark.style.setProperty("--spark-angle", `${k * 45}deg`);
        spark.style.setProperty("--spark-distance", `${38 + k % 3 * 9}px`);
        spark.style.setProperty("--spark-delay", `${k * 24}ms`);
        swirl.appendChild(spark);
      }
      nodeCount++;
    }
    return nodeCount > 0;
  };
  const playLeafBlade = (event, overlay, snapshot) => {
    const targetUid = String(event.targetInstanceId || event.targetUid || ""),
      target = snapshot.targets?.[targetUid],
      hitCount = Math.max(0, Math.trunc(Number(event.hitCount || 0)));
    if (!target || !hitCount) return false;
    const dx = target.x - snapshot.source.x,
      dy = target.y - snapshot.source.y,
      cardScale = Math.max(20, Math.min(38, Math.min(snapshot.source.width, snapshot.source.height) * .22));
    for (let k = 0; k < hitCount; k++) {
      const blade = visualNode(overlay, "leaf-blade-projectile", "", 920 + k * 90);
      if (!blade) continue;
      positionFx(blade, snapshot.source);
      const curve = (k % 2 ? 1 : -1) * (32 + k % 3 * 12);
      blade.style.setProperty("--leaf-size", `${cardScale}px`);
      blade.style.setProperty("--leaf-dx", `${dx}px`);
      blade.style.setProperty("--leaf-dy", `${dy}px`);
      blade.style.setProperty("--leaf-mid-x", `${dx * .5 - (dy === 0 ? 0 : Math.sign(dy)) * curve}px`);
      blade.style.setProperty("--leaf-mid-y", `${dy * .5 + (dx === 0 ? 0 : Math.sign(dx)) * curve}px`);
      blade.style.setProperty("--leaf-delay", `${k * 86}ms`);
      blade.style.setProperty("--leaf-rotation", `${420 + (k % 2 ? 1 : -1) * 70 + k * 24}deg`);
      blade.dataset.vfxSequenceId = event.vfxSequenceId || "";
      blade.dataset.hitIndex = String(k + 1);
      blade.dataset.targetInstanceId = targetUid;
      const impact = visualNode(overlay, "leaf-blade-impact", "", 980 + k * 90);
      if (impact) {
        positionFx(impact, target);
        impact.style.setProperty("--leaf-delay", `${430 + k * 86}ms`);
        impact.dataset.vfxSequenceId = event.vfxSequenceId || "";
        impact.dataset.hitIndex = String(k + 1);
      }
    }
    return true;
  };
  /* 구체 연사: 발마다 자기 색(상태이상이 걸린 구체는 그 상태의 색)으로 한 발씩 날아가 명중 지점에서 같은 색으로 터진다. */
  const playOrbVolley = (event, overlay, snapshot) => {
    const targetUid = String(event.targetInstanceId || event.targetUid || ""),
      target = snapshot.targets?.[targetUid],
      orbs = Array.isArray(event.orbs) ? event.orbs : [];
    if (!target || !orbs.length) return false;
    const dx = target.x - snapshot.source.x,
      dy = target.y - snapshot.source.y,
      angle = Math.atan2(dy, dx),
      size = Math.max(18, Math.min(34, Math.min(snapshot.source.width, snapshot.source.height) * .2));
    orbs.forEach((kind, k) => {
      const delay = k * 190,
        orb = visualNode(overlay, "orb-volley-projectile", "", 900 + delay);
      if (!orb) return;
      positionFx(orb, snapshot.source);
      const bend = (k % 2 ? 1 : -1) * (k === 1 ? 0 : 20 + k * 6);
      orb.dataset.kind = String(kind);
      orb.dataset.hitIndex = String(k + 1);
      orb.dataset.vfxSequenceId = event.vfxSequenceId || "";
      orb.dataset.targetInstanceId = targetUid;
      orb.style.setProperty("--orb-size", `${size}px`);
      orb.style.setProperty("--orb-dx", `${dx}px`);
      orb.style.setProperty("--orb-dy", `${dy}px`);
      orb.style.setProperty("--orb-mid-x", `${dx * .5 - Math.sin(angle) * bend}px`);
      orb.style.setProperty("--orb-mid-y", `${dy * .5 + Math.cos(angle) * bend}px`);
      orb.style.setProperty("--orb-angle", `${angle}rad`);
      orb.style.setProperty("--orb-delay", `${delay}ms`);
      const burst = visualNode(overlay, "orb-volley-burst", "", 1100 + delay);
      if (burst) {
        positionFx(burst, target);
        burst.dataset.kind = String(kind);
        burst.dataset.hitIndex = String(k + 1);
        burst.dataset.vfxSequenceId = event.vfxSequenceId || "";
        burst.style.setProperty("--orb-size", `${size}px`);
        burst.style.setProperty("--orb-delay", `${delay + 400}ms`);
        for (let r = 0; r < 6; r++) {
          const shard = document.createElement("i");
          shard.style.setProperty("--shard-angle", `${r * 60 + k * 17}deg`);
          shard.style.setProperty("--shard-distance", `${size * (.9 + r % 2 * .45)}px`);
          burst.appendChild(shard);
        }
      }
    });
    return true;
  };
  const play = event => {
    if (!event || !["lunaShard", "sugarSwamp", "leafBlade", "orbVolley"].includes(event.type)) return false;
    const sourceIndependent = event.type === "lunaShard",
      resolved = resolve(event, {
        requireSource: !sourceIndependent
      });
    if (!resolved) return fail(event, sourceIndependent ? "target field or target rendered anchor unavailable" : "source or target rendered anchor unavailable");
    const {
        overlay,
        snapshot
      } = resolved,
      expectedTargets = (event.targetUids || [event.targetInstanceId || event.targetUid]).filter(Boolean).map(String);
    if (!expectedTargets.length || expectedTargets.some(uid => !snapshot.targets?.[uid])) return fail(event, "one or more target anchors unavailable");
    if (event.type === "lunaShard") return playLunaShard(event, overlay, snapshot);
    if (event.type === "sugarSwamp") return playSugarSwamp(event, overlay, snapshot);
    if (event.type === "orbVolley") return playOrbVolley(event, overlay, snapshot);
    return playLeafBlade(event, overlay, snapshot);
  };
  return Object.freeze({
    play
  });
}
