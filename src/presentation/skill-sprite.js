import { SKILL_ICON_VERSION } from "./skill-icons.js";
// 기술 문양 묶음. 한 번 받아 문서에 심어 두고 #ic-이름 으로 쓴다. 그릴 때마다 파일을 찾지 않아 오프라인에서도 보인다.
let loading;
export function loadSkillSprite() {
  return loading ??= fetch(`./assets/media/skill-icons.svg?v=${SKILL_ICON_VERSION}`).then(response => {
    if (!response.ok) throw new Error("skill-icons " + response.status);
    return response.text();
  }).then(svg => {
    const holder = document.createElement("div");
    holder.hidden = true;
    holder.innerHTML = svg.replaceAll('<symbol id="', '<symbol id="ic-');
    document.body.append(holder);
    return svg;
  }).catch(() => {
    loading = null;
    addEventListener("online", loadSkillSprite, { once: true });
    return "";
  });
}
