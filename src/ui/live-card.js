// 큰 카드 한 장. 손가락(PC는 커서)을 따라 기울고 놓으면 제자리로 돌아와 멈춘다. 만지지 않으면 움직이지 않는다. 그리는 일은 card-canvas.js 가 한 장에 몰아서 한다. 여기서는 화면 요소의 모양을 바꾸지 않는다.
import { paintCard } from "./card-canvas.js";
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const clamp = (v, m = 1) => Math.max(-m, Math.min(m, v));
/** 카드를 살린다. flick 은 카드를 빠르게 튕겼을 때(다음 카드로 넘기기). */
export function liveCard(card, flick = () => {}) {
  if (!card || calm()) return;
  const { id, land, tier, name, stars } = card.dataset;
  const paint = paintCard(card, { id, land, tier: +tier, name, stars: +stars });
  if (!paint) return;
  let x = 0, y = 0, vx = 0, vy = 0, zoom = 1, hold = null, last = performance.now(), box = null;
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
    let dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    const to = hold || { x: 0, y: 0 }, far = hold?.at ? 1.045 : 1;
    for (; dt > 0; dt -= .008) { const h = Math.min(dt, .008); vx += ((to.x - x) * 150 - vx * 19) * h; vy += ((to.y - y) * 150 - vy * 19) * h; x += vx * h; y += vy * h; zoom += (far - zoom) * h * 14; }   // 용수철은 잘게 나눠 풀어 장면이 밀려도 튀지 않는다
    if (Math.abs(vx) + Math.abs(vy) < .004 && Math.abs(to.x - x) + Math.abs(to.y - y) < .001) { ({ x, y } = to); vx = vy = 0; }   // 거의 멈췄으면 아주 멈춘다
    if (Math.abs(far - zoom) < .0004) zoom = far;
    if (paint(x, y, zoom)) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
