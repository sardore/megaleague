// 큰 카드 한 장. 손가락(없으면 기기 기울기, 그것도 없으면 천천히 흔들림)을 따라 기울고, 그리는 일은 card-canvas.js 가 한 장에 몰아서 한다. 여기서는 화면 요소의 모양을 바꾸지 않는다.
import { paintCard } from "./card-canvas.js";
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const clamp = (v, m = 1) => Math.max(-m, Math.min(m, v));
let gyro = null, base = null;
globalThis.addEventListener?.("deviceorientation", e => {
  if (e.gamma == null || e.beta == null) return;
  base ??= { x: e.gamma, y: e.beta };
  base.x += (e.gamma - base.x) * .01; base.y += (e.beta - base.y) * .01;   // 고쳐 쥔 각도가 새 기준이 된다
  gyro = { x: clamp((e.gamma - base.x) / 22), y: clamp((e.beta - base.y) / 22) };
});

/** 카드를 살린다. flick 은 카드를 빠르게 튕겼을 때(다음 카드로 넘기기). */
export function liveCard(card, flick = () => {}) {
  if (!card || calm()) return;
  const { id, land, tier, name, stars } = card.dataset;
  const paint = paintCard(card, { id, land, tier: +tier, name, stars: +stars });
  if (!paint) return;
  let x = 0, y = 0, vx = 0, vy = 0, zoom = 1, hold = null, last = performance.now(), t0 = last, box = null;
  const aim = e => {
    box ||= card.getBoundingClientRect();
    hold = { ...hold, x: clamp(((e.clientX - box.left) / box.width - .5) * 2.1), y: clamp(((e.clientY - box.top) / box.height - .5) * 2.1) };
  };
  card.addEventListener("pointerdown", e => { box = null; hold = { at: performance.now(), id: e.pointerId, sx: e.clientX }; card.setPointerCapture?.(e.pointerId); aim(e); });
  card.addEventListener("pointermove", e => { if (hold?.at ? hold.id === e.pointerId : e.pointerType === "mouse") aim(e); });
  const free = e => {
    if (hold?.at && (e.type === "pointerleave" || hold.id !== e.pointerId)) return;   // 누른 채 가장자리를 넘어도 놓치지 않는다
    const h = hold; hold = null; box = null;
    if (h?.at && e.type === "pointerup" && performance.now() - h.at < 260 && Math.abs(e.clientX - h.sx) > 48) flick(e.clientX < h.sx ? 1 : -1);
  };
  for (const k of ["pointerup", "pointercancel", "pointerleave"]) card.addEventListener(k, free);
  const frame = now => {
    if (!card.isConnected) return;
    const t = (now - t0) / 1000; let dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    const to = hold || (gyro && Math.hypot(gyro.x, gyro.y) > .05 ? gyro : { x: Math.sin(t * .9) * .42, y: Math.cos(t * .7) * .26 });
    for (; dt > 0; dt -= .008) { const h = Math.min(dt, .008); vx += ((to.x - x) * 150 - vx * 19) * h; vy += ((to.y - y) * 150 - vy * 19) * h; x += vx * h; y += vy * h; zoom += ((hold?.at ? 1.045 : 1) - zoom) * h * 14; }   // 용수철은 잘게 나눠 풀어 장면이 밀려도 튀지 않는다
    if (paint(x, y, t, zoom)) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
