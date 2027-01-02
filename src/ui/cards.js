import { liveCard } from "./live-card.js";
import { closeCardPage, openCardPage } from "./motion.js";
import { gemsHTML } from "./choice-window.js";
import { SCENERY_BY_GRADE } from "../presentation/scenery.js";
import { noteHTML, noteSwapHTML } from "./skill-notes.js";
import { preloadCard } from "./card-canvas.js";
import { raidCardForUnit, formatRaidCardTooltip } from "../features/boss-raid.js";
import { characterSpriteHTML } from "./character-sprites.js";
import { figureHTML } from "./character-figures.js";
import { TimerManager } from "../runtime/timers.js";
import { render } from "./payment.js";
import { zombieDoorHTML } from "./zombie-door.js";
import { undeadAuraHTML } from '../presentation/weller.js';

// Owned mutable state. Imported by the subsystem and its explicit consumers.
export const state_ui_cards = {
  cardTooltipState: undefined
};
import { state_catalog_cards } from "../catalog/cards.js";
import { eclipseBlocks, findUnit, teamOf } from "../engine/combat.js";
import { allEnergy, energyStore, transformedSkillReq } from "../engine/energy.js";
import { negEnergy, negEnergyAttackPenalty } from "../engine/neg-energy.js";
import { fillFreezeActive, statusDescription, statusLabel } from "../engine/status-rules.js";
import { card, cardDefinition, cardHasCapability, isTargetMagnet, skillDefHasEffect, state_engine_entities } from "../engine/entities.js";
import { zombieCaveAffixBadge, zombieCaveBadge, zombieCaveSlotInfo, zombieCaveDoorInfo } from "../features/zombie-cave.js";
import { elixianHpProtection, totalHpProtection } from "../features/elixian.js";
import { foxSingleCost, shieldLayerHTML } from "../features/foxious.js";
import { timeClockCardHTMLState, timeClockMiniHTML } from "../features/timeora.js";
import { combatInt, costPipsHTML, effectsHTML, energyAmountText, storeHTML, state_ui_battle_state } from "./battle-state.js";
export function initializeUiCards() {
  state_ui_cards.cardTooltipState = {
    element: null,
    anchor: null,
    pinned: false,
    uid: "",
    cardId: "",
    infoSurface: "",
    infoSlotIndex: "",
    infoTeam: "P",
    longPressTimer: 0,
    pointerId: null,
    startX: 0,
    startY: 0,
    longPressFired: false,
    suppressClickUntil: 0,
    suppressCard: null
  };
}
export function pictogramHTML(kind = "default", cardId = "") {
  const sprite = characterSpriteHTML(cardId, kind);
  if (sprite) return sprite;
  const cls = kind === "small" || kind === "portrait" ? "small" : "";
  return `<div class="char-emoji ${cls}" data-card-image="${cardId}" role="img" aria-label="${cardId || "캐릭터"} 그림">${figureHTML(cardId)}</div>`;
}
/** 예약해 둔 행동 한 줄(그림 메모 글) */
function scheduledNote(u, ownerTeam = null) {
  if (!u?.scheduledAction || u.scheduledAction.kind === "voltageBurst") return "";
  let a = u.scheduledAction,
    names = {
      sweet: "슈가스웜프 후속 공격",
      bloom: "피어나는생명",
      goldRush: "황금 쇄도",
      rubyFollow: "파이어스톰 후속 공격",
      zigzag: "지그재그굴착",
      hurricane: "허리케인 다이브",
      suppressedCurse: "억누른저주",
      delayedAttack: card(u).skills.find(skill => skill.id === a.skillId)?.name || "예약 공격"
    },
    target = "";
  const effectiveShape = a.effectiveActionSpec?.effectiveTargetShape || null;
  if (effectiveShape === "enemyField" || a.kind === "goldRush") {
    target = a.kind === "goldRush" ? "적 전체 · 에너지 획득 시 피해 절반" : "적 전체";
  } else if (a.targetTeam != null && Number.isInteger(a.targetSlot)) {
    let relation = ownerTeam && a.targetTeam === ownerTeam ? "아군" : "적";
    target = `${relation} ${a.targetSlot + 1}번 자리`;
  }
  return `${names[a.kind] || "예약 행동"} ? ${[a.remaining ? `${a.remaining}턴 남음` : "", target].filter(Boolean).join(" · ") || "예약됨"}`;
}
export function unitLocation(g, uid) {
  if (!g) return null;
  for (const team of ["P", "A"]) {
    for (const zone of ["field", "bench", "graveyard"]) {
      let slot = g.teams[team][zone].findIndex(u => u?.uid === uid);
      if (slot >= 0) return {
        team,
        zone,
        slot
      };
    }
  }
  return null;
}
export function cardTooltipHTML(c, u = null) {
  if (u?.bossRed) c = {
    ...raidCardForUnit(u),
    id: "timeora"
  };
  if (!c) return "";
  const effectiveView = state_catalog_cards.EffectiveCardPresentationOwner.resolve(c, u, { surface: "tooltip" });
  const liveUnit = u?.presentationOnly ? null : u;
  let location = liveUnit ? unitLocation(state_ui_battle_state.game, liveUnit.uid) : null,
    damageCap = liveUnit ? liveUnit.damageCap ?? liveUnit.damageLimit ?? liveUnit.hitDamageCap ?? null : null,
    liveStats = liveUnit ? `<div class="card-info-section"><div class="card-info-stats"><span>HP ${combatInt(liveUnit.hp)}/${combatInt(liveUnit.maxHp)}</span><span>실드 ${combatInt(liveUnit.shield || 0)}</span>${state_ui_battle_state.CombatStatPresentationOwner.render(liveUnit)}${damageCap != null ? `<span>피해 상한 ${combatInt(damageCap)}</span>` : ""}${liveUnit.hpProtectionBarriers?.length ? `<span>HP 보호막 ${combatInt(liveUnit.hpProtectionBarriers.reduce((n, x) => n + Number(x.amount || 0), 0))}</span>` : ""}</div>${allEnergy(liveUnit) > 0 ? `<div class="now-energy">${cardHasCapability(liveUnit, "dualActor") ? `<b>빙마</b>${gemsHTML(energyStore(liveUnit, "beast"))}<b>기수</b>${gemsHTML(energyStore(liveUnit, "rider"))}` : gemsHTML(energyStore(liveUnit))}</div>` : ""}${effectsHTML(liveUnit, scheduledNote(liveUnit, location?.team))}</div>` : `<div class="card-info-section"><b>기본 수치</b><div class="card-info-stats"><span>HP <b>${effectiveView.maxHP}</b></span><span>실드 <b>${c.shield || 0}</b></span><span>최대E <b>${c.maxEnergy}</b></span>${c.speed ? `<span>Speed <b>${c.speed > 0 ? "+" : ""}${c.speed}</b></span>` : ""}</div></div>`;
  let html = `<div class="card-info-head ${gradeTierClass(c, effectiveView)}"><div class="card-info-portrait" aria-hidden="true">${pictogramHTML("portrait", effectiveView.effectiveCharacterId || c.id)}</div><div class="card-info-title"><h3 class="card-title-line"><span>${effectiveView.displayName}</span><span class="tiny">${effectiveView.rarity}</span></h3><div class="card-info-sub"><span class="info-grade">${effectiveView.rarity} · </span>${c.role}${c.tags?.includes("dragon") ? ' · <span class="dragon-mark">드래곤</span>' : ""}${location ? ` · ${location.zone === "field" ? "필드" : location.zone === "bench" ? "후열" : "퇴장"} ${location.slot + 1}` : ""}</div></div><button type="button" class="card-info-close" aria-label="설명 닫기">×</button></div>${liveStats}<div class="card-info-section"><b>기술</b>${noteSwapHTML}${effectiveView.skills.map(sk => `<div class="skill-line"><span class="skill-heading"><b>${sk.name}</b>${costPipsHTML(sk.cost)}</span><div class="tiny">${noteHTML(sk.description)}</div></div>`).join("")}</div>${effectiveView.traitDescription && effectiveView.traitDescription !== "없음." ? `<div class="card-info-section"><b>특성</b><div class="tiny">${noteHTML(effectiveView.traitDescription)}</div></div>` : ""}`;
  if (cardHasCapability(c, "timeControl")) {
    const clock = u && state_ui_battle_state.game && findUnit(state_ui_battle_state.game, u.uid) === u ? timeClockMiniHTML(u, state_ui_battle_state.game) : "";
    html = html.replace('</div><div class="card-info-section"><b>특성</b>', `</div>${clock}<div class="card-info-section"><b>특성</b>`);
  }
  return formatRaidCardTooltip(html, u);
}
const sceneryOf = (c, view) => SCENERY_BY_GRADE[gradeTierClass(c, view).match(/grade-t\d+/)?.[0]] || "meadow";
/** 전투 밖에서 연 설명: 등급 풍경이 화면을 채우고 캐릭터가 정보 카드 위에 선다. */
function cardInfoPageHTML(c, u) {
  const view = state_catalog_cards.EffectiveCardPresentationOwner.resolve(c, u, { surface: "tooltip" }),
    stars = parseFloat(view.rarity || c.grade) || 0,
    row = `<div class="info-stars" role="img" aria-label="${stars}성">${"<i>★</i>".repeat(Math.floor(stars))}${stars % 1 ? '<i class="half">★</i>' : ""}</div>`;
  const tier = gradeTierClass(c, view), figure = pictogramHTML("portrait", view.effectiveCharacterId || c.id);
  return `<div class="info-scene ${tier}" aria-hidden="true"><i class="rays"></i><div class="info-motes">${"<i></i>".repeat(12)}</div></div>
  <div class="livecard-seat ${tier}"><div class="livecard" data-id="${view.effectiveCharacterId || c.id}" data-land="${sceneryOf(c, view)}" data-tier="${[2, 3, 3.5, 4, 4.5].findLastIndex(g => stars >= g) < 0 ? 0 : [2, 3, 3.5, 4, 4.5].findLastIndex(g => stars >= g)}" data-name="${escapeUIHTML(view.displayName)}" data-stars="${stars}"><div class="lc-flat">${figure}<div class="lc-plate"><b>${view.displayName}</b>${row}</div></div></div></div><div class="info-sheet">${cardTooltipHTML(c, u).replace('<div class="card-info-sub">', `${row}$&`)}</div>`;
}
function renderCardTooltip(tip, anchor, c, u) {
  const page = state_ui_cards.cardTooltipState.pinned && !anchor.closest("#game");
  tip.classList.toggle("page", page);
  tip.dataset.land = sceneryOf(c, state_catalog_cards.EffectiveCardPresentationOwner.resolve(c, u, { surface: "tooltip" }));   // 판은 그 캐릭터가 사는 땅이다
  if (!page) return void (tip.innerHTML = cardTooltipHTML(c, u));
  tip.innerHTML = cardInfoPageHTML(c, u);
  tip.append(tip.querySelector(".card-info-close"));   // 움직이는 머리 안에 두면 움직이는 동안 바닥이 아니라 머리에 붙는다
  liveCard(tip.querySelector(".livecard"), stepCardInfo);
}
/** 같은 목록에서 앞뒤 캐릭터로 넘긴다. */
function stepCardInfo(step) {
  const { anchor, element } = state_ui_cards.cardTooltipState;
  if (!element?.classList.contains("page") || !anchor) return;
  const list = [...anchor.parentElement.querySelectorAll(":scope > [data-info-card]")].filter(x => x.offsetParent),
    next = list[(list.indexOf(anchor) + step + list.length) % list.length];
  if (!next || next === anchor) return;
  showCardTooltip(next, true, step);
  element.scrollTop = 0;
  element.style.setProperty("--from", `${step * 60}px`);
  next.scrollIntoView({ block: "nearest" });
}
export function ensureCardTooltip() {
  if (state_ui_cards.cardTooltipState.element) return state_ui_cards.cardTooltipState.element;
  let tip = document.createElement("div");
  tip.className = "card-info-tooltip";
  tip.setAttribute("role", "dialog");
  tip.setAttribute("aria-live", "polite");
  document.body.appendChild(tip);
  tip.addEventListener("click", e => {
    if (e.target.closest(".card-info-close")) hideCardTooltip();
  });
  let swipe = null;
  tip.addEventListener("touchstart", e => {
    swipe = e.touches.length === 1 && !e.target.closest(".livecard") ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  tip.addEventListener("touchmove", e => {   // 옆으로 밀 때 브라우저 관성이 남으면 다음 터치가 먹히지 않는다
    if (swipe && e.cancelable && tip.classList.contains("page") && Math.abs(e.touches[0].clientX - swipe.x) > Math.abs(e.touches[0].clientY - swipe.y)) e.preventDefault();
  }, { passive: false });
  tip.addEventListener("touchend", e => {
    if (!swipe) return;
    const dx = e.changedTouches[0].clientX - swipe.x, dy = e.changedTouches[0].clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.8) stepCardInfo(dx < 0 ? 1 : -1);
  });
  addEventListener("keydown", e => {
    if (!tip.classList.contains("page")) return;
    if (e.key === "Escape") hideCardTooltip();
    else if (e.key === "ArrowRight") stepCardInfo(1);
    else if (e.key === "ArrowLeft") stepCardInfo(-1);
  });
  state_ui_cards.cardTooltipState.element = tip;
  return tip;
}
/** 전투 중 설명 자리. 필드를 덮지 않도록 PC는 기록 칸, 모바일은 바닥부터 내용 높이만큼만 덮는다. */
function battleInfoDock() {
  const log = document.getElementById("logPanel")?.getBoundingClientRect(),
    arena = document.querySelector("#game .arena")?.getBoundingClientRect(),
    field = document.getElementById("playerSlots")?.getBoundingClientRect();
  if (!arena || !field) return null;
  if (log?.width > 220 && log.left >= arena.right - 2) return { left: log.left, right: innerWidth - log.right, top: 8, bottom: 8 };
  return { left: 6, right: 6, bottom: 6 };
}
export function positionCardTooltip(anchor) {
  let tip = ensureCardTooltip();
  if (!anchor || !tip.classList.contains("open")) return;
  if (tip.classList.contains("page")) {
    tip.classList.remove("docked");
    for (const side of ["left", "right", "top", "bottom"]) tip.style[side] = "0";
    return;
  }
  const dock = anchor.closest("#game") && battleInfoDock();
  tip.classList.toggle("docked", !!dock);
  if (dock) {
    for (const side of ["left", "right", "top", "bottom"]) tip.style[side] = side in dock ? `${Math.round(dock[side])}px` : "auto";
    return;
  }
  tip.style.right = "auto";
  tip.style.bottom = "auto";
  let r = anchor.getBoundingClientRect(),
    gap = 10,
    tw = Math.min(390, innerWidth - 20),
    th = Math.min(tip.scrollHeight || 420, innerHeight * 0.74),
    left = r.right + gap;
  if (left + tw > innerWidth - 10) left = r.left - tw - gap;
  if (left < 10) left = Math.max(10, Math.min(innerWidth - tw - 10, r.left + r.width / 2 - tw / 2));
  let top = r.top;
  if (top + th > innerHeight - 10) top = r.bottom - th;
  top = Math.max(10, Math.min(innerHeight - th - 10, top));
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
}
export function showCardTooltip(anchor, pinned = false, step = 0) {
  if (!anchor) return;
  let uid = anchor.dataset.uid || "",
    cardId = anchor.dataset.cardId || (uid && state_ui_battle_state.game ? findUnit(state_ui_battle_state.game, uid)?.card : "") || "",
    u = uid && state_ui_battle_state.game ? findUnit(state_ui_battle_state.game, uid) : null,
    c = cardDefinition(u?.card || cardId);
  if (!c) return;
  if (!u) u = state_catalog_cards.EffectiveCardPresentationOwner.syntheticUnitFromAnchor(anchor, c);
  hideCardTooltip(false, true);
  let tip = ensureCardTooltip();
  state_ui_cards.cardTooltipState.anchor = anchor;
  state_ui_cards.cardTooltipState.pinned = pinned;
  state_ui_cards.cardTooltipState.uid = uid;
  state_ui_cards.cardTooltipState.cardId = c.id;
  state_ui_cards.cardTooltipState.infoSurface = anchor.dataset.infoSurface || anchor.dataset.infoCard || "";
  state_ui_cards.cardTooltipState.infoSlotIndex = anchor.dataset.infoSlotIndex || "";
  state_ui_cards.cardTooltipState.infoTeam = anchor.dataset.infoTeam || "P";
  renderCardTooltip(tip, anchor, c, u);
  tip.style.setProperty("--from", "0px");
  tip.classList.add("open");
  tip.classList.toggle("pinned", pinned);
  if (tip.classList.contains("page")) positionCardTooltip(anchor);
  anchor.classList.add("card-tooltip-open");
  if (tip.classList.contains("page")) openCardPage(tip, anchor, step);
  TimerManager.requestAnimationFrame(() => positionCardTooltip(anchor));
}
export function hideCardTooltip(clearState = true, quiet = false) {
  TimerManager.clear(state_ui_cards.cardTooltipState.longPressTimer);
  state_ui_cards.cardTooltipState.longPressTimer = 0;
  state_ui_cards.cardTooltipState.anchor?.classList.remove("card-tooltip-open");
  let tip = state_ui_cards.cardTooltipState.element;
  if (tip) {
    if (!quiet && tip.classList.contains("page") && tip.classList.contains("open")) closeCardPage(tip, state_ui_cards.cardTooltipState.anchor);
    tip.classList.remove("open", "pinned", "page");
    if (clearState) tip.innerHTML = "";
  }
  if (clearState) {
    state_ui_cards.cardTooltipState.anchor = null;
    state_ui_cards.cardTooltipState.pinned = false;
    state_ui_cards.cardTooltipState.uid = "";
    state_ui_cards.cardTooltipState.cardId = "";
    state_ui_cards.cardTooltipState.infoSurface = "";
    state_ui_cards.cardTooltipState.infoSlotIndex = "";
    state_ui_cards.cardTooltipState.infoTeam = "P";
  }
}
export function refreshCardTooltip() {
  let tip = state_ui_cards.cardTooltipState.element;
  if (!tip?.classList.contains("open")) return;
  let anchor = state_ui_cards.cardTooltipState.anchor?.isConnected ? state_ui_cards.cardTooltipState.anchor : null;
  if (!anchor && state_ui_cards.cardTooltipState.uid) anchor = document.querySelector(`[data-info-card][data-uid="${CSS.escape(state_ui_cards.cardTooltipState.uid)}"]`);
  if (!anchor && state_ui_cards.cardTooltipState.infoSurface) {
    const slot = state_ui_cards.cardTooltipState.infoSlotIndex !== "" ? `[data-info-slot-index="${CSS.escape(state_ui_cards.cardTooltipState.infoSlotIndex)}"]` : "";
    anchor = document.querySelector(`[data-info-card][data-info-surface="${CSS.escape(state_ui_cards.cardTooltipState.infoSurface)}"][data-card-id="${CSS.escape(state_ui_cards.cardTooltipState.cardId)}"]${slot}`);
  }
  if (!anchor) return hideCardTooltip();
  let u = state_ui_cards.cardTooltipState.uid && state_ui_battle_state.game ? findUnit(state_ui_battle_state.game, state_ui_cards.cardTooltipState.uid) : null,
    c = cardDefinition(u?.card || state_ui_cards.cardTooltipState.cardId);
  if (!u) u = state_catalog_cards.EffectiveCardPresentationOwner.syntheticUnitFromAnchor(anchor, c);
  state_ui_cards.cardTooltipState.anchor?.classList.remove("card-tooltip-open");
  state_ui_cards.cardTooltipState.anchor = anchor;
  anchor.classList.add("card-tooltip-open");
  renderCardTooltip(tip, anchor, c, u);
  positionCardTooltip(anchor);
}
export function installCardTooltipInteractions() {
  let cursor = "";   // 가만히 있는 커서 밑에 카드가 나타난 것은 올려 본 것이 아니다
  for (const kind of ["pointermove", "pointerdown"]) document.addEventListener(kind, e => { if (e.pointerType === "mouse") cursor = e.clientX + "," + e.clientY; }, { capture: true, passive: true });
  document.addEventListener("pointerover", e => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    let cardEl = e.target.closest?.("[data-info-card]:not(.stand)"), still = !cursor || cursor === e.clientX + "," + e.clientY;
    if (!cardEl || still || cardEl.contains(e.relatedTarget) || state_ui_cards.cardTooltipState.pinned) return;
    showCardTooltip(cardEl, false);
  });
  document.addEventListener("pointerout", e => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    let cardEl = e.target.closest?.("[data-info-card]");
    if (!cardEl || cardEl.contains(e.relatedTarget) || state_ui_cards.cardTooltipState.pinned) return;
    if (state_ui_cards.cardTooltipState.anchor === cardEl) hideCardTooltip();
  });
  document.addEventListener("pointerdown", e => {
    if (state_ui_cards.cardTooltipState.pinned && !e.target.closest?.(".card-info-tooltip") && e.target.closest?.(".card") !== state_ui_cards.cardTooltipState.anchor) hideCardTooltip();
    // 타일 모서리 버튼(★·⇄)은 짧게 누르면 버튼, 길게 누르면 정보창이다
    if (e.pointerType === "mouse" || e.target.closest?.("button, input, select, textarea, a")?.matches(":not(.tile-corner button)")) return;
    let cardEl = e.target.closest?.("[data-info-card]");
    if (!cardEl) return;
    TimerManager.clear(state_ui_cards.cardTooltipState.longPressTimer);
    state_ui_cards.cardTooltipState.pointerId = e.pointerId;
    state_ui_cards.cardTooltipState.startX = e.clientX;
    state_ui_cards.cardTooltipState.startY = e.clientY;
    state_ui_cards.cardTooltipState.longPressFired = false;
    if (!cardEl.closest("#game")) preloadCard(cardEl.dataset.cardId, SCENERY_BY_GRADE[cardEl.className.match(/grade-t\d+/)?.[0]] || "meadow");   // 길게 누르는 동안 미리 받는다
    state_ui_cards.cardTooltipState.longPressTimer = TimerManager.setTimeout(() => {
      state_ui_cards.cardTooltipState.longPressFired = true;
      state_ui_cards.cardTooltipState.suppressClickUntil = Date.now() + 900;
      state_ui_cards.cardTooltipState.suppressCard = cardEl;
      showCardTooltip(cardEl, true);
      navigator.vibrate?.(18);
    }, 500);
  }, true);
  document.addEventListener("pointermove", e => {
    if (e.pointerId !== state_ui_cards.cardTooltipState.pointerId || !state_ui_cards.cardTooltipState.longPressTimer) return;
    if (Math.hypot(e.clientX - state_ui_cards.cardTooltipState.startX, e.clientY - state_ui_cards.cardTooltipState.startY) > 11) {
      TimerManager.clear(state_ui_cards.cardTooltipState.longPressTimer);
      state_ui_cards.cardTooltipState.longPressTimer = 0;
    }
  }, true);
  const endPress = e => {
    if (e.pointerId !== state_ui_cards.cardTooltipState.pointerId) return;
    TimerManager.clear(state_ui_cards.cardTooltipState.longPressTimer);
    state_ui_cards.cardTooltipState.longPressTimer = 0;
    state_ui_cards.cardTooltipState.pointerId = null;
  };
  document.addEventListener("pointerup", endPress, true);
  document.addEventListener("pointercancel", endPress, true);
  document.addEventListener("click", e => {
    if (Date.now() < state_ui_cards.cardTooltipState.suppressClickUntil && e.target.closest?.("[data-info-card]") === state_ui_cards.cardTooltipState.suppressCard) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener("contextmenu", e => {
    const cardEl = e.target.closest?.("[data-info-card]");
    if (!cardEl) return;
    e.preventDefault();
    if (e.pointerType === "mouse" && !cardEl.closest("#game")) showCardTooltip(cardEl, true);
  });
  addEventListener("resize", () => positionCardTooltip(state_ui_cards.cardTooltipState.anchor));
  addEventListener("scroll", () => positionCardTooltip(state_ui_cards.cardTooltipState.anchor), true);
}
/* 늘어난 에너지는 캐릭터에게서 솟아 제 칸에 꽂힌다(gain). 반쪽 둘이 하나가 되면 빈 위쪽이 채워진다(join).
   카드는 수시로 다시 그려지므로 언제 들어왔는지를 기억해 두고 이어서 보여 준다. */
const energySeen = new Map(), ENERGY_ARRIVAL_MS = 520;
function energyArrivals(key, store) {
  const now = performance.now(), prev = energySeen.get(key), look = store.map(e => e.c + e.a).join();
  if (prev?.look !== look) {
    const sum = { R: 0, W: 0, B: 0 }, marks = [];
    for (const e of store) sum[e.c] += e.a;
    if (prev) for (const c in sum) for (let i = store.length - 1, more = sum[c] - prev.sum[c]; i >= 0 && more > 0; i--) {
      if (store[i].c !== c) continue;
      marks[i] = store[i].a > more ? "join" : "gain";
      more -= store[i].a;
    }
    energySeen.set(key, { look, sum, marks, at: now });
  }
  const { marks, at } = energySeen.get(key), age = Math.round(now - at);
  return age < ENERGY_ARRIVAL_MS ? marks.map(how => ({ how, age })) : [];
}
export function unitEnergyHudHTML(u) {
  const rows = cardHasCapability(u, "dualActor") ? [["빙마", energyStore(u, "beast")], ["기수", energyStore(u, "rider")]] : [["", u.energy || []]];
  const pips = rows.map(([owner, store]) => (owner && `<span class="energy-owner">${owner}</span>`) + storeHTML(store, energyArrivals(u.uid + owner, store))).join("");
  return rows.some(([, store]) => store.length) ? `<div class="unit-energy-hud">${pips}</div>` : "";
}
export function escapeUIHTML(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
export function unitInvulnerabilityState(u) {
  if (!u || u.dead) return null;
  if (u.fullInvulnerableUntilOwnTurn) return {
    label: "전 피해 무적",
    title: "다음 자기 차례 시작 전까지 모든 피해 무효"
  };
  if (u.scheduledAction?.kind === "zigzag") return {
    label: "전 피해 무적",
    title: "지그재그굴착: 대기 중 모든 피해 무효"
  };
  if (cardHasCapability(u, "eclipse") && eclipseBlocks(u)) return {
    label: "공격 무적",
    title: "이클립스: 상대 공격기술 피해 무효"
  };
  if (u.fireWingUntil != null) return {
    label: "공격 무적",
    title: "화염날개: 다음 자기 차례 전까지 공격기술 피해 무효"
  };
  return null;
}
export function unitEffectBadgesHTML(u) {
  if (!u || u.dead) return "";
  let badges = [],
    add = (text, kind = "effect", title = text) => badges.push({
      text,
      kind,
      title
    }),
    invulnerable = unitInvulnerabilityState(u);
  if (invulnerable) add(invulnerable.label, "invulnerable", invulnerable.title);
  if (u.scheduledAction?.kind === "bloom") add("CC 무효", "ccimmune", "피어나는생명 대기 중: 상태이상 적용 무효");
  if (negEnergy(u) > 0) add(`음에너지 ${energyAmountText(negEnergy(u))}`, "status", `음에너지 ${energyAmountText(negEnergy(u))} · 공격 -${negEnergyAttackPenalty(u)}, 새로 얻는 에너지로 먼저 갚는다`);
  for (const [sid, duration] of Object.entries(u.statuses || {})) {
    if (Number(duration) > 0) add(fillFreezeActive(u, sid) ? statusLabel(u, sid) : `${state_engine_entities.STATUS[sid] || sid} ${duration}`, "status", statusDescription(u, sid));
  }
  for (const [skillId, duration] of Object.entries(u.skillSeals || {})) {
    if (Number(duration) <= 0) continue;
    const skillName = card(u).skills.find(x => x.id === skillId)?.name || skillId;
    add(`${skillName} 봉인 ${duration}`, "status", `${skillName} 기술봉인 ${duration}턴`);
  }
  const zombieBadge = zombieCaveBadge(state_ui_battle_state.game, u);
  if (zombieBadge) add(zombieBadge.text, zombieBadge.kind, zombieBadge.title);
  const affixBadge = zombieCaveAffixBadge(state_ui_battle_state.game, u);
  if (affixBadge) add(affixBadge.text, affixBadge.kind, affixBadge.title);
  if (u.mirage) add("신기루", "guard", "신기루: 처음 받는 공격을 피함");
  if (u.hideHits > 0) add(`피해 -30 ×${u.hideHits}`, "guard", `모래숨기: 다음 공격 타격 ${u.hideHits}회 피해 -30`);
  if (u.queuedHeals?.length) add("예약 회복", "pending", `예약 회복 ${u.queuedHeals.map(x => `${combatInt(x.amount)}×${combatInt(x.remaining)}`).join(", ")}`);
  if (u.scheduledAction && !["zigzag", "bloom"].includes(u.scheduledAction.kind)) add("예약 행동", "pending", scheduledNote(u, typeof state_ui_battle_state.game !== "undefined" && state_ui_battle_state.game ? teamOf(state_ui_battle_state.game, u).replace(" ? ", " · ") : null) || "예약 행동");
  let visible = badges.slice(0, 4),
    hidden = badges.length - visible.length;
  if (hidden > 0) visible.push({
    text: `+${hidden}`,
    kind: "more",
    title: `추가 효과 ${hidden}개`
  });
  const combatStatChips = state_ui_battle_state.CombatStatPresentationOwner.render(u, {
    className: "unit-effect-badge stat"
  });
  if (!visible.length && !combatStatChips) return "";
  return `<div class="unit-effect-badges">${combatStatChips}${visible.map(b => `<span class="unit-effect-badge ${b.kind}" title="${escapeUIHTML(b.title)}">${escapeUIHTML(b.text)}</span>`).join("")}</div>`;
}
/** 유닛별 마지막으로 그린 HP 비율과, 깎였을 때의 잔상(시작 비율 · 시각). 다시 그려도 잔상이 이어지게 남긴다 */
const hpTrail = new Map();
const HP_TRAIL_MS = 1150;
function hpTrailVars(uid, pct) {
  if (uid == null) return "";
  const now = performance.now(), prev = hpTrail.get(uid);
  let from = null, at = now;
  if (prev && pct < prev.pct) { from = prev.trail && now - prev.at < HP_TRAIL_MS ? prev.trail : prev.pct; at = prev.trail && now - prev.at < HP_TRAIL_MS ? prev.at : now; }
  else if (prev && prev.trail && now - prev.at < HP_TRAIL_MS && pct <= prev.pct) { from = prev.trail; at = prev.at; }
  hpTrail.set(uid, { pct, trail: from, at });
  if (from == null || from <= pct) return "";
  return `--trail-from:${from}%;--trail-to:${pct}%;--trail-age:${-(now - at).toFixed(0)}ms`;
}
export function unitBarsHTML(u) {
  let hp = combatInt(u.hp),
    maxHp = Math.max(1, combatInt(u.maxHp)),
    shield = combatInt(u.shield || 0),
    barrier = totalHpProtection(u),
    pink = elixianHpProtection(u),
    standard = Math.max(0, barrier - pink),
    hpPct = Math.round(Math.max(0, Math.min(100, hp / maxHp * 100))),
    barrierPct = Math.round(Math.max(0, Math.min(100, barrier / maxHp * 100))),
    pinkRatio = barrier ? Math.round(pink / barrier * 100) : 0;
  let overlay = "";
  if (barrier > 0) {
    const cls = pink && standard ? "mixed-barrier" : pink ? "elixian-barrier" : "";
    const bg = pink && standard ? `background:linear-gradient(90deg,rgba(255,59,165,.94) 0 ${pinkRatio}%,rgba(255,190,64,.92) ${pinkRatio}% 100%);` : "";
    overlay = `<span class="hp-protection-overlay ${cls}" style="width:${barrierPct}%;${bg}" title="HP 보호막 ${barrier}"></span>`;
  }
  const trail = hpTrailVars(u.uid, hpPct);
  return `<div class="unit-hud"><div class="unit-bar hp-bar${trail ? " trailing" : ""}" style="${trail}" data-critical="${hp > 0 && hpPct <= 25}" aria-label="HP ${hp}/${maxHp}${barrier ? `, HP 보호막 ${barrier}` : ""}">${trail ? '<span class="hp-trail"></span>' : ""}<span class="unit-bar-fill hp-fill" style="width:${hpPct}%"></span>${overlay}<span class="unit-bar-value">${hp}/${maxHp}</span></div>${shieldLayerHTML(shield, maxHp)}${unitEnergyHudHTML(u)}</div>`;
}
/* 등급별 카드 프레임 색: 3☆ 노랑 · 3.5☆ 하늘 · 4☆ 주황+노랑 · 4.5☆ 보라+파랑·하늘. */
export function gradeTierClass(c, effectiveCard) {
  const tier = Number.parseFloat(effectiveCard?.rarity || c?.grade);
  return tier >= 3 ? `grade-t${Math.round(tier * 10)}` : "";
}
/* 싱글 리그는 필드가 1칸이라 남는 가로 공간에 이 캐릭터의 기술 목록을 미리 보여 준다. */
function duelSkillListHTML(effectiveCard, bench, u, team) {
  if (bench || state_ui_battle_state.game?.league !== "duel" || !effectiveCard?.skills?.length) return "";
  const cost = sk => {
    const convert = value => transformedSkillReq(state_ui_battle_state.game, team, u, value).text;
    if (sk.id === "foxStrike") return convert(foxSingleCost(u)) + " or " + convert("**");
    return convert(sk.cost) + (sk.cost.match(/[+-]$/)?.[0] || "");
  };
  return `<div class="unit-skill-list">${effectiveCard.skills.map(sk => `<div class="skill-line"><span class="skill-heading"><b>${sk.name}</b>${costPipsHTML(cost(sk))}</span><div class="tiny">${noteHTML(sk.description || "", { mini: true })}</div></div>`).join("")}</div>`;
}
/* 죽은 유닛 카드는 사망을 일으킨 행동의 연출(기술·피해 표시)이 끝날 때까지 화면에 남겨 두고 서서히 사라지게 한다.
   연출은 카드 DOM에서 시전자·대상 위치를 찾으므로, 사망 즉시 카드를 지우면 치명타 기술 연출이 통째로 사라진다.
   "이 화면에서 살아 있던 유닛이 죽었을 때"만 연출 대상이고(접속·복원 때 이미 죽어 있던 유닛은 바로 숨김),
   기준 시각은 사망이 처음 그려진 시점이라 다시 그려도 같은 시점부터 이어진다. 전투가 바뀌면 초기화. */
const DEATH_FADE_MS = 2400;
export const DeathPresentationOwner = (() => {
  let battleKey = null;
  const seenAlive = new Set(), firstDead = new Map();
  return Object.freeze({
    /* 사망 연출이 진행 중이면 경과 ms, 아니면 null. 모든 유닛을 그릴 때 호출한다. */
    observe(g, u) {
      const now = performance.now(), key = g?.battleId || g?.matchId || "battle";
      if (key !== battleKey) {
        battleKey = key;
        seenAlive.clear();
        firstDead.clear();
      }
      if (!u.dead) {
        seenAlive.add(u.uid);
        firstDead.delete(u.uid);
        return null;
      }
      if (!firstDead.has(u.uid)) {
        firstDead.set(u.uid, seenAlive.has(u.uid) ? now : -Infinity);
        /* 연출이 끝나면 한 번 더 그려서 빈 칸(입장 카운트다운·문)이 제때 나타나게 한다. */
        if (seenAlive.has(u.uid)) setTimeout(() => {
          // 스냅샷을 받은 게스트는 같은 전투 중에도 게임 객체가 교체된다.
          const live = state_ui_battle_state.game;
          if (live && (live === g || (live.battleId || live.matchId) === key) && firstDead.get(u.uid) === now) render();
        }, DEATH_FADE_MS + 40);
      }
      const t = firstDead.get(u.uid);
      return t === -Infinity || now - t >= DEATH_FADE_MS ? null : now - t;
    }
  });
})();
/* 빈 슬롯 카드. 좀비굴의 적 칸이면 같은 카드 자리에 다음 입장까지 남은 라운드를 보여 준다. */
const lastEntranceCount = new Map();
function emptySlotHTML(team, slot) {
  const g = state_ui_battle_state.game,
    door = zombieCaveDoorInfo(g, team, slot),
    info = door ? null : zombieCaveSlotInfo(g, team, slot);
  if (door) return zombieDoorHTML(g, door);
  if (!info) return `<div class="card muted"><h3>빈 슬롯</h3><p>이 슬롯의 차례는 계속 순환합니다.</p></div>`;
  const key = `${g.matchId}:${slot}`,
    ticked = lastEntranceCount.has(key) && lastEntranceCount.get(key) !== info.remaining;
  lastEntranceCount.set(key, info.remaining);
  const fill = Math.max(0, Math.min(1, info.remaining / Math.max(1, info.rounds)));
  return `<div class="card muted zc-entrance ${ticked ? "zc-tick" : ""}" data-zc-remaining="${info.remaining}" style="--zc-fill:${fill}"><h3>다음 좀비 입장</h3><div class="zc-count"><span>${info.remaining}</span></div><p>${info.remaining ? `${info.remaining}라운드 뒤 입장` : "곧 입장"}</p></div>`;
}
export function unitHTML(u, team, slot, bench = false, displayTeam = team) {
  const dying = u ? DeathPresentationOwner.observe(state_ui_battle_state.game, u) : null;
  if (u?.dead && dying == null) return bench ? "" : emptySlotHTML(team, slot);
  if (!u) return emptySlotHTML(team, slot);
  const bossRedRole = !!(u.bossRed || state_ui_battle_state.game?.bossRaid && team === "A" && cardHasCapability(u, "fateClock"));
  if (bossRedRole) u.bossRed = true;
  let c = card(u),
    effectiveCard = state_catalog_cards.EffectiveCardPresentationOwner.resolve(c, u, {
      surface: "battle-card",
      contextIdentity: `${state_ui_battle_state.game?.battleId || "battle"}:${team}:${slot}`,
      sourceRevision: state_ui_battle_state.game?.networkRevision || 0
    });
  const magnetClass = !bench && isTargetMagnet(state_ui_battle_state.game, u) ? "target-magnet" : "";
  /* 운명의 시계 상태(특성 정지 채도 등)는 카드가 만들어질 때 함께 붙는다. 렌더 뒤에 클래스를 붙이면 새 카드가 잠깐 원색으로 보인다. */
  const clockCard = !bench && !u.dead && state_ui_battle_state.game ? timeClockCardHTMLState(state_ui_battle_state.game, u) : {
    className: "",
    style: ""
  };
  const cardStyle = [dying != null ? `animation-delay:-${Math.round(dying)}ms` : "", clockCard.style].filter(Boolean).join(";");
  const redClass = bossRedRole ? "red-timeora-card boss-red-live-card" : "";
  const stageClass = bossRedRole ? "unit-stage boss-red-live-stage" : "unit-stage";
  const nameplate = `<div class="unit-nameplate">${effectiveCard.displayName}</div>`,
    grade = `<i class="unit-grade">${String(effectiveCard.rarity || c.grade).replace("☆", "★")}</i>`;
  return `<div class="card battle-unit-card ${bench ? "bench-card" : "field-card"} ${displayTeam === "P" ? "player" : "ai"} ${effectiveCard.rarity !== "2☆" ? "mega-card" : ""} ${u.dead ? "" : gradeTierClass(c, effectiveCard)} ${redClass} ${magnetClass} ${effectiveCard.visualModifiers.glowClass} ${unitInvulnerabilityState(u) ? "invulnerable-active" : ""} ${u.scheduledAction?.kind === "bloom" ? "cc-immune-active" : ""} ${u.dead ? "dead death-fade" : ""} ${u.zombified ? "zombified" : ""} ${u.mirage ? "mirage" : ""} ${clockCard.className}"${cardStyle ? ` style="${cardStyle}"` : ""} data-info-card="unit" data-info-surface="battle-card" data-card-id="${effectiveCard.effectiveCharacterId}" data-effective-character-id="${effectiveCard.effectiveCharacterId}" data-effective-plus-star="${effectiveCard.plusStar}" data-effective-deck-slot="${effectiveCard.exactDeckSlot || ""}" data-zone="${bench ? "bench" : "field"}" data-team="${team}" data-slot="${slot}" data-uid="${u.uid}" data-entity-id="${u.uid}"${bossRedRole ? ' data-boss-red-timeora="true"' : ""}><div class="character-effect-popup-layer"></div>${undeadAuraHTML(u)}${bench ? unitBarsHTML(u) : `<div class="unit-plate">${grade}${nameplate}${unitBarsHTML(u)}</div>`}<div class="${stageClass}">${bench ? pictogramHTML("small", effectiveCard.effectiveCharacterId) : `<div class="unit-actor">${pictogramHTML("default", effectiveCard.effectiveCharacterId)}</div>`}${unitEffectBadgesHTML(u)}${bench ? nameplate : ""}</div>${duelSkillListHTML(effectiveCard, bench, u, team)}</div>`;
}
export function safeCssValue(value) {
  const raw = String(value ?? "");
  return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(raw) : raw.replace(/"/g, '\\"');
}
