import { test, expect, chromium } from '@playwright/test';
import { tap } from '../helpers/player-path.js';
import { ownCards } from '../helpers/own-cards.js';

const app = process.env.CP32_CURRENT_APP_URL || 'http://127.0.0.1:4173/?relay=ws%3A%2F%2F127.0.0.1%3A8787%2Fonline';
const relay = new URL(app).searchParams.get('relay');
test.skip(!relay || !['localhost','127.0.0.1'].includes(new URL(relay).hostname), '로컬 릴레이에서만 실행');
const read = page => page.evaluate(() => {
  const g = window.Megaleague?.game;
  if (!g) return null;
  return { kind:g.bossRaid?.kind, turn:g.order[g.turn], serial:g.turnSerial, revision:g.networkRevision,
    depth:g.bossRaid?.cave?.depth, pending:g.pendingTraitChoices.map(q => q.serial),
    summons:g.teams.P.summons.map(u=>[u.card,u.energy.length]),queue:g.pendingSummonTurns?.length,
    units:['P','A'].flatMap(t=>g.teams[t].field.map(u=>u && [u.card,u.hp,u.energy.map(e=>[e.c,e.a])])) };
});
test('zombie co-op resumes both players, syncs rewards and doors, and orders guest summons before enemy turns', async () => {
  const browser = await chromium.launch(), errors = [], pages = [];
  try {
    for (let i = 0; i < 2; i++) {
      const page = await browser.newPage({viewport:{width:412,height:915},hasTouch:true,isMobile:true});
      pages.push(page);
      page.on('pageerror', e => errors.push(String(e)));
      await ownCards(page,['dragonfish','turtle','mole','boar']);
      await page.goto(app);
      await tap(page,'#zombieCaveBtn');
      await tap(page,'#raidMulti');
    }
    for (const page of pages) {
      await expect(page.locator('#bossDeckStatus')).toBeVisible();
      await page.evaluate(() => window.__redTimeoraBossRaid.runtimeSetLobbyDeck(['dragonfish','turtle'],true));
    }
    for (const page of pages) await page.waitForFunction(()=>window.Megaleague.game?.bossRaid?.online);
    const enabledButtons = '#actionButtons button:visible:enabled';
    const act = async () => {
      const actions = pages.map(p=>p.locator(enabledButtons).filter({hasText:'에너지 모으기'}));
      await expect.poll(async()=> (await Promise.all(actions.map(a=>a.count()))).reduce((a,b)=>a+b,0),{timeout:10000}).toBe(1);
      for(const a of actions) if(await a.count()) {await a.first().tap(); return;}
    };
    await act();
    await expect.poll(()=>read(pages[0]),{timeout:9000}).toMatchObject({kind:'zombie',serial:2});
    await act();
    for(const page of pages) await expect.poll(()=>read(page),{timeout:9000}).toMatchObject({serial:4});
    expect(await read(pages[0])).toEqual(await read(pages[1]));
    const [host,guest] = await pages[0].evaluate(()=>window.__redTimeoraBossRaid.localControlsCurrent()) ? pages : [pages[1],pages[0]];
    // 상태가 바뀌지 않은 채 앱을 다시 열어도 조작권을 되찾는다.
    const resume = p => p.evaluate(()=>{
      const raid=window.__redTimeoraBossRaid;
      raid.runtimePause('test-background');
      return raid.runtimeResume('test-foreground');
    });
    expect(await resume(host)).toBe(true);
    // 두 번째 라운드에는 좀비도 기술을 쓸 수 있다.
    await act();
    await expect.poll(()=>read(guest)).toMatchObject({serial:6});
    expect(await resume(guest)).toBe(true);
    await act();
    for (const p of pages) await expect.poll(()=>read(p)).toMatchObject({serial:8});
    // 남은 두 적을 한 번씩 공격해 보상과 문 선택까지 확인한다.
    await host.evaluate(()=>{
      const g=window.Megaleague.game;
      g.bossRaid.cave.zoneSize=g.bossRaid.cave.spawned;
      for(const z of g.teams.A.field) z.hp=1;
      for(const u of g.teams.P.field) u.energy=u.energy.slice(0,1);
      window.Megaleague.sendAuthoritativeOnlineState();
    });
    const hit = async p=>{
      await p.locator('#actionButtons button:visible').filter({hasText:'심해의토네이도'}).first().tap({timeout:6000});
      const target=p.locator('.battle-unit-card.targetable:visible').first();
      if (await target.count()) await target.tap({timeout:5000});
      const confirm=p.locator('#manualPaymentConfirm');
      if (await confirm.count()) await confirm.tap({timeout:3000});
    };
    await hit(host);
    await expect.poll(()=>read(guest),{timeout:5000}).toMatchObject({serial:10});
    await hit(guest);
    for(const p of pages) await expect(p.locator('#modal.open [data-boss-reward]').first()).toBeVisible({timeout:8000});
    const prior=await read(guest);
    await guest.locator('#modal.open [data-boss-reward]').first().tap();
    for(const p of pages) await expect(p.locator('.zc-portal:enabled')).toHaveCount(2,{timeout:5000});
    await host.locator('.zc-portal').first().tap({timeout:5000});
    for(const p of pages) await expect.poll(()=>read(p),{timeout:5000}).toMatchObject({depth:2,pending:[],revision:prior.revision+2});
    expect(await read(host)).toEqual(await read(guest));
    await act();
    await expect.poll(()=>read(guest)).toMatchObject({serial:14});
    // 게스트가 소환한 왕부리새는 다음 좀비 차례보다 먼저 게스트만 조작한다.
    await host.evaluate(()=>{
      const g=window.Megaleague.game, u=g.teams.P.field[1];
      u.card='jungles';
      u.name='정글즈';
      u.energy=[{c:'W',a:1},{c:'W',a:1}];
      window.Megaleague.sendAuthoritativeOnlineState();
    });
    await guest.locator(enabledButtons).filter({hasText:'왕부리새'}).first().tap({timeout:5000});
    await guest.locator('#modal.open').getByText('사용',{exact:true}).tap({timeout:5000});
    for (const p of pages) await expect.poll(()=>read(p),{timeout:6000}).toMatchObject({serial:15,queue:1});
    await expect(host.locator(enabledButtons)).toHaveCount(0);
    await guest.locator('#actionButtons button').filter({hasText:'모으기'}).first().tap({timeout:4000});
    for (const p of pages) await expect.poll(()=>read(p),{timeout:8000}).toMatchObject({serial:16,queue:0,summons:[['summonToucan',1]]});
    expect(await read(guest)).toEqual(await read(host));
    expect(errors).toEqual([]);
  } catch(e) {
    for (const p of pages) console.log(await read(p),await p.locator('body').innerText().then(s=>s.slice(-250)));
    console.log(errors);
    throw e;
  } finally {await browser.close();}
});
