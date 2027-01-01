// Battle-local, serializable counters. No storage or UI side effects: simulations,
// rollback and online snapshots carry these counters with the battle state.
const SIDES = ["P", "A"];
const STATUS_TYPES = new Set(["poison", "slow", "burn", "paralyze", "freeze", "traitSeal", "skillSeal", "healSeal"]);
const amount = n => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0;
const idOf = unit => unit && (unit.entityId || unit.uid);

function sideOf(g, id) {
  if (!id) return null;
  for (const side of SIDES) {
    const team = g?.teams?.[side];
    for (const zone of ["field", "bench", "graveyard", "summons"]) {
      if ((team?.[zone] || []).some(unit => unit && (idOf(unit) === id || unit.uid === id))) return side;
    }
  }
  return null;
}

function row(g, side) {
  if (!g || !SIDES.includes(side)) return null;
  g.achievementBattle ||= {};
  return g.achievementBattle[side] ||= {
    maxHit: 0, damage: 0, maxHeal: 0, healing: 0, maxShieldHit: 0,
    maxTargets: 0, statusTypes: [], attackGroup: null
  };
}

export function recordAchievementEvent(g, event) {
  if (!g || !event || !["DAMAGE_APPLIED", "HEAL_APPLIED", "HEALING_APPLIED"].includes(event.type)) return;
  const source = sideOf(g, event.sourceEntityId), target = sideOf(g, event.recipientEntityId);
  if (!source || !target) return;
  const p = event.payload || {}, value = amount(p.actualAppliedAmount ?? p.amount);
  if (!value) return;
  if (event.type === "DAMAGE_APPLIED") {
    if (source === target) return;
    const r = row(g, source);
    r.damage += value;
    if (p.damageType !== "attack") return;
    r.maxHit = Math.max(r.maxHit, value);
    r.maxShieldHit = Math.max(r.maxShieldHit, amount(p.shieldDamage));
    // Only attacks belonging to the same committed action can share targets.
    const actionId = p.actionId || g.pendingTransaction?.actionId;
    if (!actionId) return;
    if (r.attackGroup?.id !== actionId) r.attackGroup = { id: actionId, targets: [] };
    if (!r.attackGroup.targets.includes(event.recipientEntityId)) r.attackGroup.targets.push(event.recipientEntityId);
    r.maxTargets = Math.max(r.maxTargets, r.attackGroup.targets.length);
  } else if (source === target) {
    const r = row(g, source);
    r.maxHeal = Math.max(r.maxHeal, value);
    r.healing += value;
  }
}

export function recordAchievementStatus(g, source, target, status) {
  if (!STATUS_TYPES.has(status)) return;
  const from = sideOf(g, typeof source === "string" ? source : idOf(source));
  const to = sideOf(g, idOf(target));
  if (!from || !to || from === to) return;
  const r = row(g, from);
  if (!r.statusTypes.includes(status)) r.statusTypes.push(status);
}

export function battleAchievementMetrics(g, side = "P") {
  const r = g?.achievementBattle?.[side] || {};
  return {
    maxHit: amount(r.maxHit), damage: amount(r.damage), maxHeal: amount(r.maxHeal),
    healing: amount(r.healing), maxShieldHit: amount(r.maxShieldHit),
    maxTargets: amount(r.maxTargets),
    statusCount: new Set((Array.isArray(r.statusTypes) ? r.statusTypes : []).filter(s => STATUS_TYPES.has(s))).size
  };
}
