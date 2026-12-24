// 모든 카드의 모든 기술을 실제 연출까지 실행하고, 캐릭터마다 화면에 뜬 피해·회복 숫자의 합이
// 실제 HP·실드 변화와 같은지 확인한다. 같은 피해를 공용 숫자와 기술 전용 연출이 두 번 그리면 합이 커진다.
// 사용: node tools/check-vfx-numbers.js [--shard=1/4] [카드id...]
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import http from 'node:http';
const bundle = await build({ entryPoints: ['tests/helpers/weller-probe.js'], bundle: true, write: false, outdir: 'probe', loader: { '.css': 'empty' }, format: 'iife' });
const html = (await fs.readFile('index.html', 'utf8')).replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/, '<script src="/probe.js"></script>');
const server = http.createServer(async (req, res) => {
  if (req.url === '/probe.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(bundle.outputFiles[0].text); return; }
  if (req.url === '/') { res.end(html); return; }
  try { res.end(await fs.readFile('.' + req.url.split('?')[0])); } catch { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const launch = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
const browser = await chromium.launch(launch);
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const [part, parts] = (process.argv.find(a => a.startsWith('--shard='))?.slice(8) || '1/1').split('/').map(Number);
let failures = 0, total = 0;
try {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.wellerFixture && window.probe?.playVisuals);
  const plan = (await page.evaluate(only => Megaleague.CARDS.filter(c => (!only.length || only.includes(c.id))).flatMap(c => c.skills.map(s => [c.id, s.id])), only)).filter((_, i) => i % parts === part - 1);
  console.log(`${plan.length} skills in shard ${part}/${parts}`);
  for (const [cardId, skillId] of plan) {
    total++;
    const r = await page.evaluate(async ([cardId, skillId, debug]) => {
      /* 조건이 있는 기술: 쓸 수 있는 상태를 만든다 */
      const SETUP = {
        displosion: (g,u) => { u.energy = [{c:'B',a:1},{c:'B',a:1}]; u.hp = 100; },
        firestorm: (g, u) => { u.hp = 80; },
        dragonRush: (g, u) => { u.shield = 0; },
        berryShield: (g, u) => { u.shield = 0; u.shieldBroken = true; },
        abyssVortex: (g, u) => { u.energy = [{c:'B',a:1},{c:'R',a:1}]; g.teams.P.field[1].energy = [{c:'W',a:1}]; },
      };
      const { battle, render, playVisuals } = probe;
      const g = Megaleague.newGame([cardId, 'turtle', skillId === 'dragonMemory' ? 'dragonfish' : 'mole', 'boar'], ['boar', 'turtle', 'mole', 'mushroom'], { mode: 'ai', variance: false, seed: `vfx-${cardId}-${skillId}` });
      g.order = [['P', 0], ['A', 0], ['P', 1], ['A', 1]]; g.turn = 0; g.turnSerial = 0; g.preparedKey = null;
      battle.game = g; battle.visualEvents = [];
      document.querySelector('.screen.active')?.classList.remove('active');
      document.querySelector('#game')?.classList.add('active');
      const units = () => ['P', 'A'].flatMap(t => [...g.teams[t].field, ...g.teams[t].bench]).filter(Boolean);
      for (const u of units()) { u.hp = u.maxHp = 600; }
      const u = g.teams.P.field[0];
      u.hp = 400;   // 회복이 보이게
      const rich = () => [{ c: 'R', a: 4 }, { c: 'W', a: 4 }, { c: 'B', a: 4 }];
      u.energy = rich(); u.beastEnergy = rich(); u.riderEnergy = rich();
      u.speedDelayTurns = 0;
      const tweak = SETUP[skillId];
      if (tweak) tweak(g, u);
      Megaleague.prepareCurrentTurn(g);
      if (skillId === "shatterLance") g.dualActorController.actor = "rider";
      const actions = Megaleague.legalActions(g, 'P', 0).filter(a => a.type === 'skill' && a.skill === skillId);
      if (!actions.length) return { skipped: 'not legal' };
      const a = { ...actions[0] };
      if (!a.interactionPlan && probe.card(u).skills.find(s => s.id === skillId)?.interaction?.kind?.startsWith('target')) {
        const tu = a.target ? Megaleague.unitAt(g, a.target.team, a.target.slot) : null;
        if (tu?.energy?.length) a.interactionPlan = [{ c: tu.energy[0].c, a: tu.energy[0].a, actor: null }];
      }
      if (skillId === 'abyssVortex') {
        a.paymentPlan = {R:0,W:0,B:1};
        a.vortexSwaps = [a.vortexTargets.map(uid => ({uid, index:0}))];
      }
      render();
      const before = new Map(units().map(x => [x.uid, { hp: x.hp, shield: x.shield || 0, barrier: (x.hpProtectionBarriers || []).reduce((n, b) => n + b.amount, 0) }]));
      const seen = [];
      const centers = () => [...document.querySelectorAll('[data-uid]')].map(el => { const b = el.getBoundingClientRect(); return { uid: el.dataset.uid, x: b.left + b.width / 2, y: b.top + b.height / 2, el }; }).filter(c => c.uid);
      const owner = node => {
        const rid = node.dataset?.recipientEntityId;
        if (rid) return rid;
        const own = node.closest?.('[data-uid]')?.dataset.uid;
        if (own) return own;
        const b = node.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
        let best = null, d = Infinity;
        for (const c of centers()) { const k = Math.hypot(c.x - x, c.y - y); if (k < d) { d = k; best = c.uid; } }
        return best;
      };
      const obs = new MutationObserver(list => {
        for (const m of list) for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          const text = (n.textContent || '').trim();
          if (!/\d/.test(text) || text.length > 16) continue;
          if (!/float-num|pop/.test(String(n.className || ''))) continue;
          if (n.childElementCount) continue;   // 숫자를 담는 층 자체는 세지 않는다   // 화면 갱신으로 다시 그려진 카드가 아니라 떠오르는 숫자만
          seen.push({ text, cls: String(n.className || ''), uid: owner(n), rid: n.dataset?.recipientEntityId || '', parent: String(n.parentElement?.className || '').slice(0, 40) });
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
      const ok = Megaleague.execute(g, 'P', 0, a);
      if (skillId === 'abyssVortex') {
        a.paymentPlan = {R:0,W:0,B:1};
        a.vortexSwaps = [a.vortexTargets.map(uid => ({uid, index:0}))];
      }
      render(); playVisuals();
      await new Promise(r => setTimeout(r, 2600));
      obs.disconnect();
      const out = { ok, units: {} };
      for (const x of units()) {
        const b = before.get(x.uid), now = { hp: x.hp, shield: x.shield || 0, barrier: (x.hpProtectionBarriers || []).reduce((n, b) => n + b.amount, 0) };
        const lost = Math.max(0, b.hp - now.hp) + Math.max(0, b.shield - now.shield) + Math.max(0, b.barrier - now.barrier);
        const nums = seen.filter(s => s.uid === x.uid);
        if (!nums.length && !lost) continue;
        const dmgShown = nums.filter(s => /^-\d+$|^\+?\d+D$/.test(s.text) && !/heal/.test(s.cls)).reduce((n, s) => n + Number(s.text.replace(/[^\d]/g, '')), 0);
        const gained = Math.max(0, now.hp - b.hp);
        const healShown = nums.filter(s => /heal/.test(s.cls) || /^(HP )?\+\d+$/.test(s.text)).reduce((n, s) => n + Number(s.text.replace(/[^\d]/g, '')), 0);
        /* 같은 값이 공용 숫자(받는 쪽 id가 붙은 것)와 기술 전용 숫자로 한 번씩 뜨면 중복 */
        const common = nums.filter(s => s.rid).map(s => s.text.replace(/[^\d]/g, ''));
        const twin = nums.filter(s => !s.rid && common.includes(s.text.replace(/[^\d]/g, ''))).map(s => s.text);
        out.units[`${x.uid === u.uid ? 'self' : x.uid}:${x.name}`] = { lost, dmgShown, gained, healShown, twin, texts: nums.map(s => debug ? [s.text, s.cls, s.rid, s.parent].join('~') : s.text) };
      }
      return out;
    }, [cardId, skillId, !!process.env.VFX_DEBUG]);
    if (r.skipped) { failures++; console.log(`SKIP ${cardId}.${skillId}: ${r.skipped}`); continue; }
    const bad = Object.entries(r.units).filter(([, v]) => v.dmgShown > v.lost + 0.5 || v.healShown > v.gained + 0.5 || v.twin.length);
    if (!r.ok || bad.length) failures++;
    console.log(`${!r.ok ? 'REJECT' : bad.length ? 'DUP ' : 'ok  '} ${cardId}.${skillId} ${JSON.stringify(r.units)}`);
  }
  if (errors.length) { failures++; console.log('page errors', errors.slice(0, 5)); }
  console.log(`${total} skills, ${failures} failed execution or number checks`);
  if (failures) process.exitCode = 1;
} finally { await browser.close(); server.close(); }
