// 전투 중 고르는 창을 하나씩 열어 실제로 눌러 보고, 전투가 고른 대로 바뀌었는지와 글자가 바탕에서 읽히는지를 본다.
// node tools/check-choice-windows.js [몇 번째 조각/전체 조각] [이름 정규식]
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import http from 'node:http';
const [k,n]=(process.argv[2]||'0/1').split('/').map(Number),only=process.argv[3]&&new RegExp(process.argv[3]);
const bundle=await build({entryPoints:['tests/helpers/choice-probe.js'],bundle:true,write:false,outdir:'probe',loader:{'.css':'empty'},format:'iife',logLevel:'error'});
const html=(await fs.readFile('index.html','utf8')).replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/,'<script src="/probe.js"></script>');
const type={css:'text/css',svg:'image/svg+xml',js:'text/javascript',webp:'image/webp',woff2:'font/woff2'};
const server=http.createServer(async(req,res)=>{const u=req.url.split('?')[0];
  if(u==='/probe.js'){res.setHeader('Content-Type','text/javascript');return res.end(bundle.outputFiles[0].text);}
  if(u==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
  try{res.setHeader('Content-Type',type[u.split('.').pop()]||'application/octet-stream');res.end(await fs.readFile('.'+u));}catch{res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
/* 글자색과 바탕색의 밝기 비가 3 이 안 되는 글을 모은다. 못 누르게 흐려 둔 보석과 바탕이 그림인 곳은 뺀다 */
const dim=root=>{
 const cv=document.createElement('canvas');cv.width=cv.height=1;const cx=cv.getContext('2d',{willReadFrequently:true});const memo={};
 const rgba=c=>{if(memo[c])return memo[c];cx.clearRect(0,0,1,1);cx.fillStyle='#000';cx.fillStyle=c;cx.fillRect(0,0,1,1);const d=cx.getImageData(0,0,1,1).data;return memo[c]=[d[0],d[1],d[2],d[3]/255]};
 const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
 const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 const bgOf=el=>{const layers=[];for(let e=el;e;e=e.parentElement){const s=getComputedStyle(e);if(s.backgroundImage.includes('url('))return null;const g=s.backgroundImage.match(/(?:rgba?|oklch|color|oklab)\([^()]*\)/g);if(g){const cs=g.map(rgba),n=cs.length;const m=[0,1,2,3].map(i=>cs.reduce((t,c)=>t+c[i],0)/n);layers.push(m);if(m[3]>.98)break}const c=rgba(s.backgroundColor);if(c[3])layers.push(c);if(c[3]>.98)break}let b=[255,255,255,1];if(!layers.length||layers.at(-1)[3]<=.98)return null;for(const l of layers.reverse())b=over(l,b);return b};
 const out=[];const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode()){const t=w.currentNode.textContent.trim();if(!t)continue;const el=w.currentNode.parentElement;if(!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)continue;const s=getComputedStyle(el);if(parseFloat(s.fontSize)<2)continue;if(s.webkitTextFillColor!==s.color&&rgba(s.webkitTextFillColor)[3]<.1)continue;const bg=bgOf(el);if(!bg)continue;let op=1;for(let e=el;e;e=e.parentElement)op*=+getComputedStyle(e).opacity;const f=rgba(s.color);f[3]*=op;const fg=over(f,bg),a=lum(fg),b=lum(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<3)out.push(`${k.toFixed(1)} "${t.slice(0,34)}" <${el.tagName.toLowerCase()}.${String(el.className.baseVal??el.className).split(' ').join('.')}> fg ${fg.slice(0,3).map(Math.round)} bg ${bg.slice(0,3).map(Math.round)}`)}
 return [...new Set(out)]};
const G=i=>p=>p.locator('.pick-gem').nth(i).click(),GO=p=>p.locator('.pick-go').click(),ROW=i=>p=>p.locator('.pick-row').nth(i).click(),X=p=>p.locator('#closeModal').click();
const BTN=(text,off)=>async p=>{const b=p.locator('.pick-go');const t=await b.textContent(),d=await b.isDisabled();if(t!==text||d!==!!off)throw Error(`button "${t}" disabled=${d}, wanted "${text}" ${!!off}`)};
const T=[
 ['fox single','foxious','foxStrike','W W R',{fox:'W'},[BTN('사용'),GO],s=>s.dealt===80&&s.e==='R W'&&s.color==='B'],
 ['fox double','foxious','foxStrike','W W R',{fox:'W'},[G(1),GO],s=>s.dealt===140&&s.e==='R'&&s.color==='B'],
 ['fox mixed','foxious','foxStrike','W R',{fox:'W'},[G(1),GO],s=>s.dealt===80&&s.e===''&&s.color==='B'],
 ['fox first two colours','foxious','foxStrike','R B',{},[G(1),GO,ROW(1),],s=>s.dealt===80&&s.color==='R'],
 ['fox invalid','foxious','foxStrike','W W R',{fox:'W'},[G(0),BTN('1개 더 고르기',1),G(2),BTN('색이 맞지 않음',1),G(0),G(1),BTN('1개 빼기',1),X],s=>s.dealt===0&&s.e==='R W W'&&!s.open],
 ['pay swap colour','bkeno','earthquake','R W W B',{},[G(2),BTN('1개 더 고르기',1),G(3),GO],s=>s.dealt>0&&s.log.includes('지진')],
 ['half pay','boar','quake','B B R½ R½ W',{},[G(4),G(2),BTN('½개 더 고르기',1),G(3),GO],s=>s.dealt>0&&s.e==='W'],
 ['switch','mole','switch','R R W',{},[G(0),G(2),GO],s=>s.field0==='snailgone'||s.switched],
 ['holylight','sunflower','holyLight','R W W B',{pass:1},[G(0),G(1),GO],s=>s.dealt===100],
 ['whirlpool','aquamarine','whirlpool','B B W R',{pass:1},[G(0),G(1),GO],s=>s.dealt>0&&s.hp-s.hp0===60],
 ['rampage','iceknight','rampage','',{dual:1,pass:1},[G(0),G(2),GO],s=>s.dealt===30],
 ['liferain','iruma','liferain','W W B',{pass:1},[p=>p.locator('.pick-split input').fill('5'),GO],s=>s.log.includes('이루마 HP 5 회복')&&s.log.includes('철갑거북 HP 22 회복')],
 ['candle','angel','lightCandelabra','W W W R',{pass:1,all:1},[ROW(1),GO],s=>s.seals.includes('groundZero')],
 ['holyflame','flameflower','holyFlame','R W B',{pass:1},[ROW(1)],s=>s.dealt>0],
 ['hurricane','flappis','hurricaneDive','W W W W',{pass:1},[G(0),G(1),GO],s=>s.scheduled],
 ['hurricane now','flappis','hurricaneDive','W W',{pass:1},[GO],s=>s.dealt===30],
 ['eterna','eterna','eternaHeal','R B W W',{pass:1,foeE:'R R B'},[ROW(1),GO],s=>s.ally.includes('R')],
 ['eterna full','eterna','eternaHeal','R B W W',{pass:1,foeE:'R R B',allyE:'W W B B'},[ROW(1),p=>p.locator('.eterna-discard .pick-row').nth(1).click(),GO],s=>s.ally==='B B R W'],
 ['abyss','abigate','abyssCannon','R W B W',{},[BTN('안 내고 사용'),G(0),G(1),G(2),GO],s=>s.dealt===60&&s.poison],
 ['vortex','abigate','abyssVortex','B R W R',{pass:1},[G(0),G(6),BTN('사용'),GO,ROW(1)],s=>s.done&&s.vortex==='B R R|B W|R W W½|R W½'],
 ['vortex undo','abigate','abyssVortex','B R W R',{pass:1},[G(0),G(6),G(0),BTN('바꾸지 않고 사용'),GO,ROW(1)],s=>s.done&&s.vortex==='R R W|B W|B R W½|R W½'],
 ['time keep','timeora','gather','R W',{clock:1},[ROW(0)],s=>s.sum===3.5],
 ['time reroll','timeora','gather','R W',{clock:1},[ROW(1)],s=>s.sum===3],
 ['time over','timeora','gather','R W B W',{clock:1},[ROW(0),BTN('1½개 더 버리기',1),G(1),BTN('½개 더 버리기',1),G(5),BTN('버리기'),GO],s=>s.sum===4&&s.e.split(' ').filter(x=>x==='W').length===1],
 ['time over drop new','timeora','gather','R W B W',{clock:1},[ROW(0),G(4),G(5),GO],s=>s.e==='B R W W'],
 ['time over too much','timeora','gather','R W B W',{clock:1},[ROW(0),G(4),G(5),G(0),BTN('너무 많이 버림',1)],s=>s.open&&!s.done],
 ['gather over','mole','gather','R W B W',{},[BTN('1개 더 버리기',1),G(0),G(1),GO],s=>s.sum===4&&s.e.split(' ').filter(x=>x==='W').length<=2&&s.done],
 ['gather drop new','mole','gather','R W B W',{},[G(4),GO],s=>s.e==='B R W W'&&s.done],
 ['gather half','mole','gather','R W B W½',{},[G(3),GO],s=>s.sum===4&&s.done],
 ['custom over','jungles','gather','R W B W',{},[G(1),GO],s=>s.sum===4&&s.done],
 ['mystic','huve','mysticBurst','W B R R W',{pass:1},[G(1),GO],s=>s.dealt>=100&&s.done],
 ['smack','huve','smackdown','W B R',{pass:1},[G(0),G(1),GO],s=>s.foe==='W½'],
 ['steal','megaWing','megaGlide','W W',{pass:1,shield:1},[BTN('1개 고르기',1),G(0),G(1),GO],s=>s.e.includes('R')&&s.foe==='B W½'],
 ['geno','genocider','displosion','B B B W',{},[BTN('다음'),GO,G(0),G(1),GO],s=>s.dealt===160&&s.e==='W'],
 ['geno poison','genocider','displosion','B B B W',{poison:1},[GO,G(0),BTN('다음'),GO,BTN('다음'),GO],s=>s.dealt===80&&s.done],
 ['dragon','silvrae','dragonMemory','W W R',{deck:['silvrae','mole','dragonfish','toxious']},[ROW(0),p=>p.waitForTimeout(100)],s=>s.pendingSkill],
 ['ygg','yggdrasil','pending','',{pending:'yggLight'},[ROW(1)],s=>s.allyHp===30],
 ['weave room','flappis','pending','R W',{pending:'weave'},[ROW(0)],s=>s.sum===3],
 ['weave over','flappis','pending','R W B W',{pending:'weave'},[G(1),GO],s=>s.e==='B R R W'],
 ['weave reject','flappis','pending','R W B W',{pending:'weave'},[G(4),GO],s=>s.e==='B R W W'],
 ['bloom','awakenedIruma','pending','',{pending:'bloomHeal'},[p=>p.locator('.pick-split input').fill('100'),GO],s=>s.allyHp===20],
 ['deepmind','abigate','pending','',{pending:'deepMind'},[ROW(1)],s=>s.foe2.includes('½')],
 ['leave','mole','leave','',{leave:1},[ROW(0)],s=>!s.open],
];
const browser=await chromium.launch(),ctx=await browser.newContext({viewport:{width:360,height:643},hasTouch:true,isMobile:true}),page=await ctx.newPage(),errors=[];
page.setDefaultTimeout(4000);page.on('pageerror',e=>errors.push(String(e)));
await page.addInitScript(`window.dim=${dim}`);
await page.goto(`http://127.0.0.1:${server.address().port}`,{timeout:30000});await page.waitForFunction(()=>window.wellerFixture&&probe.pay,null,{timeout:30000});
await page.locator('#title.ready').click({timeout:30000}).catch(()=>{});await page.waitForTimeout(700);
const faint=[],read=async name=>{for(const line of await page.evaluate(()=>document.getElementById('modal').classList.contains('open')?dim(document.getElementById('modal')):[]))faint.push(`${name}: ${line}`);};
let bad=0,passed=0;
for(const [i,[name,card,skill,en,o,steps,ok]] of T.entries()){if(only?!only.test(name):i%n!==k)continue;let at=-1;
  try{const info=await page.evaluate(([card,skill,en,o])=>{
   const parse=s=>s.split(' ').filter(Boolean).map(x=>({c:x[0],a:x.length>1?.5:1})),p=probe;document.getElementById('modal').classList.remove('open');
   const g=Megaleague.newGame(o.deck||[card,'turtle','hermit','mole'],['toxious','silvrae','hermit','mushroom'],{mode:'ai',variance:false,seed:'v'});
   p.battle.game=g;p.battle.busy=false;p.battle.pendingSkill=null;g.order=[['P',0],['A',0],['P',1],['A',1]];g.turn=0;g.turnSerial=3;g.preparedKey=null;p.act.prepareCurrentTurn(g);if(card==='silvrae')g.mode='human';
   const u=g.teams.P.field[0],foe=g.teams.A.field[0];for(const x of [...g.teams.P.field,...g.teams.A.field])x.speedDelayTurns=0;g.teams.P.field[1].hp-=60;foe.shield=0;foe.traitDisabled=true;if(card!=='foxious'&&card!=='megaWing')u.hp-=70;
   foe.maxHp=foe.hp=900;
   if(o.dual){u.beastEnergy=parse('R W B½');u.riderEnergy=parse('B B')}else u.energy=parse(en);if(o.fox)u.strikeSingleColor=o.fox;if(o.poison)u.statuses.poison=3;
   g.teams.P.field[1].energy=parse(o.allyE||'W B');foe.energy=parse(o.foeE||'B R W½');g.teams.A.field[1].energy=parse('R W');
   document.querySelector('.screen.active')?.classList.remove('active');document.querySelector('#game').classList.add('active');p.render();
   window.T={g,u,foe,ally:g.teams.P.field[1],foe2:g.teams.A.field[1],hp0:u.hp,ally0:g.teams.P.field[1].hp,foe0:foe.hp,serial:g.turnSerial,turn:g.turn};
   if(skill==='leave'){document.getElementById('leaveBattle').onclick();return'ok'}
   if(skill==='pending'){const f=g.teams.A.field.map(x=>x.uid),mine=g.teams.P.field.map(x=>x.uid);g.pendingTraitChoices=[o.pending==='yggLight'?{kind:'yggLight',uid:u.uid,targetUids:mine}:o.pending==='bloomHeal'?{kind:'bloomHeal',uid:u.uid,pool:120,team:'P',targetUids:mine}:o.pending==='deepMind'?{kind:'deepMind',sourceUid:u.uid,targetUids:f}:{kind:'weave',uid:u.uid,col:'R',amount:1,reason:'기술 사용'}];return String(p.choice.processPendingTraitChoice())}
   const acts=p.act.legalActions(g,'P',0);
   if(skill==='gather'){p.choice.playerGather(acts.find(a=>a.type==='gather'));return'gather'}
   if(skill==='switch'){p.pay.openSwitchPayment(acts.find(a=>a.type==='switch'));return'ok'}
   if(skill==='dragonMemory'){p.elix.openDragonMemoryMenu();return'ok'}
   const mine=acts.filter(a=>a.skill===skill),sel=mine.filter(a=>JSON.stringify(a.target)===JSON.stringify((mine.find(a=>a.target?.team==='A'&&a.target.slot===0)||mine[0])?.target));
   if(!sel.length)return'none';p.pay.dispatchPlayerSkill(sel);return sel.length},[card,skill,en,o]);
   if(info==='none')throw Error('no legal action');
   await page.waitForTimeout(260);
   if(o.pass&&await page.locator('#manualPaymentConfirm').count()){if(o.all)for(const x of [0,1,2])if(!(await page.locator('.pick-gem').nth(x).getAttribute('class')).includes('chosen'))await page.locator('.pick-gem').nth(x).click();await page.click('#manualPaymentConfirm');await page.waitForTimeout(260)}
   await page.waitForTimeout(200);await read(name);
   for(const s of steps){at++;if(name==='candle'&&at===1)break;await s(page);await page.waitForTimeout(230)}
   const st=await page.evaluate(()=>{const {g,u,foe,ally,foe2}=T,txt=l=>(l||[]).map(e=>e.c+(e.a===.5?'½':'')).sort().join(' ');
    return{dealt:T.foe0-foe.hp,e:txt(u.energy),sum:(u.energy||[]).reduce((n,e)=>n+e.a,0),color:u.strikeSingleColor,hp:u.hp,hp0:T.hp0,ally:txt(ally.energy),allyHp:ally.hp-T.ally0,foe:txt(foe.energy),foe2:txt(foe2.energy),poison:!!foe.statuses?.poison,seals:Object.keys(foe.skillSeals||{}).join(),scheduled:!!u.scheduledAction,open:document.getElementById('modal').classList.contains('open'),actions:probe.act.legalActions(g,g.order[g.turn][0],g.order[g.turn][1]).length,content:document.getElementById('modalContent').innerText.slice(0,120),done:g.turnSerial!==T.serial||g.turn!==T.turn,switched:g.teams.P.field[0].uid!==u.uid,vortex:[txt(u.energy),txt(ally.energy),txt(foe.energy),txt(foe2.energy)].join('|'),pendingSkill:!!probe.battle.pendingSkill||!!document.querySelector('.targetable')||document.getElementById('modal').classList.contains('open'),log:(g.logs||[]).slice(-12).map(l=>l.text||l.msg||l).join(' / ')}});
   const pass=ok(st);pass?passed++:bad++;console.log(pass?'PASS':'FAIL',name,pass?'':JSON.stringify(st).slice(0,700));
  }catch(e){bad++;console.log('FAIL',name,'step',at,String(e).split('\n')[0].slice(0,220))}}
if(faint.length){bad++;console.log('FAIL readable text\n  '+[...new Set(faint)].join('\n  '));}else console.log('PASS readable text');
if(errors.length){bad++;console.log('FAIL page errors '+[...new Set(errors)].join(' | ').slice(0,900));}
console.log(`${passed} choice window checks passed`);
await browser.close();server.close();process.exit(bad?1:0);
