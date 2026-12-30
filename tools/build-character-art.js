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
bkeno=smoking-volcano:red huve=burning-meteor:orange master=leaf-swirl:mint sweetna=spiral-lollipop:pink iruma=daisy:gold iceknight=mounted-knight:ice awakenedIruma=lotus:bloom dragonfish=sea-dragon:sea
silvrae=spiked-dragon-head:steel flameflower=flower-emblem:orange lunari=moon:indigo horizintal=sunrise:dusk ruby=fire-gem:crimson kingprawn=shrimp:orange yggdrasil=holy-oak:green
angel=angel-wings:white grange=cactus:moss flappis=whirlwind:mint eterna=octopus:crimson toxious=wyvern:toxic abigate=swirled-shell:violet jungles=monstera-leaf:green jetski=speed-boat:sea
aquamarine=floating-crystal:sea galewing=feathered-wing:mint axshrimp=battle-axe:red heroncaptain=heron:ice shuvi=evil-bat:crimson phantomMuner=top-hat:violet magSnail=spiked-snail:red
thornJellyfish=jellyfish:violet sunflower=sunflower:gold megaWing=curly-wing:blue tube=life-buoy:red bush=berry-bush:green helmetShark=shark-jaws:blue snakeArmor=snake:toxic
sandcastle=sand-castle:sand frost=ice-cube:ice cherryberry=cherry:crimson birdKnight=winged-sword:steel windupMouse=seated-mouse:brown cupcake=cupcake:rose stakeToad=toad-teeth:moss
angler=angler-fish:sea pearlClam=oyster-pearl:rose hornSeahorse=seahorse:orange sealRaccoon=raccoon-head:storm mantaRay=manta-ray:blue plesio=plesiosaurus:mint moonOwl=owl:violet ringaroo=kangaroo:orange paperCrane=paper-crane:bloom anchorCrab=crab:sea lampBug=flying-beetle:gold
twinRam=ram-profile:sand
circuit=vintage-robot:gold weller=raise-zombie:rot item_awakenedIruma=bud:bloom item_huve=planet-core:red timeora=hourglass:gold red_timeora=hourglass:red foxious=dragon-head:pink elixian=fairy-wings:pink genocider=daemon-skull:crimson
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
// 등급이 오르면 외곽선 바깥에 가는 금속 선 하나와 안쪽 빛이 더해진다: 2☆ 없음, 3☆ 금, 3.5☆ 얼음, 4☆ 붉은 금, 4.5☆ 무지개
const sources = (await Promise.all(['src/catalog/cards.js', ...['foxious', 'elixian', 'genocider', 'timeora', 'weller', 'zombie-cave'].map(f => `src/features/${f}.js`)].map(f => fs.readFile(f, 'utf8')))).join('\n');
const tierOf = id => {
  if (id === 'red_timeora' || id.startsWith('item_')) return 4;
  const at = sources.search(new RegExp(`(?:C|zombie)\\(\\s*["']${id}["']|id: ["']${id}["']`)); if (at < 0) return 0;
  const next = sources.slice(at + 8).search(/(?:\.C|zombie)\(\s*["']/), g = parseFloat(sources.slice(at, next < 0 ? at + 6000 : at + 8 + next).match(/grade: ["']([\d.]+)☆/)?.[1] || 2);
  return Math.max(0, [2, 3, 3.5, 4, 4.5].indexOf(g));
};
const EDGE = [null, ['#fff3b8', '#f0bd4a', '#fff0b0', '#b9781f'], ['#ffffff', '#86d4f7', '#e9fbff', '#3c8fd0'], ['#fff0b4', '#ff9a4d', '#ffe39a', '#d42f55'], ['#ff9fdc', '#a58bff', '#7fe6ff', '#ffe58a']];
const lin = (id, stops, x1, y1, x2, y2) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}">${stops.map((c, i) => `<stop offset="${n(i / (stops.length - 1) * 100)}%" stop-color="${c}"/>`).join('')}</linearGradient>`;
// 캐릭터 실루엣 위에 얹을 장비와 무늬. Game Icons 원본의 512 좌표를 그대로 쓴다.
const glove = (x,y,k,angle) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${k})" stroke-linejoin="round">
  <path fill="#ffdb72" stroke="#f9cd6c" stroke-width="24" d="M-39 62V22Q-64-13-40-45Q-26-63 13-56Q54-51 49-5Q46 19 32 30V62Z"/>
  <path fill="#fff3ca" stroke="#1a1f4d" stroke-width="16" d="M-39 23H32V62H-39Z"/>
  <path fill="#ef414a" stroke="#1a1f4d" stroke-width="16" d="M-38 32Q-63 6-49-34Q-42-58-4-58Q49-60 49-17Q51 16 30 32Z"/>
  <path fill="#b52248" d="M-41 8Q2 25 41-11Q38 16 25 24H-33Z"/>
  <path fill="#ffb79f" d="M-35-24Q-32-48 5-45Q16-44 13-37Q-13-39-26-19Z"/>
  <path d="M-39 17Q-28-15-7 1" fill="none" stroke="#1a1f4d" stroke-width="12" stroke-linecap="round"/>
</g>`;
const details = {
  ringaroo: glove(446,191,.73,21) + glove(351,218,.95,33),
  paperCrane: '<g clip-path="url(#s)"><path fill="#ff8187" d="M196 153L316 296 262 395ZM351 118L501 164 352 287Z"/><path fill="#77dcef" d="M-2 326L226 218 292 351Z"/><path fill="#ffed97" d="M203 233L295 190 265 306Z"/></g>',
  anchorCrab: `<g fill="none" stroke="#19224b" stroke-width="30" stroke-linecap="round" stroke-linejoin="round">
    <path id="anchor" d="M256 113V224M202 142H310M170 175Q256 279 342 175M169 204V173L199 176M313 176L343 173V204"/>
    <circle cx="256" cy="90" r="23"/><g stroke="#ffda64" stroke-width="14"><use xlink:href="#anchor"/><circle cx="256" cy="90" r="23"/></g>
  </g>`,
  lampBug: `<g stroke-linejoin="round" stroke="#1a1f4d" stroke-width="15">
    <path fill="#a2ecfc" d="M244 227Q192 126 67 177Q-10 220 69 279Q132 308 244 227ZM268 227Q320 126 445 177Q522 220 443 279Q380 308 268 227Z"/>
    <path fill="#ffe151" d="M184 306Q251 329 328 306Q331 432 256 464Q181 432 184 306Z"/>
    <path fill="#fff9b2" d="M187 364Q256 392 325 364Q314 439 256 464Q197 433 187 364Z"/>
    <path fill="#fff5a1" d="M206 144Q256 86 306 144V194Q256 223 206 194Z"/>
    <path fill="none" stroke-linecap="round" d="M236 154V171M276 154V171"/>
  </g><path fill="#fff" d="M256 370L266 406 296 414 266 422 256 451 246 422 216 414 246 406Z"/>`
};
for (const [i, [id, { d, c }]] of Object.entries(art).entries()) {
  // 크기는 같게, 발은 바닥에 맞춘다. 외곽선 20, 아래로 16만큼 두께.
  const tier = tierOf(id), k = [0, 7, 7, 8, 9][tier], [x, y, w, h] = boxes[i], m = k, size = Math.max(w + 44, h + 60) + m * 2, vx = x + w / 2 - size / 2, vy = y + h + 38 + m - size, cut = `M${n(vx)} ${n(vy)}h${n(size)}v${n(size * .3)}L${n(vx)} ${n(vy + size * .62)}z`;
  const use = (dy, rest) => `<use xlink:href="#p"${dy ? ` y="${dy}"` : ''}${rest}/>`, both = rest => `<g ${rest} stroke-linejoin="round">${use(16, '')}${use(0, '')}</g>`;
  const defs = [`<path id="p" d="${d}"/>`, `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y)}" x2="0" y2="${n(y + h)}"><stop stop-color="${c[0]}"/><stop offset=".42" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`, `<clipPath id="c"><path d="${cut}"/></clipPath>`];
  const back = [], front = [];
  if (tier) {
    const e = EDGE[tier]; defs.push(lin('e', tier === 4 ? [...e, e[0]] : [e[0], e[1], e[2], e[1], e[3]], x, y, x + w * .55, y + h), '<clipPath id="s"><use xlink:href="#p"/></clipPath>');
    back.push(both(`fill="url(#e)" stroke="url(#e)" stroke-width="${40 + k * 2}"`));
    // 안쪽 윗변에 맺힌 빛, 아랫변에 되비친 빛
    front.push(`<g clip-path="url(#s)" fill="none" stroke-width="${9 + tier}">${tier > 1 ? use(-(4.5 + tier / 2), ` stroke="${e[1]}" stroke-opacity=".5"`) : ''}${use(4.5 + tier / 2, ` stroke="#fff" stroke-opacity="${.5 + tier * .05}"`)}</g>`);
    if (tier === 4) { defs.push(lin('i', ['#ff7fd0', '#ffd27a', '#8bf5c8', '#6fc3ff', '#c08bff'], x, y, x + w, y + h)); front.unshift(use(0, ' fill="url(#i)" opacity=".24"')); }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${n(vx)} ${n(vy)} ${n(size)} ${n(size)}"><!-- Game Icons (https://game-icons.net), CC BY 3.0. tools/build-character-art.js --><defs>${defs.join('')}</defs>${back.join('')}<g fill="#1a1f4d" stroke="#1a1f4d" stroke-width="40" stroke-linejoin="round"><use xlink:href="#p" y="16"/><use xlink:href="#p"/></g><use xlink:href="#p" fill="url(#g)"/><g clip-path="url(#c)"><use xlink:href="#p" fill="#fff" opacity=".24"/></g>${front.join('')}${details[id] || ''}</svg>\n`;
  hash.update(svg); await fs.writeFile(`${dir}/${id}.svg`, svg);
}
await fs.writeFile('src/ui/character-art.js', `// tools/build-character-art.js 가 만든 파일: assets/media/characters 에 임시 그림이 있는 캐릭터.\nexport const CHARACTER_ART = new Set("${Object.keys(art).join(' ')}".split(" "));\nexport const CHARACTER_ART_VERSION = "${hash.digest('hex').slice(0, 10)}";\n`);
const file = 'docs/ICON_CREDITS.md', mark = '\n# 임시 캐릭터 그림 출처\n', old = (await fs.readFile(file, 'utf8')).split(mark)[0];
await fs.writeFile(file, `${old}${mark}\n캐릭터 그림(\`assets/media/characters\`)도 [Game Icons](https://game-icons.net)의 실루엣에 색과 외곽선을 입혀 쓴다.\n라이선스는 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), 만든이는 Lorc, Delapouite 외 [Game Icons 기여자들](https://github.com/game-icons/icons/blob/master/license.txt)이다.\n\n쓴 그림: ${[...credit].sort().join(', ')}\n`);
console.log(Object.keys(art).length, '명');
