// 카드 전용 연출. 공용 기술 연출(skill-fx.js)로 표현되지 않는 것만 여기서 덧붙인다.
import { TimerManager } from '../runtime/timers.js';
import { act, recoil } from './actor-motion.js';
import { battlefieldCardForUid, playInstantUnitPopup, positionFx, showCombatNotice, visualNode, state_presentation_coordinates } from './coordinates.js';
import { combatInt, state_ui_battle_state } from '../ui/battle-state.js';
import { actionSkillHasEffect } from '../engine/entities.js';
import { CONTACT_MS } from './skill-catalog.js';
import { ELEMENTS, bodyPoint, caption, flash, strike } from './skill-fx.js';
import { beam, crack, rnd, shockwave, vfx } from './vfx-canvas.js';

const after = (ms, run) => TimerManager.setTimeout(run, ms);
const element = uid => battlefieldCardForUid(state_ui_battle_state.game, uid);
const quake = (arena, tier) => {
  const cls = `ml-quake-${tier}`;
  arena.classList.remove('ml-quake-2', 'ml-quake-3');
  void arena.offsetWidth;
  arena.classList.add(cls);
  after(460, () => arena.classList.remove(cls));
};
const energyHue = { R: ['#ffb3a8', '#ff3b46', '#8e0d22'], W: ['#ffffff', '#e6edf7', '#9aa9c0'], B: ['#8b93a8', '#343b4d', '#0e1119'] };
const orbLook = { plain: 'holy', burn: 'fire', freeze: 'ice', poison: 'poison', paralyze: 'bolt', slow: 'dark', defense: 'steel' };

/** 전장 한쪽 전체에 떨어지는 것들 */
function rainOver(arena, team, draw, count, spread = 620) {
  const box = state_presentation_coordinates.VfxCoordinateOwner.field(arena, team)?.bounds;
  if (!box) return;
  for (let i = 0; i < count; i++) draw(box.left + rnd(box.width), box.top + box.height * rnd(.62, .96), rnd(spread), i);
}
function falling(x, y, delay, el, { size = 1, tilt = 34, life = 210 } = {}) {
  vfx.draw(life, (g, k) => {
    const px = x + tilt * (1 - k), py = y - 260 * (1 - k);
    g.translate(px, py); g.rotate(Math.atan2(260, -tilt)); g.scale(size, size);
    g.fillStyle = el.c[0]; g.beginPath(); g.moveTo(17, 0); g.lineTo(-4, -8); g.lineTo(-50, 0); g.lineTo(-4, 8); g.fill();
    g.fillStyle = el.c[2]; g.beginPath(); g.moveTo(14, 0); g.lineTo(-3, -4); g.lineTo(-28, 0); g.lineTo(-3, 3); g.fill();
  }, { delay, add: false, end: () => el.trail(x, y, 5, 1.1) });
}

const plays = {
  eruptionFx({ arena, from, to, event }) {
    const el = ELEMENTS.fire, big = event.boosted ? 1.3 : 1, floor = to.y + 42, hit = CONTACT_MS.ranged - 34;
    act(event.uid, from, to, 'ranged', 'smash');
    after(hit, () => quake(arena, 3));
    // 땅이 갈라지며 붉게 달아오르고
    crack(to.x, floor, 96 * big, '#ffb02e', 90); crack(to.x, floor, 112 * big, el.ink, 70);
    vfx.emit(16, { x: to.x, y: floor, spread: 46, spreadY: 8, delay: [80, hit], shape: 'glow', add: true, colors: el.c.slice().reverse(), size: [10, 26], vy: [-120, -30], life: [240, 460] });
    // 용암 기둥이 치솟는다
    for (let i = 0; i < 22 * big; i++) vfx.draw(1, () => {}, { delay: hit + i * 26, end: () => {
      vfx.emit(5, { x: to.x, y: floor, spread: 15 * big, spreadY: 4, shape: 'flame', colors: ['#fff6c8', '#ffc23a', '#ff6a14', '#9c1c06'], add: true, size: [34, 66 * big], grow: .35, vy: [-640 * big, -380], vx: [-46, 46], gravity: 560, life: [420, 760], rot: [-.25, .25] });
      vfx.emit(2, { x: to.x, y: floor - 30, shape: 'rock', colors: ['#5b2b1c', '#2d1512'], size: [9, 24], grow: .8, angle: [-2.4, -.74], speed: [260, 560], gravity: 1150, spin: [-9, 9], life: [700, 1100], hold: .85 });
    } });
    vfx.emit(18, { x: to.x, y: floor - 90, delay: [hit + 160, hit + 700], spread: 50, shape: 'puff', colors: ['#6b4038', '#3a2a30', '#241c24'], size: [50, 96], grow: 1.8, vy: [-90, -30], life: [800, 1300], alpha: .7, hold: .2 });
    shockwave(to.x, floor, 170 * big, el.c[2], { delay: hit }); shockwave(to.x, floor, 120 * big, el.c[1], { delay: hit + 90, width: 20 });
    after(hit, () => flash(to.x, to.y, 98 * big, el));
  },
  lifeRainFx({ arena, event }) {
    const team = event.allyUids?.length ? element(event.allyUids[0])?.closest('.player-side') ? 'P' : 'A' : 'P', foe = team === 'P' ? 'A' : 'P';
    const drop = (x, y, delay) => falling(x, y, delay, ELEMENTS.water, { size: .55, tilt: 20 });
    rainOver(arena, team, drop, 34, 900); rainOver(arena, foe, drop, 34, 900);
    for (const uid of event.allyUids || []) { const p = bodyPoint(arena, uid); if (p) after(420, () => strike(arena, { uid, targetUid: uid }, { element: 'holy', style: 'heal' })); }
  },
  deepTrioFx({ arena, to, event }) {
    if (actionSkillHasEffect(event, 'eternaHeal')) {
      (event.healResults || []).forEach(({ uid, amount }) => {
        const goal = bodyPoint(arena, uid), n = Math.max(4, Math.min(12, Math.ceil(amount / 9)));
        if (!goal) return;
        for (let i = 0; i < n; i++) { const bend = rnd(-70, 70); vfx.draw(420, (g, k) => { const q = k * k * (3 - 2 * k), x = to.x + (goal.x - to.x) * q + Math.sin(q * Math.PI) * bend, y = to.y + (goal.y - to.y) * q - Math.sin(q * Math.PI) * 26; vfx.emit(1, { x, y, shape: 'glow', add: true, colors: ['#e6fff0', '#55e893'], size: [13, 24], life: [180, 300] }); g.translate(x, y); g.fillStyle = '#eafff2'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); }, { delay: 260 + i * 42 }); }
        after(700, () => strike(arena, { uid, targetUid: uid }, { element: 'leaf', style: 'heal' }));
      });
      if (event.rTargetUid && element(event.rTargetUid)) after(780, () => visualNode(element(event.rTargetUid), 'float-num status-pop', 'R +1', 900));
    } else if (actionSkillHasEffect(event, 'abyssCannon')) {
      quake(arena, 2);
      const hit = 270;
      for (let i = 0; i < 4 + (Number(event.n) || 0); i++) shockwave(to.x, to.y, 70 + i * 24, i % 2 ? '#2f8fd0' : '#dffaff', { delay: hit + i * 70, flat: .92, width: 9, life: 460 });
      if (event.poison) after(hit + 180, () => ELEMENTS.poison.burst(to.x, to.y, 1.2));
    } else if (actionSkillHasEffect(event, 'suctionPad')) vfx.emit(14, { x: to.x, y: to.y + 40, spread: 36, spreadY: 8, shape: 'glow', add: true, colors: energyHue.R, size: [10, 22], vy: [-190, -70], life: [420, 800], delay: [0, 240] });
  },
  deepMindChip({ arena, to, event }) { positionFx(visualNode(arena, 'abigate-energy-chip', `${event.color || ''}½`, 900), to); },
  vortexSwapFx({ from }) { ELEMENTS.water.trail(from.x, from.y, 10, 1.4); ELEMENTS.wind.burst(from.x, from.y, 1); },
  grandWave({ arena, event }) {
    const box = state_presentation_coordinates.VfxCoordinateOwner.field(arena, event.team)?.bounds;
    if (!box) return;
    for (let i = 0; i < 16; i++) vfx.draw(1, () => {}, { delay: i * 34, end: () => { const x = box.left + box.width * i / 15; vfx.emit(6, { x, y: box.top + box.height * .8, spread: 22, spreadY: 16, shape: ['star', 'streak'], rot: -Math.PI / 2, add: true, colors: ['#ffffff', '#ffe27a', '#ffae35'], size: [10, 22], stretch: 1.6, vy: [-260, -90], life: [420, 800] }); } });
  },
  bloomField({ arena }) { for (const team of ['P', 'A']) rainOver(arena, team, (x, y, delay) => vfx.emit(1, { x, y: y - 150, delay, shape: 'heart', colors: ['#ffe3f1', '#ff9ccb'], size: [13, 24], grow: .7, vx: [-50, 20], vy: [70, 130], spin: [-3, 3], life: [700, 1200] }), 26, 600); },
  bloomHalf({ from }) { ELEMENTS.candy.trail(from.x, from.y, 10, 1.6); },
  bloomBurst({ from, event }) { flash(from.x, from.y, 66, ELEMENTS.candy); ELEMENTS.candy.burst(from.x, from.y, 1.1); recoil(event.uid, 1); },
  huveEarthquake({ arena, event }) {
    quake(arena, 3); after(430, () => quake(arena, 3));
    for (const team of ['P', 'A']) rainOver(arena, team, (x, y, delay, i) => {
      vfx.emit(3, { x, y, delay, spread: 22, spreadY: 5, shape: 'puff', colors: ['#e2c08c', '#a88254'], size: [40, 76], grow: 1.8, vy: [-90, -20], life: [600, 1100], alpha: .7, hold: .15 });
      vfx.emit(2, { x, y, delay, shape: 'rock', colors: ['#d8a468', '#7a5030'], size: [10, 26], grow: .8, angle: [-2.3, -.84], speed: [220, 460], gravity: 1100, spin: [-8, 8], life: [600, 900], hold: .85 });
      if (i % 4 === 0) crack(x, y, rnd(50, 90), '#38210f', delay);
    }, 16, 700);
    for (const { uid, amount } of event.removed || []) {
      const p = bodyPoint(arena, uid);
      if (!p || !(amount > 0)) continue;
      vfx.emit(8 + amount * 3, { x: p.x, y: p.y - 60, delay: 220, shape: 'shard', colors: ['#ffffff', '#ff7a80', '#8f9bb5'], size: [9, 18], speed: [90, 280], gravity: 600, spin: [-8, 8], life: [420, 760] });
      visualNode(element(uid), 'float-num energy-break', `E -${amount}`, 900);
    }
  },
  mysticBurst({ to, event }) {
    const colors = ['R', 'W', 'B', ...'R'.repeat(event.extraR || 0), ...'W'.repeat(event.extraW || 0), ...'B'.repeat(event.extraB || 0)];
    colors.forEach((c, i) => {
      const a = i / colors.length * Math.PI * 2, x = to.x + Math.cos(a) * 38, y = to.y + Math.sin(a) * 26, delay = 250 + i * 80;
      vfx.emit(8, { x, y, delay, spread: 10, shape: 'puff', colors: energyHue[c], size: [36, 62], grow: 1.5, speed: [20, 90], drag: 3, life: [460, 860], alpha: .9, hold: .3 });
      vfx.emit(8, { x, y, delay, shape: 'streak', face: true, add: c !== 'B', colors: energyHue[c], size: [6, 12], stretch: 2.6, speed: [140, 380], drag: 3.5, life: [260, 520] });
    });
  },
  mutualEnergyTrade({ arena, from, to, event }) {
    const hit = CONTACT_MS.ranged - 130, el = ELEMENTS.earth, removed = Math.ceil(event.amount || 0);
    const land = (p, n, lead) => { for (let i = 0; i < n; i++) { const delay = lead + i * 90; vfx.emit(1, { x: p.x + rnd(-44, 44), y: p.y - 250, delay, shape: 'rock', colors: [el.c[2], el.c[1]], size: [30, 46], grow: 1, vy: 420, gravity: 1500, spin: [-6, 6], life: 330, hold: 1 }); after(delay + 330, () => el.burst(p.x + rnd(-30, 30), p.y + 30, .45)); } };
    land(to, removed, 160); if (event.selfLoss) land(from, removed, 260);
    if (event.amount > 0) visualNode(element(event.targetUid), 'float-num energy-break', `E -${event.amount}`, 1000);
    after(hit, () => { for (const [uid, total] of [[event.uid, event.selfTotal], [event.targetUid, event.enemyTotal]]) if (Number(total) > 0) { visualNode(element(uid), 'float-num damage', `-${combatInt(total)}`, 900); recoil(uid, 1); } quake(arena, 2); });
  },
  lunaShard({ arena, from, event }) {
    const el = ELEMENTS.dark, moon = { ...ELEMENTS.ice, c: ['#6a4bd8', '#b9a4ff', '#ffffff'] };
    act(event.uid, from, bodyPoint(arena, event.targetUids?.[0]) || from, 'ranged', 'rain');
    rainOver(arena, event.targetTeam, (x, y, delay) => falling(x, y, 90 + delay, moon, { size: rnd(.6, 1.15) }), 26, 420);
    for (const uid of event.targetUids || []) { const p = bodyPoint(arena, uid); if (p) after(CONTACT_MS.ranged - 34, () => { flash(p.x, p.y, 76, el); moon.burst(p.x, p.y, .9); el.burst(p.x, p.y, .6); }); }
  },
  sugarSwamp({ arena, event }) { for (const uid of event.targetUids || []) strike(arena, { uid, targetUid: uid }, { element: 'candy', style: 'storm', still: true }); },
  leafBlade({ arena, event }) { for (let i = 0; i < event.hitCount; i++) after(i * 130, () => strike(arena, event, { element: 'leaf', style: i % 2 ? 'shot' : 'lob', power: .72, still: i > 0 })); },
  orbVolley({ arena, event }) { (event.orbs || []).forEach((kind, i) => after(i * 190, () => strike(arena, event, { element: orbLook[kind] || 'holy', style: i % 2 ? 'lob' : 'shot', power: .8, still: i > 0 }))); },
  /** 태양·달: 광선으로 한 번, 뒤이어 구체를 떨어뜨려 두 번. 피해 숫자도 각 타격에 맞춰 띄운다. */
  horizonStrike({ arena, from, to, event, associated }) {
    const moon = event.element === 'moon', el = moon ? { ...ELEMENTS.ice, c: ['#4d57d8', '#a9c4ff', '#ffffff'], ink: '#151a4d' } : { ...ELEMENTS.fire, c: ['#f07a12', '#ffd040', '#ffffff'], ink: '#5a1d02' };
    const popup = n => { const hit = associated.find(e => e.type === 'damage' && Number(e.hitIndex || 1) === n); if (hit) playInstantUnitPopup(hit); };
    const orb = { x: from.x, y: from.y - 74 }, first = 520, second = 1120;
    act(event.uid, from, to, 'ranged', 'beam');
    after(first, () => popup(1)); after(second, () => { popup(2); quake(arena, 3); });
    after(second + 160, () => { const notice = associated.find(e => e.type === 'combatNotice' && e.horizonStatus) || associated.find(e => e.type === 'combatNotice'); if (notice) showCombatNotice(notice); });
    const disc = (g, r, t) => {
      g.rotate(t); g.fillStyle = el.ink; g.beginPath();
      for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, q = r * (moon ? 1.12 : i % 2 ? 1.55 : 1.14); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
      if (!moon) { g.fillStyle = el.c[0]; g.beginPath(); for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, q = r * (i % 2 ? 1.42 : 1.02); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); }
      g.fillStyle = el.c[1]; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      if (moon) { g.fillStyle = '#7f97e6'; for (const [x, y, s] of [[-.35, -.2, .24], [.3, .32, .3], [.2, -.46, .14]]) { g.beginPath(); g.arc(x * r, y * r, s * r, 0, 7); g.fill(); } }
      else { g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(0, 0, r * .66, 0, 7); g.fill(); }
    };
    vfx.emit(26, { x: orb.x, y: orb.y, delay: [0, 330], orbit: [70, 120], turn: [4, 8], widen: -260, shape: 'glow', add: true, colors: [el.c[2], el.c[1]], size: [9, 18], life: [240, 400] });
    vfx.draw(second - 34, (g, k) => {
      const t = k * (second - 34), grow = Math.min(1, t / 300), fly = Math.max(0, (t - 760) / (second - 34 - 760)), q = fly * fly;
      const x = orb.x + (to.x - orb.x) * q, y = orb.y + (to.y - orb.y) * q - Math.sin(q * Math.PI) * 70;
      if (fly > 0) vfx.emit(3, { x, y, spread: 14, shape: 'glow', add: true, colors: [el.c[2], el.c[1], el.c[0]], size: [16, 40], life: [200, 420] });
      g.translate(x, y); disc(g, 30 * grow * (1 + fly * .5 + Math.sin(t / 60) * .03), t / 420);
    }, { add: false });
    beam(orb, to, el.c, { delay: first - 100, life: 420, width: 40 });
    after(first - 20, () => { flash(to.x, to.y, 70, el); el.trail(to.x, to.y, 14, 1.6); });
    after(second - 34, () => { flash(to.x, to.y, 112, el); el.burst(to.x, to.y, 1.6); shockwave(to.x, to.y + 42, 190, el.c[1], { width: 20, life: 520 }); shockwave(to.x, to.y + 42, 130, '#ffffff', { delay: 80 }); crack(to.x, to.y + 42, 90, el.ink, 0); });
  }
};

/** 전용 연출이 있는 사건이면 틀고 true */
export function playSignature(arena, event, associated) {
  const play = plays[event.type];
  if (!play) return false;
  if (!arena) return true;
  const from = bodyPoint(arena, event.uid), to = bodyPoint(arena, event.targetUid) || from;
  if (event.skillName && from && event.type !== 'skillFx') caption(arena, event.skillName, from, ELEMENTS[event.type === 'eruptionFx' ? 'fire' : 'holy']);
  if (from || ['bloomField', 'grandWave', 'lifeRainFx', 'huveEarthquake', 'lunaShard', 'sugarSwamp'].includes(event.type)) play({ arena, event, associated, from, to });
  return true;
}
