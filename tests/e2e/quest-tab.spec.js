import { test, expect } from '@playwright/test';
import { enterGame } from '../helpers/enter.js';

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });

test('퀘스트 탭 이동과 개별·일괄 수령 후 재접속', async ({ page }) => {
  await page.goto(process.env.CP32_CURRENT_APP_URL || 'http://127.0.0.1:4173/');
  await page.evaluate(() => {
    const clear = Array.from({length: 10}, (_, i) => '1-' + (i + 1));
    localStorage.setItem('megaleague.road', JSON.stringify({clear, stood: 10}));
  });
  await page.reload();
  await enterGame(page);
  const tab = page.locator('#questBtn'), wallet = page.locator('#ticketCount');
  const start = Number(await wallet.textContent());
  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#quests.screen.active')).toBeVisible();
  await page.locator('#quests [data-group=life]').click();
  await page.locator('[data-claim="life/1-3"]').click();
  await expect(page.locator('.chest-star').first()).toBeAttached();
  await expect(wallet).toHaveText(String(start + 2));
  const all = page.locator('#quests [data-claim=all]');
  await all.click();
  await expect(page.locator('.chest-star').first()).toBeAttached();
  await expect(wallet).toHaveText(String(start + 6));
  await page.locator('#tabs [data-nav=home]').click();
  await expect(page.locator('#home')).toBeVisible();
  await page.reload();
  await enterGame(page);
  await tab.click();
  await expect(all).toBeDisabled();
  await expect(wallet).toHaveText(String(start + 6));
});
