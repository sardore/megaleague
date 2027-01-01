import { modeSceneHTML } from "./mode-scenes.js";
import { chestSVG } from "./road-art.js";
import { collection } from "../app/collection.js";
import { questDay } from "../app/quests.js";

/** shown: 지금 펼쳐 둔 줄들. 펼칠 때 한 번만 줄을 세우고, 그동안은 바뀐 줄만 고쳐 아무것도 자리를 옮기지 않는다 */
let daily = true, shown = "";
export function syncQuests() {
  const btn = document.getElementById("questBtn");
  const list = collection().missions();
  const count = list.filter(q => q.ready).length;
  btn.classList.toggle("quest-ready", count > 0);
  btn.setAttribute("aria-label", count ? "퀘스트 · 보상 " + count + "개 받기 가능" : "퀘스트");
  const book = document.getElementById("quests");
  if (book.classList.contains("active")) paint(book, list);
  else shown = "";
}
/* 모험은 그 지역의 섬, 대전은 그 모드의 그림을 쓴다. 나머지 업적은 저마다 제 그림이 있다(tools/build-achievement-art.mjs). */
const scenery = {
  battles: "online", adventure: "camp", wins: "league",
  "1-3": "camp", "1-10": "woods", "2-10": "sea", "3-10": "volcano", "4-10": "desert", "4-20": "pyramid", chests: "chest"
};
const subject = q => q.id.split("/")[1];
const picture = key => `./assets/media/achievements/${key === "draws" ? "cards16" : key}.svg`;
/** 일일 쪽을 보는 동안 업적 그림을 받아 둔다. 업적을 펼쳤을 때 빈 칸이 끼지 않는다 */
let fetched = null;
const fetchPictures = list => fetched ||= list.map(subject).filter(key => !scenery[key]).map(key => Object.assign(new Image(), { src: picture(key) }));
function badge(q) {
  const key = subject(q), name = scenery[key];
  if (!name) return `<span aria-hidden="true" class="quest-icon" style="background-image:url(${picture(key)})"></span>`;
  const art = name === "league" || name === "online" ? modeSceneHTML(name) : name === "chest" ? chestSVG(false) : "";
  return `<span aria-hidden="true" class="quest-icon ${name}">${art}</span>`;
}
function row(q) {
  return `<div class="quest-line" data-quest="${q.id}" data-done="${q.done}" data-ready="${q.ready}">
  ${badge(q)}
  <div><strong>${q.title}</strong><small>${q.detail}</small>
  <label><progress value="${q.current}" max="${q.goal}"></progress> ${q.current}/${q.goal}</label></div>
  <button type="button" data-claim="${q.id}" ${q.ready ? "" : "disabled"} aria-label="${q.title} · ${q.done ? "수령 완료" : "뽑기권 "+q.tickets+"장"}">${q.done ? "완료" : ticket(q.tickets) + (q.ready ? " 받기" : "")}</button></div>`;
}
/** 받을 것, 하는 중, 끝난 것 순 */
const turn = q => q.ready ? 0 : q.done ? 2 : 1;
/** 그림은 두고 진행과 단추만 새로 쓴다 */
function renew(line, q) {
  const next = document.createElement("template");
  next.innerHTML = row(q);
  const fresh = next.content.firstElementChild;
  Object.assign(line.dataset, fresh.dataset);
  for (const part of ["label", "button"]) {
    const was = line.querySelector(part), now = fresh.querySelector(part);
    if (was.outerHTML !== now.outerHTML) was.replaceWith(now);
  }
}
const ticket = n => `<span class="ticket"><i></i>${n}</span>`;
function paint(book, list) {
  fetchPictures(list);
  const total = list.reduce((n, q) => n + (q.ready ? q.tickets : 0), 0);
  for (const b of book.querySelectorAll("[data-group]")) {
    const today = b.dataset.group === "day";
    b.setAttribute("aria-pressed", String(today === daily));
    b.classList.toggle("pending", list.some(q => q.daily === today && q.ready));
  }
  const box = book.querySelector(".quest-list"), lines = list.filter(q => q.daily === daily), key = lines.map(q => q.id).join();
  if (shown !== key) {
    shown = key;
    if (!daily) lines.sort((a, b) => turn(a) - turn(b));
    box.innerHTML = lines.map(row).join("") + (daily ? "<small>전투 6행동 이상 · 자동 대전 및 관전 제외</small>" : "");
    box.scrollTop = 0;
  } else for (const q of lines) renew(box.querySelector(`[data-quest="${q.id}"]`), q);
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
    if (b.dataset.group) {
      daily = b.dataset.group === "day";
      shown = "";
      paint(book, collection().missions());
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
