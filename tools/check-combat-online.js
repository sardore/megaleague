import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import http from 'node:http';
import assert from 'node:assert/strict';

const bundle = await build({ entryPoints: ['tests/helpers/combat-online-probe.js'], bundle: true,
  write: false, outdir: 'probe', loader: { '.css': 'empty' }, format: 'iife' });
const html = (await fs.readFile('index.html', 'utf8')).replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/, '<script src="/probe.js"></script>');
const server = http.createServer(async (req, res) => {
  if (req.url === '/probe.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(bundle.outputFiles[0].text); return; }
  if (req.url === '/') { res.end(html); return; }
  try { res.end(await fs.readFile('.' + req.url.split('?')[0])); } catch { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch();
const failures = [];
async function check(name, run) {
  const page = await browser.newPage();
  try {
    const pageFailure = new Promise((_, reject) => page.once('pageerror', reject));
    await Promise.race([(async () => {
      await page.goto(`http://127.0.0.1:${server.address().port}`);
      await page.waitForFunction(() => window.probe);
      await run(page);
    })(), pageFailure]);
    console.log(`PASS ${name}`);
  } catch (error) { failures.push(name); console.error(`FAIL ${name}: ${error.stack || error.message}`); if (process.env.MEGA_FAIL_FAST) throw error; }
  finally { await page.close(); }
}
try {
  await check('raid uses its own card, shared clock and battle presentation', async page => {
    const result = await page.evaluate(() => {
      const p=probe, g=p.systems.__redTimeoraBossRaid.createGame(['wayli','hermit','ruby','kingprawn']);
      p.battle.game=g; const boss=g.teams.A.field[0];
      p.render();
      return {id:p.card(boss).id, skills:p.card(boss).skills.map(s=>s.id),clock:p.timeClockMiniHTML(boss,g),tooltip:p.cardTooltipHTML(boss),errors:p.systems.__megaRecoveredErrors};
    });
    assert.equal(result.id,'red_timeora');
    assert.ok(result.skills.includes('bossTimeStrike'));
    assert.match(result.clock,/boss/);
    assert.match(result.tooltip,/공용|동기화/);
  });
  await check('raid hyperclock consumes one guard and emits a red clock effect', async page => {
    const result = await page.evaluate(() => {
      const p=probe,g=p.systems.__redTimeoraBossRaid.createGame(['wayli','hermit','ruby','kingprawn']);
      p.battle.game=g;p.battle.visualEvents=[];g.bossRaid.hyperGuard=1;
      const actor=g.teams.A.field[0],target=g.teams.P.field[0],skill=p.card(actor).skills.find(s=>s.id==='hyperClock');
      const hp=target.hp;
      p.effectApply(g,actor,target,{type:'hyperClock'},skill,{team:'A',slot:0,sim:false,action:{}});
      return {loss:hp-target.hp,guard:g.bossRaid.hyperGuard,event:p.battle.visualEvents.find(e=>e.type==='hyperClockFx')};
    });
    assert.equal(result.guard,0);assert.equal(result.loss,40);
    assert.equal(result.event.bossRed,true);assert.equal(result.event.team,'__bossRed');
  });
  await check('raid defeat grants one reward through the common death path', async page => {
    const result = await page.evaluate(() => {
      const p=probe,g=p.systems.__redTimeoraBossRaid.createGame(['wayli','hermit','ruby','kingprawn']);
      const boss=g.teams.A.field[0];boss.hp=0;
      p.combat.checkDeath(g,boss,g.teams.P.field[0]);
      p.combat.checkDeath(g,boss,g.teams.P.field[0]);
      return {dead:boss.dead,kills:g.bossRaid.kills,rewards:g.pendingTraitChoices.filter(c=>c.kind==='bossReward')};
    });
    assert.equal(result.dead,true);assert.equal(result.kills,1);
    assert.equal(result.rewards.length,1);assert.equal(result.rewards[0].options.length,3);
  });
  await check('combat uses the supplied battle, independent of the displayed battle', async page => {
    const result = await page.evaluate(() => {
      const p = window.probe, api = window.Megaleague;
      const make = () => api.newGame(['wayli','hermit','wayli','hermit'], ['timeora','hermit','wayli','hermit'], { variance: false, seed: 'stats' });
      const g = make(), w = g.teams.P.field[0], t = g.teams.A.field[0];
      t.timeHourDeg = 0; t.timeMinuteDeg = 90;
      w.attackMod = 40; t.defenseMod = 50;
      p.battle.game = g;
      const active = p.combat.damageRange(g, w, t, { amount: 30, crit: 0 }, { id: 'waterbarrage' });
      t.timeMinuteDeg = 0;
      const suppressed = p.combat.damageRange(g, w, t, { amount: 30, crit: 0 }, { id: 'waterbarrage' });
      const other = make(); other.teams.A.field[0].timeMinuteDeg = 90;
      p.battle.game = other;
      const isolated = p.combat.damageRange(g, w, t, { amount: 30, crit: 0 }, { id: 'waterbarrage' });
      return { active, suppressed, isolated };
    });
    assert.deepEqual(result.suppressed, result.isolated);
    assert.equal(result.active.mean, 30);
    assert.equal(result.suppressed.mean, 0);
  });
  await check('reliable snapshots retain skill visuals', async page => {
    const result = await page.evaluate(() => {
      const p = window.probe;
      p.battle.game = Megaleague.newGame(['wayli','hermit','wayli','hermit'], ['wayli','hermit','wayli','hermit'], {mode:'online'});
      Object.assign(p.deck.p2p, {role:'host', matchId:'probe', conn:{open:true,send:()=>false}});
      p.snapshots.sendAuthoritativeOnlineState([{type:'skillFx',uid:'u0',targetUid:'u4',skillName:'물총세례',kind:'water'}]);
      return p.deck.p2p.__reliableStatePacket;
    });
    assert.equal(result.visualBatches.length, 1);
    assert.equal(result.visualBatches[0].visuals.length, 1);
    assert.ok(result.visualPacketId);
  });
  await check('long multi-hit visual batches are not silently truncated', async page => {
    assert.equal(await page.evaluate(() => probe.cloneOnlineVisualEvents(Array.from({length:100}, (_,i)=>({type:'damage',amount:i}))).length), 100);
  });
  for (const kind of ['same-state', 'same-revision', 'input-preserved', 'new-state', 'terminal']) {
    await check(`remote skill renders exactly once: ${kind}`, async page => {
      const result = await page.evaluate(async kind => {
        const p = window.probe, sent = p.setupGuest(), g = p.battle.game;
        if (kind === 'input-preserved') {
          g.turn = g.order.findIndex(([team])=>team === 'A');
          p.battle.pendingSkill = {test:true,targets:[]};
          document.querySelector('#modal').classList.add('open');
        }
        if (kind === 'same-revision') { p.deck.p2p.lastAuthoritativeRevision = 7; g.networkRevision=7; }
        const incoming = JSON.parse(p.serializeOnlineGame());
        if (kind === 'input-preserved') incoming.networkRevision=7;
        if (kind === 'new-state') incoming.teams.P.field[0].hp -= 10;
        if (kind === 'terminal') incoming.winner = 'P';
        const msg = {type:'authoritativeState',mode:'PVP',matchId:'visual-test',revision:7,
          state:JSON.stringify(incoming),turn:g.turn,turnSerial:g.turnSerial,
          visualPacketId:'skill-1',visuals:[{type:'skillFx',uid:'u0',targetUid:'u4',kind:'projectile',skillName:'물총세례'}]};
        let count = 0;
        const observer = new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.classList?.contains('skill-title'))count++;});
        observer.observe(document.body,{childList:true,subtree:true});
        p.snapshots.applyAuthoritativeOnlineState(msg);
        await new Promise(resolve=>setTimeout(resolve,80));
        p.snapshots.applyAuthoritativeOnlineState(msg);
        await new Promise(resolve=>setTimeout(resolve,80));
        observer.disconnect();
        return {count,revision:p.battle.game.networkRevision,acks:sent.filter(m=>m.type === 'stateAck').map(m=>m.visualAckIds),pending:!!p.battle.pendingSkill};
      },kind);
      assert.equal(result.count,1);
      assert.ok(result.acks.every(ids=>ids.includes('skill-1')));
      if(kind === 'input-preserved')assert.equal(result.pending,true);
      assert.equal(result.revision,7);
    });
  }
  await check('peer coordinates are resolved in the receiving layout', async page => {
    const result = await page.evaluate(() => {
      const p = window.probe; p.setupGuest();
      const event = {type:'leafBlade',uid:'u0',targetUid:'u4',targetUids:['u4'],
        vfxAnchorSnapshot:{source:{x:-999,y:-999},targets:{u4:{x:-999,y:-999}}}};
      const resolved = p.coordinates.VfxCoordinateOwner.resolveEvent(event);
      return {x:resolved?.source?.x,targetX:resolved?.targets?.u4?.x};
    });
    assert.ok(result.x>0); assert.ok(result.targetX>0);
  });
  await check('guest clock presentation cannot advance authoritative turns', async page => {
    const result = await page.evaluate(() => {
      const p = window.probe; p.setupGuest();
      const g = p.battle.game, before = g.turnSerial;
      g.pendingClockTurnAdvance = {teamId:'P',slotIndex:0,actorEntityId:'u0',turnSerial:before};
      const advanced = p.timeCommitPendingTurnAdvance(g);
      return {advanced,before,after:g.turnSerial,pending:!!g.pendingClockTurnAdvance};
    });
    assert.equal(result.advanced,false); assert.equal(result.before,result.after); assert.equal(result.pending,true);
  });
  await check('clock barrier publishes effects before rendering without a second action revision', async page => {
    const result = await page.evaluate(() => {
      const p = window.probe, sent = p.setupGuest();
      p.deck.p2p.role='host'; p.deck.onlineSide='P';
      p.battle.game.pendingClockTurnAdvance={teamId:'P',slotIndex:0,actorEntityId:'u0'};
      const revision=p.commands.onlineAuthoritativeRevision;
      p.battle.visualEvents=[{type:'skillFx',uid:'u0',targetUid:'u4',kind:'projectile',skillName:'물총세례'}];
      p.afterAction();
      const packet=sent.find(m=>m.type==='authoritativeState');
      return {count:packet?.visualBatches?.flatMap(batch=>batch.visuals).length||0,revision:packet?.revision,before:revision,remaining:p.battle.visualEvents.length};
    });
    assert.equal(result.count,1); assert.equal(result.revision,result.before); assert.equal(result.remaining,0);
  });
  await check('공방무시: 물총세례는 방어 특성이 있는 상대에게도 30D 그대로, 맞을 때도 상대 공격 증감을 무시한다', async page => {
    const rows = await page.evaluate(() => ['turtle','snakeArmor','dragonfish'].map(id => {
      const p = window.probe, g = Megaleague.newGame(['wayli','mole','bee','tail'], [id,'mole','bee','tail'], {variance:false,seed:'ignore'});
      p.battle.game = g;
      const w = g.teams.P.field[0], t = g.teams.A.field[0];
      t.shield = 0; t.defenseMod = 20; t.attackMod = 50;
      const hit = (a, b) => { const hp = b.hp; p.combat.dealDamage(g, a, b, {amount:30,crit:0}, {id:'probe'}, true); return hp - b.hp; };
      const given = hit(w, t);
      return [id, given, hit(t, w)];
    }));
    // 뱀비늘갑옷의 '실드가 없으면 공격 +10'도 공격 수치라서 함께 무시된다.
    assert.deepEqual(rows, [['turtle', 30, 30], ['snakeArmor', 30, 30], ['dragonfish', 30, 30]]);
  });
  await check('방어는 카드 수치가 아니라 특성이다: 어느 카드든 특성이 멈추면 방어 특성도 똑같이 멈춘다', async page => {
    const result = await page.evaluate(() => {
      const p = window.probe, slots = Megaleague.CARDS.filter(c => 'baseDefense' in c || 'defense' in c).map(c => c.id);
      const rows = Megaleague.CARDS.filter(c => c.traitDefense).map(c => {
        const g = Megaleague.newGame(['mole','hermit','bee','tail'], [c.id,'hermit','bee','tail'], {variance:false,seed:'trait'});
        p.battle.game = g;
        const a = g.teams.P.field[0], t = g.teams.A.field[0], read = () => p.combat.effectiveDefense(a, t, {}, false, g);
        const on = read(); t.defenseMod = 5; const boosted = read(); t.statuses.traitSeal = 2;
        return [c.id, on, boosted, read(), 'baseDefense' in t || 'defense' in t];
      });
      return {slots, rows};
    });
    assert.deepEqual(result, {slots: [], rows: [['turtle',10,15,5,false],['dragonfish',-20,-15,5,false],['snakeArmor',10,15,5,false],['anchorCrab',10,15,5,false]]});
  });
  await check('크리티컬 확률도 특성이다: 별장어의 33%는 특성이 멈추면 0이 된다', async page => {
    const result = await page.evaluate(() => {
      const p = window.probe, g = Megaleague.newGame(['stareel','hermit','bee','tail'], ['mole','hermit','bee','tail'], {variance:false,seed:'crit'});
      p.battle.game = g;
      const u = g.teams.P.field[0], t = g.teams.A.field[0], effect = Megaleague.card(u).skills.find(s => s.id === 'whip').effects[0];
      const read = () => p.combat.criticalChanceOf(u, t, effect, g), on = read();
      u.statuses.traitSeal = 2;
      return [on, read(), Megaleague.CARDS.filter(c => 'crit' in c).length];
    });
    assert.deepEqual(result, [0.33, 0, 0]);
  });
  await check('shared stats: all cards, aura, suppression, caps, and prediction versus damage', async page => {
    const result = await page.evaluate(() => {
      const p = window.probe, api = window.Megaleague, errors = [];
      let count = 0;
      for(const c of api.CARDS) {
        const g = api.newGame(['wayli','hermit','wayli','hermit'], [c.id,'timeora','wayli','hermit'],{variance:false,seed:'matrix'});
        p.battle.game = g;
        const w = g.teams.P.field[0], t = g.teams.A.field[0], clock = g.teams.A.field[1];
        clock.timeHourDeg = 0; clock.timeMinuteDeg = 90;
        // 추가 피해 특성(먹구름 등)은 공방무시 대상이 아니므로 증감이 없을 때의 값과 비교한다.
        const plain = p.combat.rawDamage({amount:30},t,w,{id:'probe'},g);
        w.attackMod = 70; w.defenseMod = -30; t.attackMod = -40; t.defenseMod = 50;
        t.aromaDamagePenalty = true;
        if(p.combat.rawDamage({amount:30},w,t,{id:'probe'},g)!==30)errors.push(`${c.id}: attack ignore`);
        if(p.combat.effectiveDefense(w,t,{},false,g)!==0)errors.push(`${c.id}: defense ignore`);
        if(p.combat.rawDamage({amount:30},t,w,{id:'probe'},g)!==plain)errors.push(`${c.id}: reciprocal ignore`);
        count += 3;
      }
      const g = api.newGame(['hermit','wayli','hermit','wayli'],['hermit','timeora','hermit','wayli'],{variance:false,seed:'comparison'});
      p.battle.game = g;
      const a=g.teams.P.field[0],t=g.teams.A.field[0],clock=g.teams.A.field[1];
      clock.timeHourDeg=0;clock.timeMinuteDeg=90;
      a.attackMod=40;t.defenseMod=30;t.shield=0;t.hp=1000;t.maxHp=1000;
      const preview=p.combat.damageRange(g,a,t,{amount:100,crit:0},{id:'probe'}).mean;
      const before=t.hp;
      p.combat.dealDamage(g,a,t,{amount:100,crit:0},{id:'probe'},true);
      if(before-t.hp!==preview)errors.push(`preview ${preview}, actual ${before-t.hp}`);
      if(p.visibleDefense(t)!==50)errors.push(`display ${p.visibleDefense(t)}`);
      t.defenseMod=0;
      const auraDisplay=p.battle.CombatStatPresentationOwner.project(t).find(stat=>stat.key==='defense');
      if(auraDisplay?.value!==20||auraDisplay?.effectiveValue!==20)errors.push('continuous aura chip missing');
      t.defenseMod=30;
      if(p.combat.effectiveDefense(a,t,{defCap:5},false,g)!==5)errors.push('combined cap');
      if(p.combat.damageRange(g,a,t,{amount:100,crit:0,ignoreAttackMod:true},{id:'probe'}).mean!==50)errors.push('ignoreAttackMod prediction');
      return {errors,count};
    });
    assert.deepEqual(result.errors,[]);
    console.log(`  ${result.count} card/stat combinations checked`);
  });
  await check('all card damage predictions use the actual mitigation rules', async page => {
    const errors = await page.evaluate(() => {
      const p=window.probe,api=window.Megaleague,errors=[];
      for(const c of api.CARDS) {
        const g=api.newGame(['wayli','hermit','wayli','hermit'],[c.id,'hermit','wayli','hermit'],{variance:false,seed:'mitigation'});
        p.battle.game=g;
        const a=g.teams.P.field[0],t=g.teams.A.field[0];
        t.shield=0;t.hp=t.maxHp=10000;
        const preview=p.combat.damageRange(g,a,t,{amount:100,crit:0},{id:'probe'}).mean,before=t.hp;
        p.combat.dealDamage(g,a,t,{amount:100,crit:0},{id:'probe'},true);
        const actual=before-t.hp;
        if(Math.abs(preview-actual)>.50001)errors.push({card:c.id,preview,actual});
      }
      return errors;
    });
    assert.deepEqual(errors,[]);
  });
  await check('same-revision rejection resolves a pending guest command', async page => {
    const result=await page.evaluate(()=>{
      const p=window.probe;p.setupGuest();const g=p.battle.game;
      g.turn=g.order.findIndex(([team])=>team==='A');
      g.networkRevision=7;p.deck.p2p.lastAuthoritativeRevision=7;p.deck.p2p.connected=true;
      const [team,slot]=g.order[g.turn];
      window.Megaleague.execute(g,team,slot,{type:'gather'});
      const actionId=p.commands.OnlineActionAdmissionOwner.pendingActionId();
      p.snapshots.applyAuthoritativeOnlineState({type:'authoritativeState',mode:'PVP',matchId:'visual-test',
        revision:6,turn:g.turn,turnSerial:g.turnSerial-1,state:p.serializeOnlineGame()});
      const pendingAfterStale=p.commands.OnlineActionAdmissionOwner.hasPending();
      p.snapshots.applyAuthoritativeOnlineState({type:'authoritativeState',mode:'PVP',matchId:'visual-test',
        revision:7,turn:g.turn,turnSerial:g.turnSerial,state:p.serializeOnlineGame(),
        actionResolution:{actionId,status:'rejected',reason:'invalid-action'}});
      return {actionId,pendingAfterStale,pending:p.commands.OnlineActionAdmissionOwner.hasPending(),busy:p.battle.busy};
    });
    assert.ok(result.actionId);assert.equal(result.pendingAfterStale,true);assert.equal(result.pending,false);assert.equal(result.busy,false);
  });
  await check('the state packet leaves the host-only event history behind', async page => {
    const result = await page.evaluate(() => {
      const p = probe, sent = p.setupHost(), g = p.battle.game;
      for (let i = 0; i < 400; i++) g.eventLog.push({type:'DAMAGE',eventId:`e${i}`,amount:i,detail:'x'.repeat(200)});
      g.eventLog.push({type:'BATTLE_ENDED',eventId:'end'});
      p.snapshots.sendAuthoritativeOnlineState([]);
      const packet = sent.find(m => m.type === 'authoritativeState');
      return {types:JSON.parse(packet.state).eventLog.map(e=>e.type),size:packet.state.length,kept:g.eventLog.length};
    });
    assert.deepEqual(result.types, ['BATTLE_ENDED']);
    assert.ok(result.size < 20000, `${result.size}`);
    assert.ok(result.kept > 400);
  });
  await check('a repeated question is not answered again while the answer is on its way', async page => {
    const sent = await page.evaluate(() => {
      const p = probe, sent = p.setupHost(), g = p.battle.game;
      const states = () => sent.filter(m => m.type === 'authoritativeState').length, ask = () => p.commands.OnlineActionAdmissionOwner.receive({type:'syncProbe',protocol:p.commands.ONLINE_TURN_SYNC_VERSION,mode:'PVP',matchId:'visual-test',turnSerial:-1,revision:0});
      p.snapshots.sendAuthoritativeOnlineState([]);
      const first = states(); ask(); ask(); ask();
      const jammed = states();
      p.sessionRuntime.activeSession.transport.activeBinding.id = 'new line';   // 연결이 바뀌면 그 전 것은 잃었을 수 있다
      ask();
      return [first, jammed, states()];
    });
    assert.deepEqual(sent, [1, 1, 2]);
  });
  await check('a clock turn is not confirmed to the guest before it really passes', async page => {
    const result = await page.evaluate(async () => {
      const p = probe, sent = p.setupHost(['timeora','hermit','wayli','hermit']), g = p.battle.game, owner = p.commands.OnlineActionAdmissionOwner;
      const say = (type, more) => owner.receive({type,protocol:p.commands.ONLINE_TURN_SYNC_VERSION,mode:'PVP',matchId:'visual-test',actionId:'guest-action',...more});
      const confirmed = () => sent.some(m => m.type === 'authoritativeState' && (m.ackActionId === 'guest-action' || m.actionResolution?.actionId === 'guest-action'));
      g.turn = g.order.findIndex(([team, slot]) => team === 'A' && slot === 0);
      g.teams.A.field[0].energy = ['W','B','R','W'].map(c => ({c,a:1}));
      const before = g.turnSerial, until = Date.now() + 12000, skill = Megaleague.legalActions(g,'A',0).find(a => a.type === 'skill');
      say('actionRequest', {expectedTurnSerial:before,expectedTurn:g.turn,team:'A',slot:0,action:{...skill,actionId:'guest-action'}});
      const clock = !!g.pendingClockTurnAdvance;
      let early = false;
      while (g.turnSerial === before && Date.now() < until) { say('stateRequest'); early ||= confirmed(); await new Promise(r => setTimeout(r, 100)); }
      await new Promise(r => setTimeout(r, 100));
      return {clock,early,passed:g.turnSerial > before,confirmed:confirmed()};
    });
    assert.deepEqual(result, {clock:true,early:false,passed:true,confirmed:true});
  });
  await check('a reserved action that is refused still passes the turn', async page => {
    const result = await page.evaluate(async () => {
      const p = probe; p.setupHost(); const g = p.battle.game, before = g.turnSerial;
      const execute = p.commands.OnlineActionAdmissionOwner;
      g.teams.P.field[0].statuses.paralyze = 0;
      g.teams.P.field[0].speedDelayTurns = 1;
      const forced = Megaleague.legalActions(g,'P',0).map(a=>a.type);
      p.commands.OnlineActionAdmissionOwner = {...execute,execute:(...a)=>a[4]?.admissionSource==='host-automatic'?false:execute.execute(...a)};
      p.battle.onlineAutoCommandOwner = null; p.battle.busy = false;
      p.scheduleAI();
      const until = Date.now() + 5000;
      while (g.turnSerial === before && Date.now() < until) await new Promise(r=>setTimeout(r,50));
      return {forced,passed:g.turnSerial>before,owner:!!p.battle.onlineAutoCommandOwner,active:!!p.battle.onlineAutoCommandActive};
    });
    assert.ok(result.forced.length); assert.equal(result.passed, true); assert.equal(result.active, false);
  });
  await check('a turn nobody is going to advance is picked up again', async page => {
    const result = await page.evaluate(() => {
      const p = probe; p.setupHost(); const g = p.battle.game, now = Date.now(), seen = {};
      seen.fine = p.keepTurn(now) || p.keepTurn(now + 9000);
      p.battle.busy = true;   // 내 차례인데 잠긴 채 남은 버튼
      g.networkRevision = 90; p.keepTurn(now + 10000);
      seen.early = p.keepTurn(now + 12000); seen.buttons = p.keepTurn(now + 14000); seen.released = !p.battle.busy;
      g.pendingClockTurnAdvance = {teamId:'P',slotIndex:0,actorEntityId:'u0',turnSerial:g.turnSerial};
      g.networkRevision = 91; p.keepTurn(now + 20000);
      seen.clockEarly = p.keepTurn(now + 35000); const before = g.turnSerial;
      seen.clock = p.keepTurn(now + 41000); seen.advanced = g.turnSerial > before;
      return seen;
    });
    assert.deepEqual(result, {fine:null,early:null,buttons:'buttons',released:true,clockEarly:null,clock:'clock',advanced:true});
  });
  await check('boss and regular aura providers share the stat and ignore path', async page => {
    const result=await page.evaluate(()=>{
      const p=window.probe,g=window.Megaleague.newGame(['hermit','wayli','hermit','wayli'],['hermit','wayli','hermit','wayli']);
      p.battle.game=g;
      const source=g.teams.A.field[1],target=g.teams.A.field[0];
      source.bossRed=true;
      return {aura:p.combat.effectiveDefense(g.teams.P.field[0],target,{},false,g),
        ignored:p.combat.effectiveDefense(g.teams.P.field[1],target,{},false,g)};
    });
    assert.equal(result.aura,20);assert.equal(result.ignored,0);
  });
  await check('online lobby deck sanitizing keeps the whole comprehensive draft; the composition is judged only at the end', async page => {
    const r = await page.evaluate(() => {
      const p = window.probe, cards = p.catalog.CARDS, plain = g => cards.filter(c => c.grade === g && !c.formGroup && !c.tags?.includes('transdimensional-invader'));
      const eligible = [...p.catalog.PLUS_STAR_ELIGIBLE];
      const three = plain('3☆'), plus = three.find(c => eligible.includes(c.id)), base = three.find(c => !eligible.includes(c.id));
      const deck = [plain('2☆')[0].id, base.id, plain('3.5☆')[0].id, plus.id], choice = { cardId: plus.id, slotIndex: 3 };
      return { deck, sanitizedWithChoice: p.cloneAndSanitizeOnlineDeck(deck, 'comprehensive', '2335', choice, 'P'),
        sanitizedGuest: p.cloneAndSanitizeOnlineDeck(deck, 'comprehensive', '2335', choice, 'A'),
        withoutChoice: p.cloneAndSanitizeOnlineDeck(deck, 'comprehensive', '2335') };
    });
    assert.deepEqual(r.sanitizedWithChoice, r.deck, 'the plus-star card must not be dropped');
    assert.equal(r.withoutChoice.length, 4, 'comprehensive drafts are not trimmed per card; the composition check happens when the deck is complete');
  });
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
if (failures.length) process.exitCode = 1;
