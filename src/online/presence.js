import { state_ui_action_panel } from "../ui/action-panel.js";
import { state_ui_battle_state } from "../ui/battle-state.js";
import { state_online_commands } from "./commands.js";
import { registerOnlineConnectionRoute } from "./connection.js";
import { sessionRuntime } from "./session-model.js";

/* 앱을 내려 둔 폰은 연결이 살아 있어도 차례를 넘기지 못한다. 서로 그 사실을 알려, 기다리는 쪽이 멈춘 판으로 여기지 않게 한다. */
export function tellPresence(away) {
  const session = sessionRuntime.activeSession;
  if (!session?.committed) return false;
  try { return !!session.transport?.sendControlPayload?.({ type: "presence", matchId: session.matchId, away: !!away }); } catch { return false; }   // 연결이 없으면 서버가 대신 알린다
}
const waitingForPeer = () => { const session = sessionRuntime.activeSession; return !!session && (session.peerAway || session.peerHidden); };
/** 행동창 제목에 쓸 말. 상대가 없어도 내가 할 일이 있으면 빈 글 */
export const peerAwayText = () => state_ui_battle_state.game?.mode === "online" && !state_ui_battle_state.game.winner && waitingForPeer() ? "상대가 자리를 비움 · 돌아오면 이어짐" : "";
export function initializePresence() {
  registerOnlineConnectionRoute("presence", "peer-presence", packet => {
    const session = sessionRuntime.activeSession;
    if (!session || packet.matchId !== session.matchId) return false;
    session.peerHidden = packet.away === true;
    if (!session.peerHidden) state_online_commands.OnlineActionAdmissionOwner.hurry();
    state_ui_action_panel.ActionPanelConvergenceOwner.request("peer-presence", { force: true });
    return true;
  }, 20);
}
