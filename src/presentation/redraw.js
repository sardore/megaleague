/* 앱을 가렸다 돌아오면 폰이 그림 메모리를 비워 두기도 한다. 매 장면 새로 그리지 않는 그림판은 여기에 다시 그리는 법을 맡긴다.
   화면에 안 붙이고 떠 두었다가 찍어 쓰는 그림도 함께 지워지므로, 그런 창고는 remake 에 맡겨 비우고 새로 굽는다. */
const redraws = new Set();
let waiting = 0;
/** 돌려준 함수를 부르면 그만둔다 */
export const onReturn = redraw => { redraws.add(redraw); return () => redraws.delete(redraw); };
export const remake = (...stores) => onReturn(() => { for (const store of stores) store.clear(); });
function restore() {
  if (document.visibilityState === "hidden") return;
  waiting ||= requestAnimationFrame(() => { waiting = 0; for (const redraw of redraws) redraw(); });
}
if (typeof document !== "undefined") {   // 규칙만 돌리는 검사에는 화면이 없다
  document.addEventListener("visibilitychange", restore);
  addEventListener("pageshow", event => event.persisted && restore());
  document.addEventListener("contextrestored", restore, true);   // 보고 있는 동안 잃었다 되찾은 때
}
