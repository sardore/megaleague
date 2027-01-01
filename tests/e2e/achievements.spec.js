import { test, expect } from "@playwright/test";
import { enterGame } from "../helpers/enter.js";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

test("업적 분류, 달성 보상 수령, 재접속 후 유지", async ({ page }) => {
  await page.goto("http://127.0.0.1:4173/");
  await page.evaluate(() => {
    localStorage.setItem("megaleague.collection", JSON.stringify({
      owned: ["master", "turtle"], items: [], tickets: 5, shards: 0, misses: 0,
      claimed: [], shelved: ["master", "turtle"],
      quests: { day: "2027-01-01", progress: { maxHit: 310, zombieDepth: 10, zombieKills: 50 }, collected: [] }
    }));
  });
  await page.reload();
  await enterGame(page);
  await page.locator("#questBtn").click();
  await page.locator("#quests [data-group=life]").click();
  await page.locator("#quests [data-category=battle]").click();
  const hit = page.locator('[data-claim="life/hit300"]');
  await expect(hit).toBeEnabled();
  await expect(page.locator('[data-claim="life/hit500"]')).toHaveCount(0);
  await expect(page.locator('[data-claim="life/cave10"]')).toHaveCount(0);
  await hit.click();
  await expect(hit).toBeDisabled();
  await page.locator("#quests [data-category=cave]").click();
  await expect(page.locator('[data-claim="life/cave10"]')).toBeEnabled();
  await expect(page.locator('[data-claim="life/cave20"]')).toHaveCount(0);
  await expect(page.locator('[data-claim="life/cave30"]')).toHaveCount(0);
  await expect(page.locator('[data-claim="life/caveRun12"]')).toHaveCount(0);
  await page.locator('[data-claim="life/cave10"]').click();
  await page.reload();
  await enterGame(page);
  await page.locator("#questBtn").click();
  await page.locator("#quests [data-group=life]").click();
  await page.locator("#quests [data-category=battle]").click();
  await expect(page.locator('[data-claim="life/hit300"]')).toBeDisabled();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("megaleague.collection")));
  expect(saved.tickets).toBe(14);
  expect(saved.quests.collected).toContain("life/hit300");
  expect(saved.quests.collected).toContain("life/cave10");
});
