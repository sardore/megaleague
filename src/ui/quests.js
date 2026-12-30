import { collection } from "../app/collection.js";
import { questDay } from "../app/quests.js";

export function questBadge() {
  const btn = document.getElementById("questBtn");
  const count = collection().missions().filter(q => q.ready).length;
  btn.classList.toggle("quest-ready", count > 0);
  btn.setAttribute("aria-label", count ? "퀘스트 · 보상 " + count + "개 받기 가능" : "퀘스트");
}
const symbols = [
  "M4 20L17 7M4 15l5 5M13 4h7v7",
  "M3 19l6-12 4 7 3-5 5 10z",
  "M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0",
  "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"
];
function row(q, i) {
  return `<div class="quest-line" data-done="${q.done}">
  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${q.done ? "M4 12l6 6L20 6" : symbols[i%4]}"/></svg>
  <div><strong>${q.title}</strong><small>${q.detail}</small>
  <label><progress value="${q.current}" max="${q.goal}"></progress> ${q.current}/${q.goal}</label></div>
  <button type="button" data-claim="${q.id}" ${q.ready ? "" : "disabled"} aria-label="${q.title} · ${q.done ? "수령 완료" : "뽑기권 "+q.tickets+"장"}">${q.done ? "완료" : "+"+q.tickets+"장"+(q.ready?" 받기":"")}</button></div>`;
}
export function installQuests(sync) {
  const book = document.getElementById("questBook");
  let daily = true, day;
  book.innerHTML = `<header><h2 id="questTitle">퀘스트</h2><button type="button" aria-label="닫기" data-close>×</button></header>
    <div class="quest-filters"><button data-group="day">오늘</button><button data-group="life">업적</button></div>
    <p></p><div class="quest-list"></div>
    <footer><span role="status"></span><button type="button" data-claim="all">모두 받기</button></footer>`;
  function paint(message = "") {
    day = questDay();
    const list = collection().missions(), total = list.reduce((n,q)=>n+(q.ready?q.tickets:0),0);
    for (const b of book.querySelectorAll("[data-group]")) {
      const today = b.dataset.group === "day";
      b.setAttribute("aria-pressed", String(today === daily));
      b.classList.toggle("pending",list.some(q=>q.daily===today && q.ready));
    }
    book.querySelector("p").textContent = daily ? "매일 0시 갱신 · 한국 시간 기준" : "기존 기록도 인정해요. 보상은 한 번씩 받을 수 있어요.";
    book.querySelector(".quest-list").innerHTML = list.filter(q=>q.daily===daily).map(row).join("") +
      (daily ? "<small>전투는 6행동 이상 완료한 판만 인정해요. 자동 대전과 관전은 제외해요.</small>" : "");
    book.querySelector("[role=status]").textContent = message || (total ? "뽑기권 "+total+"장 대기 중" : "보상은 뽑기권이에요");
    book.querySelector('[data-claim="all"]').disabled = !total;
  }
  document.getElementById("questBtn").onclick = () => {
    daily = true;
    paint();
    book.showModal();
    book.querySelector(".quest-list").scrollTop = 0;
  };
  book.onclick = e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-close")) return book.close();
    if (b.dataset.group) {
      daily = b.dataset.group === "day";
      paint();
      book.querySelector(".quest-list").scrollTop = 0;
    } else if (b.dataset.claim) {
      const n = collection().claimQuest(b.dataset.claim);
      sync();
      paint(n ? "뽑기권 "+n+"장 획득!" : "");
    }
  };
  function refresh() {
    if (book.open) paint();
    questBadge();
  }
  window.addEventListener("focus", refresh);
  window.addEventListener("storage", e => {
    if (["megaleague.road","megaleague.collection"].includes(e.key)) { sync(); if (book.open) paint(); }
  });
  day = questDay();
  const reset = () => {
    if (day !== questDay()) { day = questDay(); refresh(); }
    setTimeout(reset, 86400000 - (Date.now()+32400000)%86400000 + 50);
  };
  reset();
}
