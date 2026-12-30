// 혼자 하는 배틀은 행동이 끝날 때마다 저장해 둔다. 페이지가 새로 열리면(새 버전, 메모리 부족, 실수로 새로고침) 그 자리에서 이어진다.
// 온라인 대전은 서버와 상대가 상태를 쥐고 있으므로 여기서 다루지 않는다.
import { state_runtime_snapshots } from "../runtime/snapshots.js";
import { systems } from "../runtime/systems.js";
import { processPendingTraitChoice, scheduleAI } from "./action-choices.js";
import { clearLocalAutoTurnTimer, state_ui_battle_state } from "./battle-state.js";
import { startBgm } from "./deck.js";
import { render } from "./payment.js";
import { openChoice } from "./choice-window.js";
import { state_ui_results } from "./results.js";

const KEY = "megaleague.battle", KEEP = 3 * 60 * 60 * 1000, LOGS = 240, EVENTS = 80;
const solo = g => !!g && (g.mode === "human" || g.mode === "bossSolo") && !g.bossRaid?.online;
const modalOpen = () => !!document.getElementById("modal")?.classList.contains("open");
let timer = 0;

/** 저장할 글자로 바꾼다. 지난 기록은 끝부분만 남긴다. */
export function packBattle(g, config = null, at = Date.now()) {
  const logs = (g.logs || []).slice(-LOGS), events = (g.eventLog || []).slice(-EVENTS);
  return JSON.stringify({ at, config, game: g }, function (key, value) {
    if (this === g && key === "token") return undefined;
    if (this === g && key === "logs") return logs;
    if (this === g && key === "eventLog") return events;
    return value;
  });
}
export function readBattle(raw, now = Date.now()) {
  try {
    const saved = JSON.parse(raw), g = saved?.game;
    return solo(g) && !g.winner && g.teams?.P?.field && g.teams?.A?.field && now - saved.at < KEEP ? saved : null;
  } catch { return null; }
}
const stored = () => { try { return readBattle(localStorage.getItem(KEY)); } catch { return null; } };
export const hasSavedBattle = () => !!stored();
export function forgetBattle() {
  clearTimeout(timer); timer = 0;
  try { localStorage.removeItem(KEY); } catch {}
}
function save() {
  clearTimeout(timer); timer = 0;
  const g = state_ui_battle_state.game;
  if (!solo(g) || !document.getElementById("game")?.classList.contains("active")) return;
  if (g.winner) return forgetBattle();
  // 시계가 도는 중이거나 고르는 창이 떠 있으면 한 행동의 한가운데다. 그 전 저장을 그대로 둔다.
  if (g.pendingClockTurnAdvance || modalOpen()) return;
  try { localStorage.setItem(KEY, packBattle(g, state_ui_battle_state.lastBattleConfig)); } catch {}
}
/** 화면을 그릴 때마다 불린다. 연달아 그려도 한 번만 저장한다. */
export function saveBattleSoon() { if (solo(state_ui_battle_state.game) && !timer) timer = setTimeout(save, 120); }

export function resumeSavedBattle() {
  const saved = stored();
  forgetBattle();   // 되살리다 멈추더라도 다음번에는 시작 화면이 열린다
  if (!saved) return false;
  const s = state_ui_battle_state;
  try {
    const g = state_runtime_snapshots.restoreState({}, { raw: JSON.stringify(saved.game) });
    g.paused = false;
    clearLocalAutoTurnTimer("battle-resume");
    s.game = g; g.token = ++s.battleToken;
    s.lastBattleConfig = saved.config;
    s.busy = false; s.pendingSkill = null; s.lastLog = 0; s.visualEvents = []; s.visualHoldMs = 0;
    s.localBackgroundAutoTurnOwner = null; s.localBattleBackgrounded = false;
    document.getElementById("log").innerHTML = "";
    s.skipIntro = true;
    state_ui_results.NavigationApplication.request("game");
    render();
    startBgm();
    if (!processPendingTraitChoice()) scheduleAI();
    return true;
  } catch (error) {
    systems.__megaRecordRecoveredError?.(error, "battle-resume");
    s.game = null;
    state_ui_results.NavigationApplication.request("home");
    return false;
  }
}
function leave() {
  const g = state_ui_battle_state.game;
  if (!solo(g)) return;
  clearLocalAutoTurnTimer("battle-leave");
  g.token = ++state_ui_battle_state.battleToken;   // 기다리던 상대 행동은 버려진다
  state_ui_battle_state.busy = false; state_ui_battle_state.pendingSkill = null;
  forgetBattle();
  state_ui_results.NavigationApplication.leaveToSetup("battle-leave");
}
/** 나가기 단추는 혼자 하는 배틀이 진행 중일 때만 보인다. */
export function syncLeaveButton() {
  const b = document.getElementById("leaveBattle"), g = state_ui_battle_state.game;
  if (b) b.hidden = !solo(g) || !!g.winner;
}
export function initializeBattleSave() {
  document.getElementById("leaveBattle").onclick = () => {
    if (modalOpen()) return;
    openChoice({ title: "배틀을 그만둘까요?", items: [{ label: "계속하기", tone: "center", fn() {} }, { label: "그만두기", tone: "center danger", fn: leave }] });
  };
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save(); });
}
