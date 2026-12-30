// One registry for character art across deck tiles, lobbies and combat.
// New characters only need an entry here and an image placed under assets/media.
// 지금은 비워 둔다. 모두가 같은 임시 그림(assets/media/characters)을 써야 한 게임으로 보인다.
// 스위트나 일러스트는 assets/media/sweetna.webp 에 남아 있다. 되돌리려면 아래를 넣는다:
//   sweetna: Object.freeze({ src: "./assets/media/sweetna.webp?v=hq1254-20261025", focusX: 52, focusY: 42, portraitScale: 1.32 })
export const CHARACTER_SPRITES = Object.freeze({});

export function characterSpriteHTML(cardId, mode = "full", sprites = CHARACTER_SPRITES) {
  const sprite = sprites[cardId];
  if (!sprite) return "";
  const variant = mode === "portrait" ? "portrait" : mode === "small" ? "small" : "full";
  const style = `--sprite-focus-x:${sprite.focusX}%;--sprite-focus-y:${sprite.focusY}%;--sprite-portrait-scale:${sprite.portraitScale};`;
  return `<span class="character-sprite character-sprite--${variant}" data-card-image="${cardId}" role="img" aria-label="${cardId} 캐릭터 일러스트" style="${style}"><img class="character-sprite__image" src="${sprite.src}" alt="" decoding="async" loading="lazy" draggable="false"></span>`;
}
