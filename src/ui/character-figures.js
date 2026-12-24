import { CHARACTER_ART, CHARACTER_ART_VERSION } from "./character-art.js";

// 일러스트가 없는 캐릭터·좀비·소환수·보스의 임시 그림. 크기는 글자 크기(1em)를 따른다.
export function figureHTML(id) {
  const file = CHARACTER_ART.has(id) ? id : "unknown";
  return `<span class="figure"><img src="./assets/media/characters/${file}.svg?v=${CHARACTER_ART_VERSION}" alt="" decoding="sync" draggable="false"></span>`;
}
