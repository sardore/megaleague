// 임시 캐릭터 그림 만들기: node tools/build-character-art.js <@iconify-json/game-icons/icons.json 경로>
// 실루엣은 Game Icons(https://game-icons.net, CC BY 3.0). 색·외곽선·명암만 입힌다.
// 진짜 그림이 생기면 assets/media/characters/<캐릭터 id>.svg 를 바꾸거나 src/ui/character-sprites.js 에 등록한다.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
const C = {                                  // 위쪽 빛, 본색, 아래 그늘
  sand: ['#fff0bd', '#f2bd62', '#c07a3e'], gold: ['#fff6a8', '#ffcb3d', '#ef8a1f'], orange: ['#ffe08a', '#ff9238', '#d94a2c'], red: ['#ffb199', '#f4504f', '#a92350'],
  crimson: ['#ff9fae', '#dc2f5c', '#7d1650'], pink: ['#ffe1ef', '#ff8fc0', '#cf4f9e'], rose: ['#fff0d6', '#ff9fb0', '#d95a8e'], violet: ['#ecd2ff', '#a873f2', '#5f3cc0'],
  indigo: ['#cfd6ff', '#7583ee', '#4148b0'], blue: ['#c4ecff', '#4aa5f5', '#2c5fc6'], sea: ['#c6fff4', '#35c5d6', '#2173b6'], ice: ['#ffffff', '#a9e4fb', '#5a9fdc'],
  mint: ['#e6ffe0', '#6ee0b0', '#2b9d92'], green: ['#e3ffa0', '#6fcb4f', '#2f8a56'], moss: ['#e9e7a0', '#9bb04c', '#56713f'], brown: ['#f6d3a4', '#b97d50', '#74483f'],
  steel: ['#ffffff', '#b4c2d9', '#6d7ba6'], white: ['#ffffff', '#e9eefb', '#a7b5dd'], storm: ['#dfe4ff', '#8f9ac4', '#4f5689'], rot: ['#e6f7a8', '#9cc46a', '#4f7f63'],
  bone: ['#fffbe6', '#dcd3b4', '#978b83'], toxic: ['#f0ff9a', '#a6dc3a', '#4d9446'], dusk: ['#ffe9a0', '#ff9e6b', '#8d55b8'], bloom: ['#fff3b0', '#ff9ac4', '#8a63d6']
};
const pick = `hermit=nautilus-shell:sand stareel=eel:gold mole=mole:brown boar=boar:storm mantis=praying-mantis:green fang=bestial-fangs:ice frog=frog:green turtle=tortoise:moss
mushroom=super-mushroom:red bee=bee:gold tail=dove:white ember=fox:orange snail=snail:moss chameleon=chameleon-glyph:bloom cloud=raining:storm hawk=eagle-head:brown wayli=sperm-whale:blue
bkeno=smoking-volcano:red huve=burning-meteor:orange master=leaf-swirl:mint sweetna=wrapped-sweet:pink iruma=daisy:gold iceknight=mounted-knight:ice awakenedIruma=lotus:bloom dragonfish=sea-dragon:sea
silvrae=spiked-dragon-head:steel flameflower=flower-emblem:orange lunari=moon:indigo horizintal=sunrise:dusk ruby=fire-gem:crimson kingprawn=shrimp:orange yggdrasil=holy-oak:green
angel=angel-wings:white grange=cactus:moss flappis=whirlwind:mint eterna=octopus:crimson toxious=wyvern:toxic abigate=swirled-shell:violet jungles=monstera-leaf:green jetski=speed-boat:sea
aquamarine=floating-crystal:sea galewing=feathered-wing:mint axshrimp=battle-axe:red heroncaptain=heron:ice shuvi=evil-bat:crimson phantomMuner=top-hat:violet magSnail=spiked-snail:red
thornJellyfish=jellyfish:violet sunflower=sunflower:gold megaWing=curly-wing:blue tube=life-buoy:red bush=berry-bush:green helmetShark=shark-jaws:blue snakeArmor=snake:toxic
sandcastle=sand-castle:sand frost=ice-cube:ice cherryberry=cherry:crimson birdKnight=winged-sword:steel windupMouse=seated-mouse:brown cupcake=cupcake:rose stakeToad=toad-teeth:moss
angler=angler-fish:sea pearlClam=oyster-pearl:rose hornSeahorse=seahorse:orange sealRaccoon=raccoon-head:storm mantaRay=manta-ray:blue plesio=plesiosaurus:mint moonOwl=owl:violet twinRam=ram-profile:sand
circuit=vintage-robot:gold weller=raise-zombie:rot timeora=hourglass:gold red_timeora=hourglass:red foxious=dragon-head:pink elixian=fairy-wings:pink genocider=daemon-skull:crimson
summonToucan=toucan:orange summonAnaconda=snake-tongue:green summonJaguar=saber-toothed-cat-head:gold
zc_walker=shambling-zombie:rot zc_runner=sprint:rot zc_hound=wolf-head:rot zc_rotter=vomiting:toxic zc_shield=skull-shield:steel zc_spitter=slime:toxic zc_brute=gorilla:storm zc_ghoul=devil-mask:red
zc_bloater=time-bomb:orange zc_wight=candle-skull:bone zc_carrier=virus:toxic zc_howler=terror:bone zc_stalker=cowled:indigo zc_leech=vampire-dracula:crimson zc_shocker=thunder-skull:gold
zc_butcher=meat-cleaver:red zc_plaguelord=plague-doctor-profile:violet zc_necro=skull-staff:violet zc_juggernaut=golem-head:storm zc_hexer=crystal-ball:indigo unknown=help:storm`;
const { icons, aliases = {} } = JSON.parse(await fs.readFile(process.argv[2], 'utf8'));
const dir = 'assets/media/characters', art = {}, credit = new Set(), missing = [];
for (const pair of pick.split(/\s+/)) {
  const [id, name, color] = pair.split(/[=:]/), icon = icons[name] || icons[aliases[name]?.parent];
  const d = icon && [...icon.body.matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join('');
  if (!d || !C[color]) { missing.push(pair); continue; }
  art[id] = { d, c: C[color] }; credit.add(name);
}
if (missing.length) throw new Error('없는 그림: ' + missing.join(' '));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }), page = await browser.newPage();
const boxes = await page.evaluate(list => { const s = document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg')); return list.map(d => { const p = s.appendChild(document.createElementNS(s.namespaceURI, 'path')); p.setAttribute('d', d); const b = p.getBBox(); return [b.x, b.y, b.width, b.height]; }); }, Object.values(art).map(a => a.d));
await browser.close();
await fs.rm(dir, { recursive: true, force: true }); await fs.mkdir(dir, { recursive: true });
const hash = crypto.createHash('sha256'), n = v => +v.toFixed(1);
// 등급이 오를수록 귀한 테두리와 빛이 더해진다: 2☆ 민무늬, 3☆ 금, 3.5☆ 얼음, 4☆ 붉은 금과 반짝임, 4.5☆ 무지개
const sources = (await Promise.all(['src/catalog/cards.js', ...['foxious', 'elixian', 'genocider', 'timeora', 'weller', 'zombie-cave'].map(f => `src/features/${f}.js`)].map(f => fs.readFile(f, 'utf8')))).join('\n');
const tierOf = id => {
  if (id === 'red_timeora') return 4;
  const at = sources.search(new RegExp(`(?:C|zombie)\\(\\s*["']${id}["']|id: ["']${id}["']`)); if (at < 0) return 0;
  const next = sources.slice(at + 8).search(/(?:\.C|zombie)\(\s*["']/), g = parseFloat(sources.slice(at, next < 0 ? at + 6000 : at + 8 + next).match(/grade: ["']([\d.]+)☆/)?.[1] || 2);
  return Math.max(0, [2, 3, 3.5, 4, 4.5].indexOf(g));
};
const EDGE = [null, ['#fff3b8', '#f0bd4a', '#fff0b0', '#b9781f'], ['#ffffff', '#86d4f7', '#e9fbff', '#3c8fd0'], ['#fff0b4', '#ff9a4d', '#ffe39a', '#d42f55'], ['#ff9fdc', '#a58bff', '#7fe6ff', '#ffe58a']];
const star = (x, y, r) => `M${n(x)} ${n(y - r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}Q${n(x)} ${n(y)} ${n(x)} ${n(y + r)}Q${n(x)} ${n(y)} ${n(x - r)} ${n(y)}Q${n(x)} ${n(y)} ${n(x)} ${n(y - r)}z`;
const lin = (id, stops, x1, y1, x2, y2) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}">${stops.map((c, i) => `<stop offset="${n(i / (stops.length - 1) * 100)}%" stop-color="${c}"/>`).join('')}</linearGradient>`;
for (const [i, [id, { d, c }]] of Object.entries(art).entries()) {
  // 크기는 같게, 발은 바닥에 맞춘다. 외곽선 20, 아래로 16만큼 두께.
  const tier = tierOf(id), k = [0, 11, 12, 15, 17][tier], [x, y, w, h] = boxes[i], m = k + (tier > 2 ? 8 : 0), size = Math.max(w + 44, h + 60) + m * 2, vx = x + w / 2 - size / 2, vy = y + h + 38 + m - size, cut = `M${n(vx)} ${n(vy)}h${n(size)}v${n(size * .3)}L${n(vx)} ${n(vy + size * .62)}z`;
  const use = (dy, rest) => `<use xlink:href="#p"${dy ? ` y="${dy}"` : ''}${rest}/>`, both = rest => `<g ${rest} stroke-linejoin="round">${use(16, '')}${use(0, '')}</g>`;
  const defs = [`<path id="p" d="${d}"/>`, `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y)}" x2="0" y2="${n(y + h)}"><stop stop-color="${c[0]}"/><stop offset=".42" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`, `<clipPath id="c"><path d="${cut}"/></clipPath>`];
  const back = [], front = [];
  if (tier) {
    const e = EDGE[tier]; defs.push(lin('e', tier === 4 ? [...e, e[0]] : [e[0], e[1], e[2], e[1], e[3]], x, y, x + w * .55, y + h), '<clipPath id="s"><use xlink:href="#p"/></clipPath>');
    if (tier > 2) back.push(both(`fill="none" stroke="${tier === 4 ? '#c9a8ff' : '#ffb259'}" stroke-opacity=".38" stroke-width="${40 + k * 2 + 16}"`));
    back.push(both(`fill="url(#e)" stroke="url(#e)" stroke-width="${40 + k * 2}"`));
    // 안쪽 윗변에 맺힌 빛, 아랫변에 되비친 빛
    front.push(`<g clip-path="url(#s)" fill="none" stroke-width="${9 + tier}">${tier > 1 ? use(-(4.5 + tier / 2), ` stroke="${e[1]}" stroke-opacity=".5"`) : ''}${use(4.5 + tier / 2, ` stroke="#fff" stroke-opacity="${.5 + tier * .05}"`)}</g>`);
    if (tier > 1) { const X = vx + size * .2, L = size * (.05 + tier * .008); front.push(`<g clip-path="url(#s)"><path d="M${n(X + size * .62)} ${n(vy)}h${n(L)}L${n(X + L)} ${n(vy + size)}h${n(-L)}z" fill="#fff" opacity=".3"/></g>`); }
    if (tier === 4) { defs.push(lin('i', ['#ff7fd0', '#ffd27a', '#8bf5c8', '#6fc3ff', '#c08bff'], x, y, x + w, y + h)); front.unshift(use(0, ' fill="url(#i)" opacity=".24"')); }
    if (tier > 2) { const r = size * (tier === 4 ? .062 : .052), at = [[.13, .16, 1], [.9, .3, .72], [.82, .07, .5], ...(tier === 4 ? [[.07, .62, .62], [.95, .74, .85]] : [])]; front.push(`<path d="${at.map(([a, b, m]) => star(vx + size * a, vy + size * b, r * m)).join('')}" fill="#fff" stroke="${e[1]}" stroke-width="${n(r * .16)}" paint-order="stroke"/>`); }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${n(vx)} ${n(vy)} ${n(size)} ${n(size)}"><!-- Game Icons (https://game-icons.net), CC BY 3.0. tools/build-character-art.js --><defs>${defs.join('')}</defs>${back.join('')}<g fill="#1a1f4d" stroke="#1a1f4d" stroke-width="40" stroke-linejoin="round"><use xlink:href="#p" y="16"/><use xlink:href="#p"/></g><use xlink:href="#p" fill="url(#g)"/><g clip-path="url(#c)"><use xlink:href="#p" fill="#fff" opacity=".24"/></g>${front.join('')}</svg>\n`;
  hash.update(svg); await fs.writeFile(`${dir}/${id}.svg`, svg);
}
await fs.writeFile('src/ui/character-art.js', `// tools/build-character-art.js 가 만든 파일: assets/media/characters 에 임시 그림이 있는 캐릭터.\nexport const CHARACTER_ART = new Set("${Object.keys(art).join(' ')}".split(" "));\nexport const CHARACTER_ART_VERSION = "${hash.digest('hex').slice(0, 10)}";\n`);
const file = 'docs/ICON_CREDITS.md', mark = '\n# 임시 캐릭터 그림 출처\n', old = (await fs.readFile(file, 'utf8')).split(mark)[0];
await fs.writeFile(file, `${old}${mark}\n캐릭터 그림(\`assets/media/characters\`)도 [Game Icons](https://game-icons.net)의 실루엣에 색과 외곽선을 입혀 쓴다.\n라이선스는 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), 만든이는 Lorc, Delapouite 외 [Game Icons 기여자들](https://github.com/game-icons/icons/blob/master/license.txt)이다.\n\n쓴 그림: ${[...credit].sort().join(', ')}\n`);
console.log(Object.keys(art).length, '명');
