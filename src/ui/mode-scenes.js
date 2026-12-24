/** 모드 하나의 그림. 홈 카드와 그 모드의 창이 같은 것을 쓴다. 그림은 tools/build-tile-scenes.py 가 만들고, 앞 장만 살짝 움직인다. */
export const modeSceneHTML = name => `<span class="mode-stage ${name}" aria-hidden="true">${["back", "front"].map(layer => `<i style="background-image:url(./assets/media/modes/${name}-${layer}.svg)"></i>`).join("")}</span>`;
