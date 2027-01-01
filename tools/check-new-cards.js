import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import http from 'node:http';
import assert from 'node:assert/strict';
import { STAGES } from '../src/app/road.js';
const bundle=await build({entryPoints:['tests/helpers/weller-probe.js'],bundle:true,write:false,outdir:'probe',loader:{'.css':'empty'},format:'iife'});
const html=(await fs.readFile('index.html','utf8')).replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/,'<script src="/probe.js"></script>');
const server=http.createServer(async(req,res)=>{
  if(req.url==='/probe.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);return;}
  if(req.url==='/'){res.end(html);return;}
  try{res.end(await fs.readFile('.'+req.url.split('?')[0]));}catch{res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });let passed=0;
async function check(name,run){
  const page=await browser.newPage({viewport:{width:412,height:915}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{await page.goto(`http://127.0.0.1:${server.address().port}`);await page.waitForFunction(()=>window.wellerFixture);await run(page);assert.deepEqual(errors,[]);passed++;}
  catch(e){console.error('FAIL',name,e);process.exitCode=1;}finally{await page.close();}
}
const setup=id=>`const g=Megaleague.newGame(['${id}','mole','turtle','hermit'],['mole','turtle','hermit','mushroom'],{mode:'ai',variance:false,seed:'nc'});
 g.order=[['P',0],['A',0],['P',1],['A',1]];g.turn=0;g.turnSerial=0;g.preparedKey=null;
 const u=g.teams.P.field[0],t=g.teams.A.field[0];
 const skill=sid=>probe.card(u).skills.find(s=>s.id===sid);
 const usable=()=>{u.energy=[{c:'R',a:3},{c:'W',a:3},{c:'B',a:3}];return [...new Set(Megaleague.legalActions(g,'P',0).filter(a=>a.type==='skill').map(a=>a.skill))].sort();};`;
try{
 await check('freeze and paralysis block complementary actions and expire on the affected turns', async page => {
  const result=await page.evaluate(()=>{
    const {g,w,target}=wellerFixture();
    probe.battle.game=g;
    target.energy=[{c:'R',a:4}];
    probe.combat.applyStatus(g,target,'freeze',2,w);
    probe.combat.applyStatus(g,target,'paralyze',1,w);
    // 걸린 상태는 이름과 남은 턴만 적고, 누르면 규칙 한 줄이 뜬다
    const page=document.createElement('div');page.innerHTML=probe.cardTooltipHTML(probe.card(target),target);document.body.append(page);
    const rule=k=>{const term=page.querySelector(`.now-list [data-k="${k}"]`);term.click();return `${term.textContent} ${document.querySelector('.term-tip:not(.out)')?.textContent}`;};
    const rules=[rule('para'),rule('freeze')];page.remove();
    const turns=[];
    for(let i=0;i<3;i++){
      g.turn=1; g.turnSerial++; g.preparedKey=null;
      const acts=Megaleague.legalActions(g,'A',0);
      turns.push([...new Set(acts.map(a=>a.type))]);
      probe.execution.endTurn(g,'A',0,false);
    }
    return [...rules,turns];
  });
  assert.match(result[0],/마비1턴.*모으기 불가/);assert.match(result[1],/냉동2턴.*기술·교체 불가/);
  assert.deepEqual(result[2].slice(0,2),[[],['gather']]);
  assert.ok(result[2][2].includes('switch'));
 });
 await check('switch and replacement preserve all four paralysis turns from electric tackle', async page => {
  for (const deploy of [false,true]) {
   const r = await page.evaluate(`(()=>{${setup('stareel')}
    u.energy=[{c:'W',a:1}];
    const act=(team,type)=>Megaleague.legalActions(g,team,0).find(a=>a.type===type && (type!=='skill'||a.skill==='tackle'&&a.target.slot===0));
    const run=(team,type)=>{
      if(!Megaleague.execute(g,team,0,act(team,type))) throw Error(type);
      probe.timeCommitPendingTurnAdvance(g);
    };
    if(!${deploy})probe.combat.applyStatus(g,t,'burn',2,u);
    run('P','skill');
    if(${deploy}) {t.dead=true;t.hp=0;}
    else t.energy=[{c:'R',a:4}];
    const hp=t.hp;
    run('A',${deploy}?'deploy':'switch');
    const incoming=g.teams.A.field[0];
    return [incoming.statuses.paralyze, hp-t.hp,t.statuses.burn||0,incoming.turns,!!g.teams.A.traps[0]];
   })()`);
   assert.deepEqual(r,[4,deploy?0:30,deploy?0:1,0,false]);
  }
 });
 await check('poison counts once in switch cost, with or without manual payment', async page => {
  for (const manual of [false,true]) {
   const r=await page.evaluate(`(()=>{${setup('mole')}
    u.statuses.poison=2;
    const cost=probe.energy.switchCost(u);
    u.energy=[{c:'R',a:cost}];
    const action=Megaleague.legalActions(g,'P',0).find(a=>a.type==='switch');
    if(!action)throw Error('switch unavailable');
    if(${manual})action.switchPaymentPlan={R:cost,W:0,B:0};
    const ok=Megaleague.execute(g,'P',0,action);
    probe.timeCommitPendingTurnAdvance(g);
    return [ok,probe.energy.totalEnergy(u),u.statuses.poison];
   })()`);
   assert.deepEqual(r,[true,0,1]);
  }
 });
 await check('dig applies two full slow turns and self defense even on a knockout', async page => {
  const r=await page.evaluate(`(()=>{${setup('snakeArmor')}
    u.speedDelayTurns=0;u.energy=[{c:'W',a:1},{c:'R',a:1}];t.hp=1;
    const def=probe.combat.ownDefense(u,g);
    const a=Megaleague.legalActions(g,'P',0).find(a=>a.skill==='dig'&&a.target.slot===0);
    const ok=Megaleague.execute(g,'P',0,a);probe.timeCommitPendingTurnAdvance(g);
    return [ok,t.dead,u.statuses.slow,probe.combat.ownDefense(u,g)-def];
  })()`);
  assert.deepEqual(r,[true,true,2,10]);
 });
 await check('helmet shark: stats, dragon class, skill set depends on shield',async page=>{
  const r=await page.evaluate(`(()=>{${setup('helmetShark')}
   const c=probe.card(u);const out={hp:c.maxHp,shield:u.shield,grade:c.grade,dragon:c.tags.includes('dragon')};
   out.withShield=usable();u.shield=0;out.noShield=usable();
   u.shield=0;u.statuses={...u.statuses,traitSeal:2};out.sealedNoShield=usable();u.shield=30;out.sealedShield=usable();return out;})()`);
  assert.deepEqual(r,{hp:130,shield:30,grade:'2☆',dragon:true,withShield:['whirl'],noShield:['dragonRush'],sealedNoShield:['dragonRush','whirl'],sealedShield:['dragonRush','whirl']});
 });
 await check('dragon rush recoil is a third of the damage actually dealt',async page=>{
  const r=await page.evaluate(`(()=>{${setup('helmetShark')}
   u.shield=0;t.hp=t.maxHp=999;t.shield=0;t.defenseMod=0;const hp0=u.hp;
   const dealt=probe.effectApply(g,u,t,skill('dragonRush').effects[0],skill('dragonRush'),{team:'P',slot:0,sim:false,action:{}});
   return {dealt,lost:hp0-u.hp,exp:Math.round(dealt/3)};})()`);
  assert.equal(r.dealt,120);assert.equal(r.lost,r.exp);assert.equal(r.lost,40);
 });
 await check('snake armor: defense trait 10 (gone while sealed), +10 attack only without shield (and only while the trait works)',async page=>{
  const r=await page.evaluate(`(()=>{${setup('snakeArmor')}
   t.hp=t.maxHp=999;t.shield=0;t.defenseMod=0;
   const hit=()=>{t.hp=999;probe.effectApply(g,u,t,skill('poisonTail').effects[0],skill('poisonTail'),{team:'P',slot:0,sim:false,action:{}});return 999-t.hp;};
   const out={def:probe.combat.ownDefense(u,g),speed:probe.card(u).speed,shield:u.shield,withShield:hit()};u.shield=0;out.noShield=hit();u.statuses={...u.statuses,traitSeal:2};out.sealed=hit();out.sealedDef=probe.combat.ownDefense(u,g);return out;})()`);
  assert.deepEqual(r,{def:10,speed:-1,shield:40,withShield:70,noShield:80,sealed:70,sealedDef:0});
 });
 await check('snake armor: dig hits 80D then slows itself and raises its own defense by 10; poison tail rolls 50% poison',async page=>{
  const r=await page.evaluate(`(()=>{${setup('snakeArmor')}
   t.hp=t.maxHp=999;t.shield=0;t.defenseMod=0;const d0=probe.combat.ownDefense(u,g);
   for(const e of skill('dig').effects)probe.effectApply(g,u,t,e,skill('dig'),{team:'P',slot:0,sim:false,action:{}});
   const out={dmg:999-t.hp,slow:probe.energy.status(u,'slow'),defGain:probe.combat.ownDefense(u,g)-d0,targetSlow:probe.energy.status(t,'slow')};
   let poisoned=0;for(let n=0;n<300;n++){t.statuses={};probe.effectApply(g,u,t,skill('poisonTail').effects[1],skill('poisonTail'),{team:'P',slot:0,sim:false,action:{}});if(probe.energy.status(t,'poison'))poisoned++;}
   out.poisonRate=poisoned/300;return out;})()`);
  assert.equal(r.dmg,80);assert.ok(r.slow>0&&r.targetSlow===0,JSON.stringify(r));assert.equal(r.defGain,10);assert.ok(r.poisonRate>.4&&r.poisonRate<.6,JSON.stringify(r));
 });
 await check('sandcastle: wind whitens all target energy, wall decays 40 per own turn start through the common barrier path, quake empties both sides',async page=>{
  const r=await page.evaluate(`(()=>{${setup('sandcastle')}
   const c=probe.card(u);const out={hp:c.maxHp,grade:c.grade,cost:c.skills.map(s=>s.cost)};
   t.hp=t.maxHp=999;t.shield=0;t.defenseMod=0;t.energy=[{c:'R',a:1},{c:'B',a:1},{c:'W',a:1}];
   const run=(sid,tgt,i=0)=>probe.effectApply(g,u,tgt,skill(sid).effects[i],skill(sid),{team:'P',slot:0,sim:false,action:{}});
   run('sandWind',t,0);run('sandWind',t,1);out.wind={dmg:999-t.hp,colors:[...new Set(t.energy.map(e=>e.c))],total:t.energy.reduce((n,e)=>n+e.a,0)};
   u.energy=[{c:'R',a:1},{c:'W',a:2}];t.energy=[{c:'B',a:2}];t.hp=999;
   for(let i=0;i<3;i++)run('sandQuake',t,i);out.quake={dmg:999-t.hp,target:t.energy.length,self:u.energy.length};
   const ally=g.teams.P.field[1];run('sandWall',ally);out.wall0=ally.hpProtectionBarriers.map(b=>b.amount);
   for(let i=1;i<=3;i++){ally.barrierTurnEpoch=(ally.barrierTurnEpoch||0)+1;probe.effects.decayHpProtectionBarriers(g,ally,true);out['t'+i]=ally.hpProtectionBarriers.map(b=>b.amount);}
   return out;})()`);
  assert.equal(r.hp,140);assert.equal(r.grade,'2☆');assert.deepEqual(r.cost,['W','**','WW WorB *']);
  assert.deepEqual(r.wind,{dmg:30,colors:['W'],total:3});assert.deepEqual(r.quake,{dmg:120,target:0,self:0});
  assert.deepEqual(r.wall0,[100]);assert.deepEqual([r.t1,r.t2,r.t3],[[60],[20],[]]);
 });
 await check('dual-actor targets: colour change and removal reach both the beast and rider stores',async page=>{
  const r=await page.evaluate(`(()=>{const g=Megaleague.newGame(['sandcastle','mole','turtle','hermit'],['iceknight','turtle','hermit','mushroom'],{mode:'ai',variance:false,seed:'d'});
   const u=g.teams.P.field[0],t=g.teams.A.field[0];const sk=id=>probe.card(u).skills.find(s=>s.id===id);const ctx={team:'P',slot:0,sim:false,action:{}};
   t.energy=[];t.beastEnergy=[{c:'R',a:1},{c:'B',a:1}];t.riderEnergy=[{c:'W',a:1},{c:'R',a:1}];
   probe.effectApply(g,u,t,sk('sandWind').effects[1],sk('sandWind'),ctx);
   const colors=[...t.beastEnergy,...t.riderEnergy].map(e=>e.c).join('');
   probe.effectApply(g,u,t,sk('sandQuake').effects[1],sk('sandQuake'),ctx);
   return {colors,left:t.beastEnergy.length+t.riderEnergy.length};})()`);
  assert.deepEqual(r,{colors:'WWWW',left:0});
 });
 await check('frost: stats and skills; snow breath hits 30D and removes the rightmost target energy',async page=>{
  const r=await page.evaluate(`(()=>{${setup('frost')}
   const c=probe.card(u);const out={hp:c.maxHp,grade:c.grade,cost:c.skills.map(s=>s.cost)};
   t.hp=t.maxHp=999;t.shield=0;t.defenseMod=0;t.energy=[{c:'R',a:1},{c:'B',a:1},{c:'W',a:1}];
   for(const e of skill('snowBreath').effects)probe.effectApply(g,u,t,e,skill('snowBreath'),{team:'P',slot:0,sim:false,action:{}});
   out.dmg=999-t.hp;out.left=t.energy.map(e=>e.c).join('');return out;})()`);
  assert.deepEqual(r,{hp:110,grade:'2☆',cost:['W','W'],dmg:30,left:'RB'});
 });
 await check('frost: frostbind freezes until the target energy is full; it never counts down and ends at the owner turn end once full',async page=>{
  const r=await page.evaluate(`(()=>{${setup('frost')}
   const out={};const ctx={team:'P',slot:0,sim:false,action:{}};t.energy=[{c:'R',a:1}];
   probe.effectApply(g,u,t,skill('frostbind').effects[0],skill('frostbind'),ctx);
   out.applied=probe.energy.status(t,'freeze');out.label=probe.statusRules.statusLabel(t,'freeze');
   const endOwn=()=>{g.turn=1;g.turnSerial++;g.preparedKey=null;probe.actions.prepareCurrentTurn(g);probe.execution.endTurn(g,'A',0,false);};
   endOwn();out.afterTurn1=probe.energy.status(t,'freeze');
   t.energy=[{c:'R',a:1},{c:'B',a:1},{c:'W',a:1}];endOwn();out.afterTurn2=probe.energy.status(t,'freeze');
   t.energy=[{c:'R',a:2},{c:'B',a:1},{c:'W',a:1}];endOwn();out.full=probe.energy.status(t,'freeze');
   t.energy=[{c:'R',a:2},{c:'B',a:1},{c:'W',a:1}];
   probe.effectApply(g,u,t,skill('frostbind').effects[0],skill('frostbind'),ctx);out.fullApplied=probe.energy.status(t,'freeze');
   endOwn();out.fullEnded=probe.energy.status(t,'freeze');
   return out;})()`);
  assert.deepEqual(r,{applied:3,label:'냉동 : 에너지를 다 채우기까지',afterTurn1:3,afterTurn2:1,full:0,fullApplied:1,fullEnded:0});
 });
 await check('frost: freeze absorb nullifies any freeze and gives W W; a regular freeze keeps counting down',async page=>{
  const r=await page.evaluate(`(()=>{${setup('frost')}
   const out={};u.energy=[{c:'R',a:1}];
   out.applied=probe.combat.applyStatus(g,u,'freeze',2,t);out.frozen=probe.energy.status(u,'freeze');out.energy=u.energy.map(e=>e.c+e.a).join('');
   u.energy=[{c:'R',a:1},{c:'R',a:1},{c:'B',a:1},{c:'B',a:1}];probe.combat.applyStatus(g,u,'freeze',2,t);out.fullTotal=u.energy.reduce((n,e)=>n+e.a,0);out.fullHasW=u.energy.some(e=>e.c==='W');
   t.statuses={};probe.combat.applyStatus(g,t,'freeze',2,u);t.fillFreeze=false;
   g.turn=1;g.turnSerial++;g.preparedKey=null;probe.actions.prepareCurrentTurn(g);probe.execution.endTurn(g,'A',0,false);
   out.timed=probe.energy.status(t,'freeze');return out;})()`);
  assert.deepEqual(r,{applied:false,frozen:0,energy:'R1W1W1',fullTotal:4,fullHasW:true,timed:1});
 });
 await check('frost: a frozen unit on either side takes 20 at its turn start, including frost itself; not while the trait is sealed; ice knight still absorbs for 20 HP',async page=>{
  const r=await page.evaluate(`(()=>{${setup('frost')}
   const out={};const ally=g.teams.P.field[1];t.hp=t.maxHp=999;ally.hp=ally.maxHp=999;t.statuses={freeze:2};ally.statuses={freeze:2};
   const startOf=(team,slot)=>{g.turn=g.order.findIndex(([x,y])=>x===team&&y===slot);g.turnSerial++;g.preparedKey=null;probe.actions.prepareCurrentTurn(g);};
   startOf('A',0);out.enemy=999-t.hp;startOf('P',1);out.ally=999-ally.hp;
   u.hp=u.maxHp=999;u.statuses={freeze:2};startOf('P',0);out.self=999-u.hp;
   t.hp=999;u.statuses={traitSeal:2};startOf('A',0);out.sealed=999-t.hp;
   const g2=Megaleague.newGame(['iceknight','mole','turtle','hermit'],['mole','turtle','hermit','mushroom'],{mode:'ai',variance:false,seed:'ik'});
   const k=g2.teams.P.field[0];k.hp=100;out.knight=probe.combat.applyStatus(g2,k,'freeze',2,null);out.knightHp=k.hp;out.knightFrozen=probe.energy.status(k,'freeze');
   return out;})()`);
  assert.deepEqual(r,{enemy:20,ally:20,self:20,sealed:0,knight:false,knightHp:120,knightFrozen:0});
 });
 const gx=(deck,enemy,mode='ai')=>`(()=>{const g=Megaleague.newGame(${JSON.stringify(deck)},${JSON.stringify(enemy)},{mode:'${mode}',variance:false,seed:'mg'});g.order=[['P',0],['A',0],['P',1],['A',1]];g.turn=0;g.turnSerial=0;g.preparedKey=null;return g;})()`;
 const foe=['mole','turtle','hermit','mushroom'],pad=['mole','turtle','hermit'];
 await check('cherryberry: stats, skills and the shared multi-gather rule (two energies only while it has a shield)',async page=>{
  const r=await page.evaluate(`(()=>{const out={};let g=${gx(['cherryberry',...pad],foe)};let u=g.teams.P.field[0];const c=probe.card(u);
   out.stats={hp:c.maxHp,shield:u.shield,grade:c.grade,costs:c.skills.map(s=>s.cost)};
   u.energy=[];Megaleague.execute(g,'P',0,{type:'gather'});out.withShield=u.energy.length;
   g=${gx(['cherryberry',...pad],foe)};u=g.teams.P.field[0];u.shield=0;u.energy=[];Megaleague.execute(g,'P',0,{type:'gather'});out.noShield=u.energy.length;
   g=${gx(['cherryberry',...pad],foe)};u=g.teams.P.field[0];u.energy=[];u.statuses={slow:2};Megaleague.execute(g,'P',0,{type:'gather'});out.slowTotal=u.energy.reduce((n,e)=>n+e.a,0);
   g=${gx(['cherryberry',...pad],foe)};u=g.teams.P.field[0];u.energy=[];u.statuses={traitSeal:2};Megaleague.execute(g,'P',0,{type:'gather'});out.sealed=u.energy.length;
   return out;})()`);
  assert.deepEqual(r,{stats:{hp:70,shield:90,grade:'3☆',costs:['**','WR*','W*']},withShield:2,noShield:1,slowTotal:1,sealed:1});
 });
 await check('multi-gather overflow: AI replaces automatically; a human must choose, may keep part of the new energy, or decline',async page=>{
  const r=await page.evaluate(`(()=>{const out={};const full=[{c:'R',a:1},{c:'R',a:1},{c:'B',a:1}];
   let g=${gx(['cherryberry',...pad],foe)};let u=g.teams.P.field[0];u.energy=full.map(e=>({...e}));Megaleague.execute(g,'P',0,{type:'gather'});out.ai=u.energy.reduce((n,e)=>n+e.a,0);
   g=${gx(['cherryberry',...pad],foe,'human')};u=g.teams.P.field[0];u.energy=full.map(e=>({...e}));
   out.noChoice=Megaleague.execute(g,'P',0,{type:'gather'});out.keepOne=Megaleague.execute(g,'P',0,{type:'gather',gatherKeepIndices:[0]});out.keepOneTotal=u.energy.reduce((n,e)=>n+e.a,0);
   g=${gx(['cherryberry',...pad],foe,'human')};u=g.teams.P.field[0];u.energy=full.map(e=>({...e}));
   out.decline=Megaleague.execute(g,'P',0,{type:'gather',gatherDeclineOverflow:true});out.declineTotal=u.energy.reduce((n,e)=>n+e.a,0);
   return out;})()`);
  assert.deepEqual(r,{ai:4,noChoice:false,keepOne:true,keepOneTotal:4,decline:true,declineTotal:3});
 });
 await check('timeora acceleration still runs through the shared gather rules: keep 1.5E, reroll 1E, human overflow choices',async page=>{
  const r=await page.evaluate(`(()=>{const out={};const tot=u=>u.energy.reduce((n,e)=>n+e.a,0);
   let g=${gx(['timeora',...pad],foe)};let u=g.teams.P.field[0];u.energy=[];out.keep=Megaleague.execute(g,'P',0,{type:'gather',timeAccelerationChoice:'keep'})&&tot(u);
   g=${gx(['timeora',...pad],foe)};u=g.teams.P.field[0];u.energy=[];out.reroll=Megaleague.execute(g,'P',0,{type:'gather',timeAccelerationChoice:'reroll'})&&tot(u);
   g=${gx(['timeora',...pad],foe,'human')};u=g.teams.P.field[0];u.energy=[{c:'R',a:1},{c:'R',a:1},{c:'B',a:1}];
   out.noChoice=Megaleague.execute(g,'P',0,{type:'gather',timeAccelerationChoice:'keep'});
   out.replace=Megaleague.execute(g,'P',0,{type:'gather',timeAccelerationChoice:'keep',gatherKeepIndices:[0,1],gatherReplaceIndices:[0]})&&tot(u);
   return out;})()`);
  assert.deepEqual(r,{keep:1.5,reroll:1,noChoice:false,replace:3.5});
 });
 await check('cherryberry: 기생초 absorbs the damage dealt',async page=>{
  const r=await page.evaluate(`(()=>{const g=${gx(['cherryberry',...pad],foe)};const c=g.teams.P.field[0],f=g.teams.A.field[0],pb=probe.card(c).skills.find(s=>s.id==='parasiteBerry');
   f.shield=0;f.hp=f.maxHp=999;f.defenseMod=0;c.hp=30;
   return [probe.effectApply(g,c,f,pb.effects[0],pb,{team:'P',slot:0,sim:false,action:{}}),c.hp];})()`);
  assert.deepEqual(r,[30,60]);
 });
 await check('cherryberry: berry shield needs a broken shield and works once per battle',async page=>{
  const r=await page.evaluate(`(()=>{const out={};const g=${gx(['cherryberry',...pad],foe)};const u=g.teams.P.field[0];
   const usable=()=>{u.energy=[{c:'W',a:1},{c:'R',a:1},{c:'B',a:1}];return Megaleague.legalActions(g,'P',0).some(a=>a.type==='skill'&&a.skill==='berryShield');};
   out.withShield=usable();u.shield=0;out.broken=usable();
   out.cast=Megaleague.execute(g,'P',0,{type:'skill',skill:'berryShield',target:{team:'P',slot:0,uid:u.uid}});out.shield=u.shield;
   g.turn=0;g.turnSerial++;g.preparedKey=null;u.shield=0;out.again=usable();return out;})()`);
  assert.deepEqual(r,{withShield:false,broken:true,cast:true,shield:90,again:false});
 });
 await check('bird knight: stats; reversal sword is 20 ÷ own HP ratio; bird strike hits 120D with half recoil and only once per battle',async page=>{
  const r=await page.evaluate(`(()=>{const out={};const g=${gx(['birdKnight',...pad],foe)};const u=g.teams.P.field[0],t=g.teams.A.field[0];const c=probe.card(u);
   out.stats={hp:c.maxHp,shield:u.shield,grade:c.grade,costs:c.skills.map(s=>s.cost)};
   t.hp=t.maxHp=9999;t.shield=0;t.defenseMod=0;const ctx={team:'P',slot:0,sim:false,action:{}};
   const sk=id=>c.skills.find(s=>s.id===id);const hit=id=>{t.hp=9999;probe.effectApply(g,u,t,sk(id).effects[0],sk(id),ctx);return 9999-t.hp;};
   out.cutter=hit('knightWingCutter');
   out.ratio=[120,60,12].map(hp=>{u.hp=hp;return hit('reversalSword');});
   u.hp=120;u.shield=0;out.strike=hit('birdStrike');out.recoil=120-u.hp;
   const usable=()=>{u.energy=[{c:'W',a:1},{c:'R',a:1}];return Megaleague.legalActions(g,'P',0).some(a=>a.type==='skill'&&a.skill==='birdStrike');};
   u.hp=120;out.before=usable();out.cast=Megaleague.execute(g,'P',0,{type:'skill',skill:'birdStrike',target:{team:'A',slot:0,uid:t.uid}});
   g.turn=0;g.turnSerial++;g.preparedKey=null;u.hp=120;out.after=usable();return out;})()`);
  assert.deepEqual(r,{stats:{hp:120,shield:40,grade:'3☆',costs:['**','R*','WR']},cutter:50,ratio:[20,40,200],strike:120,recoil:60,before:true,cast:true,after:false});
 });
 await check('a reservation keeps going regardless of freeze; a freeze still on at the due turn blocks the action and the reservation is lost; death and retreat cancel through the same path',async page=>{
  const r=await page.evaluate(`(()=>{const out={};
   const mk=id=>{const g=Megaleague.newGame([id,'mole','turtle','hermit'],['mole','turtle','hermit','mushroom'],{mode:'ai',variance:false,seed:'fz'});
    g.order=[['P',0],['A',0],['P',1],['A',1]];g.turn=0;g.turnSerial=0;g.preparedKey=null;const u=g.teams.P.field[0],t=g.teams.A.field[0];t.hp=t.maxHp=9999;u.energy=[{c:'R',a:3},{c:'W',a:3},{c:'B',a:3}];return {g,u,t};};
   const reserve=(env,skill)=>{Megaleague.prepareCurrentTurn(env.g);const action=Megaleague.legalActions(env.g,'P',0).find(a=>a.type==='skill'&&a.skill===skill);return !!action&&Megaleague.execute(env.g,'P',0,action);};
   const toOwnTurn=env=>{env.g.turn=1;let n=0;while(!(env.g.order[env.g.turn][0]==='P'&&env.g.order[env.g.turn][1]===0)&&n++<8){const [tt,ss]=env.g.order[env.g.turn];Megaleague.prepareCurrentTurn(env.g);probe.execution.endTurn(env.g,tt,ss,false);}Megaleague.prepareCurrentTurn(env.g);};
   const types=env=>[...new Set(Megaleague.legalActions(env.g,'P',0).map(a=>a.type))];
   for(const [id,skill] of [['jetski','jetskiDive'],['sweetna','sugarswamp'],['grange','zigzagExcavate']]){
    const e=mk(id);out[id+'Cast']=reserve(e,skill);
    probe.combat.applyStatus(e.g,e.u,'freeze',2,e.t);out[id+'StillPending']=!!e.u.scheduledAction;
    toOwnTurn(e);out[id+'Lost']=!e.u.scheduledAction&&!e.u.sequence;out[id+'Legal']=types(e);
    const k=mk(id);reserve(k,skill);probe.combat.applyStatus(k.g,k.u,'freeze',2,k.t);delete k.u.statuses.freeze;toOwnTurn(k);out[id+'ThawedLegal']=types(k);}
   const f=mk('jetski');reserve(f,'jetskiDive');probe.combat.applyStatus(f.g,f.u,'poison',2,f.t);toOwnTurn(f);out.otherStatusKeeps=types(f);
   const d=mk('jetski');reserve(d,'jetskiDive');d.u.hp=0;probe.combat.checkDeath(d.g,d.u,d.t);out.deathCancels=!d.u.scheduledAction;
   const w=mk('jetski');reserve(w,'jetskiDive');probe.execution.switchCharacter(w.g,'P',0,0);out.retreatCancels=!w.g.teams.P.bench.some(x=>x?.scheduledAction);
   return out;})()`);
  const per=id=>({[id+'Cast']:true,[id+'StillPending']:true,[id+'Lost']:true,[id+'Legal']:['gather'],[id+'ThawedLegal']:['scheduled']});
  assert.deepEqual(r,{...per('jetski'),...per('sweetna'),...per('grange'),otherStatusKeeps:['scheduled'],deathCancels:true,retreatCancels:true});
 });
 await check('windup mouse: casts with too little energy, owes the gap as negative energy (-10 attack each), repays from new energy, gives the foe nothing on death',async page=>{
  const r=await page.evaluate(`(()=>{${setup('windupMouse')}
   const c=probe.card(u);const out={hp:c.maxHp,grade:c.grade,costs:c.skills.map(s=>s.cost)};
   t.hp=t.maxHp=999;t.shield=0;t.defenseMod=0;t.energy=[];
   u.energy=[];out.legalEmpty=[...new Set(Megaleague.legalActions(g,'P',0).filter(a=>a.type==='skill').map(a=>a.skill))].sort();
   out.cast=Megaleague.execute(g,'P',0,{type:'skill',skill:'pincerSlam',target:{team:'A',slot:0,uid:t.uid}});
   out.dmg=999-t.hp;out.neg=u.negEnergy;
   g.turn=0;g.turnSerial++;g.preparedKey=null;t.hp=999;
   probe.energy.gainEnergy(g,u,'W',1);out.afterGain={neg:u.negEnergy,energy:probe.energy.totalEnergy(u)};
   u.energy=[];t.energy=[{c:'R',a:1}];
   out.seize=Megaleague.execute(g,'P',0,{type:'skill',skill:'seize',target:{team:'A',slot:0,uid:t.uid},interactionPlan:[{c:'R',a:1,actor:null}]});
   out.afterSeize={neg:u.negEnergy,energy:probe.energy.totalEnergy(u),foeEnergy:probe.energy.totalEnergy(t)};
   t.energy=[];u.hp=0;probe.combat.checkDeath(g,u,t);out.death={foeW:t.energy.filter(e=>e.c==='W').reduce((n,e)=>n+e.a,0)};
   const m=g.teams.A.field[0];const other=g.teams.P.field[1]||g.teams.P.bench[0];other.energy=[];out.othersStillNeedEnergy=probe.energy.canPayAction(g,'P',other,'R*');
   return out;})()`);
  assert.deepEqual(r,{hp:120,grade:'2☆',costs:['R*','B'],legalEmpty:['pincerSlam','seize'],cast:true,dmg:30,neg:2,afterGain:{neg:1,energy:0},seize:true,afterSeize:{neg:1,energy:0,foeEnergy:0},death:{foeW:0},othersStillNeedEnergy:false});
 });
 await check('cupcake: moth flame 70D on burned target else 30D; wing dust extends existing burn by 4 and never burns a clean target or itself',async page=>{
  const r=await page.evaluate(`(()=>{${setup('cupcake')}
   const c=probe.card(u);const out={hp:c.maxHp,grade:c.grade,costs:c.skills.map(s=>s.cost),dessert:c.tags.includes('dessert')};
   t.hp=t.maxHp=999;t.shield=0;t.defenseMod=0;const ctx={team:'P',slot:0,sim:false,action:{}};
   const run=(sid,i=0)=>probe.effectApply(g,u,t,skill(sid).effects[i],skill(sid),ctx);
   t.statuses={};t.hp=999;run('flameMoth');out.clean=999-t.hp;
   t.statuses={burn:2};t.hp=999;run('flameMoth');out.burned=999-t.hp;
   run('wingDust');out.extended=t.statuses.burn;
   t.statuses={};run('wingDust');out.cleanAfterDust=probe.energy.status(t,'burn');out.selfBurn=probe.energy.status(u,'burn');
   return out;})()`);
  assert.deepEqual(r,{hp:120,grade:'2☆',costs:['R*','*'],dessert:true,clean:30,burned:70,extended:6,cleanAfterDust:0,selfBurn:0});
 });
 await check('stake toad: cannot retreat; +10 defense once per attack skill taken or used (cap 20), not from reflect; tongue whip adds defense; stake drive heals and shields defense x2 once',async page=>{
  const r=await page.evaluate(`(()=>{${setup('stakeToad')}
   const c=probe.card(u);const out={hp:c.maxHp,grade:c.grade,costs:c.skills.map(s=>s.cost)};
   u.energy=[{c:'R',a:2},{c:'W',a:2}];out.canRetreat=probe.energy.canSwitch(g,'P',u);
   out.switchLegal=Megaleague.legalActions(g,'P',0).some(a=>a.type==='switch');
   const d0=probe.combat.ownDefense(u,g);
   g.turn=1;g.turnSerial++;g.preparedKey=null;t.energy=[{c:'R',a:1}];u.hp=999;u.maxHp=999;
   Megaleague.execute(g,'A',0,{type:'skill',skill:'shot',target:{team:'P',slot:0,uid:u.uid}});out.afterTaken=probe.combat.ownDefense(u,g)-d0;
   probe.combat.nonAttackDamage(g,u,10,'test');out.afterNonAttack=probe.combat.ownDefense(u,g)-d0;
   g.turn=0;g.turnSerial++;g.preparedKey=null;t.hp=t.maxHp=999;t.shield=0;t.defenseMod=0;
   u.energy=[{c:'B',a:1}];Megaleague.execute(g,'P',0,{type:'skill',skill:'tongueWhip',target:{team:'A',slot:0,uid:t.uid}});
   out.whip=999-t.hp;out.afterUsed=probe.combat.ownDefense(u,g)-d0;
   g.turn=0;g.turnSerial++;g.preparedKey=null;t.hp=999;u.energy=[{c:'B',a:1}];Megaleague.execute(g,'P',0,{type:'skill',skill:'tongueWhip',target:{team:'A',slot:0,uid:t.uid}});out.capped=probe.combat.ownDefense(u,g);
   g.turn=0;g.turnSerial++;g.preparedKey=null;u.hp=500;u.shield=0;u.energy=[{c:'R',a:2}];
   out.drive=Megaleague.execute(g,'P',0,{type:'skill',skill:'stakeDrive',target:{team:'P',slot:0,uid:u.uid}});
   out.healed=u.hp-500;out.shield=u.shield;
   g.turn=0;g.turnSerial++;g.preparedKey=null;u.energy=[{c:'R',a:2}];out.driveAgain=Megaleague.legalActions(g,'P',0).some(a=>a.skill==='stakeDrive');
   return out;})()`);
  assert.deepEqual(r,{hp:150,grade:'2☆',costs:['B','**'],canRetreat:false,switchLegal:false,afterTaken:10,afterNonAttack:10,whip:40,afterUsed:20,capped:20,drive:true,healed:40,shield:40,driveAgain:false});
 });
 await check('sea and land newcomers do exactly what their cards say through the normal action path',async page=>{
  const play=(id,sid,o={})=>page.evaluate(`(()=>{${setup(id)}
   u.speedDelayTurns=0;const ally=g.teams.P.field[1],foe2=g.teams.A.field[1];for(const x of [t,foe2]){x.hp=x.maxHp=999;x.shield=0;x.defenseMod=0;}
   (${o.before||'()=>{}'})({g,u,t,ally,foe2});u.energy=[{c:'R',a:3},{c:'W',a:3},{c:'B',a:3}];const e0=probe.energy.totalEnergy(u);
   const list=Megaleague.legalActions(g,'P',0).filter(a=>a.skill==='${sid}');
   const a=list.find(a=>(${o.pick||'()=>true'})(a));if(!a)return{missing:list.length};
   const ok=Megaleague.execute(g,'P',0,a);probe.timeCommitPendingTurnAdvance(g);
   return{ok,cost:e0-probe.energy.totalEnergy(u),dmg:999-t.hp,dmg2:999-foe2.hp,st:t.statuses,st2:foe2.statuses,shield:u.shield,hp:u.hp,allyHp:ally.hp,allySt:ally.statuses,allyShield:ally.shield,allyW:ally.energy.filter(e=>e.c==='W').reduce((sum,e)=>sum+e.a,0),def:probe.combat.ownDefense(u,g),atk:u.attackMod||0,allyAtk:ally.attackMod||0,bars:[u,ally].map(x=>(x.hpProtectionBarriers||[]).map(b=>b.amount)),later:u.scheduledAction?.kind||null,tAtk:t.attackMod||0,tDef:t.defenseMod||0};})()`);
  const foe=`a=>a.target?.team==='A'&&a.target.slot===0`,mate=`a=>a.target?.team==='P'&&a.target.slot===1`;let r;
  r=await play('angler','lureLight',{pick:foe});assert.deepEqual([r.dmg,r.st.slow,r.cost],[20,2,1]);
  r=await play('angler','gulp',{pick:foe});assert.deepEqual([r.dmg,r.cost],[80,3]);
  r=await play('angler','gulp',{pick:foe,before:'({t})=>{t.statuses.slow=2}'});assert.equal(r.dmg,120);
  r=await play('pearlClam','clamShut',{pick:foe});assert.deepEqual([r.dmg,r.shield],[60,60]);
  r=await play('pearlClam','pearlShell',{before:'({u})=>{u.shield=10}'});assert.deepEqual([r.shield,r.cost],[50,2]);
  r=await play('pearlClam','pearlShell',{before:'({u})=>{u.shield=50}'});assert.equal(r.shield,60);
  r=await play('hornSeahorse','chargeHorn',{pick:mate,before:'({ally})=>{ally.hp=30}'});assert.deepEqual([r.allyHp,r.allyAtk,r.atk],[70,10,0]);
  r=await play('sealRaccoon','sealCharm',{pick:foe});assert.deepEqual([r.dmg,r.st.traitSeal],[40,2]);
  r=await play('sealRaccoon','trickBash',{pick:foe});assert.equal(r.dmg,70);
  r=await play('mantaRay','stormCurrent');assert.deepEqual([r.dmg,r.dmg2,r.st.paralyze,r.st2.paralyze,r.cost],[40,30,1,1,3]);   // 둘째 자리는 방어 10인 철갑거북
  r=await play('mantaRay','tailShock',{pick:foe,before:'({t})=>{t.statuses.paralyze=2}'});assert.equal(r.dmg,90);
  r=await play('plesio','tideVeil');assert.deepEqual(r.bars,[[50],[50]]);
  r=await play('plesio','abyssDive',{pick:foe});assert.equal(r.dmg,0);assert.ok(r.later,JSON.stringify(r));
  r=await play('moonOwl','moonGlow',{pick:mate,before:'({ally})=>{ally.hp=20;ally.statuses.poison=3;ally.statuses.burn=2}'});assert.equal(r.allyHp,80);assert.ok(!r.allySt.poison&&!r.allySt.burn);
  r=await play('moonOwl','hushWing',{pick:foe,before:'({t})=>{t.attackMod=30;t.defenseMod=0}'});assert.deepEqual([r.dmg,r.tAtk],[50,0]);
  r=await play('twinRam','hornGrind');assert.deepEqual([r.atk,r.cost],[20,1]);
  r=await play('twinRam','twinHorn',{pick:foe,before:'({u})=>{u.attackMod=20}'});assert.equal(r.dmg,140);
  r=await play('twinRam','cliffLeap',{pick:foe});assert.equal(r.dmg,80);assert.equal(r.hp,160-20);
  r=await play('ringaroo','snapJab',{pick:foe});assert.deepEqual([r.cost,r.dmg],[1,30]);
  r=await play('ringaroo','rightCross',{pick:foe,before:'({u})=>{u.lastSkill="snapJab"}'});assert.deepEqual([r.cost,r.dmg],[2,90]);
  r=await play('ringaroo','snapJab',{pick:foe,before:'({u})=>{u.lastSkill="rightCross"}'});assert.equal(r.dmg,50);
  r=await play('ringaroo','rightCross',{pick:foe,before:'({u})=>{u.lastSkill="rightCross"}'});assert.equal(r.dmg,60);
  r=await play('paperCrane','paperCut',{pick:foe});assert.deepEqual([r.dmg,r.st.healSeal,r.cost],[50,3,2]);
  r=await play('paperCrane','paperFlurry',{pick:foe});assert.deepEqual([r.dmg,r.cost],[90,3]);
  r=await play('paperCrane','paperFlurry',{pick:foe,before:'({t})=>{t.statuses.healSeal=1}'});assert.equal(r.dmg,120);
  r=await play('anchorCrab','breakwater',{pick:mate});assert.deepEqual([r.allyShield,r.def,r.cost],[40,20,2]);
  r=await play('anchorCrab','breakwater',{pick:mate,before:'({u,ally})=>{u.defenseMod=20;ally.shield=40}'});assert.deepEqual([r.allyShield,r.def],[60,30]);
  r=await play('anchorCrab','anchorCast',{pick:foe,before:'({u})=>{u.defenseMod=20}'});assert.equal(r.dmg,90);
  r=await play('lampBug','lightRelay',{pick:mate,before:'({ally})=>{ally.hp=20;ally.energy=[]}'});assert.deepEqual([r.allyHp,r.allyW,r.cost],[50,1,1]);
  r=await play('lampBug','lightRelay',{pick:mate,before:'({ally})=>{ally.energy=[{c:"W",a:4}]}'});assert.equal(r.missing,0);
  r=await play('lampBug','emberShot',{pick:foe});assert.deepEqual([r.dmg,r.st.burn,r.cost],[60,2,2]);
 });
 await check('desert cards: deployment, gathers, shields and end of turn', async page => {
  const run = (id, code, foe = 'mole') => page.evaluate(`(()=>{${setup(id).replace("['mole','turtle','hermit','mushroom']", "['"+foe+"','turtle','hermit','mushroom']")}
    const ally=g.teams.P.field[1], other=g.teams.A.field[1];
    const give=(x,colors)=>x.energy=[...colors].map(c=>({c,a:1}));
    const act=(sid,team='P')=>{
      g.turn=team==='P'?0:1;g.turnSerial++;g.preparedKey=null;
      const a=Megaleague.legalActions(g,team,0).find(a=>(sid==='gather'?a.type==='gather':a.skill===sid)&&(!a.target||a.target.slot===0));
      if(!a||!Megaleague.execute(g,team,0,a))throw Error('Unavailable '+sid);
      probe.timeCommitPendingTurnAdvance(g);
    };
    ${code}
  })()`);
  assert.deepEqual(await run('rakeph',`
    give(u,'RRRR');act('goldRush');
    give(other,'BBBB');
    const failed=probe.energy.gainEnergy(g,other,'W',1);
    t.statuses.slow=2;act('gather','A');
    return [failed,!!u.scheduledAction.guarded[t.uid],!!u.scheduledAction.guarded[other.uid]];`,'oasisCamel'),[false,true,false]);
  assert.deepEqual(await run('rakeph',`
    t.maxHp=t.hp=500; t.statuses.healSeal=4; t.skillSeals.shot=5;
    const cost=probe.energy.switchCost(t);
    probe.combat.clearStatuses(g,t,u);
    u.statuses.traitSeal=2;t.statuses.healSeal=1;
    probe.combat.clearStatuses(g,t,u);
    return [cost,t.hp,...[t,other,u,ally,g.teams.A.bench[0]].map(x=>[x.defenseMod,x.attackMod])];`),
    [1,500,[-30,-30],[-30,-30],[0,0],[0,0],[0,0]]);
  assert.deepEqual(await run('rakeph',`
    ally.statuses.healSeal=1;
    probe.combat.clearStatuses(g,ally,u);
    return [t,other,u,ally].map(x=>[x.defenseMod,x.attackMod]);`,'shuvi'),
    [[0,0],[-30,-30],[0,0],[0,0]]);
  assert.deepEqual(await run('rakeph',`
    give(u,'BWR');act('goldRoll');
    const armor=()=>u.hpProtectionBarriers.reduce((s,x)=>s+x.amount,0);
    const first=armor();
    u.barrierTurnEpoch++;probe.effects.decayHpProtectionBarriers(g,u);
    const start=armor();
    t.maxHp=t.hp=500;give(u,'WWW');act('goldRoll');
    return [first,start,armor(),t.hp,u.shield];`),[70,70,140,400,0]);
  assert.deepEqual(await run('rakeph',`
    t.hp=t.maxHp=other.hp=other.maxHp=500;u.hp=150;
    give(u,'WRBB');act('goldRush');act('gather','A');
    g.turn=0;g.turnSerial++;g.preparedKey=null;
    const a=Megaleague.legalActions(g,'P',0)[0];
    if(!Megaleague.execute(g,'P',0,a))throw Error('rush');
    return [a.type,t.hp,other.hp,u.hp,u.scheduledAction];`),['scheduled',415,340,150,null]);
  assert.deepEqual(await run('rakeph',`
    t.maxHp=t.hp=500;give(u,'RW');act('pharaohCurse');
    const seal=t.statuses.healSeal,cost=probe.energy.switchCost(t);
    for(let i=0;i<8;i++){give(t,'');act('gather','A')}
    const before=t.hp;give(t,'');act('gather','A');
    return [seal,cost,before,t.hp,t.statuses.healSeal||0,t.defenseMod,t.attackMod,other.defenseMod,other.attackMod];`),
    [9,1,500,500,0,-30,-30,-30,-30]);
  assert.deepEqual(await run('rakeph',`
    for(const x of [t,ally,other]) {
      x.timeRecallHistory=[76,65,50].map(hp=>({hp,statuses:{burn:2},skillSeals:{}}));
      x.hp=50;x.statuses={poison:3};x.shield=25;give(x,'RB');
    }
    const bench=g.teams.P.bench[0];bench.hp=11;
    u.hp=0;probe.combat.checkDeath(g,u,t);
    return [u.dead,bench.hp,...[t,ally,other].map(x=>[x.hp,x.shield,x.statuses,probe.energy.totalEnergy(x)])];`),[true,11,...Array(3).fill([76,25,{burn:2},2])]);
  assert.deepEqual(await run('tumbleweed',`
    const entry=t.maxHp-t.hp+other.maxHp-other.hp;
    give(u,'WW');act('rollAway');
    const retreat=g.teams.P.bench.includes(u);
    probe.execution.switchCharacter(g,'P',0,g.teams.P.bench.indexOf(u));
    return [u.maxHp,entry,retreat,t.maxHp-t.hp+other.maxHp-other.hp-entry,g.teams.P.switchUses||0];`), [110,20,true,80,0]);
  assert.deepEqual(await run('oasisCamel',`
    for(let i=0;i<3;i++)act('gather');
    const full=probe.energy.totalEnergy(u), black=u.energy.filter(e=>e.c==='B').length;
    u.hp=50;ally.hp=40;act('waterSupply');
    const rest=u.energy.map(e=>e.c);give(u,'WW');act('waterCannon');
    return [full,black,rest.length,rest.includes('B'),u.hp,ally.hp,t.maxHp-t.hp];`),[6,3,3,false,110,100,60]);
  assert.deepEqual(await run('oasisCamel',`
    u.statuses.slow=2;act('gather');
    const half=probe.energy.totalEnergy(u), black=u.energy.find(e=>e.c==='B')?.a;
    act('gather');const full=probe.energy.totalEnergy(u);
    u.statuses.traitSeal=2;act('gather');
    return [half,black,full,probe.energy.totalEnergy(u)];`),[1.5,1,3,4]);
  assert.deepEqual(await run('glassScorpion',`
    t.shield=90;t.defenseMod=10;give(u,'RR');act('glassSting');return [t.shield,t.maxHp-t.hp];`),[0,40]);
  assert.deepEqual(await run('glassScorpion',`
    give(u,'RR');act('glassSting');const first=[t.shield,t.hp];
    t.statuses.traitSeal=1;give(u,'RR');act('glassSting');return [...first,t.shield,t.hp];`,'cherryberry'),[40,70,0,20]);
  assert.deepEqual(await run('glassScorpion',`
    u.shield=30;ally.shield=40;g.teams.P.bench[0].shield=60;t.hp=t.maxHp=300;give(u,'RRW');
    const blocked=!Megaleague.legalActions(g,'P',0).some(a=>a.skill==='glassBurst');
    give(u,'WBR');act('glassBurst');
    return [blocked,u.shield,ally.shield,g.teams.P.bench[0].shield,t.hp];`),[true,0,0,60,160]);
  assert.deepEqual(await run('oasisCamel',`
    give(u,'WBRWBR');act('gather');
    return [probe.energy.totalEnergy(u),probe.card(u).maxEnergy];`),[6,6]);
  assert.deepEqual(await run('tumbleweed',`
    g.teams.P.bench=[];give(u,'WB');const hp=t.hp;act('rollAway');
    return [hp-t.hp,g.teams.P.field[0]===u];`),[60,true]);
  assert.deepEqual(await run('antlion',`
    t.hp=75;give(u,'WWBB');give(t,'R');act('shot','A');const first=t.hp;
    give(u,'');give(t,'R');act('shot','A');return [first,t.hp];`),[49,42]);
  assert.deepEqual(await run('antlion',`
    give(u,'BW');act('sandFlick');
    return [t.maxHp-t.hp,g.teams.A.bench.includes(t),t.statuses.burn||0,g.teams.A.switchUses||0];`),[50,true,0,0]);
  assert.deepEqual(await run('antlion',`
    g.teams.A.bench=[];give(u,'BW');act('sandFlick');return [t.maxHp-t.hp,t.statuses.burn];`),[50,2]);
  assert.deepEqual(await run('antlion',`
    t.hp=t.maxHp=300;for(const x of [u,ally,t,other,g.teams.A.bench[0]])give(x,'RWB');
    act('antlionQuake');return [t.hp,...[u,ally,t,other,g.teams.A.bench[0]].map(x=>probe.energy.totalEnergy(x))];`),[210,0,0,0,0,3]);
  assert.deepEqual(await run('antlion',`
    give(u,'RB');t.hp=100;act('gather','A');const safe=t.hp;
    give(t,'RRRW');act('shot','A');const hurt=t.hp;
    u.statuses.traitSeal=1;give(t,'RRRW');act('shot','A');
    return [safe,hurt,t.hp];`),[100,75,75]);
 });
 await check('Pyramid stage deck bans and desert plus upgrades', async page => {
  const result=await page.evaluate(()=>{
    const deck=probe.deck.LeagueFormatOwner, ban=['4☆','4.5☆'];
    const legal=['antlion','glassScorpion','oasisCamel','tumbleweed'];
    const bans=[deck.banned(legal,'antlion','P',ban),deck.banned(legal,'glassScorpion','P',ban),
      deck.banned(['rakeph'],null,'P',ban),deck.banned(['huve'],null,'P',ban),deck.banned(['rakeph'],'rakeph','A',ban)];
    const upgrades=[];
    for(const [id,grade] of Object.entries({tumbleweed:'3☆',oasisCamel:'3☆',glassScorpion:'3.5☆',antlion:'4☆',rakeph:'4.5☆'})){
      const g=Megaleague.newGame([id,'turtle','mole','hermit'],['mole','turtle','hermit','mushroom'],
        {mode:'ai',league:'mega',firstTeam:'P',seed:'plus',plusStar:{P:id}});
      const u=g.teams.P.field[0],base=probe.card(u);
      const view=probe.catalog.EffectiveCardPresentationOwner.resolve(base,u);
      if(view.rarity!==grade || deck.effectiveGrade(id,[id],id)!==grade)throw Error('Wrong plus grade '+id);
      if(id==='tumbleweed'){
        const team=[id,'turtle','mole','master'];
        if(!deck.completeValid(team,'regular',null,id)||deck.completeValid(team,'regular',null,null))throw Error('Tumbleweed+ regular');
      }
      upgrades.push([id,u.plusStar,view.skills.map(sk=>sk.cost),u.hp,u.maxHp,view.maxHP]);
    }
    return {bans,upgrades};
  });
  assert.deepEqual(result.bans,[true,false,true,true,false]);
  assert.deepEqual(result.upgrades,[
    ['tumbleweed',true,['**'],110,110,110],
    ['oasisCamel',false,['W*','B'],180,180,180],
    ['glassScorpion',true,['**','WB*'],120,120,120],
    ['antlion',true,['B*','RW'],240,240,240],
    ['rakeph',true,['***','****','**'],240,240,240]
  ]);
 });
 await check('Pyramid enemies mix lower grades with their aces',async page=>{
  const teams=STAGES.filter(s=>s.land==='pyramid').map(s=>[s.id,s.foes]);
  const grades=await page.evaluate(teams=>teams.map(([id,foes])=>[id,foes.map(f=>parseFloat(probe.catalog.CARDS.find(c=>c.id===f).grade))]),teams);
  assert.equal(grades.length,10);
  for(const [id,g] of grades){
    assert.ok(g.some(n=>n<=3),id+' has no low-grade enemy '+g);
    assert.ok(g.filter(n=>n>=4).length<=2,id+' has too many high-grade enemies '+g);
  }
 });
 await check('Tumbleweed+ absorbs actual deployment damage and Glass Scorpion+ breaks both shields',async page=>{
  const result=await page.evaluate(()=>{
    const start=id=>Megaleague.newGame([id,'turtle','mole','hermit'],['mole','turtle','hermit','mushroom'],
      {mode:'ai',league:'mega',variance:false,firstTeam:'P',seed:'desert',plusStar:{P:id}});
    const g=start('tumbleweed'),u=g.teams.P.field[0],foes=g.teams.A.field;
    const entry=foes.reduce((sum,t)=>sum+t.maxHp-t.hp,0);
    u.hp=10;
    for(const t of foes)t.shield=15;
    probe.execution.switchCharacter(g,'P',0,0);
    probe.execution.switchCharacter(g,'P',0,0);
    const recovered=u.hp-10;
    u.statuses.healSeal=2;
    probe.energy.initializeDeployment(g,u);
    const blocked=u.hp;
    const battle=start('glassScorpion'),scorpion=battle.teams.P.field[0];
    for(const t of battle.teams.A.field){t.hp=t.maxHp=200;t.shield=100}
    scorpion.energy=['B','R'].map(c=>({c,a:1}));
    const action=Megaleague.legalActions(battle,'P',0).find(a=>a.skill==='glassSting');
    if(!Megaleague.execute(battle,'P',0,action)) throw Error('glassSting');
    return [entry,recovered,blocked,action.targetShape,...battle.teams.A.field.map(t=>[t.shield,t.hp])];
  });
  assert.deepEqual(result,[40,15,25,'enemyField',[0,150],[0,160]]);
 });
 await check('Illusion replaces modifiers and Weller history without removing Time Protect',async page=>{
  const result=await page.evaluate(()=>{
    const g=Megaleague.newGame(['rakeph','paperCrane','mole','hermit'],['huve','timeora','turtle','mushroom'],
      {mode:'ai',league:'mega',variance:false,firstTeam:'P',seed:'illusion'});
    const [target,clock]=g.teams.A.field;
    const {combat,effects}=probe;
    const read=()=>[target.attackMod,target.defenseMod,effects.totalAttackDecrease(target),combat.combatStats(g,target).defense];
    effects.setAttack(g,target,-60);
    effects.setDefense(g,target,50);
    const fire=()=>{target.statuses.healSeal=1;combat.clearStatuses(g,target);return read()};
    const first=fire(),again=fire();
    clock.statuses.traitSeal=1;
    const noAura=read();
    effects.clearAttackDecreases(g,target);
    const reset=read();
    effects.setAttack(g,target,50);
    effects.setDefense(g,target,-30);
    return [first,again,noAura,reset,fire()];
  });
  assert.deepEqual(result,[[-30,-30,30,-10],[-30,-30,30,-10],[-30,-30,30,-30],[0,-30,0,-30],[-30,-30,30,-30]]);
 });
 await check('Rakeph+ breaks only healing seals on hit, including a guarded target',async page=>{
  const result=await page.evaluate(()=>{
    const run=(plus,immune=false)=>{
      const g=Megaleague.newGame(['rakeph','turtle','mole','hermit'],['mole','turtle','hermit','mushroom'],
        {mode:'ai',league:'mega',variance:false,firstTeam:'P',seed:'seal',plusStar:{P:plus?'rakeph':null}});
      const [u]=g.teams.P.field,[t,b]=g.teams.A.field;
      for(const x of [t,b])x.hp=x.maxHp=1000;
      const act=(skill,colors)=>{
        g.turn=0;g.turnSerial++;g.preparedKey=null;
        if(colors)u.energy=[...colors].map(c=>({c,a:1}));
        const a=Megaleague.legalActions(g,'P',0).find(a=>skill?a.skill===skill&&(!a.target||a.target.slot===0):a.type==='scheduled');
        if(!a||!Megaleague.execute(g,'P',0,a))throw Error('Missing '+skill);
        probe.timeCommitPendingTurnAdvance(g);
      };
      act('pharaohCurse','BR');
      const curse=[t.hp,t.statuses.healSeal,probe.energy.totalEnergy(u)];
      b.statuses.healSeal=3;t.statuses.slow=2;t.skillSeals.shot=2;
      act('goldRush','WWBR');
      probe.energy.gainEnergy(g,t,'W',1);
      if(immune)b.fireWingUntil=12345;
      act(null);
      return [curse,t.hp,t.statuses.healSeal||0,t.statuses.slow,t.skillSeals.shot,b.hp,b.statuses.healSeal||0,[t.defenseMod,t.attackMod],[b.defenseMod,b.attackMod]];
    };
    return [run(false),run(true),run(true,true)];
  });
  assert.deepEqual(result,[
    [[1000,9,0],915,9,2,2,840,3,[0,0],[0,0]],
    [[1000,9,0],915,0,2,2,840,0,[-30,-30],[-30,-30]],
    [[1000,9,0],915,0,2,2,1000,3,[-30,-30],[-30,-30]]
  ]);
 });
 await check('Pyramid boss saves up for Gold Rush instead of renewing an active curse',async page=>{
  const choices=await page.evaluate(()=>{
    const picks=[];
    for(const [energy,sealed] of [[2,false],[2,true],[3,true],[4,true]]){
      const g=Megaleague.newGame(['mole','turtle','hermit','mushroom'],['rakeph','oasisCamel','antlion','glassScorpion'],
        {mode:'ai',league:'mega',variance:false,difficulty:'hard',firstTeam:'A',seed:'rp',plusStar:{A:'rakeph'}});
      const u=g.teams.A.field[0];
      u.energy=Array.from({length:energy},()=>({c:'R',a:1}));
      u.hp=u.maxHp=360;
      for(const target of g.teams.P.field)target.hp=target.maxHp=240;
      if(sealed)g.teams.P.field[0].statuses.healSeal=7;
      Megaleague.prepareCurrentTurn(g);
      const a=Megaleague.chooseAI(probe.maskedStateFor(g,'A'),'A',0,true);
      picks.push(a.skill||a.type);
    }
    return picks;
  });
  assert.deepEqual(choices,['pharaohCurse','gather','gather','goldRush']);
 });
 await check('Toxious AI prepares Ground Zero with Unseal only when useful',async page=>{
  for(const [difficulty,quick] of [['normal',true],['normal',false],['hard',false]]){
    const result=await page.evaluate(({difficulty,quick})=>{
      const start=(overrides={})=>{
        const g=Megaleague.newGame(['mole','turtle','hermit','mushroom'],['toxious','wayli','boar','hermit'],
          {mode:'ai',variance:false,difficulty,firstTeam:'A',seed:'tx'});
        Object.assign(g.teams.A.field[0],overrides);
        Megaleague.prepareCurrentTurn(g);
        return g;
      };
      const pick=g=>Megaleague.chooseAI(probe.maskedStateFor(g,'A'),'A',0,quick);
      const g=start(),u=g.teams.A.field[0],first=pick(g);
      for(let i=0;i<g.order.length;i++){
        const [t,s]=g.order[g.turn];
        const action=i===0?first:Megaleague.legalActions(g,t,s).find(a=>a.type==='gather');
        if(!action||!Megaleague.execute(g,t,s,action))throw Error('Failed to play turn '+i);
        probe.timeCommitPendingTurnAdvance(g);
        Megaleague.prepareCurrentTurn(g);
      }
      const ready=pick(start({energy:[...'RRR'].map(c=>({c,a:1}))}));
      const unsafe=[{hp:20},{shield:0},{skillSeals:{groundZero:2}}].map(x=>pick(start(x)).skill);
      return [first.skill,u.energy.map(e=>e.c).join(''),pick(g).skill,ready.skill,unsafe.includes('unseal')];
    },{difficulty,quick});
    assert.deepEqual(result,['unseal','RRR','groundZero','groundZero',false],quick?'quick':difficulty);
  }
 });
 console.log(`${passed} new-card checks passed`);
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
