import { state_presentation_coordinates } from './coordinates.js';
import { CONTACT_MS } from './skill-catalog.js';

// 캐릭터 몸을 움직인다. 카드와 HP바는 제자리에 있고 .unit-actor 만 달리고 맞고 버틴다.
const actorOf = uid => uid && state_presentation_coordinates.battleEntityElement?.(uid)?.querySelector('.unit-actor');
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastBlow = { x: 0, y: -1 };

function play(uid, frames, options) {
  const el = actorOf(uid);
  if (!el?.animate || still()) return;
  el.getAnimations().filter(a => a.id === 'actor').forEach(a => a.cancel());
  const slot = el.closest('.slot');
  slot?.classList.add('acting');
  const anim = el.animate(frames, options);
  anim.id = 'actor';
  anim.finished.catch(() => {}).finally(() => { if (!el.getAnimations().some(a => a.id === 'actor')) slot?.classList.remove('acting'); });
}
const at = (x, y, sx = 1, sy = sx, r = 0) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${sx},${sy}) rotate(${r}deg)`;

/** 시전 동작. 근접은 상대 코앞까지 달려가 때리고 뛰어 돌아온다. */
export function act(uid, from, to, range, style) {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, lean = Math.sign(dx || uy) * 9;
  if (range !== 'self') lastBlow = { x: ux, y: uy };
  if (range === 'melee') {
    const reach = Math.max(0, d - 62), x = ux * reach, y = uy * reach, total = 760, c = CONTACT_MS.melee / total;
    play(uid, [
      { transform: at(0, 0), offset: 0, easing: 'cubic-bezier(.3,0,.4,1)' },
      { transform: at(-ux * 16, -uy * 13 + 4, 1.1, .88, -lean), offset: c * .56, easing: 'cubic-bezier(.7,0,1,.7)' },
      { transform: at(x, y, .92, 1.1, lean * 1.6), offset: c, easing: 'ease-out' },
      { transform: at(x + ux * 9, y + uy * 7, 1.14, .92, lean), offset: c + .1, easing: 'linear' },
      { transform: at(x + ux * 7, y + uy * 6, 1.08, .96, lean * .7), offset: c + .2, easing: 'cubic-bezier(.4,0,.3,1)' },
      { transform: at(x * .42, y * .42 - 26, .97, 1.05, -lean * .4), offset: .82, easing: 'ease-in' },
      { transform: at(0, 0, 1.07, .92), offset: .95 },
      { transform: at(0, 0), offset: 1 }
    ], { duration: total });
  } else if (range === 'ranged') {
    const total = 620, fire = (CONTACT_MS.ranged - 230) / total;
    play(uid, [
      { transform: at(0, 0), offset: 0, easing: 'ease-out' },
      { transform: at(-ux * 9, -uy * 7 + 5, 1.12, .86, -lean * .6), offset: fire * .85, easing: 'cubic-bezier(.6,0,1,1)' },
      { transform: at(ux * 17, uy * 14 - 5, .94, 1.12, lean), offset: fire + .06, easing: 'ease-out' },
      { transform: at(-ux * 6, -uy * 4, 1.03, .98), offset: fire + .32 },
      { transform: at(0, 0), offset: 1 }
    ], { duration: total });
  } else {
    const hop = style === 'guard' ? 0 : -15;
    play(uid, [
      { transform: at(0, 0), offset: 0, easing: 'ease-out' },
      { transform: at(0, 5, 1.13, .84), offset: .2, easing: 'cubic-bezier(.3,0,.3,1)' },
      { transform: at(0, hop, .93, 1.13), offset: .48, easing: 'ease-in' },
      { transform: at(0, 2, 1.07, .92), offset: .78 },
      { transform: at(0, 0), offset: 1 }
    ], { duration: 520 });
  }
}
/** 맞은 쪽: 맞은 방향으로 밀려나고 떨다가 돌아온다. power 0~3 */
export function recoil(uid, power) {
  const { x, y } = lastBlow, push = 9 + power * 9, tilt = Math.sign(x || 1) * (4 + power * 5);
  const shake = i => at(x * push + (i % 2 ? -1 : 1) * (2 + power * 1.6), y * push * .7, 1.05, .95, tilt);
  play(uid, [
    { transform: at(0, 0), filter: 'brightness(1)', offset: 0 },
    { transform: at(x * push, y * push * .7, 1.16, .84, tilt), filter: 'brightness(4) saturate(0)', offset: .06 },
    { transform: shake(1), filter: 'brightness(2.4) saturate(.3)', offset: .14 },
    { transform: shake(2), filter: 'brightness(1)', offset: .22 },
    { transform: shake(3), offset: .3 },
    { transform: shake(4), offset: .38, easing: 'cubic-bezier(.3,0,.2,1)' },
    { transform: at(-x * 3, 0, .98, 1.03, -tilt * .2), offset: .78 },
    { transform: at(0, 0), filter: 'brightness(1)', offset: 1 }
  ], { duration: 380 + power * 70 });
}
/** 쓰러짐: 크게 튕겨 넘어간 채로 남는다(카드가 사라질 때까지). */
export function knockOut(uid) {
  const { x } = lastBlow, side = Math.sign(x || 1);
  play(uid, [
    { transform: at(0, 0), filter: 'brightness(4) saturate(0)', offset: 0 },
    { transform: at(side * 14, -8, 1.12, .9, side * 10), filter: 'brightness(3) saturate(.2)', offset: .12, easing: 'cubic-bezier(.2,.7,.4,1)' },
    { transform: at(side * 30, -44, 1, 1, side * 46), filter: 'brightness(1)', offset: .42, easing: 'cubic-bezier(.6,0,1,.6)' },
    { transform: at(side * 42, 12, 1.05, .9, side * 88), offset: .74 },
    { transform: at(side * 45, 4, 1, 1, side * 84), offset: .86 },
    { transform: at(side * 46, 10, 1, .97, side * 88), filter: 'brightness(.7) saturate(.4)', offset: 1 }
  ], { duration: 820, fill: 'forwards' });
}
