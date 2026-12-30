import { test, expect, chromium } from '@playwright/test';
import { enterGame } from '../helpers/enter.js';
import { tap, openOnlineEntry, waitForLobby } from '../helpers/player-path.js';

// 자동 매칭의 규칙: 같은 리그끼리만 만나고, 기다리는 동안 줄에서 밀려나지 않고, 그만두면 바로 끝난다.
const APP = process.env.CP32_CURRENT_APP_URL || 'http://127.0.0.1:4173/?relay=ws%3A%2F%2F127.0.0.1%3A8787%2Fonline';
const RELAY = new URL(APP).searchParams.get('relay') || process.env.CP32_LOCAL_RELAY || 'ws://127.0.0.1:8787/online';
test.skip(/^wss:/.test(RELAY), '사람들이 실제로 쓰는 줄에는 대답 없는 상대를 세우지 않는다');
const state = page => page.evaluate(() => window.OnlineRuntime?.debug?.()?.state || 'IDLE');
const becomes = (page, value, timeout = 30000) => expect.poll(() => state(page), { timeout }).toBe(value);
const button = page => page.locator('#openAutoMatch');

async function players(count, run) {
  const browser = await chromium.launch(), pages = [];
  try {
    for (let i = 0; i < count; i++) {
      const context = await browser.newContext({ viewport: { width: 360, height: 643 }, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      page.errors = [];
      page.closes = 0;
      page.on('pageerror', error => page.errors.push(String(error)));
      page.on('websocket', socket => socket.on('close', () => page.closes++));
      await page.goto(APP, { waitUntil: 'domcontentloaded' });
      await enterGame(page);
      pages.push(page);
    }
    await run(...pages);
    for (const page of pages) expect(page.errors).toEqual([]);
  } finally { await browser.close(); }
}
async function search(page, league) {
  await openOnlineEntry(page);
  if (league) await tap(page, `.onlineLeagueTab[data-league="${league}"]`);
  await tap(page, '#openAutoMatch');
}
/** 줄에는 섰지만 짝이 되어도 대답하지 않는(또는 취소해 버리는) 상대 */
async function stranger(onOffer = () => {}) {
  const socket = new WebSocket(RELAY), id = `p-stranger-${Date.now().toString(36)}-0000`;
  const send = packet => socket.send(JSON.stringify({ protocol: 'cp32-online-relay-v1', playerId: id, ...packet }));
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = event => { const packet = JSON.parse(event.data); if (packet.type === 'match.offer') onOffer(send, packet); };
  send({ type: 'relay.hello' });
  send({ type: 'match.enqueue', mode: 'PVP', queueEntryId: `queue-${id}` });
  return socket;
}

test('players of different leagues never meet, and each still meets their own league', () => players(4, async (mega, mixed, mixed2, mega2) => {
  test.setTimeout(120000);
  await search(mega, 'mega');
  await search(mixed, 'comprehensive');
  await Promise.all([becomes(mega, 'MATCHMAKING'), becomes(mixed, 'MATCHMAKING')]); // 연결되는 짧은 동안은 아직 줄에 서기 전이다
  for (let i = 0; i < 20; i++) {
    expect(await state(mega)).toBe('MATCHMAKING');
    expect(await state(mixed)).toBe('MATCHMAKING');
    await mega.waitForTimeout(250);
  }
  await search(mixed2, 'comprehensive');
  await Promise.all([waitForLobby(mixed), waitForLobby(mixed2)]);
  expect(await state(mega)).toBe('MATCHMAKING');
  await search(mega2, 'mega');
  await Promise.all([waitForLobby(mega), waitForLobby(mega2)]);
  for (const [page, name] of [[mega, '메가리그'], [mega2, '메가리그'], [mixed, '종합리그'], [mixed2, '종합리그']]) await expect(page.locator('#modalContent h2 + p')).toContainText(name);
}));

test('a waiting player keeps their place for longer than the relay idle limit', () => players(1, async page => {
  test.setTimeout(90000);
  await search(page);
  await becomes(page, 'MATCHMAKING');
  await page.waitForTimeout(50000);
  expect(await state(page)).toBe('MATCHMAKING');
  expect(page.closes).toBe(0);
}));

test('an opponent who cancels or never answers does not end the search', () => players(1, async page => {
  test.setTimeout(90000);
  const quitter = await stranger((send) => send({ type: 'match.cancel' }));
  await search(page);
  await becomes(page, 'MATCHMAKING');
  await page.waitForTimeout(1500);
  expect(await state(page)).toBe('MATCHMAKING');
  quitter.close();
  const silent = await stranger();
  await becomes(page, 'HANDSHAKING', 15000);
  await becomes(page, 'MATCHMAKING', 15000);
  for (let i = 0; i < 20; i++) {
    expect(await state(page)).toBe('MATCHMAKING');
    await page.waitForTimeout(500);
  }
  silent.close();
}));

test('a phone that changes networks while waiting is still found', () => players(2, async (moving, other) => {
  test.setTimeout(120000);
  let lost = false;
  // 끊긴 연결: 양쪽 모두 닫혔다는 소식을 받지 못하고 말만 사라진다
  await moving.routeWebSocket(/\/online$/, socket => {
    const server = socket.connectToServer(), first = !lost;
    socket.onMessage(message => { if (!(first && lost)) server.send(message); });
    server.onMessage(message => { if (!(first && lost)) socket.send(message); });
    if (first) socket.onClose(() => {});
  });
  await moving.reload({ waitUntil: 'domcontentloaded' });
  await enterGame(moving);
  await search(moving);
  await becomes(moving, 'MATCHMAKING');
  lost = true;
  await becomes(moving, 'RECONNECTING', 20000);
  await becomes(moving, 'MATCHMAKING');
  await search(other);
  await Promise.all([moving, other].map(page => page.locator('#onlineRoomDeck').waitFor({ timeout: 40000 })));
}));

test('cancel, closing the window, another league and the room screen all end the search', () => players(1, async page => {
  test.setTimeout(90000);
  const waiting = async () => { await expect(button(page)).toHaveClass(/searching/); await becomes(page, 'MATCHMAKING'); await page.waitForTimeout(600); };
  await search(page); await waiting();
  await tap(page, '#openAutoMatch');
  await becomes(page, 'IDLE');
  await expect(button(page)).not.toHaveClass(/searching/);
  await page.waitForTimeout(600);
  await tap(page, '#openAutoMatch'); await waiting();
  await tap(page, '.onlineLeagueTab[data-league="two"]');
  await becomes(page, 'IDLE');
  await expect(button(page)).toHaveText('2☆ 컵 자동 매칭');
  await tap(page, '#openAutoMatch'); await waiting();
  await tap(page, '#openRoomCode');
  await becomes(page, 'IDLE');
  await tap(page, '#p2pHost');
  await becomes(page, 'HOSTING');
  await tap(page, '#closeModal');
  await becomes(page, 'IDLE');
  await search(page); await waiting();
  await tap(page, '#closeModal');
  await becomes(page, 'IDLE');
}));

test('a player left alone in the lobby is told and can search again', () => players(2, async (stays, leaves) => {
  test.setTimeout(90000);
  await Promise.all([search(stays), search(leaves)]);
  await Promise.all([waitForLobby(stays), waitForLobby(leaves)]);
  await tap(leaves, '#closeModal');
  await expect(stays.locator('#roomReadyState')).toHaveText('상대가 나갔습니다');
  await expect(stays.locator('#onlineRoomStart')).toHaveText('다시 매칭');
  await tap(stays, '#onlineRoomStart');
  await becomes(stays, 'MATCHMAKING');
  await search(leaves);
  await Promise.all([waitForLobby(stays), waitForLobby(leaves)]);
}));

test('leaving a raid lobby always returns to a usable home', () => players(2, async (a, b) => {
  test.setTimeout(90000);
  for (const page of [a, b]) { await tap(page, '#bossRaidBtn'); await tap(page, '#raidMulti'); }
  await Promise.all([a, b].map(page => page.locator('#bossDeckStatus').waitFor({ timeout: 30000 })));
  await tap(a, '#bossDeckBack');
  await expect(b.locator('#bossDeckStatus')).toHaveText('동료가 나갔습니다');
  await a.locator('#raidMulti').waitFor();
  for (const page of [a, b]) {
    await tap(page, '#closeModal');
    await page.waitForTimeout(1500);
    await expect(page.locator('#modal')).not.toHaveClass(/open/);
    await expect(page.locator('#home')).toBeVisible();
    await expect(page.locator('#tabs')).toBeVisible();
    await becomes(page, 'IDLE');
  }
}));
