import { collection } from "../app/collection.js";
import { questDay } from "../app/quests.js";

let daily = true;
export function syncQuests() {
  const btn = document.getElementById("questBtn");
  const list = collection().missions();
  const count = list.filter(q => q.ready).length;
  btn.classList.toggle("quest-ready", count > 0);
  btn.setAttribute("aria-label", count ? "퀘스트 · 보상 " + count + "개 받기 가능" : "퀘스트");
  const book = document.getElementById("quests");
  if (book.classList.contains("active")) paint(book, list);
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
  <button type="button" data-claim="${q.id}" ${q.ready ? "" : "disabled"} aria-label="${q.title} · ${q.done ? "수령 완료" : "뽑기권 "+q.tickets+"장"}">${q.done ? "완료" : ticket(q.tickets) + (q.ready ? " 받기" : "")}</button></div>`;
}
const ticket = n => `<span class="ticket"><i></i>${n}</span>`;
function paint(book, list) {
  const total = list.reduce((n, q) => n + (q.ready ? q.tickets : 0), 0);
  for (const b of book.querySelectorAll("[data-group]")) {
    const today = b.dataset.group === "day";
    b.setAttribute("aria-pressed", String(today === daily));
    b.classList.toggle("pending", list.some(q => q.daily === today && q.ready));
  }
  book.querySelector(".quest-list").innerHTML = list.filter(q => q.daily === daily).map(row).join("") +
    (daily ? "<small>전투 6행동 이상 · 자동 대전 및 관전 제외</small>" : "");
  book.querySelector("footer small").hidden = !daily;
  const all = book.querySelector('[data-claim="all"]');
  all.disabled = !total;
  all.innerHTML = total ? ticket(total) + " 모두 받기" : "모두 받기";
}
export function installQuests(sync, showTicketReward) {
  const book = document.getElementById("quests");
  book.onclick = e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.group) {
      daily = b.dataset.group === "day";
      paint(book, collection().missions());
      book.querySelector(".quest-list").scrollTop = 0;
    } else if (b.dataset.claim) {
      const n = collection().claimQuest(b.dataset.claim);
      if (n) showTicketReward(b, n);
      syncQuests();
    }
  };
  window.addEventListener("focus", syncQuests);
  window.addEventListener("storage", e => {
    if (["megaleague.road", "megaleague.collection"].includes(e.key)) sync();
  });
  let day = questDay();
  const reset = () => {
    if (day !== questDay()) { day = questDay(); syncQuests(); }
    setTimeout(reset, 86400000 - (Date.now()+32400000)%86400000 + 50);
  };
  reset();
}
