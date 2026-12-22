// 특성으로 적힌 효과가 특성봉인 때 함께 멈추는지, 비용 규칙과 시계 연출 중 행동 제한이 지켜지는지 확인한다.
// 사용: node tools/check-trait-rules.js
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import http from 'node:http';
const bundle = await build({ entryPoints: ['tests/helpers/combat-online-probe.js'], bundle: true, write: false, outdir: 'probe', loader: { '.css': 'empty' }, format: 'iife' });
const html = (await fs.readFile('index.html', 'utf8')).replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/, '<script src="/probe.js"></script>');
const server = http.createServer(async (req, res) => {
  if (req.url === '/probe.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(bundle.outputFiles[0].text); return; }
  if (req.url === '/') { res.end(html); return; }
  try { res.end(await fs.readFile('.' + req.url.split('?')[0])); } catch { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
let failed = 0;
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.probe && window.Megaleague);
  const rows = await page.evaluate(() => {
    const rows = [], is = (name, actual, expected) => rows.push([name, JSON.stringify(actual), JSON.stringify(expected)]);
    const E = text => [...text].map(c => ({ c, a: 1 }));
    const start = (mine, foe = 'boar', ally = 'turtle') => {
      const g = Megaleague.newGame([mine, ally, 'mole', 'bee'], [foe, 'mushroom', 'mole', 'bee'], { mode: 'ai', variance: false, seed: `trait-${mine}` });
      g.order = [['P', 0], ['A', 0], ['P', 1], ['A', 1]]; g.turn = 0;
      probe.battle.game = g;
      Megaleague.prepareCurrentTurn(g);
      const u = g.teams.P.field[0], e = g.teams.A.field[0];
      u.speedDelayTurns = 0; e.hp = e.maxHp = 600;
      return { g, u, e };
    };
    const skills = (g, id) => Megaleague.legalActions(g, 'P', 0).filter(a => a.type === 'skill' && (!id || a.skill === id));
    const hit = (card, skill, energy, sealed, prepare) => {
      const { g, u, e } = start(card);
      u.energy = E(energy); prepare?.(u, e, g);
      if (sealed) u.statuses.traitSeal = 3;
      const action = skills(g, skill).find(a => a.target?.team === 'A' && a.target.slot === 0);
      if (!Megaleague.execute(g, 'P', 0, action, { sim: false })) return '사용 실패';
      return 600 - e.hp;
    };
    for (const [card, skill, energy, base, bonus, prepare] of [
      ['fang', 'bite', 'R', 45, 10], ['snail', 'mud', 'BR', 45, 15, (u, e) => { e.lastAction = 'gather'; }],
      ['cloud', 'drizzle', 'B', 30, 15], ['hawk', 'mark', 'R', 35, 20, (u, e) => { u.lastTarget = e.uid; }],
      ['sweetna', 'sugarswamp', 'RWB', 30, 20, (u, e) => { e.statuses.poison = 2; }]]) {
      is(`${card} 특성 켜짐`, hit(card, skill, energy, false, prepare), base + bonus);
      is(`${card} 특성봉인`, hit(card, skill, energy, true, prepare), base);
    }
    is('뱀비늘갑옷: 웨이리에게는 공격 +10도 무시', (() => { const { g, u, e } = start('snakeArmor', 'wayli'); u.shield = 0; u.energy = E('BRR'); const a = skills(g, 'poisonTail').find(a => a.target.slot === 0); Megaleague.execute(g, 'P', 0, a, { sim: false }); return 600 - e.hp; })(), 70);
    is('먹구름: 에너지가 남으면 추가 피해 없음', hit('cloud', 'drizzle', 'BR', false), 30);

    { // 비용이 바뀐 상태에서 고를 수 있는 기술은 실제로 쓸 수 있어야 한다
      const { g, u } = start('silvrae');
      g.fieldEffect = { type: 'grand', team: 'A', uid: g.teams.A.field[0].uid };
      g.teams.A.field[0].energy = E('R'); u.energy = E('RRWWW');
      is('적 그랜드필드: R로는 실버스매시 불가', skills(g, 'silverSmash').filter(a => a.target.slot === 0).length, 0);
      u.energy = E('WWWBB');
      const a = skills(g, 'silverSmash').find(a => a.target.slot === 0);
      is('적 그랜드필드: W·B로는 실버스매시 사용', !!a && Megaleague.execute(g, 'P', 0, a, { sim: false }), true);
    }
    { const { g, u } = start('iceknight');
      g.fieldEffect = { type: 'grand', team: 'P', uid: u.uid }; u.beastEnergy = E('RR');
      is('아군 그랜드필드: 빙천포효를 아무 색으로 사용', skills(g, 'iceRoar').length > 0 || skills(g).some(a => a.label === '빙천포효'), true); }
    { const { g, u } = start('iceknight');
      g.fieldEffect = { type: 'grand', team: 'A', uid: 'x' }; u.beastEnergy = E('R'); u.riderEnergy = E('W');
      is('적 그랜드필드: R로는 날뛰기 불가', skills(g, 'rampage').length, 0); }
    { const { g, u, e } = start('iceknight');
      u.statuses.poison = 2; u.beastEnergy = E('RR'); u.riderEnergy = [{ c: 'W', a: .5 }, { c: 'W', a: 1 }];
      const list = skills(g, 'rampage').filter(a => a.target.slot === 0);
      is('독: 날뛰기 추가 제거 상한', Math.max(...list.map(a => a.extra)), 1.5);
      const a = list.find(a => a.extra === 1);
      Megaleague.execute(g, 'P', 0, a, { sim: false });
      is('독: 날뛰기 표시 피해 = 실제 피해', [a.label.includes('30D'), 600 - e.hp], [true, 30]);
      is('기수의 반에너지 합쳐짐', u.riderEnergy.filter(x => x.c === 'W' && x.a === .5).length <= 1, true); }
    { const { g, u } = start('fang', 'boar', 'timeora');
      u.energy = E('RRW');
      const first = Megaleague.execute(g, 'P', 0, skills(g, 'bite')[0], { sim: false }), waiting = !!g.pendingClockTurnAdvance;
      const again = Megaleague.execute(g, 'P', 0, { type: 'gather' }, { sim: false });
      is('시계 연출 중 두 번째 행동 거부', [first, waiting, again], [true, true, false]); }
    return rows;
  });
  for (const [name, actual, expected] of rows) {
    const ok = actual === expected;
    if (!ok) failed++;
    console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : `실제 ${actual} / 기대 ${expected}`);
  }
} finally { await browser.close(); server.close(); }
if (failed) process.exitCode = 1;
