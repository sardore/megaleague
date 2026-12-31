import { state_ui_deck } from "./deck.js";
import { startBattle } from "./action-choices.js";
/** 스테이지 한 판. 상대 덱과 규칙은 판이 정하고, 내 덱만 고른다. */
export const startStage = (stage, pDeck, plus = state_ui_deck.plusStarSelection) => startBattle(null, { mode: "human", stage, plusStar: { P: plus, A: stage.plus }, pDeck: [...pDeck], aDeck: [...stage.foes] });
