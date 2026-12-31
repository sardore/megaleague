// 기술 문양 만들기: node tools/build-skill-icons.js <@iconify-json/game-icons/icons.json 경로>
// 문양은 Game Icons(https://game-icons.net, CC BY 3.0). 만든이는 docs/ICON_CREDITS.md 에 적는다.
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
const pick = `sandstorm=sandstorm hide=sands-of-time tackle=eel whip=electric-whip shot=broadhead-arrow pierce=supersonic-arrow ram=boulder-dash quake=earth-crack
twin=praying-mantis bite=fangs shatter=broken-shield spark=unlit-bomb blast=mine-explosion bash=turtle-shell brace=shield-reflect bump=shield-bash spores=mushroom-gills
needle=wasp-sting honey=honey-jar peck=triple-beak pass=feather cinder=fox-head mud=snail paint=lizard-tongue wash=paint-brush drizzle=raining drain=heavy-lightning
mark=claw-slashes dive=eagle-head waterbarrage=water-gun earthquake=quake-stomp eruption=volcano mysticBurst=star-swirl huveEarthquake=mountains smackdown=falling-boulder
tailwind=wind-hole leafBlade=leaf-swirl sugarswamp=wrapped-sweet shift=life-in-the-balance liferain=heart-drop iceRoar=polar-bear rampage=rhinoceros-horn shatterLance=ice-spear
bloomingLife=lotus-flower deepTornado=whirlpool-shuriken maul=sharp-lips firstGuard=shield-echoes silverSmash=mailed-fist dragonMemory=dragon-spiral holyFlame=candle-flame
lunaShard=moon horizonSun=sunrise horizonMoon=evil-moon flameWing=feathered-wing firestorm=fire-ring charge=shrimp lifeBurst=heart-plus firstBurst=holy-oak lightCandelabra=candlebright
grandField=field zigzagExcavate=drill hurricaneDive=tornado cottonHeal=cotton-flower suctionPad=suckered-tentacle eternaHeal=transfuse unseal=unlocking groundZero=mushroom-cloud
dustWave=dust-cloud abyssCannon=ion-cannon-blast abyssVortex=magic-swirl vineWhip=vine-whip summonToucan=toucan summonAnaconda=snake summonJaguar=saber-toothed-cat-head
jetskiBoost=fast-arrow waterBite=shark-bite jetskiDive=pool-dive waterSplash=water-splash whirlpool=wave-crest waveRideAqua=big-wave aquaTornado=pentarrows-tornado toweringSplash=waterfall
galeSlash=quick-slash galeGlide=curly-wing poisonTail=scorpion-tail axeChop=battle-axe captainSurf=wave-surfer iceWing=fluffy-wing freezeBeam=frozen-arrow bloodSuck=neck-bite shuviGlide=evil-bat
wingCutter=wing-cloak plunderAmbush=robber-hand iceShot=ice-bolt catapult=catapult steamHeater=steam-blast boltWeb=spider-web bubbleBeam=bubbles parasiteBloom=sunflower holyLight=sunbeams
megaGlide=liberty-wing bodyTackle=shield-impact wave=life-buoy tornadoSplash=splashy-stream shockwave=sonic-boom guard=thorny-vine triple=triple-scratches whirl=shark-fin dragonRush=dragon-head
dig=dig-dug sandWind=wind-slap sandWall=stone-wall sandQuake=castle-ruins snowBreath=snowing frostbind=frozen-block pressDown=weight-crush parasiteBerry=berry-bush berryShield=cherry
knightWingCutter=winged-sword reversalSword=sword-clash birdStrike=crow-dive pincerSlam=crab-claw seize=robot-grab flameMoth=torch wingDust=candle-light tongueWhip=tongue stakeDrive=stake-hammer
roundKick=high-kick armsBlade=energy-sword voltageBurst=lightning-storm foxStrike=fireball shiningWind=windy-stripes aromaField=flowers multiArrow=striking-arrows lastGift=present
suppressedCurse=cursed-star graveDown=tombstone slashClaw=wolverine-claws displosion=bright-explosion timeRecall=backward-time hyperClock=clockwork
lureLight=lantern-flame gulp=sharp-smile clamShut=oyster pearlShell=oyster-pearl seaSpit=water-bolt chargeHorn=bugle-call sealCharm=tied-scroll trickBash=duality-mask tailShock=electrical-crescent
stormCurrent=lightning-dissipation neckSweep=sea-serpent tideVeil=waves abyssDive=whale-tail moonGlow=night-sky hushWing=silenced hornGrind=bull-horns twinHorn=ram-profile cliffLeap=falling-rocks
snapJab=boxing-glove rightCross=punch-blast paperCut=folded-paper paperFlurry=flying-shuriken breakwater=wave-crest anchorCast=anchor lightRelay=lantern emberShot=ember-shot
goldRoll=custom goldRush=custom pharaohCurse=custom rollAway=custom waterCannon=water-gun waterSupply=heart-drop glassSting=scorpion-tail glassBurst=broken-shield sandFlick=falling-rocks antlionQuake=earth-crack`;
// 연출에서만 쓰는 그림(src/presentation/skill-acts.js)
const extra = `fx-shell=spiral-shell fx-boar=boar-tusks fx-fist=fist fx-scythe=scythe fx-round-shield=round-shield fx-weight=weight fx-hammer=toy-mallet fx-stake=wood-stick fx-claw=crab-claw
fx-sea-dragon=sea-dragon fx-shark=shark-jaws fx-target=convergence-target fx-torch=torch fx-flame=candlebright fx-drop=drop fx-jet=diving-helmet fx-shuriken=whirlpool-shuriken fx-bear=bear-head
fx-cube=ice-cube fx-sword=broadsword fx-raven=crow-dive fx-needle=sewing-needle fx-roots=tree-roots fx-heart=hearts fx-padlock=padlock fx-grab=grab fx-bat-wing=bat-wing`;
const { icons, aliases = {} } = JSON.parse(await fs.readFile(process.argv[2], 'utf8'));
const custom = {
  goldRoll: 'M189 45A185 185 0 1 1 78 313L142 309A131 131 0 1 0 212 95ZM293 102L321 187L409 214L321 246L293 330L265 246L180 214L265 187ZM25 146H170L125 182H10ZM44 231H118L109 267H24ZM30 405H157L212 441H10Z',
  goldRush: 'M261 25L333 133L257 282L179 133ZM50 91L140 145L187 296L73 218ZM462 91L372 145L325 296L439 218ZM12 327L149 365L121 280L256 390L391 280L363 365L500 327L375 463H137Z',
  pharaohCurse: 'M25 185Q242 -12 487 165L468 74Q236 -48 25 135ZM20 236Q186 87 347 182L497 270L333 249A87 87 0 1 1 173 188Q124 192 20 236ZM49 257Q143 341 247 334L238 494L184 409L185 367Q87 345 49 257ZM261 333Q355 279 411 367Q435 455 338 466L313 427Q399 432 362 379Q337 355 261 377Z',

  rollAway: 'M305 82Q345 18 468 21Q444 123 305 82Z M397 143Q425 128 450 113C540 269 478 446 320 475Q197 501 111 390L178 394C303 496 482 341 404 212C351 123 220 146 199 242C179 332 306 378 345 286Q285 339 248 275C225 210 328 172 363 242C424 358 262 449 175 359H69L24 312H143Q79 194 235 122Q335 88 397 143Z M15 151H131L102 197H53Z M28 230H95L99 274H66Z'
};
const out = {}, credit = {}, missing = [];
for (const pair of `${pick} ${extra}`.split(/\s+/)) {
  const [skill, name] = pair.split('='), icon = icons[name] || icons[aliases[name]?.parent];
  if (name === 'custom' && custom[skill]) { out[skill] = custom[skill]; continue; }
  const paths = icon && [...icon.body.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
  if (!paths?.length) { missing.push(pair); continue; }
  out[skill] = paths.join(''); credit[name] = true;
}
if (missing.length) throw new Error('없는 문양: ' + missing.join(' '));
const sprite = '<svg xmlns="http://www.w3.org/2000/svg"><!-- Game Icons (https://game-icons.net), CC BY 3.0. tools/build-skill-icons.js -->\n' + Object.entries(out).map(([id, d]) => `<symbol id="${id}" viewBox="0 0 512 512"><path d="${d}"/></symbol>`).join('\n') + '\n</svg>\n';
await fs.writeFile('assets/media/skill-icons.svg', sprite);
const version = createHash('sha256').update(sprite).digest('hex').slice(0, 10);
await fs.writeFile('src/presentation/skill-icons.js', '// tools/build-skill-icons.js 가 만든 파일: assets/media/skill-icons.svg 에 그림이 있는 기술.\nexport const SKILL_ICON_VERSION = "' + version + '";\nexport const SKILL_ICONS = new Set("' + Object.keys(out).filter(id => !id.startsWith('fx-')).join(' ') + '".split(" "));\n');
const file = 'docs/ICON_CREDITS.md', mark = '\n# 임시 캐릭터 그림 출처\n';
const characters = (await fs.readFile(file, 'utf8')).split(mark)[1];
await fs.writeFile(file, `# 기술 문양 출처\n\n사금 굴리기, 황금 쇄도, 파라오의 저주, 굴러가기 문양은 메가리그에서 직접 그렸다. 나머지 기술 버튼의 문양은 [Game Icons](https://game-icons.net)의 그림을 색만 바꿔 쓴다.\n라이선스는 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), 만든이는 Lorc, Delapouite 외 [Game Icons 기여자들](https://github.com/game-icons/icons/blob/master/license.txt)이다.\n\n쓴 문양: ${Object.keys(credit).sort().join(', ')}\n` + (characters ? mark + characters : ''));
console.log(Object.keys(out).length, '개', JSON.stringify(out).length, 'bytes');
