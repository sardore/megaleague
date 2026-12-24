/** 시작 화면이 떠 있으면 눌러 홈으로 들어간다. */
export async function enterGame(page) {
  const title = page.locator('#title');
  if (!(await title.count())) return;
  await page.locator('#title.ready').click({ timeout: 30000 }).catch(error => { if (!page.isClosed()) return title.count().then(n => { if (n) throw error; }); });
  await title.waitFor({ state: 'detached', timeout: 30000 });
}
