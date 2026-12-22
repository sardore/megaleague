// 전투 하단의 기술 타일. 쓸 수 없는 기술도 늘 보여 주고, 무엇이 모자란지 적는다.
import { effectiveSkillCost, state_catalog_cards, skillRequirementsMet } from "../catalog/cards.js";
import { hpBarrierStanceActive, skillVisualKind } from "../engine/combat.js";
import { memoryOptions } from "../engine/effects.js";
import { allEnergy, energyStore, status, transformedSkillReq } from "../engine/energy.js";
import { card, skillDefHasEffect, skillDefHasRuntimeKind, skillDefHasTag } from "../engine/entities.js";
import { reactiveEnergyAmount } from "../features/genocider.js";
import { timeHyperReason } from "../features/timeora.js";
import { normalizeGameNumberText } from "../presentation/audio.js";
import { ELEMENTS } from "../presentation/skill-fx.js";
import { skillFxFor } from "../presentation/skill-catalog.js";
import { combatInt } from "./battle-state.js";

/* 원소 문양(24×24). f는 채움, s는 선, h는 안쪽 밝은 면. */
const ICONS = {
  fire: { f: "M12.6 2c.5 3.6-1.3 5.3-3 7.3C8 11.200 6 13 6 16a6 6 0 0 0 12 0c0-2.300-.9-4-2-5.600-.3 1.500-.9 2.300-1.900 2.800C15 9 14.800 5 12.600 2z", h: "M12.200 13.500c-1.500 1.500-2.500 2.500-2.500 4.200a2.400 2.400 0 0 0 4.800 0c0-1.700-1.300-2.500-2.300-4.200z" },
  water: { f: "M12 2.500C9 7 5.500 10.800 5.500 15a6.500 6.500 0 0 0 13 0C18.500 10.800 15 7 12 2.500z", h: "M8.300 14.200c-.3 2.500 1 4.300 3.200 4.800-1.400-1.200-2-2.700-1.700-5z" },
  ice: { s: "M12 2.500v19M3.800 7.200l16.400 9.600M20.200 7.200L3.800 16.800M9.300 3.800L12 6.500l2.700-2.700M9.300 20.200l2.700-2.700 2.700 2.700M3.700 10.900l3.700-1-1-3.700M20.300 13.100l-3.700 1 1 3.700M20.300 10.900l-3.700-1 1-3.700M3.700 13.100l3.700 1-1 3.700" },
  bolt: { f: "M13.800 1.800L4.800 13.600h6L8.900 22.200l10.300-12.700h-6.300z" },
  wind: { s: "M3 8.500h10.500a2.800 2.800 0 1 0-2.600-3.800M3 12.500h15a3 3 0 1 1-2.800 4.100M3 16.500h8a2.300 2.300 0 1 1-2.200 3" },
  leaf: { f: "M20.500 3.200C11 3 4.500 7 4.500 13.500c0 1.700.5 3.200 1.300 4.300C8 13.500 11.300 10.600 15.500 9 11.600 11.600 8.700 15 7.100 19.400L5.800 21.800l1.700.5 1-2.300c7.500 1.300 12.300-5 12-16.800z" },
  earth: { f: "M2 20.500L8.500 7l3.800 6.300L15.500 9 22 20.500z", h: "M8.500 7l-3 6.300 2.300-1 1.700 1.900 1.300-3.400z" },
  poison: { f: "M12 2.500a7.800 7.800 0 0 0-7.800 7.800c0 3 1.500 5 3.600 6.200v3.200c0 .8.6 1.400 1.400 1.400h5.600c.8 0 1.400-.6 1.400-1.400v-3.200c2.100-1.200 3.600-3.200 3.600-6.200A7.800 7.800 0 0 0 12 2.500zM8.900 13.300a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6.200 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM12 13.800l1.300 2.400h-2.600z" },
  holy: { f: "M12 1.500l2.300 8.200 8.200 2.300-8.200 2.300L12 22.500l-2.300-8.200L1.500 12l8.200-2.300z" },
  dark: { f: "M15.800 2.600a9.800 9.800 0 1 0 5.600 13.200A8.200 8.200 0 0 1 15.800 2.600z" },
  blood: { f: "M3.500 5.500c5.500 2 11.500 2 17 0-.4 2.300-1.200 4-2.400 5.300L16.300 18l-2.600-6.200a13 13 0 0 1-3.400 0L7.700 18l-1.800-7.200C4.700 9.500 3.900 7.800 3.500 5.500z" },
  candy: { f: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM6 10.300L2 7.200v9.600l4-3.100zM18 10.300l4-3.100v9.600l-4-3.100z", h: "M10 9.200c2.300.7 3.600 2.500 3.800 5.400 1.500-2.600.200-5.600-3.800-5.400z" },
  sonic: { f: "M3 9.300v5.400h3.500l5 4.300V5l-5 4.300z", s: "M14.800 8.800a4.500 4.500 0 0 1 0 6.400M17.600 6a8.500 8.500 0 0 1 0 12" },
  steel: { f: "M20.800 2.200l-1 5.600-9 9-2.600-2.600 9-9zM5.400 13.600l5 5-1.500 1.500-2-2-2.700 2.700a1.300 1.300 0 0 1-1.800-1.800L5.100 16.300l-1.200-1.200z" }
};
const iconHTML = element => {
  const { f, s, h } = ICONS[element];
  return `<span class="skill-icon" aria-hidden="true"><svg viewBox="0 0 24 24">${f ? `<path d="${f}" fill="currentColor"/>` : ""}${s ? `<path d="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` : ""}${h ? `<path d="${h}" class="hi"/>` : ""}</svg></span>`;
};

/* 큰 숫자. 설명에 적힌 대표 수치만 쓰고, 식으로 정해지는 기술은 비워 둔다. */
export function skillPower(u, sk, description = sk.desc) {
  if (u && skillDefHasEffect(sk, "hyperClock")) return { kind: "dmg", text: timeHyperReason(u) ? "160" : "100" };
  if (u && skillDefHasEffect(sk, "genociderSlashClaw")) return { kind: "dmg", text: `${combatInt(20 + reactiveEnergyAmount(u) * 10)}×2` };
  if (skillDefHasEffect(sk, "foxStrike")) return { kind: "dmg", text: "80~140" };
  const text = String(description || ""), dmg = value => ({ kind: "dmg", text: value });
  if (/ 소환\./.test(text)) return null;
  let m;
  if ((m = text.match(/(\d+)D 후 (\d+)D/))) return dmg(`${m[1]}+${m[2]}`);
  if ((m = text.match(/(\d+)D, 아니면 (\d+)D/))) return dmg(`${m[2]}~${m[1]}`);
  if ((m = text.match(/(\d+)×\((\d+)~(\d+)\)D/))) return dmg(`${m[1] * m[2]}~${m[1] * m[3]}`);
  if ((m = text.match(/개에 ((?:\d+\/)+\d+)D/))) return dmg(`0~${m[1].split("/")[0]}`);
  if ((m = text.match(/([RWB])(?: 에너지)? 1개당 (\d+)D/))) return dmg(`${m[2]}×${m[1]}`);
  if ((m = text.match(/HP(?:의)? (\d+)% 피해/))) return dmg(`${m[1]}%`);
  if ((m = text.match(/(?<![\d×÷)\-/~]|피해 )(\d+)D(?:씩 (?:무작위 )?([\d~]+)회)?/)) && Number(m[1]) > 0) return dmg(m[2] ? `${m[1]}×${m[2]}` : m[1]);
  const heal = text.match(/HP ?(\d+) 회복/);
  if (heal) return { kind: "heal", text: `+${heal[1]}` };
  const guard = text.match(/(?:실드|HP 보호막)(?:를)? ?(\d+)/);
  if (guard) return { kind: "guard", text: guard[1] };
  return null;
}

/* 요구 토큰을 가진 에너지로 채워 보고 모자란 토큰을 고른다. */
function missingTokens(u, tokens, actor) {
  const pool = { R: 0, W: 0, B: 0 }, missing = new Set();
  energyStore(u, actor).forEach(e => { pool[e.c] += Number(e.a || 0); });
  const take = colors => {
    const c = colors.filter(x => pool[x] >= 1 - 1e-6).sort((a, b) => pool[b] - pool[a])[0];
    if (c) pool[c] -= 1;
    return !!c;
  };
  const order = [...tokens.keys()].sort((a, b) => ("*" === tokens[a]) - ("*" === tokens[b]) || tokens[a].length - tokens[b].length);
  for (const i of order) {
    const token = tokens[i];
    if (!take(token === "*" ? ["R", "W", "B"] : token.split("or"))) missing.add(i);
  }
  return missing;
}
function costHTML(tokens, missing, printed) {
  const plus = printed.includes("+"), upTo = printed.endsWith("-");
  if (!tokens.length && !plus) return '<span class="cost free">무료</span>';
  const pips = tokens.map((token, i) => `<i class="pip ${token === "*" ? "any" : token}${missing.has(i) ? " miss" : ""}"></i>`).join("");
  return `<span class="cost" aria-label="코스트 ${tokens.join(" ") || "없음"}">${upTo ? '<span class="cost-plus">최대</span>' : ""}${pips}${plus ? '<span class="cost-plus">+</span>' : ""}</span>`;
}
function shortageText(tokens, missing) {
  // 어느 색인지는 빈 칸으로 보이므로 글은 짧게 쓴다.
  const [only] = missing;
  return missing.size === 1 && tokens[only].length === 1 && tokens[only] !== "*" ? `${tokens[only]} 부족` : `${missing.size}개 부족`;
}
function lockReason(g, t, u, sk, actor, tokens, missing) {
  if (status(u, "freeze")) return "냉동 중";
  if (status(u, "skillSeal")) return "봉인 중";
  if (u.skillSeals?.[sk.id]) return `봉인 ${u.skillSeals[sk.id]}턴`;
  if (card(u).hpBarrierStance?.blockSkill && hpBarrierStanceActive(g, u)) return "점액막 중";
  if (actor && (actor === "rider") !== skillDefHasEffect(sk, "shatterLance")) return actor === "rider" ? "빙마 행동" : "기수 행동";
  if (u.usedOnce?.[sk.id] || skillDefHasRuntimeKind(sk, "openingGuard") && u.firstGuardUsesRemaining <= 0 || skillDefHasTag(sk, "copy") && u.memoryUsed) return "사용 완료";
  if (skillDefHasTag(sk, "copy") && !memoryOptions(g, t, u).length) return "드래곤 없음";
  if (!skillRequirementsMet(u, sk)) return Number(u.shield || 0) > 0 ? "실드 없을 때" : "실드 필요";
  if (skillDefHasEffect(sk, "firestorm") && !state_catalog_cards.PlusStarModifierOwner.legal(u, sk)) return "HP 90 이하";
  if (skillDefHasEffect(sk, "circuitVoltageBurst")) return "W 필요";
  if (skillDefHasEffect(sk, "foxStrike")) return "요구색 부족";
  if (missing.size) return shortageText(tokens, missing);
  return "지금은 못 써요";
}
function baseCost(g, t, u, sk) {
  if (skillDefHasRuntimeKind(sk, "dynamicDefenseSmash")) {
    const most = Math.max(0, ...g.teams[t === "P" ? "A" : "P"].field.filter(x => x && !x.dead).map(x => Math.floor(allEnergy(x))));
    return "*".repeat(Math.max(0, 6 - most));
  }
  if (skillDefHasEffect(sk, "hyperClock")) return status(u, "traitSeal") ? "***" : "WWorB*";
  if (skillDefHasEffect(sk, "hurricaneDive")) return "W*";
  return effectiveSkillCost(g, t, u, sk, sk.cost);
}

export function skillTile({ g, t, u, sk, cost: actualCost = null, usable, selected = false, onUse }) {
  const actor = g.dualActorController?.uid === u.uid ? g.dualActorController.actor : null;
  const fox = skillDefHasEffect(sk, "foxStrike");
  const tokens = fox ? [] : transformedSkillReq(g, t, u, actualCost ?? baseCost(g, t, u, sk)).tokens;
  const missing = usable ? new Set() : missingTokens(u, tokens, actor && (skillDefHasEffect(sk, "shatterLance") ? "rider" : "beast"));
  const description = normalizeGameNumberText(state_catalog_cards.EffectiveCardPresentationOwner.skill(u, sk).description || sk.desc || "");
  const power = skillPower(u, sk, description);
  const element = skillFxFor({ skillId: sk.id, kind: skillVisualKind(sk, sk.effects) }).element;
  const [, main, light] = ELEMENTS[element].c;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "skill-tile";
  button.dataset.skillId = sk.id;
  button.dataset.element = element;
  button.style.setProperty("--el", main);
  button.style.setProperty("--el-light", light);
  if (selected) button.setAttribute("aria-pressed", "true");
  const cost = fox ? `<span class="cost"><i class="pip any"></i><span class="cost-plus">또는</span><i class="pip any"></i><i class="pip any"></i></span>` : costHTML(tokens, missing, String(sk.cost || ""));
  const lock = usable ? "" : `<span class="skill-lock">${lockReason(g, t, u, sk, actor, tokens, missing)}</span>`;
  button.innerHTML = `${iconHTML(element)}<b class="skill-name">${normalizeGameNumberText(sk.name) || "기술"}</b>`
    + (power ? `<span class="skill-power ${power.kind}${power.text.length > 4 ? " long" : ""}">${power.text}</span>` : "")
    + `<span class="skill-meta">${cost}${lock}</span><span class="tiny">${/^\d+D\.?$/.test(description) ? "" : description}</span>`;
  button.disabled = !usable;
  if (usable) button.onclick = onUse;
  return button;
}
