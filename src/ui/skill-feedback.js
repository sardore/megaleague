// 기술을 눌렀을 때의 손맛: 낸 에너지가 캐릭터 카드에서 버튼으로 날아들고, 캐릭터가 자세를 잡는다.
import { sfxTone } from "../presentation/audio.js";
import { battlefieldCardForUid } from "../presentation/coordinates.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const middle = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

export function skillPressed(g, uid, button, spend) {
  sfxTone(520, .07, { type: "triangle", volume: .05, endFreq: 780 });
  navigator.vibrate?.(8);
  if (still()) return;
  const icon = button.querySelector(".skill-icon"), box = button.getBoundingClientRect(), color = button.style.getPropertyValue("--el");
  const goal = icon?.getClientRects().length ? middle(icon) : { x: box.left + 24, y: box.top + 24 };
  const pips = [...(battlefieldCardForUid(g, uid)?.querySelectorAll(".unit-energy-hud .e:not(.half)") || [])].slice(0, spend);
  pips.forEach((pip, i) => {
    const from = middle(pip), ghost = document.createElement("i"), look = getComputedStyle(pip);
    ghost.className = "energy-flight";
    Object.assign(ghost.style, { left: from.x - 6 + "px", top: from.y - 6 + "px", backgroundColor: look.backgroundColor, borderColor: look.borderColor });
    document.body.append(ghost);
    const dx = goal.x - from.x, dy = goal.y - from.y;
    ghost.animate([
      { translate: "0 0", scale: 1, opacity: 1 },
      { translate: `${dx * .3}px ${dy * .3 - 34}px`, scale: 1.7, opacity: 1, offset: .4 },
      { translate: `${dx}px ${dy}px`, scale: .5, opacity: .9 }
    ], { duration: 300, delay: i * 45, easing: "cubic-bezier(.5,0,.8,.6)", fill: "both" }).finished.finally(() => ghost.remove());
  });
  // 버튼은 곧 다시 그려지므로 번쩍임은 화면 위에 따로 얹는다
  const flash = document.createElement("i");
  flash.className = "skill-flash";
  Object.assign(flash.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" });
  flash.style.setProperty("--el", color);
  document.body.append(flash);
  flash.animate([{ opacity: 0, scale: 1 }, { opacity: 1, scale: 1.01, offset: .25 }, { opacity: 0, scale: 1.06 }], { duration: 340, delay: pips.length ? 200 : 0, fill: "both", easing: "ease-out" }).finished.finally(() => flash.remove());
}
/** 대상을 고르는 동안 시전자는 몸을 낮추고 원소빛을 두른다 */
export function markReady(g, uid, color) {
  const card = uid && battlefieldCardForUid(g, uid);
  if (!card) return;
  card.classList.add("skill-ready");
  card.style.setProperty("--el", color);
}
