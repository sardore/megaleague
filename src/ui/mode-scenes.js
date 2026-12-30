/** 모드 하나의 그림. 홈 카드와 그 모드의 창이 같은 것을 쓴다. 그림은 tools/build-mode-scenes.mjs 가 만들고, 앞 장만 살짝 움직인다. */
export const modeSceneHTML = name => `<span class="mode-stage ${name}" aria-hidden="true">${["back", "front"].map(layer => `<i style="background-image:url(./assets/media/modes/${name}-${layer}.svg?v=3)"></i>`).join("")}</span>`;
/** 모드 창의 머리. 그림이 창 끝까지 차고, 아래로 가며 그 장소의 땅에 잠긴다. */
export const modeHeadHTML = (name, title, more = "") => `<header class="mode-head"><div class="mode-art">${modeSceneHTML(name)}</div><h2>${title}</h2>${more}</header>`;
