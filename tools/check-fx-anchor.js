import { enterGame } from '../tests/helpers/enter.js';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import http from 'node:http';
import assert from 'node:assert/strict';
/* 기술마다 이펙트가 대상(자기 기술은 자신)의 몸 위에 실제로 그려지는지, 움직인 캐릭터가 제자리로 돌아오는지 검사한다. */
const bundle=await build({entryPoints:['tests/helpers/weller-probe.js'],bundle:true,write:false,outdir:'probe',loader:{'.css':'empty'},format:'iife'});
const html=(await fs.readFile('index.html','utf8')).replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/,'<script src="/probe.js"></script>');
const server=http.createServer(async(req,res)=>{
  if(req.url==='/probe.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);return;}
  if(req.url==='/'){res.end(html);return;}
  try{res.end(await fs.readFile('.'+req.url.split('?')[0]));}catch{res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch();
const CASES=[['tube','wave'],['tube','tornadoSplash'],['mole','shot'],['turtle','brace'],['bkeno','eruption'],['jetski','jetskiBoost']];
try{
  const page=await browser.newPage({viewport:{width:900,height:700}});
  await page.goto(`http://127.0.0.1:${server.address().port}`);await page.waitForFunction(()=>window.wellerFixture);await enterGame(page);
  for(const [card,sk] of CASES){
    const r=await page.evaluate(async([card,sk])=>{
      const s=probe.card(card).skills.find(x=>x.id===sk);
      const g=Megaleague.newGame([card,'mole','turtle','hermit'],['mole','turtle','hermit','mushroom'],{mode:'ai',variance:false,seed:'v'});
      probe.battle.game=g;g.order=[['P',0],['A',0],['P',1],['A',1]];g.turn=0;
      document.querySelector('.screen.active')?.classList.remove('active');document.querySelector('#game').classList.add('active');probe.render();
      const self=s.target==='self',goal=self?g.teams.P.field[0]:g.teams.A.field[0];
      probe.combat.queueSkillVisual(g,g.teams.P.field[0],goal,s,s.effects);probe.playVisuals();
      const arena=document.querySelector('.arena').getBoundingClientRect(),box=document.querySelector(`.field-card[data-uid="${goal.uid}"] .unit-stage`).getBoundingClientRect(),t0=performance.now();
      let painted=0;
      await new Promise(done=>{const tick=()=>{const c=document.querySelector('.vfx-canvas');
        if(c){const d=c.width/c.clientWidth,x=c.getContext('2d').getImageData((box.left-arena.left+box.width/2-50)*d,(box.top-arena.top+box.height*.6-50)*d,100*d,100*d).data;let n=0;for(let i=3;i<x.length;i+=4)n+=x[i]>40;painted=Math.max(painted,n/(x.length/4));}
        performance.now()-t0<2600?setTimeout(tick,40):done();};tick();});
      return{painted,away:[...document.querySelectorAll('.unit-actor')].filter(n=>getComputedStyle(n).transform!=='none').length,label:document.querySelectorAll('.skill-title').length};},[card,sk]);
    assert.ok(r.painted>.03,`${card}/${sk} drew nothing on its target (${r.painted})`);
    assert.equal(r.away,0,`${card}/${sk} left a character out of place`);assert.equal(r.label,0,`${card}/${sk} left its title on screen`);
  }
  /* 그리기 예약이 취소되거나 이펙트 하나가 고장 나도 다음 기술은 그려져야 한다 */
  for(const how of ['lost frame','broken effect']){
    const lit=await page.evaluate(async how=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms)),{g}=wellerFixture(),cast=()=>{const s=probe.card('tube').skills.find(x=>x.id==='wave');probe.combat.queueSkillVisual(g,g.teams.P.field[0],g.teams.A.field[0],s,s.effects);probe.playVisuals();};
      probe.battle.game=g;probe.render();cast();await wait(250);
      const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
      if(how==='lost frame'){const next=requestAnimationFrame(()=>{});for(let i=Math.max(1,next-40);i<=next;i++)cancelAnimationFrame(i);}
      else{window.onerror=()=>true;proto.drawImage=()=>{throw Error('broken');};await wait(120);proto.drawImage=draw;}
      await wait(700);cast();let lit=0;
      for(let i=0;i<30;i++){await wait(40);const c=document.querySelector('.vfx-canvas'),x=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let j=3;j<x.length;j+=400)n+=x[j]>40;lit=Math.max(lit,n);}
      window.onerror=null;await wait(600);return lit;},how);
    assert.ok(lit>20,`effects stayed off after a ${how} (${lit})`);
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForSelector('#collapseLog[aria-expanded="false"]');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{
    const {g}=wellerFixture();
    probe.battle.game=g;
    probe.render();
    probe.battle.visualEvents=[{
      type:'skillFx',kind:'projectile',skillName:'물총세례',
      uid:g.teams.P.field[0].uid,targetUid:g.teams.A.field[0].uid
    }];
    probe.playVisuals();
  });
  await page.waitForSelector('.skill-title');
  /* 움직임 줄이기: 기술 이름만 뜨고 캐릭터는 제자리에 있다 */
  assert.equal(await page.evaluate(()=>document.querySelectorAll('.unit-actor').length>0&&[...document.querySelectorAll('.unit-actor')].every(n=>!n.getAnimations().length)),true);
  await page.waitForSelector('.skill-title',{state:'detached',timeout:4000});
  console.log('fx anchor, narrow viewport and reduced motion checks passed');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
