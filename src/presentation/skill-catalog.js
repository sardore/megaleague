// 기술마다 "원소 + 동작"을 정한다. 원소는 색과 입자, 동작은 때리는 방식과 타이밍을 고른다.
// 근접: slash bite smash stab whip / 원거리: shot lob beam wave storm rain / 지원: buff guard heal field
const table = {
  fire: { emberShot: 'shot', eruption: 'rain', wingDust: 'storm', foxStrike: 'slash', cinder: 'bite', firestorm: 'storm', flameMoth: 'beam', flameWing: 'wave', holyFlame: 'heal', spark: 'shot', blast: 'smash', steamHeater: 'storm', dragonRush: 'smash' },
  water: { waterCannon: 'shot', waterSupply: 'heal', breakwater: 'guard', anchorCast: 'lob', lureLight: 'beam', gulp: 'bite', clamShut: 'bite', pearlShell: 'guard', seaSpit: 'shot', neckSweep: 'smash', tideVeil: 'guard', abyssDive: 'smash', jetskiBoost: 'smash', waterBite: 'bite', wash: 'wave', drizzle: 'rain', bubbleBeam: 'beam', waterSplash: 'shot', waterbarrage: 'shot', wave: 'wave', waveRide: 'wave', waveRideAqua: 'wave', captainSurf: 'wave', whirl: 'storm', whirlpool: 'storm', aquaTornado: 'storm', deepTornado: 'storm', abyssVortex: 'storm', toweringSplash: 'rain', tornadoSplash: 'storm', jetskiDive: 'smash', liferain: 'rain' },
  ice: { glassSting: 'stab', glassBurst: 'storm', iceShot: 'shot', iceWing: 'slash', iceRoar: 'wave', freezeBeam: 'beam', frostbind: 'storm', snowBreath: 'wave', shatter: 'smash', bite: 'bite' },
  bolt: { tailShock: 'whip', stormCurrent: 'storm', tackle: 'smash', whip: 'whip', boltWeb: 'storm', voltageBurst: 'rain', armsBlade: 'slash', triple: 'shot' },
  wind: { paperCut: 'slash', paperFlurry: 'storm', hushWing: 'slash', shiningWind: 'heal', dive: 'stab', galeSlash: 'slash', galeGlide: 'buff', shuviGlide: 'buff', megaGlide: 'stab', knightWingCutter: 'slash', wingCutter: 'slash', tailwind: 'buff', pass: 'buff', peck: 'stab', birdStrike: 'stab', hurricaneDive: 'storm', shift: 'buff', reversalSword: 'slash' },
  leaf: { aromaField: 'field', vineWhip: 'whip', leafBlade: 'slash', parasiteBerry: 'lob', parasiteBloom: 'storm', berryShield: 'guard', spores: 'guard', bloomingLife: 'field', summonToucan: 'field', summonJaguar: 'field', summonAnaconda: 'field', needle: 'stab', honey: 'heal' },
  earth: { rollAway: 'lob', sandFlick: 'lob', antlionQuake: 'smash', sandstorm: 'storm', sandWind: 'wave', dustWave: 'wave', hide: 'guard', sandWall: 'guard', shot: 'shot', pierce: 'shot', ram: 'smash', quake: 'smash', dig: 'smash', earthquake: 'smash', sandQuake: 'smash', huveEarthquake: 'smash', smackdown: 'lob', catapult: 'lob', mud: 'lob', stakeDrive: 'smash', zigzagExcavate: 'stab', pressDown: 'smash' },
  poison: { poisonTail: 'whip', paint: 'whip', tongueWhip: 'whip' },
  holy: { goldRoll: 'lob', goldRush: 'rain', lightRelay: 'heal', moonGlow: 'heal', multiArrow: 'shot', firstGuard: 'smash', holyLight: 'rain', lightCandelabra: 'rain', horizonSun: 'beam', lifeBurst: 'beam', firstBurst: 'beam', silverSmash: 'smash', unseal: 'buff', dragonMemory: 'buff' },
  dark: { pharaohCurse: 'storm', sealCharm: 'shot', suppressedCurse: 'storm', displosion: 'smash', slashClaw: 'slash', drain: 'storm', horizonMoon: 'beam', lunaShard: 'shot', mysticBurst: 'storm', seize: 'storm', plunderAmbush: 'slash', groundZero: 'smash' },
  blood: { eternaHeal: 'storm', bloodSuck: 'bite', maul: 'bite', mark: 'slash', suctionPad: 'storm' },
  candy: { lastGift: 'heal', cottonHeal: 'shot', sugarswamp: 'storm' },
  sonic: { chargeHorn: 'heal', abyssCannon: 'beam', shockwave: 'wave' },
  steel: { snapJab: 'stab', rightCross: 'smash', trickBash: 'smash', hornGrind: 'buff', twinHorn: 'smash', cliffLeap: 'smash', twin: 'slash', axeChop: 'slash', shatterLance: 'stab', pincerSlam: 'bite', bash: 'smash', bump: 'smash', charge: 'smash', bodyTackle: 'smash', roundKick: 'smash', rampage: 'smash', brace: 'smash', guard: 'guard', grandField: 'field' }
};
const bySkill = new Map(Object.entries(table).flatMap(([element, skills]) =>
  Object.entries(skills).map(([id, style]) => [id, Object.freeze({ element, style })])));
// 표에 없는 기술(새 카드)은 엔진이 붙인 종류로 대신한다.
const byKind = {
  slash: ['steel', 'slash'], impact: ['steel', 'smash'], projectile: ['bolt', 'shot'], magic: ['dark', 'shot'],
  heal: ['holy', 'heal'], shield: ['holy', 'guard'], status: ['dark', 'storm'], energy: ['bolt', 'buff']
};
const melee = new Set(['slash', 'bite', 'smash', 'stab', 'whip']);
const support = new Set(['buff', 'guard', 'heal', 'field']);

export function skillFxFor(event) {
  const known = bySkill.get(event.skillId) || bySkill.get(event.theme);
  let [element, style] = known ? [known.element, known.style] : byKind[event.kind] || byKind.magic;
  const self = !event.targetUid || event.targetUid === event.uid;
  if (self && !support.has(style) && !known) style = 'buff';
  return { element, style, self, range: self || support.has(style) ? 'self' : melee.has(style) ? 'melee' : 'ranged' };
}
// 시전 시작부터 타격 순간까지(ms). 피해 숫자도 이 시각에 맞춘다.
export const CONTACT_MS = Object.freeze({ self: 130, melee: 290, ranged: 400 });
export const skillContactTime = event => CONTACT_MS[skillFxFor(event).range];
