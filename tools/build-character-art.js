// 임시 캐릭터 그림 만들기: node tools/build-character-art.js <@iconify-json/game-icons/icons.json 경로>
// custom은 아래에 직접 그린 그림, 나머지 실루엣은 Game Icons(https://game-icons.net, CC BY 3.0).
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
angler=angler-fish:sea pearlClam=oyster-pearl:rose hornSeahorse=seahorse:orange sealRaccoon=raccoon-head:storm mantaRay=manta-ray:blue plesio=plesiosaurus:mint moonOwl=owl:violet ringaroo=kangaroo:orange paperCrane=paper-crane:bloom anchorCrab=crab:sea lampBug=custom:gold
twinRam=ram-profile:sand tumbleweed=custom:sand oasisCamel=custom:sand glassScorpion=custom:ice antlion=custom:gold rakeph=custom:gold item_rakeph=custom:gold
circuit=vintage-robot:gold weller=raise-zombie:rot item_awakenedIruma=bud:bloom item_huve=planet-core:red timeora=hourglass:gold red_timeora=hourglass:red foxious=dragon-head:pink elixian=fairy-wings:pink genocider=daemon-skull:crimson
summonToucan=toucan:orange summonAnaconda=snake-tongue:green summonJaguar=saber-toothed-cat-head:gold
zc_walker=shambling-zombie:rot zc_runner=sprint:rot zc_hound=wolf-head:rot zc_rotter=vomiting:toxic zc_shield=skull-shield:steel zc_spitter=slime:toxic zc_brute=gorilla:storm zc_ghoul=devil-mask:red
zc_bloater=time-bomb:orange zc_wight=candle-skull:bone zc_carrier=virus:toxic zc_howler=terror:bone zc_stalker=cowled:indigo zc_leech=vampire-dracula:crimson zc_shocker=thunder-skull:gold
zc_butcher=meat-cleaver:red zc_plaguelord=plague-doctor-profile:violet zc_necro=skull-staff:violet zc_juggernaut=golem-head:storm zc_hexer=crystal-ball:indigo unknown=help:storm`;
const { icons, aliases = {} } = JSON.parse(await fs.readFile(process.argv[2], 'utf8'));
const dir = 'assets/media/characters', art = {}, credit = new Set(), missing = [];
// 직접 그린 몸체와 안쪽 무늬는 같은 좌표와 윤곽을 쓴다.
/** 오른쪽 반의 윤곽(x 256 에서 시작해 256 에서 끝남)을 왼쪽에 비춰 한 윤곽으로 잇는다 */
const mirrored = half => {
  const segs = [...half.matchAll(/([MLQC])([^MLQC]+)/g)].map(m => [m[1], m[2].trim().split(/[ ,]+/).map(Number)]), ends = segs.map(([, v]) => v.slice(-2));
  return half + segs.slice(1).map(([cmd, v], i) => [cmd, v.slice(0, -2), ends[i]]).reverse().map(([cmd, mid, end]) => {
    const pts = []; for (let i = mid.length - 2; i >= 0; i -= 2) pts.push(mid[i], mid[i + 1]);
    return cmd + [...pts, ...end].map((n, i) => i % 2 ? n : 512 - n).join(' ');
  }).join('') + 'Z';
};
const both = art => `<g>${art}</g><g transform="matrix(-1 0 0 1 512 0)">${art}</g>`;
const drawn = {
  tumbleweed: {
    body: 'M60 210Q22 177 24 131Q46 159 86 159Q112 117 157 93L132 49Q188 52 218 74Q266 62 309 84Q349 35 416 43Q418 101 388 127Q430 163 445 225L484 212Q477 259 449 285Q445 332 411 378Q419 413 451 418Q406 427 373 408Q322 453 241 451L222 480Q193 469 181 438Q125 416 95 371L44 389Q51 356 71 329Q49 285 60 210Z',
    face: `<g fill="none" stroke-linecap="round">
      <path stroke="#a35727" stroke-width="30" d="M18 139C76 302 265 455 451 290M131 414C19 221 219 26 380 140M240 454C404 395 485 151 239 60"/>
      <path stroke="#ffe699" stroke-width="20" d="M44 185Q147 369 328 339M132 197Q181 134 263 127M315 399Q382 340 396 268"/>
      <path stroke="#833f2c" stroke-width="19" d="M321 91Q207 128 174 231M97 125Q203 211 310 175Q366 154 398 223"/>
    </g>
    <path fill="#1a1f4d" d="M145 203Q225 244 379 203Q378 321 269 329Q162 337 145 203Z"/>
    <path fill="#fff8a2" d="M190 254L248 272Q204 306 190 254M344 248L289 271Q330 305 344 248"/>
    <path fill="#abdf48" stroke="#1a1f4d" stroke-width="17" d="M273 124Q302 20 429 26Q412 153 273 124Z"/>
    <path fill="#548c37" d="M298 119L396 61Q371 115 298 119Z"/>`
  },
  oasisCamel: {
    body: 'M83 243Q57 231 24 273Q27 198 88 206Q117 122 166 200Q205 97 261 171L284 219Q325 242 341 147L320 83Q355 81 374 104Q402 69 434 108L474 139Q506 177 466 194L411 190Q412 312 304 344L315 430Q316 446 302 446H275Q261 446 258 431L238 351L166 344L134 435Q130 446 120 446H89Q74 446 79 430L98 324Q79 301 83 243Z',
    face: `<path fill="#89503a" d="M59 392Q108 410 157 394V460H59ZM231 394Q282 413 336 393V460H231Z"/>
    <g stroke="#1a1f4d" stroke-width="14" stroke-linejoin="round">
      <path d="M99 208Q194 233 280 193V305L194 357 99 309Z" fill="#ffdf63"/>
      <path d="M99 208Q194 233 280 193V278L194 329 99 285Z" fill="#0894ad"/>
      <path d="M336 187Q355 222 416 217L407 261Q350 269 322 224Z" fill="#24d4cb"/>
    </g>
    <path fill="#b8ffff" d="M194 227C185 245 164 260 164 278A30 30 0 0 0 224 278C224 260 203 245 194 227Z"/>
    <path d="M178 279Q179 289 189 292" fill="none" stroke="white" stroke-width="9" stroke-linecap="round"/>
    <path fill="#fff0c4" d="M418 214Q408 134 478 130L516 171L470 221Z"/>
    <path d="M388 132V148M464 159H468" stroke="#1a1f4d" stroke-width="15" stroke-linecap="round"/>`
  },
  glassScorpion: {
    body: 'M207 367L143 413 165 353 95 368 137 315Q4 294 34 154L98 225 124 131Q205 211 157 277L202 292 232 254Q159 136 243 68Q326 4 400 68Q474 125 391 215L332 173 379 126Q365 84 315 107Q255 138 298 242L348 268 365 297 398 284Q358 230 430 162L446 240 498 189Q515 319 411 327L454 379 381 357 406 422 340 379 313 431 277 466 233 431Z',
    face: `<path d="M186 147L291 154M247 42L295 124M377 39L357 119M365 122L448 153" stroke="#1a1f4d" stroke-width="17"/>
    <path fill="#fff" d="M52 201L100 252 126 175 140 245 97 277ZM427 202L439 266 486 218 454 286 416 272Z"/>
    <path fill="#5099de" d="M47 224L95 282 156 249 145 288 90 285ZM406 278L459 293 409 315Z"/>
    <path fill="#1a1f4d" d="M187 294L277 326 367 294 338 380 277 403 214 365Z"/>
    <path fill="#ff87c7" d="M215 323L263 340 244 360ZM345 322L293 341 316 360Z"/>
    <path fill="#ff75ac" d="M391 217L323 170 378 127 440 142Z"/>
    <path fill="#fff1ff" d="M378 127L440 142 367 164Z"/>
    <path d="M277 237L316 274 277 315 238 274Z" fill="#6d52c4" stroke="#1a1f4d" stroke-width="12"/>
    <path fill="#ffe1fd" d="M277 246V300L250 274Z"/>`
  },
  rakeph: {
    body: mirrored('M256 26C300 26 332 56 332 96C332 110 329 121 324 131Q344 118 346 96Q372 104 366 142Q360 172 330 190Q352 200 362 216Q430 204 476 118Q490 92 502 118Q512 156 494 196Q498 232 470 262Q466 294 434 308Q422 334 390 336Q374 350 350 346Q351 362 348 378Q388 384 398 414Q402 444 376 466Q372 438 346 424Q338 420 332 422Q306 470 256 490'),
    face: `<g stroke="#1a1f4d" stroke-width="13" stroke-linejoin="round" stroke-linecap="round">${both(`
      <path fill="#2d6fd0" d="M340 222Q440 214 486 100L520 90V200L494 196Q498 232 470 262Q466 294 434 308Q422 334 390 336Q374 350 336 346Z"/>
      <path fill="#39c9cf" d="M340 222Q440 214 486 100L500 96Q500 170 456 220Q414 268 338 290Z"/>
      <path fill="#ffd352" d="M330 208Q432 206 480 104L494 92Q492 142 452 188Q408 236 338 246Z"/>
      <path fill="none" d="M494 196Q470 214 444 234M470 262Q440 268 412 262M434 308Q404 302 380 280M390 336Q366 322 350 290"/>
      <path fill="none" stroke-width="10" d="M452 188Q462 202 460 216M418 219Q428 234 424 249M380 238Q390 254 384 272"/>
      <path fill="#ffb938" stroke="none" d="M324 131Q344 118 346 96Q372 104 366 142Q360 172 330 190L300 200V120Z"/><path fill="#ffe28a" stroke="none" d="M346 96Q372 104 366 142Q364 152 358 162Q356 124 334 126Q345 114 346 96Z"/>`)}
      
      <path fill="#ffca45" stroke="none" d="M256 262Q330 250 350 292Q364 404 316 446Q290 476 256 492Q222 476 196 446Q148 404 162 292Q182 250 256 262Z"/>
      <path fill="#ef9a2c" stroke="none" d="M350 292Q364 404 316 446Q290 476 256 492V476Q332 420 326 270Z"/>
      <path fill="none" d="M256 262Q330 250 350 292Q364 404 316 446Q290 476 256 492Q222 476 196 446Q148 404 162 292Q182 250 256 262Z"/>
      <path fill="#ffdf79" d="M170 262Q164 204 212 188H300Q348 204 342 262Q300 290 256 290T170 262Z"/>
      <path fill="#f0ae45" stroke="none" d="M342 262Q348 204 300 188Q322 214 312 281Q330 274 342 262Z"/>
      <path fill="none" d="M170 262Q164 204 212 188H300Q348 204 342 262Q300 290 256 290T170 262Z"/>
      <path fill="#2d6fd0" d="M222 166Q256 152 290 166Q302 184 290 204Q256 216 222 204Q210 184 222 166Z"/>
      <circle cx="256" cy="94" r="70" fill="#ff7a3d"/>
      <path fill="none" d="M256 292V488"/>
      <path fill="#39c9cf" d="M256 222L278 244L256 268L234 244Z"/></g>
      <path fill="#ffb15c" d="M196 88Q202 38 254 34Q292 34 308 58Q236 52 222 122Q200 112 196 88Z"/>
      <path fill="#fff2b8" d="M206 74Q216 48 244 42Q228 60 222 82Q212 92 206 74Z"/>
      <g fill="#fff0ad"><path d="M184 306Q178 372 204 418Q196 356 206 304ZM274 306Q288 300 308 302Q292 352 274 380Z"/><path d="M184 238Q184 214 210 204Q200 222 200 244Z"/></g>
      <g fill="none" stroke="#c9732a" stroke-width="10" stroke-linecap="round"><path d="M226 312Q222 380 236 434M286 434Q306 392 310 330"/></g>`,
    rim: 13
  },
  item_rakeph: {
    body: mirrored('M256 26C314 26 356 70 356 128Q440 170 440 286C440 404 362 486 256 486'),
    face: `<g stroke="#1a1f4d" stroke-width="15" stroke-linejoin="round" stroke-linecap="round">
      <path fill="#2d6fd0" d="M256 142C340 142 396 200 396 288C396 382 338 444 256 444C174 444 116 382 116 288C116 200 172 142 256 142Z"/>
      ${both('<path fill="none" stroke="#1a1f4d" stroke-width="30" d="M300 246Q344 234 346 202M312 306Q356 306 370 332M300 356Q334 366 338 398"/><path fill="none" stroke="#ffca45" stroke-width="12" d="M300 246Q344 234 346 202M312 306Q356 306 370 332M300 356Q334 366 338 398"/>')}
      <path fill="#ffca45" d="M256 252Q316 246 320 288Q324 384 256 412Q188 384 192 288Q196 246 256 252Z"/>
      <path fill="#ffdf79" d="M196 262Q194 216 230 206H282Q318 216 316 262Q290 280 256 280T196 262Z"/>
      <path fill="none" d="M256 282V408"/>
      <circle cx="256" cy="94" r="42" fill="#ff7a3d"/><path fill="#ffca45" d="M226 178Q256 164 286 178Q294 194 284 208Q256 216 228 208Q218 194 226 178Z"/></g>
      <path fill="#ffc27a" d="M226 92Q230 64 256 60Q272 60 280 70Q246 72 240 108Q228 104 226 92Z"/>
      <path fill="#fff0ad" d="M212 298Q212 344 232 376Q226 334 232 296ZM216 244Q216 226 234 220Q228 232 228 248Z"/>
      <path fill="#7fb4ff" d="M138 258Q152 188 220 168Q172 204 160 262Z"/><path fill="#ef9a2c" d="M302 285H313Q315 366 264 398Q302 352 302 285Z"/>`,
    rim: 13
  },
  antlion: {
    body: 'M21 325Q42 291 126 273Q45 179 153 33L151 143 212 108 182 217 218 205 256 221 294 205 330 217 300 108 361 143 359 33Q467 179 386 273Q470 291 491 325Q468 371 391 391L423 404Q349 468 236 465Q143 461 89 409L125 390Q54 382 21 325Z',
    face: `<path fill="#fff1a0" d="M98 224Q88 124 144 62L119 182ZM414 224Q424 124 368 62L393 182Z"/>
    <path d="M22 344Q256 188 490 344Q251 424 22 344Z" fill="#a45825"/>
    <path d="M101 317L123 254 191 196 256 215 321 196 389 254 411 317 256 367Z" fill="#b45031" stroke="#1a1f4d" stroke-width="17" stroke-linejoin="round"/>
    <path d="M124 262L256 302 388 262 357 345 256 373 155 345Z" fill="#1a1f4d"/>
    <path fill="#ffea5b" d="M164 286L231 312Q184 334 164 286M348 286L281 312Q328 334 348 286"/>
    <path d="M-8 297Q256 408 520 297Q256 482 -8 297Z" fill="#ffcd67" stroke="#1a1f4d" stroke-width="15" stroke-linejoin="round"/>
    <path d="M23 385Q246 462 477 387Q295 492 23 385" fill="#9a512b"/>
    <path d="M110 354Q256 392 402 354" fill="none" stroke="#ffeb9c" stroke-width="12" stroke-linecap="round"/>`
  },
  lampBug: {
    body: 'M175 170Q184 145 207 136L160 82A26 26 0 1 1 180 61L236 123Q256 119 276 123L332 61A26 26 0 1 1 352 82L305 136Q328 145 337 170C452 104 513 185 462 253Q435 285 360 274Q438 339 389 370L335 350Q316 440 256 468Q196 440 177 350L123 370Q74 339 152 274Q77 285 50 253C-1 185 60 104 175 170Z',
    face: `<g stroke-linejoin="round" stroke="#1a1f4d" stroke-width="16">
      <path fill="#ffe166" d="M164 237Q256 169 348 237Q352 427 256 489Q160 427 164 237Z"/>
      <path fill="#fffbad" stroke="none" d="M173 323Q256 358 339 323L332 479H180Z"/>
      <path fill="none" stroke-linecap="round" d="M168 323Q256 358 344 323"/>
      <path fill="#a2ecfc" d="M217 247C202 157 42 103 14 199Q18 305 217 247ZM295 247C310 157 470 103 498 199Q494 305 295 247Z"/>
      <path fill="#fff5a1" d="M189 197Q190 112 256 112Q322 112 323 197Q319 242 256 242Q193 242 189 197Z"/>
      <path fill="none" stroke-linecap="round" d="M228 173V194M284 173V194"/>
    </g>
    <path fill="white" d="M256 247L269 276 297 287 269 298 256 327 243 298 215 287 243 276Z"/>
    <path fill="none" stroke="white" stroke-width="14" stroke-linecap="round" d="M65 208Q70 166 123 187M447 208Q442 166 389 187"/>`
  }
};
for (const pair of pick.split(/\s+/)) {
  const [id, name, color] = pair.split(/[=:]/), icon = icons[name] || icons[aliases[name]?.parent];
  const d = name === 'custom' ? drawn[id]?.body : icon && [...icon.body.matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join('');
  if (!d || !C[color]) { missing.push(pair); continue; }
  art[id] = { d, c: C[color] };
  if (!drawn[id]) credit.add(name);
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
  ringaroo: `<path d="M374 229Q374 274 411 252L427 213" stroke="#1a1f4d" stroke-width="45" fill="none" stroke-linejoin="round"/>
    <path d="M374 229Q374 274 411 252L427 213" stroke="#ec8441" stroke-width="17" fill="none"/>
    <path fill="#ffe4a1" d="M180 194Q249 133 334 149Q254 159 180 194Z"/>`
    + glove(431,208,.72,21) + glove(341,215,.93,33),
  paperCrane: `<g clip-path="url(#s)">
    <path fill="#6ce2ef" d="M25 367L170 290 264 308 249 323 218 340Z"/>
    <path fill="#3883c2" d="M25 367L249 323 219 340Z"/>
    <path fill="#ffde78" d="M174 109L230 251 199 266Z"/>
    <path fill="#ffc4de" d="M338 374L375 186 350 382ZM365 147L351 155 310 298 307 403Z"/>
    <path fill="#ff7394" d="M383 221L491 199 424 266 390 273Z"/>
    <path fill="#ffcf5e" d="M369 149L401 130 435 203 370 179Z"/>
    <path fill="#aa7ffa" d="M207 352L249 348 281 402 247 375 211 375Z"/>
  </g>`,
  anchorCrab: `<g transform="translate(84 37) scale(.63)" fill="none" stroke="#1a1f4d" stroke-width="34" stroke-linecap="round" stroke-linejoin="round">
    <path id="anchor" d="M256 113V224M202 142H310M170 175Q256 279 342 175M169 204V173L199 176M313 176L343 173V204"/>
    <circle cx="256" cy="90" r="23"/><g stroke="#ffda64" stroke-width="16"><use xlink:href="#anchor"/><circle cx="256" cy="90" r="23"/></g>
  </g>
  <g fill="#fff7c0"><circle cx="258" cy="249" r="21"/><circle cx="341" cy="244" r="21"/></g>
  <g fill="#1a1f4d"><circle cx="263" cy="251" r="10"/><circle cx="346" cy="246" r="10"/></g>`
};
for (const [i, [id, { d, c }]] of Object.entries(art).entries()) {
  // 크기는 같게, 발은 바닥에 맞춘다. 외곽선 20, 아래로 16만큼 두께.
  const tier = tierOf(id), k = [0, 7, 7, 8, 9][tier], [x, y, w, h] = boxes[i];
  const m = k + (drawn[id] || details[id] ? 8 : 0);
  const size = Math.max(w + 44, h + 60) + m * 2;
  const vx = x + w / 2 - size / 2, vy = y + h + 38 + m - size;
  const cut = `M${n(vx)} ${n(vy)}h${n(size)}v${n(size * .3)}L${n(vx)} ${n(vy + size * .62)}z`;
  const use = (dy, rest) => `<use xlink:href="#p"${dy ? ` y="${dy}"` : ''}${rest}/>`, both = rest => `<g ${rest} stroke-linejoin="round">${use(16, '')}${use(0, '')}</g>`;
  const defs = [`<path id="p" d="${d}"/>`, `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y)}" x2="0" y2="${n(y + h)}"><stop stop-color="${c[0]}"/><stop offset=".42" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`, `<clipPath id="c"><path d="${cut}"/></clipPath>`];
  const back = [], front = [];
  if (tier) {
    const e = EDGE[tier]; defs.push(lin('e', tier === 4 ? [...e, e[0]] : [e[0], e[1], e[2], e[1], e[3]], x, y, x + w * .55, y + h), '<clipPath id="s"><use xlink:href="#p"/></clipPath>');
    back.push(both(`fill="url(#e)" stroke="url(#e)" stroke-width="${40 + k * 2}"`));
    // 안쪽 윗변에 맺힌 빛, 아랫변에 되비친 빛
    if (!drawn[id]) front.push(`<g clip-path="url(#s)" fill="none" stroke-width="${9 + tier}">${tier > 1 ? use(-(4.5 + tier / 2), ` stroke="${e[1]}" stroke-opacity=".5"`) : ''}${use(4.5 + tier / 2, ` stroke="#fff" stroke-opacity="${.5 + tier * .05}"`)}</g>`);
    if (tier === 4) { defs.push(lin('i', ['#ff7fd0', '#ffd27a', '#8bf5c8', '#6fc3ff', '#c08bff'], x, y, x + w, y + h)); front.unshift(use(0, ' fill="url(#i)" opacity=".24"')); }
  }
  if (drawn[id]) {
    if (!tier) defs.push('<clipPath id="s"><use xlink:href="#p"/></clipPath>');
    const rim = drawn[id].rim ? use(0, ` fill="none" stroke="#1a1f4d" stroke-width="${drawn[id].rim}" stroke-linejoin="round"`) : "";   // 안쪽 무늬와 외곽선 사이의 실금을 밑과 위에서 덮는다
    front.push(`${rim}<g clip-path="url(#s)">${drawn[id].face}${rim}</g>`);
  }
  const source = drawn[id] ? 'MegaLeague' : 'Game Icons (https://game-icons.net), CC BY 3.0';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${n(vx)} ${n(vy)} ${n(size)} ${n(size)}"><!-- ${source}. tools/build-character-art.js --><defs>${defs.join('')}</defs>${back.join('')}<g fill="#1a1f4d" stroke="#1a1f4d" stroke-width="40" stroke-linejoin="round"><use xlink:href="#p" y="16"/><use xlink:href="#p"/></g><use xlink:href="#p" fill="url(#g)"/><g clip-path="url(#c)"><use xlink:href="#p" fill="#fff" opacity=".24"/></g>${front.join('')}${details[id] || ''}</svg>\n`;
  hash.update(svg); await fs.writeFile(`${dir}/${id}.svg`, svg);
}
await fs.writeFile('src/ui/character-art.js', `// tools/build-character-art.js 가 만든 파일: assets/media/characters 에 임시 그림이 있는 캐릭터.\nexport const CHARACTER_ART = new Set("${Object.keys(art).join(' ')}".split(" "));\nexport const CHARACTER_ART_VERSION = "${hash.digest('hex').slice(0, 10)}";\n`);
const file = 'docs/ICON_CREDITS.md', mark = '\n# 임시 캐릭터 그림 출처\n', old = (await fs.readFile(file, 'utf8')).split(mark)[0];
await fs.writeFile(file, `${old}${mark}\n${Object.keys(drawn).join(', ')} 그림은 메가리그에서 직접 그렸다.\n\n나머지 캐릭터 그림(\`assets/media/characters\`)은 [Game Icons](https://game-icons.net)의 실루엣에 색과 외곽선을 입혀 쓴다.\n라이선스는 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), 만든이는 Lorc, Delapouite 외 [Game Icons 기여자들](https://github.com/game-icons/icons/blob/master/license.txt)이다.\n\n쓴 그림: ${[...credit].sort().join(', ')}\n`);
console.log(Object.keys(art).length, '명');
