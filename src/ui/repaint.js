/* 전투 판은 행동마다 새로 그린다. 그때 서 있던 캐릭터까지 새로 만들면 숨 쉬는 모션이 매번 처음으로 돌아가므로,
   그림이 그대로면 쓰던 것을 옮겨 오고 되풀이되는 모션은 하던 자리에서 잇는다. */
const FIGURE = ".unit-stage :is(.char-emoji,.character-sprite),.summon-emoji";
const loops = root => root.getAnimations({ subtree: true }).filter(a => a.animationName && a.effect?.target && a.effect.getTiming().iterations === Infinity);
const keyOf = a => {
  const el = a.effect.target, unit = el.closest("[data-uid]");
  return unit && `${unit.dataset.uid} ${a.animationName} ${a.effect.pseudoElement || ""}`;
};
export function repaint(box, html) {
  const times = new Map(), old = [...box.childNodes], figures = new Map();
  for (const a of loops(box)) { const key = keyOf(a); if (key) times.set(key, a.currentTime); }
  for (const unit of box.querySelectorAll("[data-uid]")) { const figure = unit.querySelector(FIGURE); if (figure) figures.set(unit.dataset.uid, figure); }
  box.insertAdjacentHTML("beforeend", html);
  const fresh = [...box.childNodes].slice(old.length);
  if (box.moveBefore) for (const unit of box.querySelectorAll("[data-uid]")) {
    const was = figures.get(unit.dataset.uid), figure = unit.querySelector(FIGURE);
    if (!was || unit.contains(was) || !figure || figure.outerHTML !== was.outerHTML || was.getAnimations({ subtree: true }).some(a => !a.animationName)) continue;   // 다른 그림이 되었거나 연출이 손대는 중이면 새것을 쓴다
    figure.parentNode.moveBefore(was, figure);
    figure.remove();
  }
  for (const node of old) node.remove();
  if (times.size && fresh.length) for (const a of loops(box)) { const at = times.get(keyOf(a)); if (at != null) a.currentTime = at; }
}
