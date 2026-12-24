import { enterGame } from '../tests/helpers/enter.js';
import './serve.js';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + (process.env.PORT || 4173));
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
  await page.tap('#startBtn');
  await page.locator('#actionButtons button').first().waitFor();
  for (const [width,height] of [[360,740],[390,844],[844,390],[1280,820]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(250);
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    const button = await page.locator('#actionButtons button').first().boundingBox();
    assert.ok(button && button.y >= 0 && button.y + button.height <= height + 1);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS roster, filters, touch and battle controls');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exit(process.exitCode || 0);
}
