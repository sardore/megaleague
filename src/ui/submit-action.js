import { execute } from "../engine/execution.js";
import { afterAction } from "./action-choices.js";
import { state_ui_action_panel } from "./action-panel.js";
import { state_ui_battle_state } from "./battle-state.js";

/** 고른 행동을 낸다. 받아들여지지 않았으면 말없이 넘기지 않고, 버튼을 지금 판에 맞게 다시 그리고 알린다 */
export function submitAction(t, s, action) {
  const g = state_ui_battle_state.game;
  if (execute(g, t, s, action)) { afterAction(); return true; }
  actionRefused();
  return false;
}
export function actionRefused() {
  state_ui_battle_state.actionNotice = { turnSerial: Number(state_ui_battle_state.game?.turnSerial || 0), text: "지금은 할 수 없는 행동" };
  state_ui_action_panel.ActionPanelConvergenceOwner.request("action-refused", { force: true });
}
