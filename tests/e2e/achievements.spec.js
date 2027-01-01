import { test, expect } from "@playwright/test";
import { enterGame } from "../helpers/enter.js";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

test("업적 그림과 순서, 달성 보상 수령, 재접속 후 유지", async ({ page }) => {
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
  // 분류 없이 한 목록이다. 받을 것이 위에 모이고, 그림은 겹치지 않는다
  await expect(page.locator("#quests [data-category]")).toHaveCount(0);
  const ready = await page.locator(".quest-line").evaluateAll(rows => rows.map(r => r.dataset.ready === "true"));
  expect(ready).toEqual([...ready].sort((a, b) => b - a));
  const art = await page.locator(".quest-icon[style]").evaluateAll(icons => icons.map(i => i.style.backgroundImage));
  expect(art.length).toBe(23);
  expect(new Set(art).size).toBe(art.length);
  const hit = page.locator('[data-claim="life/hit300"]');
  await expect(hit).toBeEnabled();
  await expect(page.locator('[data-claim="life/hit500"]')).toHaveCount(0);
  const order = () => page.locator(".quest-line").evaluateAll(rows => rows.map(r => r.dataset.quest));
  const before = await order();
  await hit.click();
  await expect(hit).toBeDisabled();
  expect(await order()).toEqual(before);   // 받아도 줄이 자리를 옮기지 않는다
  await expect(page.locator('[data-claim="life/cave10"]')).toBeEnabled();
  await expect(page.locator('[data-claim="life/cave20"]')).toHaveCount(0);
  await expect(page.locator('[data-claim="life/cave30"]')).toHaveCount(0);
  await expect(page.locator('[data-claim="life/caveRun12"]')).toHaveCount(0);
  await page.locator('[data-claim="life/cave10"]').click();
  await page.reload();
  await enterGame(page);
  await page.locator("#questBtn").click();
  await page.locator("#quests [data-group=life]").click();
  await expect(page.locator('[data-claim="life/hit300"]')).toBeDisabled();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("megaleague.collection")));
  expect(saved.tickets).toBe(14);
  expect(saved.quests.collected).toContain("life/hit300");
  expect(saved.quests.collected).toContain("life/cave10");
});
