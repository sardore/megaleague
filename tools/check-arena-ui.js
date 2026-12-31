import { enterGame } from '../tests/helpers/enter.js';
import './serve.js';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const home = 'http://127.0.0.1:' + (process.env.PORT || 4173);
  let page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(home);
  await enterGame(page);
  await page.tap('#leagueBtn');
  const tiles = page.locator('#deckCards .char-tile:visible');
  await tiles.first().waitFor();
  const count = await tiles.count();
  await page.tap('#findCard');
  await page.keyboard.insertText('거북');
  assert.match(await tiles.first().innerText(), /거북/);
  assert.ok(await tiles.count() < count);
  await page.fill('#findCard','');
  await page.selectOption('#filterGrade',{index:1});
  assert.ok(await tiles.count() > 0 && await tiles.count() < count);
  await page.selectOption('#filterGrade',{index:0});
  assert.equal(await tiles.count(),count);
  await page.tap('#randomDeck');
  await page.locator('#lineup button').first().tap();
  assert.equal(await page.locator('#lineup button').count(),3);
  await page.tap('#randomDeck');
  // 두 칸 싸움과 한 칸 싸움 모두, 어느 화면 크기에서든 행동 단추가 전부 보여야 한다
  const SIZES = [[360,643],[360,740],[390,844],[844,390],[915,412],[1024,768],[1280,600],[1280,820]];
  async function controlsFit(name) {
    await page.tap('#startBtn');
    await page.locator('#actionButtons button').first().waitFor();
    for (const [width,height] of SIZES) {
      await page.setViewportSize({width,height});
      const hidden = () => page.evaluate(() => [document.body.scrollWidth > innerWidth && 'page', ...[...document.querySelectorAll('#actionButtons button')].map(b => {
        const r = b.getBoundingClientRect();
        return (r.top < 0 || r.left < 0 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1) && b.textContent.trim();
      })].filter(Boolean));
      let out;
      for (let i = 0; i < 12; i++) {   // 행동창이 올라오는 연출이 끝날 때까지 기다린다
        await page.waitForTimeout(250);
        if (!(out = await hidden()).length) break;
      }
      if (out.length && process.env.SHOT) await page.screenshot({path:process.env.SHOT});
      assert.deepEqual(out, [], `${name} ${width}x${height}`);
    }
  }
  await controlsFit('mega');
  page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true});   // 새 저장소라 앞 싸움이 이어지지 않는다
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(home);
  await enterGame(page);
  await page.tap('#leagueBtn');
  await page.locator('#leagueChooser .duel').tap();
  await page.tap('#randomDeck');
  await controlsFit('duel');
  assert.deepEqual(errors,[]);
  console.log('PASS roster, filters, touch and battle controls');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exit(process.exitCode || 0);
}
