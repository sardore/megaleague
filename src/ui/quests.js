import { modeSceneHTML } from "./mode-scenes.js";
import { chestSVG } from "./road-art.js";
import { collection } from "../app/collection.js";
import { questDay } from "../app/quests.js";

let daily = true, category = "all";
export function syncQuests() {
  const btn = document.getElementById("questBtn");
  const list = collection().missions();
  const count = list.filter(q => q.ready).length;
  btn.classList.toggle("quest-ready", count > 0);
  btn.setAttribute("aria-label", count ? "퀘스트 · 보상 " + count + "개 받기 가능" : "퀘스트");
  const book = document.getElementById("quests");
  if (book.classList.contains("active")) paint(book, list);
}
// Use the same emblems and scenery as the corresponding destinations.
const badges = {
  battles: "online", adventure: "camp", wins: "league", draws: "cards",
  "1-3": "camp", "1-10": "woods", "2-10": "sea", "3-10": "volcano", "4-10": "desert", "4-20": "pyramid", chests: "chest"
};
function badge(q) {
  const key = q.id.split("/")[1];
  const name = badges[key] || (key.startsWith("cards") ? "cards" :
    q.category === "battle" ? "combat" : q.category === "cave" ? "cave" :
    q.category === "adventure" ? "camp" : "cards");
  const art = name === "league" || name === "online" ? modeSceneHTML(name) :
    name === "chest" ? chestSVG(false) : name === "cards" ? '<i></i><i></i>' :
    name === "combat" ? '<svg viewBox="0 0 48 48"><path d="M34 5l8-2-2 9-21 23-6-6zM9 27l13 13M8 41l8-8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>' :
    name === "cave" ? '<svg viewBox="0 0 48 48"><path d="M4 41l7-22L20 7l12 4 12 30z" fill="#bfc2ce"/><path d="M14 41l3-16 8-8 8 8 3 16z" fill="#302843"/><path d="M19 32h10" stroke="#87df94" stroke-width="3" stroke-linecap="round"/></svg>' : "";
  return `<span aria-hidden="true" class="quest-icon ${name}">${art}</span>`;
}
function row(q) {
  return `<div class="quest-line" data-done="${q.done}" data-ready="${q.ready}">
  ${badge(q)}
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
  const categories = book.querySelector(".quest-categories");
  categories.hidden = daily;
  for (const b of categories.querySelectorAll("[data-category]")) {
    const key = b.dataset.category;
    b.setAttribute("aria-pressed", String(key === category));
    b.classList.toggle("pending", list.some(q => !q.daily && q.ready && (key === "all" || q.category === key)));
  }
  book.querySelector(".quest-list").innerHTML = list.filter(q => q.daily === daily &&
    (daily || category === "all" || q.category === category)).map(row).join("") +
    (daily ? "<small>전투 6행동 이상 · 자동 대전 및 관전 제외</small>" : "");
  book.querySelector("footer small").textContent = daily ? "매일 0시 갱신 (KST)" : "전투 업적은 6행동 이상부터 집계";
  const all = book.querySelector('[data-claim="all"]');
  all.disabled = !total;
  all.innerHTML = total ? ticket(total) + " 모두 받기" : "모두 받기";
}
export function installQuests(sync, showTicketReward) {
  const book = document.getElementById("quests");
  book.onclick = e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.category) {
      category = b.dataset.category;
      paint(book, collection().missions());
      book.querySelector(".quest-list").scrollTop = 0;
    } else if (b.dataset.group) {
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
