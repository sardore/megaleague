// 전투 하단의 기술 타일. 쓸 수 없는 기술도 늘 보여 주고, 무엇이 모자란지 적는다.
import { noteHTML } from "./skill-notes.js";
import { effectiveSkillCost, state_catalog_cards, skillRequirementsMet } from "../catalog/cards.js";
import { colorAmount } from "../features/character-rules.js";
import { hpBarrierStanceActive, skillVisualKind, teamShieldAmount } from "../engine/combat.js";
import { memoryOptions } from "../engine/effects.js";
import { allEnergy, energyStore, status, transformedSkillReq } from "../engine/energy.js";
import { card, skillDefHasEffect, skillDefHasRuntimeKind, skillDefHasTag } from "../engine/entities.js";
import { reactiveEnergyAmount } from "../features/genocider.js";
import { timeHyperReason } from "../features/timeora.js";
import { normalizeGameNumberText } from "../presentation/audio.js";
import { ELEMENTS } from "../presentation/skill-fx.js";
import { skillFxFor } from "../presentation/skill-catalog.js";
import { SKILL_ICONS } from "../presentation/skill-icons.js";
import { combatInt } from "./battle-state.js";

const elementOf = sk => skillFxFor({ skillId: sk.id, kind: skillVisualKind(sk, sk.effects) }).element;
export const skillColor = sk => ELEMENTS[sk ? elementOf(sk) : "steel"].c[1];
/* 기술마다 다른 문양. 표에 없는 새 기술은 같은 원소의 대표 문양을 쓴다. */
const FALLBACK = { fire: "foxStrike", water: "waterSplash", ice: "iceShot", bolt: "tackle", wind: "tailwind", leaf: "leafBlade", earth: "ram", poison: "poisonTail", holy: "holyLight", dark: "suppressedCurse", blood: "bloodSuck", candy: "sugarswamp", sonic: "shockwave", steel: "axeChop" };
const iconHTML = (sk, element) => `<span class="skill-icon" aria-hidden="true"><svg><use href="#ic-${SKILL_ICONS.has(sk.id) ? sk.id : FALLBACK[element]}"/></svg></span>`;

export const skillFaceHTML = sk => sk ? `<span class="pick-face skill" style="--el:${skillColor(sk)}">${iconHTML(sk, elementOf(sk))}</span>` : "";

/* 큰 숫자. 설명에 적힌 대표 수치만 쓰고, 식으로 정해지는 기술은 비워 둔다. */
export function skillPower(u, sk, description = sk.desc, g = null) {
  const hit = sk.effects?.find(e => e.spendTeamShields);
  if (g && hit) return { kind: "dmg", text: String(hit.amount + teamShieldAmount(g, u)) };
  const supply = sk.effects?.find(e => e.type === "waterSupply");
  if (u && supply) {
    const amount = colorAmount(u, "B") * supply.amount;
    return amount > 0 ? { kind: "heal", text: `+${amount}` } : null;
  }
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
  const power = skillPower(u, sk, description, g);
  const element = elementOf(sk);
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
  button.innerHTML = `${iconHTML(sk, element)}<b class="skill-name">${normalizeGameNumberText(sk.name) || "기술"}</b>`
    + (power ? `<span class="skill-power ${power.kind}${power.text.length > 4 ? " long" : ""}">${power.text}</span>` : "")
    + `<span class="skill-meta">${cost}${lock}</span><span class="tiny">${noteHTML(description, { tile: true })}</span>`;
  button.disabled = !usable;
  if (usable) button.onclick = onUse;
  return button;
}
