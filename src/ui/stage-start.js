import { startBattle } from "./action-choices.js";
/** 스테이지 한 판. 상대 덱과 규칙은 판이 정하고, 내 덱만 고른다. */
export const startStage = (stage, pDeck) => startBattle(null, { mode: "human", stage, pDeck: [...pDeck], aDeck: [...stage.foes] });
