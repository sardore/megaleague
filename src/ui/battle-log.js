import { normalizeGameNumberText } from "../presentation/audio.js";
import { state_ui_battle_state } from "./battle-state.js";

export function bindBattleLog() {
  state_ui_battle_state.$("#collapseLog").onclick = () => setBattleLogOpen(state_ui_battle_state.$("#log").classList.contains("hidden"));
  const narrow = window.matchMedia("(max-width: 900px)");
  setBattleLogOpen(!narrow.matches);
  narrow.addEventListener("change", e => setBattleLogOpen(!e.matches));
}

function setBattleLogOpen(open) {
  const logBox = state_ui_battle_state.$("#log"),
    mobile = window.matchMedia("(max-width: 900px)").matches;
  logBox.classList.toggle("hidden", !open);
  state_ui_battle_state.$("#logPanel")?.classList.toggle("log-open", !!open);
  const toggle = state_ui_battle_state.$("#collapseLog");
  if (open) logBox.scrollTop = logBox.scrollHeight;
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-controls", "log");
  toggle.textContent = open ? mobile ? "닫기" : "접기" : mobile ? "로그" : "펼치기";
}

export function renderLog() {
  let box = state_ui_battle_state.$("#log");
  const open = !box.classList.contains("hidden");   // 닫힌 로그의 스크롤을 재면 화면 전체 배치만 다시 계산한다
  const distanceFromBottom = open ? box.scrollHeight - box.scrollTop - box.clientHeight : 0;
  const followLatest = state_ui_battle_state.lastLog === 0 || distanceFromBottom <= 28;
  const previousTop = open ? box.scrollTop : 0;
  let mobileClose = box.querySelector(".mobile-log-close");
  if (!mobileClose) {
    mobileClose = document.createElement("button");
    mobileClose.type = "button";
    mobileClose.className = "mobile-log-close";
    mobileClose.textContent = "로그 닫기";
    mobileClose.setAttribute("aria-label", "전투 로그 닫기");
    mobileClose.onclick = event => {
      event.preventDefault();
      event.stopPropagation();
      setBattleLogOpen(false);
    };
    box.prepend(mobileClose);
  }
  for (; state_ui_battle_state.lastLog < state_ui_battle_state.game.logs.length; state_ui_battle_state.lastLog++) {
    const l = state_ui_battle_state.game.logs[state_ui_battle_state.lastLog] || {};
    const message = normalizeGameNumberText(l.msg);
    if (!message) continue;
    if (l.cls === "aiwhy" && state_ui_battle_state.game.mode !== "aivai") continue;   // AI의 속마음은 AI 시뮬레이션에서만 보여 준다
    const d = document.createElement("div");
    d.className = l.cls || "";
    d.textContent = message;
    box.appendChild(d);
  }
  const preview = document.getElementById("recentLog");
  if (preview) {
    const latest = [];
    for (let n = box.lastElementChild; n && latest.length < 8; n = n.previousElementSibling) {
      if (n.tagName === "DIV") latest.unshift(n);
    }
    const text = latest.map(n => n.textContent).join("\n");
    if (preview.dataset.text !== text) {
      preview.dataset.text = text;
      preview.replaceChildren(...latest.map(n => n.cloneNode(true)));
    }
  }
  if (open) box.scrollTop = followLatest ? box.scrollHeight : previousTop;
}
