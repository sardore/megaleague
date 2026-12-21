import { TimerManager } from "../runtime/timers.js";
import { playInstantUnitPopup, showCombatNotice, state_presentation_coordinates } from "./coordinates.js";
import { systems } from "../runtime/systems.js";
import { state_ui_battle_state } from "../ui/battle-state.js";

export function createHorizonStrikeSequence() {
  const phase = (record, name, extra = null) => {
    const item = {
      phase: name,
      at: performance.now(),
      ...(extra || {})
    };
    record.phases.push(item);
    return item;
  };
  const wait = ms => new Promise(resolve => TimerManager.setTimeout(resolve, ms));
  const animate = async (node, frames, options) => {
    if (!node) return;
    if (typeof node.animate === "function") {
      try {
        await node.animate(frames, {
          fill: "forwards",
          ...options
        }).finished;
        return;
      } catch (_) {}
    }
    await wait(Number(options?.duration || 0));
  };
  const resolveSnapshot = event => {
    const attempt = () => {
      const overlay = document.querySelector(".arena"),
        snapshot = state_presentation_coordinates.VfxCoordinateOwner.resolveEvent(event),
        targetUid = String(event.targetInstanceId || event.targetUid || ""),
        target = snapshot?.targets?.[targetUid] || null;
      if (!overlay || !snapshot?.source || !target) return null;
      return {
        overlay,
        anchors: Object.freeze({
          source: snapshot.source,
          target,
          layoutEpoch: snapshot.layoutEpoch,
          viewport: snapshot.viewport,
          devicePixelRatio: snapshot.devicePixelRatio
        })
      };
    };
    const immediate = attempt();
    if (immediate) return Promise.resolve(immediate);
    return new Promise(resolve => TimerManager.requestAnimationFrame(() => resolve(attempt())));
  };
  const fail = (event, reason) => {
    const failure = {
      code: "VFX_ANCHOR_RESOLUTION_FAILED",
      reason,
      sequenceId: event.vfxSequenceId || null,
      sourceInstanceId: event.sourceInstanceId || event.uid || null,
      targetInstanceId: event.targetInstanceId || event.targetUid || null
    };
    systems.PresentationFailureChannel?.emit?.({
      surface: "vfx",
      phase: failure.code,
      error: reason,
      battleId: state_ui_battle_state.game?.battleId || state_ui_battle_state.game?.matchId || null,
      revision: Number(state_ui_battle_state.game?.networkRevision || 0),
      ...failure
    });
    return false;
  };
  const place = (node, point) => {
    if (!node || !point) return false;
    node.style.left = `${point.x}px`;
    node.style.top = `${point.y}px`;
    return true;
  };
  const popupForHit = (events, hitIndex) => events.find(item => item?.type === "damage" && Number(item.hitIndex || 1) === hitIndex) || null;
  const statusNotice = events => events.find(item => item?.type === "combatNotice" && item.horizonStatus) || events.find(item => item?.type === "combatNotice") || null;
  const play = async (event, associatedEvents = []) => {
    const resolved = await resolveSnapshot(event);
    if (!resolved) return fail(event, "source or target rendered anchor unavailable after render-complete retry");
    const {
        overlay,
        anchors
      } = resolved,
      moon = event.element === "moon",
      palette = moon ? "moon" : "sun",
      source = anchors.source,
      target = anchors.target;
    const record = ({
      sequenceId: event.vfxSequenceId || null,
      skillId: event.skillId || null,
      sourceInstanceId: event.sourceInstanceId || event.uid || null,
      targetInstanceId: event.targetInstanceId || event.targetUid || null,
      anchors,
      phases: [],
      failed: false,
      palette
    });
    const nodes = new Set(),
      add = (className, point, parent = overlay) => {
        const node = document.createElement("span");
        node.className = className;
        node.dataset.vfxSequenceId = event.vfxSequenceId || "";
        parent.appendChild(node);
        nodes.add(node);
        if (point) place(node, point);
        return node;
      };
    const cleanup = () => {
      for (const node of nodes) node.remove();
      nodes.clear();
      phase(record, "cleanup", {
        orphanCount: overlay.querySelectorAll(`[data-vfx-sequence-id="${CSS.escape(event.vfxSequenceId || "")}"]`).length
      });
    };
    try {
      const orb = add(`horizon-orb ${palette}`, source),
        chargeLayer = add(`horizon-charge-particles ${palette}`, source);
      for (let i = 0; i < 10; i++) {
        const p = document.createElement("i");
        p.style.setProperty("--i", i);
        p.style.setProperty("--charge-angle", `${i * 36}deg`);
        chargeLayer.appendChild(p);
      }
      phase(record, "orb-spawn", {
        x: source.x,
        y: source.y
      });
      phase(record, "orb-charge");
      await Promise.all([animate(orb, [{
        opacity: 0,
        transform: "translate(-50%,-50%) scale(.32)"
      }, {
        opacity: 1,
        transform: "translate(-50%,-50%) scale(1.18)",
        offset: .5
      }, {
        opacity: 1,
        transform: "translate(-50%,-50%) scale(1)"
      }], {
        duration: 390,
        easing: "cubic-bezier(.2,.72,.2,1)"
      }), animate(chargeLayer, [{
        opacity: 0,
        transform: "translate(-50%,-50%) scale(1.7)"
      }, {
        opacity: 1,
        transform: "translate(-50%,-50%) scale(.72)",
        offset: .72
      }, {
        opacity: 0,
        transform: "translate(-50%,-50%) scale(.42)"
      }], {
        duration: 390,
        easing: "ease-in"
      })]);
      chargeLayer.remove();
      nodes.delete(chargeLayer);
      const dx = target.x - source.x,
        dy = target.y - source.y,
        length = Math.max(1, Math.hypot(dx, dy)),
        angle = Math.atan2(dy, dx),
        targetWidth = Math.max(58, Math.min(138, target.width * 1.18));
      const cone = add(`horizon-light-cone ${palette}`, source);
      cone.style.setProperty("--cone-length", `${length}px`);
      cone.style.setProperty("--cone-angle", `${angle}rad`);
      cone.style.setProperty("--cone-end-width", `${targetWidth}px`);
      const targetGlow = add(`horizon-target-glow ${palette}`, target);
      phase(record, "tapered-light-cone-expand", {
        startWidth: 3,
        endWidth: targetWidth,
        startX: source.x,
        startY: source.y,
        endX: target.x,
        endY: target.y
      });
      await animate(cone, [{
        opacity: 0,
        transform: `translateY(-50%) rotate(${angle}rad) scaleX(.03)`
      }, {
        opacity: 1,
        transform: `translateY(-50%) rotate(${angle}rad) scaleX(1)`
      }], {
        duration: 410,
        easing: "cubic-bezier(.18,.72,.2,1)"
      });
      phase(record, "cone-full");
      await wait(145);
      phase(record, "first-hit-presentation");
      const first = popupForHit(associatedEvents, 1);
      if (first) playInstantUnitPopup(first);
      phase(record, "light-cone-collapse");
      await Promise.all([animate(cone, [{
        opacity: 1
      }, {
        opacity: 0,
        filter: "blur(9px) brightness(1.3)"
      }], {
        duration: 220,
        easing: "ease-in"
      }), animate(targetGlow, [{
        opacity: 1,
        transform: "translate(-50%,-50%) scale(1)"
      }, {
        opacity: 0,
        transform: "translate(-50%,-50%) scale(1.7)"
      }], {
        duration: 220
      })]);
      cone.remove();
      targetGlow.remove();
      nodes.delete(cone);
      nodes.delete(targetGlow);
      phase(record, "cone-remove");
      phase(record, "pause-start");
      await wait(170);
      phase(record, "pause-end");
      const trail = add(`horizon-orb-trail ${palette}`, source);
      trail.style.setProperty("--trail-dx", `${dx}px`);
      trail.style.setProperty("--trail-dy", `${dy}px`);
      phase(record, "orb-travel", {
        fromX: source.x,
        fromY: source.y,
        toX: target.x,
        toY: target.y
      });
      await Promise.all([animate(orb, [{
        left: `${source.x}px`,
        top: `${source.y}px`,
        opacity: 1,
        transform: "translate(-50%,-50%) scale(1)"
      }, {
        left: `${target.x}px`,
        top: `${target.y}px`,
        opacity: 1,
        transform: "translate(-50%,-50%) scale(.78)"
      }], {
        duration: 520,
        easing: "cubic-bezier(.35,.02,.55,1)"
      }), animate(trail, [{
        opacity: 0,
        transform: "translate(-50%,-50%) scale(.3)"
      }, {
        opacity: .8,
        offset: .35
      }, {
        opacity: 0,
        transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.15)`
      }], {
        duration: 520
      })]);
      trail.remove();
      nodes.delete(trail);
      place(orb, target);
      phase(record, "target-impact", {
        x: target.x,
        y: target.y
      });
      await wait(105);
      orb.remove();
      nodes.delete(orb);
      const core = add(`horizon-explosion-core ${palette}`, target),
        particles = [],
        sparks = [],
        rings = [];
      const particleCount = 18,
        sparkCount = 10,
        ringCount = 2;
      for (let i = 0; i < particleCount; i++) {
        const p = add(`horizon-spiral-particle ${palette}`, target);
        const angle0 = i / particleCount * Math.PI * 2 + i % 3 * .12,
          radius = 48 + i % 5 * 13,
          up = 30 + i % 4 * 12;
        p.style.setProperty("--spiral-x", `${Math.cos(angle0) * radius}px`);
        p.style.setProperty("--spiral-y", `${Math.sin(angle0) * radius - up}px`);
        p.style.setProperty("--spiral-rotate", `${180 + i * 37}deg`);
        p.style.setProperty("--spiral-delay", `${i % 4 * 18}ms`);
        particles.push(p);
      }
      for (let i = 0; i < sparkCount; i++) {
        const p = add(`horizon-spark ${palette}`, target);
        const a0 = i / sparkCount * Math.PI * 2,
          r = 36 + i % 4 * 14;
        p.style.setProperty("--spark-x", `${Math.cos(a0) * r}px`);
        p.style.setProperty("--spark-y", `${Math.sin(a0) * r - 18}px`);
        sparks.push(p);
      }
      for (let i = 0; i < ringCount; i++) {
        const ring = add(`horizon-explosion-ring ${palette}`, target);
        ring.style.setProperty("--ring-delay", `${i * 85}ms`);
        rings.push(ring);
      }
      phase(record, "spiral-particle-eruption", {
        particleCount,
        sparkCount
      });
      phase(record, "expanding-rings", {
        ringCount
      });
      const animations = [animate(core, [{
        opacity: 0,
        transform: "translate(-50%,-50%) scale(.18)"
      }, {
        opacity: 1,
        transform: "translate(-50%,-50%) scale(1.7)",
        offset: .35
      }, {
        opacity: 0,
        transform: "translate(-50%,-50%) scale(3.8)"
      }], {
        duration: 680,
        easing: "ease-out"
      }), ...particles.map(node => animate(node, [{
        opacity: 0,
        transform: "translate(-50%,-50%) scale(.35) rotate(0deg)"
      }, {
        opacity: 1,
        offset: .18
      }, {
        opacity: 0,
        transform: "translate(calc(-50% + var(--spiral-x)),calc(-50% + var(--spiral-y))) scale(.15) rotate(var(--spiral-rotate))"
      }], {
        duration: 650,
        delay: Number.parseInt(node.style.getPropertyValue("--spiral-delay")) || 0,
        easing: "cubic-bezier(.15,.64,.28,1)"
      })), ...sparks.map(node => animate(node, [{
        opacity: 0
      }, {
        opacity: 1,
        offset: .18
      }, {
        opacity: 0,
        transform: "translate(calc(-50% + var(--spark-x)),calc(-50% + var(--spark-y))) scale(.1)"
      }], {
        duration: 480,
        easing: "ease-out"
      })), ...rings.map((node, i) => animate(node, [{
        opacity: .9,
        transform: "translate(-50%,-50%) scale(.2)"
      }, {
        opacity: 0,
        transform: "translate(-50%,-50%) scale(3.5)"
      }], {
        duration: 600,
        delay: i * 85,
        easing: "ease-out"
      }))];
      await wait(95);
      phase(record, "second-hit-presentation");
      const second = popupForHit(associatedEvents, 2);
      if (second) playInstantUnitPopup(second);
      await wait(90);
      phase(record, moon ? "freeze-presentation" : "burn-presentation");
      const notice = statusNotice(associatedEvents);
      if (notice) showCombatNotice(notice);
      await Promise.all(animations);
      phase(record, "fade");
    } catch (error) {
      systems.PresentationFailureChannel?.emit?.({
        surface: "vfx",
        phase: "horizon-sequence",
        error: String(error),
        battleId: state_ui_battle_state.game?.battleId || state_ui_battle_state.game?.matchId || null,
        revision: Number(state_ui_battle_state.game?.networkRevision || 0),
        sequenceId: event.vfxSequenceId || null
      });
      record.failed = true;
      record.error = String(error);
    } finally {
      cleanup();
    }
    return true;
  };
  return Object.freeze({
    play
  });
}
