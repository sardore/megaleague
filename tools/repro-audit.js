import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import http from 'node:http';
import assert from 'node:assert/strict';
const bundle=await build({entryPoints:['tests/helpers/weller-probe.js'],bundle:true,write:false,outdir:'probe',loader:{'.css':'empty'},format:'iife'});
const html=(await fs.readFile('index.html','utf8')).replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/,'<script src="/probe.js"></script>');
const server=http.createServer(async(req,res)=>{
  if(req.url==='/probe.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);return;}
  if(req.url==='/'){res.end(html);return;}
  try{res.end(await fs.readFile('.'+req.url.split('?')[0]));}catch{res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}`);await page.waitForFunction(()=>window.Megaleague&&window.wellerFixture);
const r=await page.evaluate(()=>{const M=Megaleague,out={};
 const mk=(p,a,seed='r')=>{const g=M.newGame(p,a,{mode:'ai',variance:false,seed});g.order=[['P',0],['A',0],['P',1],['A',1]];g.turn=0;g.turnSerial=0;g.preparedKey=null;for(const t of ['P','A'])for(const u of [...g.teams[t].field,...g.teams[t].bench])if(u)u.speedDelayTurns=0;return g;};
 const zero=t=>{t.defense=0;t.baseDefense=0;t.defenseMod=0;};
 // 1 도끼질: HP85 + HP보호막85, 110D
 {const g=mk(['axshrimp','mole','turtle','boar'],['boar','turtle','mole','hermit']);const u=g.teams.P.field[0],t=g.teams.A.field[0];zero(t);t.shield=0;t.hp=85;t.hpProtectionBarriers=[{amount:85,decayPerTurn:0}];u.energy=[{c:'R',a:3}];
  const ok=M.execute(g,'P',0,{type:'skill',skill:'axeChop',target:{team:'A',slot:0,uid:t.uid}});out.axeBarrier={ok,hp:t.hp,barrier:(t.hpProtectionBarriers||[]).reduce((n,b)=>n+b.amount,0),dead:t.dead};}
 // 1b 도끼질: HP60 + 실드60
 {const g=mk(['axshrimp','mole','turtle','boar'],['boar','turtle','mole','hermit']);const u=g.teams.P.field[0],t=g.teams.A.field[0];zero(t);t.shield=60;t.hp=60;u.energy=[{c:'R',a:3}];
  const ok=M.execute(g,'P',0,{type:'skill',skill:'axeChop',target:{team:'A',slot:0,uid:t.uid}});out.axeShield={ok,hp:t.hp,shield:t.shield,dead:t.dead};}
 // 1c 도끼질: 실브래 대신피해(실드 있음) 대상 HP 60
 {const g=mk(['axshrimp','mole','turtle','boar'],['boar','silvrae','mole','hermit']);const u=g.teams.P.field[0],t=g.teams.A.field[0],s=g.teams.A.field[1];zero(t);t.shield=0;t.hp=60;s.shield=200;u.energy=[{c:'R',a:3}];
  const ok=M.execute(g,'P',0,{type:'skill',skill:'axeChop',target:{team:'A',slot:0,uid:t.uid}});out.axeSilvrae={ok,hp:t.hp,dead:t.dead,silShield:s.shield,fieldIsSilvrae:s.card};}
 // 2 실브래 통계
 {const g=mk(['mole','turtle','boar','hermit'],['boar','silvrae','mole','hermit']);const u=g.teams.P.field[0],t=g.teams.A.field[0],s=g.teams.A.field[1];zero(t);t.shield=0;t.hp=500;t.maxHp=500;s.shield=200;u.energy=[{c:'R',a:3}];
  M.execute(g,'P',0,{type:'skill',skill:'pierce',target:{team:'A',slot:0,uid:t.uid}});out.silStats={tLost:500-t.hp,tTaken:t.damageTaken,silTaken:s.damageTaken,silShieldLost:200-s.shield,dealt:u.damageDealt};}
 // 3 오버킬 통계
 {const g=mk(['boar','turtle','mole','hermit'],['mole','turtle','boar','hermit']);const u=g.teams.P.field[0],t=g.teams.A.field[0];zero(t);t.shield=0;t.hp=10;u.energy=[{c:'B',a:3}];
  M.execute(g,'P',0,{type:'skill',skill:'quake',target:{team:'A',slot:0,uid:t.uid}});out.overkill={taken:t.damageTaken,dealt:u.damageDealt};}
 // 4 HP 보호막 피해 통계
 {const g=mk(['mole','turtle','boar','hermit'],['boar','turtle','mole','hermit']);const u=g.teams.P.field[0],t=g.teams.A.field[0];zero(t);t.shield=0;t.hp=100;t.hpProtectionBarriers=[{amount:50,decayPerTurn:0}];u.energy=[{c:'R',a:3}];
  M.execute(g,'P',0,{type:'skill',skill:'pierce',target:{team:'A',slot:0,uid:t.uid}});out.barrier={hp:t.hp,barrier:(t.hpProtectionBarriers||[]).reduce((n,b)=>n+b.amount,0),taken:t.damageTaken,dealt:u.damageDealt};}
 // 5 교체 비용 위조 / 후열 대상
 {const g=mk(['mole','turtle','boar','hermit'],['boar','turtle','mole','hermit']);const u=g.teams.P.field[0];u.energy=[];u.statuses={burn:2};const before=g.teams.P.switchUses||0;
  const ok=M.execute(g,'P',0,{type:'switch',bench:0,switchPaymentPlan:{R:0,W:0,B:0}});out.switchForge={ok,cost:'needs '+(1+2)};}
 {const g=mk(['mole','turtle','boar','hermit'],['boar','turtle','mole','hermit']);const u=g.teams.P.field[0];u.energy=[{c:'R',a:3}];const bench=g.teams.A.bench[0];
  const ok=M.execute(g,'P',0,{type:'skill',skill:'pierce',target:{team:'A',slot:0,uid:bench.uid},targetUids:[bench.uid]});out.benchTarget={ok,benchHp:bench.hp,benchMax:bench.maxHp,fieldHp:g.teams.A.field[0].hp};}
 {const g=mk(['sweetna','turtle','boar','hermit'],['boar','turtle','mole','hermit']);const u=g.teams.P.field[0];u.energy=[{c:'R',a:3},{c:'W',a:2}];const bench=g.teams.A.bench[0];
  const ok=M.execute(g,'P',0,{type:'skill',skill:'sugarswamp',target:{team:'A',slot:0},targetUids:[bench.uid]});out.benchTargetSeq={ok,benchHp:bench.hp,benchMax:bench.maxHp};}
 // 6 불법 행동: 코스트 없는 기술 / 남의 슬롯
 {const g=mk(['mole','turtle','boar','hermit'],['boar','turtle','mole','hermit']);const u=g.teams.P.field[0];u.energy=[];
  const ok=M.execute(g,'P',0,{type:'skill',skill:'pierce',target:{team:'A',slot:0},costOverride:''});out.costOverrideForge={ok,targetHp:g.teams.A.field[0].hp};}
 // 처치 전용 공격은 확률·실제 판정·반사·보호막·통계까지 함께 확인한다.
 const {combat,energy}=probe;
 const battle=(attacker,defender,ally='mole')=>{
   const g=mk([attacker,'turtle','boar','hermit'],[defender,ally,'turtle','boar']);
   const u=g.teams.P.field[0], t=g.teams.A.field[0];
   zero(t); t.shield=0;
   return {g,u,t};
 };
 out.lethal=[];
 for(const hp of [55,56]){
   const {g,u,t}=battle('axshrimp','hermit','silvrae');
   const guard=g.teams.A.field[1], shield=100, old=u.hp;guard.shield=shield;
   t.hp=hp;
   const effect={amount:110,crit:0,failUnlessDefeat:true};
   const sk={id:'axeChop',name:'도끼질'};
   const prediction=combat.damageRange(g,u,t,effect,sk).defeatChance;
   const dealt=combat.dealDamage(g,u,t,effect,sk);
   out.lethal.push({prediction,dead:t.dead,hp:t.hp,redirect:shield-guard.shield,reflect:old-u.hp,dealt});
 }
 {
   const {g,u,t}=battle('axshrimp','weller');
   t.hp=10;
   combat.dealDamage(g,u,t,{amount:110,failUnlessDefeat:true},{id:'axeChop',name:'도끼질'});
   out.grave={hp:t.hp,used:!!t.graveUpConsumed};
 }
 {
   const {g,u,t}=battle('mole','boar');
   t.hp=100;t.hpProtectionBarriers=[{amount:30},{amount:40}];
   combat.applyResolvedDamagePacket(g,u,t,50);
   out.layers=[t.hp,t.hpProtectionBarriers.map(x=>x.amount),u.damageDealt,t.damageTaken];
 }
 out.crit=[0,-10].map(attackMod=>{
   const {g,u,t}=battle('stareel','boar');u.attackMod=attackMod;t.hp=200;
   return combat.dealDamage(g,u,t,{amount:70,forceCritical:true},{id:'whip',name:'전기채찍'});
 });
 {
   const {g,u,t}=battle('yggdrasil','hermit','flappis'), old=u.hp;
   combat.dealProportionalDamage(g,u,t,'cur',.33,{id:'lifeBurst',name:'라이프버스트'});
   out.reactions=[old-u.hp,energy.totalEnergy(g.teams.A.field[1])];
 }
 {
   const {g,u,t}=battle('mole','boar');
   u.energy=[{c:'R',a:2}];M.prepareCurrentTurn(g);
   const legal=M.legalActions(g,'P',0).find(a=>a.skill==='pierce');
   out.forged=[{costOverride:''},{copySkill:'whip',copyCard:'stareel'},{target:{...legal.target,uid:g.teams.A.bench[0].uid}},{targetUids:[g.teams.A.bench[0].uid]}].map(x=>!!probe.actions.admitLegalAction(g,'P',0,{...legal,...x}));
   out.payment=M.execute(g,'P',0,{...legal,paymentPlan:{R:2,W:0,B:0}})&&energy.totalEnergy(u);
 }
 {
   const {g,u}=battle('abigate','mole');
   const ally=g.teams.P.field[1];
   u.energy=[{c:'R',a:1},{c:'B',a:1}];ally.energy=[{c:'W',a:1}];M.prepareCurrentTurn(g);
   const a=M.legalActions(g,'P',0).find(x=>x.skill==='abyssVortex'&&x.vortexTargets.includes(u.uid)&&x.vortexTargets.includes(ally.uid));
   const cast=index=>M.execute(g,'P',0,{...a,paymentPlan:{R:0,W:0,B:1},vortexSwaps:[[{uid:u.uid,index},{uid:ally.uid,index:0}]]});
   out.vortex=[cast(1),energy.totalEnergy(u),cast(0),u.energy[0]?.c,ally.energy[0]?.c];
 }
 return out;});
await browser.close();server.close();
console.log(JSON.stringify(r,null,1));
assert.deepEqual(errors,[]);
for(const key of ['switchForge','benchTarget','benchTargetSeq','costOverrideForge'])assert.equal(r[key].ok,false,key);
assert.deepEqual(r.axeBarrier,{ok:true,hp:85,barrier:85,dead:false});
assert.deepEqual(r.axeShield,{ok:true,hp:60,shield:60,dead:false});
assert.equal(r.axeSilvrae.dead,true);
assert.equal(r.silStats.dealt,r.silStats.tTaken+r.silStats.silTaken);
assert.deepEqual(r.overkill,{taken:10,dealt:10});
assert.deepEqual(r.barrier,{hp:80,barrier:0,taken:70,dealt:70});
assert.deepEqual(r.layers,[100,[20],50,50]);
assert.deepEqual(r.lethal,[
 {prediction:1,dead:true,hp:0,redirect:55,reflect:30,dealt:110},
 {prediction:0,dead:false,hp:56,redirect:0,reflect:0,dealt:0}
]);
assert.deepEqual(r.grave,{hp:10,used:false});
assert.deepEqual(r.crit,[105,105]);
assert.deepEqual(r.reactions,[30,.5]);
assert.deepEqual(r.forged,[false,false,false,false]);
assert.equal(r.payment,0);
assert.deepEqual(r.vortex,[false,2,true,'W','R']);
