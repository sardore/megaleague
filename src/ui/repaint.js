/* 전투 판은 행동마다, 온라인에서는 상태가 올 때마다 다시 그린다. 그때마다 판을 통째로 새로 만들면 느린 폰은 그리느라 차례를 못 넘긴다.
   내용이 그대로인 칸은 그대로 두고 바뀐 칸만 새로 만든다. 새 칸에서도 그림이 같으면 쓰던 캐릭터를 옮겨 온다.
   되풀이되는 모션은 모두 페이지가 열린 때부터 센 박자에 맞춘다. 그래서 칸이 바뀌어도 하던 자리에서 이어진다. */
const FIGURE = ".unit-stage :is(.char-emoji,.character-sprite),.summon-emoji";
const MARKS = ["active-turn", "targetable", "skill-ready", "choice-target-selected", "heal-flash"];   // 그린 뒤에 얹는 표시
const fresh = new Set();
let mold, waiting = 0;

function keepTime() {
  waiting = 0;
  for (const node of fresh) if (node.isConnected) for (const a of node.getAnimations({ subtree: true })) {
    if (a.animationName && a.effect?.getTiming().iterations === Infinity) a.startTime = 0;
  }
  fresh.clear();
}
function build(html) {
  (mold ||= document.createElement("template")).innerHTML = html;
  const node = mold.content.firstElementChild;
  node.drawnFrom = html;
  fresh.add(node);
  return node;
}
function unmark(node) {
  for (const el of [node, ...node.querySelectorAll(MARKS.map(name => "." + name).join())]) { el.classList.remove(...MARKS); el.onclick = null; }
  for (const el of node.querySelectorAll(".forecast-bar,.forecast-chip")) el.remove();
  return node;
}
/** parts: 칸마다의 HTML. 칸 하나는 요소 하나여야 한다 */
export function repaint(box, parts) {
  const old = [...box.childNodes], same = new Map(), figures = new Map();
  for (const node of old) if (node.drawnFrom) same.set(node.drawnFrom, node);
  const next = parts.filter(Boolean).map(html => {
    const was = same.get(html);
    same.delete(html);
    return was ? unmark(was) : build(html);
  });
  const stay = new Set(next), gone = old.filter(node => !stay.has(node));
  if (!gone.length && old.length === next.length && old.every((node, i) => node === next[i])) return;
  for (const node of gone) for (const unit of node.querySelectorAll?.("[data-uid]") || []) { const figure = unit.querySelector(FIGURE); if (figure) figures.set(unit.dataset.uid, figure); }
  let at = box.firstChild;
  for (const node of next) { if (node === at) at = at.nextSibling; else box.insertBefore(node, at); }
  if (box.moveBefore) for (const node of next) if (fresh.has(node)) for (const unit of node.querySelectorAll("[data-uid]")) {
    const was = figures.get(unit.dataset.uid), figure = unit.querySelector(FIGURE);
    if (!was || !figure || figure.outerHTML !== was.outerHTML) continue;   // 다른 그림이 되었으면 새것을 쓴다
    figure.parentNode.moveBefore(was, figure);
    figure.remove();
  }
  for (const node of gone) node.remove();
  waiting ||= requestAnimationFrame(keepTime);
}
